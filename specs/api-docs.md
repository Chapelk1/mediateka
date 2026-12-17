# Spec: API documentation

Status: in progress (see `ROADMAP.md`).

## Goal

A client of the API learns every endpoint, its input, its responses and its business rules from one OpenAPI description, `docs/openapi.yaml`, and can try the endpoints from a Swagger UI page served by the API itself. The description always matches the code: an endpoint change and its description change ship together.

## Behavior

Done when:

### Pages

- `GET /docs` serves a Swagger UI page that shows `docs/openapi.yaml`.
- `GET /docs/openapi.yaml` serves the description as YAML.
- Both answer without a session cookie.
- Both answer in every environment, `NODE_ENV=production` included.
- The page loads and renders on a machine with no internet access: every file it needs comes from the API server.

### Try it out

- "Try it out" sends real requests to the same server that serves the page.
- After `POST /auth/login` (or `POST /auth/register`) from the page, the next requests from the page carry the `session` cookie, with no manual step.
- The description declares the `session` cookie as the auth scheme and marks every endpoint that needs a login.

### Content

- The description covers every endpoint in the code: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`.
- It describes the behavior the code has today, and nothing more.
- Each endpoint lists every status code it can return.
- The 400 response has an example with the `errors` object and explains the `body` key: a problem with the body as a whole.
- The 409 of `POST /auth/register` and the 401 of `POST /auth/login` show the exact `message` text the server returns.
- Field descriptions state the business rules from `PRD.md`: the type and status values, the default status, the title limits, the rating range and that only completed items have one, that the server sets the completion date and clients cannot, and that leaving completed erases the rating and the completion date.
- The list endpoint states the page size limits and default, the newest-first order, the status filter, and that a page past the last one is an empty list, not an error.
- Item endpoints state that another user's item answers 404.
- The 500 response and the 404 for an unknown route are described once, for the whole API, not on each endpoint.

### Keeping it in sync

- An automated check compares the paths and methods in `docs/openapi.yaml` with the routes in the code, and fails on any difference in either direction: a route with no description, or a described path with no route.
- The check runs with `npm test`.
- `CLAUDE.md` tells agents to update `docs/openapi.yaml` in the same change as any endpoint change.
- `README.md` links to `http://localhost:3000/docs`.

## Edge cases

- A protected endpoint tried from the page without a login answers 401, and that 401 is in its documented responses.
- After `POST /auth/logout` from the page, protected endpoints answer 401 again.
- A rule marked "Decided, not built" in `PRD.md` stays out of the description until the code has it; the change that builds it also adds it to the description.
- A new route added without a description fails the sync check. A route removed while its description stays also fails it.
- A response that differs from its documented schema passes the sync check: the check compares routes only.

## Out of scope

- Checking that each response body matches its documented schema.
- Describing rules from the "Decided, not built" list in `PRD.md`.
- A login, or any other access limit, on `/docs` and `/docs/openapi.yaml`.
- Turning `/docs` off in production.
- Any change to how the existing endpoints behave.

## Open questions

- **Docs routes in the description**: do `GET /docs` and `GET /docs/openapi.yaml` appear in `docs/openapi.yaml`, and does the sync check count them?
- **Try it out in production**: with `NODE_ENV=production` the session cookie is `secure`, so a login from the page over plain HTTP does not keep a session. Is that acceptable, or must "Try it out" work there too?
- **Other paths under `/docs`**: what does `GET /docs/` (trailing slash) or an unknown path such as `GET /docs/x` answer?
- **Language**: in which language are the summaries and field descriptions written?
- **Examples**: do request examples use the demo user from `README.md` (`demo@example.com`), or neutral values?
