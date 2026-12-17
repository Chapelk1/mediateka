import { readFileSync } from "node:fs";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { app } from "../app.ts";
import { openApiPath, swaggerUiFiles } from "./docs.router.ts";

// The docs pages are not part of the API description.
const DOCS_PREFIX = "/docs";

const HTTP_METHODS = ["get", "put", "post", "delete", "patch", "head"];

// The fields of Express 5 router layers that the walk below reads. `rawPath`
// is internal to the `router` package (2.x).
type Layer = {
  rawPath?: unknown;
  route?: { path: unknown; methods: Record<string, boolean> };
  handle?: { stack?: unknown };
};

// "/media/:id/" -> "/media/{id}"
function toOpenApiPath(expressPath: string): string {
  const path = expressPath
    .replace(/\/+/g, "/")
    .replace(/:(\w+)/g, "{$1}")
    .replace(/\/$/, "");
  return path === "" ? "/" : path;
}

function collectRoutes(stack: unknown, prefix: string): string[] {
  if (!Array.isArray(stack)) {
    return [];
  }
  return (stack as Layer[]).flatMap((layer) => {
    if (layer.route !== undefined) {
      const path = toOpenApiPath(`${prefix}${String(layer.route.path)}`);
      return Object.keys(layer.route.methods)
        .filter((method) => method !== "_all")
        .map((method) => `${method.toUpperCase()} ${path}`);
    }
    if (layer.handle?.stack !== undefined) {
      const mountPath =
        typeof layer.rawPath === "string" && layer.rawPath !== "/"
          ? layer.rawPath
          : "";
      return collectRoutes(layer.handle.stack, `${prefix}${mountPath}`);
    }
    return [];
  });
}

function codeRoutes(): string[] {
  return collectRoutes(app.router.stack, "").filter((route) => {
    const path = route.slice(route.indexOf(" ") + 1);
    return path !== DOCS_PREFIX && !path.startsWith(`${DOCS_PREFIX}/`);
  });
}

function describedRoutes(): string[] {
  const doc = parse(readFileSync(openApiPath, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  return Object.entries(doc.paths ?? {}).flatMap(([path, item]) =>
    Object.keys(item)
      .filter((key) => HTTP_METHODS.includes(key))
      .map((method) => `${method.toUpperCase()} ${path}`),
  );
}

describe("docs/openapi.yaml", () => {
  it("describes every route in the code, and only those", () => {
    const inCode = new Set(codeRoutes());
    const described = new Set(describedRoutes());

    // Guards against a change in Express internals that hides every route.
    expect(inCode.size).toBeGreaterThan(0);
    expect({
      routesWithoutDescription: [...inCode].filter((r) => !described.has(r)),
      describedWithoutRoute: [...described].filter((r) => !inCode.has(r)),
    }).toEqual({ routesWithoutDescription: [], describedWithoutRoute: [] });
  });
});

describe("GET /docs", () => {
  it("serves the Swagger UI page without a session", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
    expect(res.text).toContain('url: "/docs/openapi.yaml"');
  });

  it("serves the same page with a trailing slash", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
  });

  it("loads no file from another server", async () => {
    const res = await request(app).get("/docs");

    expect(res.text).not.toMatch(/https?:\/\//);
  });

  it.each(swaggerUiFiles)("serves %s", async (file) => {
    const res = await request(app).get(`/docs/${file}`);

    expect(res.status).toBe(200);
  });

  it("answers 404 for an unknown path under /docs", async () => {
    const res = await request(app).get("/docs/index.html");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });
});

describe("GET /docs/openapi.yaml", () => {
  it("serves the description as YAML without a session", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.type).toMatch(/yaml/);
    expect(parse(res.text)).toHaveProperty("openapi");
  });
});
