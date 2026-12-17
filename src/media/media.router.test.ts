import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  // Created in this order, so the last one is the newest.
  async function createItems(
    items: { title: string; status?: string; rating?: number }[],
  ): Promise<void> {
    for (const item of items) {
      await agent.post("/media").send({ type: "book", ...item });
    }
  }

  function titles(res: request.Response): string[] {
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  const mixedItems = [
    { title: "Rated 3 old", status: "completed", rating: 3 },
    { title: "Planned", status: "planned" },
    { title: "Rated 5", status: "completed", rating: 5 },
    { title: "Completed unrated", status: "completed" },
    { title: "Rated 3 new", status: "completed", rating: 3 },
    { title: "Rated 1", status: "completed", rating: 1 },
  ];

  it("lists the highest rating first by default, unrated last", async () => {
    await createItems(mixedItems);

    const res = await agent.get("/media?sort=rating");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual([
      "Rated 5",
      "Rated 3 new",
      "Rated 3 old",
      "Rated 1",
      "Completed unrated",
      "Planned",
    ]);
  });

  it("lists the lowest rating first with order=asc, unrated last", async () => {
    await createItems(mixedItems);

    const res = await agent.get("/media?sort=rating&order=asc");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual([
      "Rated 1",
      "Rated 3 new",
      "Rated 3 old",
      "Rated 5",
      "Completed unrated",
      "Planned",
    ]);
  });

  it("sorts within the status filter and pages the result", async () => {
    await createItems(mixedItems);

    const res = await agent.get(
      "/media?sort=rating&status=completed&page=2&perPage=2",
    );

    expect(titles(res)).toEqual(["Rated 3 old", "Rated 1"]);
    expect(res.body).toMatchObject({
      page: 2,
      perPage: 2,
      totalItems: 5,
      totalPages: 3,
    });
  });

  it("returns an empty page past the last one", async () => {
    await createItems(mixedItems);

    const res = await agent.get("/media?sort=rating&page=5&perPage=2");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 6 });
  });

  it("moves an item that leaves completed to the unrated group", async () => {
    await createItems([
      { title: "Rated 2", status: "completed", rating: 2 },
      { title: "Rated 4", status: "completed", rating: 4 },
    ]);
    const list = await agent.get("/media?sort=rating");
    const rated4 = (
      list.body as { items: { id: number; title: string }[] }
    ).items.find((item) => item.title === "Rated 4");
    await agent.patch(`/media/${rated4?.id}`).send({ status: "planned" });

    const res = await agent.get("/media?sort=rating");

    expect(titles(res)).toEqual(["Rated 2", "Rated 4"]);
  });

  it.each([
    ["sort=title", "sort"],
    ["sort=Rating", "sort"],
    ["sort=rating&sort=rating", "sort"],
    ["sort=rating&order=up", "order"],
    ["sort=rating&order=DESC", "order"],
    ["order=asc", "order"],
  ])("rejects %s with errors.%s", async (query, field) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty(`errors.${field}`);
  });
});

describe("GET /media filtered by type", () => {
  // Created in this order, so the last one is the newest.
  const mixedItems = [
    { title: "Dune", type: "book", status: "completed", rating: 4 },
    { title: "Alien", type: "movie", status: "completed", rating: 5 },
    { title: "Emma", type: "book", status: "planned" },
    { title: "Hades", type: "game", status: "planned" },
    { title: "Ulysses", type: "book", status: "completed", rating: 5 },
    { title: "Dark", type: "series", status: "in_progress" },
  ];

  async function createItems(): Promise<void> {
    for (const item of mixedItems) {
      await agent.post("/media").send(item);
    }
  }

  function titles(res: request.Response): string[] {
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  it("lists only the items of the requested type", async () => {
    await createItems();

    const res = await agent.get("/media?type=book");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Ulysses", "Emma", "Dune"]);
    expect(res.body).toMatchObject({
      page: 1,
      perPage: 20,
      totalItems: 3,
      totalPages: 1,
    });
  });

  it("lists all types without the filter", async () => {
    await createItems();

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({ totalItems: 6 });
  });

  it("applies the type and status filters together", async () => {
    await createItems();

    const res = await agent.get("/media?type=book&status=completed");

    expect(titles(res)).toEqual(["Ulysses", "Dune"]);
    expect(res.body).toMatchObject({ totalItems: 2 });
  });

  it("returns an empty first page when the filters match nothing together", async () => {
    await createItems();

    const res = await agent.get("/media?type=game&status=completed");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      page: 1,
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("returns an empty first page when no item has the type", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?type=movie");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], page: 1, totalItems: 0 });
  });

  it("sorts and pages the filtered items", async () => {
    await createItems();

    const res = await agent.get(
      "/media?type=book&sort=rating&page=1&perPage=2",
    );

    expect(titles(res)).toEqual(["Ulysses", "Dune"]);
    expect(res.body).toMatchObject({
      page: 1,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("returns an empty page past the last filtered page", async () => {
    await createItems();

    const res = await agent.get("/media?type=book&page=3&perPage=2");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 3 });
  });

  it("lists an item under its new type after an update", async () => {
    const created = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });
    await agent
      .patch(`/media/${(created.body as { id: number }).id}`)
      .send({ type: "movie" });

    const books = await agent.get("/media?type=book");
    const movies = await agent.get("/media?type=movie");

    expect(books.body).toMatchObject({ items: [], totalItems: 0 });
    expect(titles(movies)).toEqual(["Dune"]);
  });

  it.each(["type=comic", "type=Book", "type=", "type=book&type=game"])(
    "rejects %s with errors.type",
    async (query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("errors.type");
    },
  );
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items of the requested type", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
    });
  });
});
