# mediateka-api

A REST API for a personal media list (books, movies, series, games). Express 5, Prisma 7 with SQLite, Zod 4. Node runs the `.ts` files directly; there is no build step.

## Docs

- `PRD.md`: the product rules. Read it before you change how media items or auth behave, and when a request touches a rule that the code does not settle. It also lists rules that are decided but not built yet, and open questions to ask about.
- `ROADMAP.md`: planned tasks in priority order. Read it when you pick the next task or when the user asks what to work on.
- `specs/`: feature specs, one file per feature. Read a feature's spec before you build or change that feature.
- `docs/openapi.yaml`: the OpenAPI description of every endpoint, served with Swagger UI at `/docs` (`src/docs/`). When you add, remove or change an endpoint (path, method, input, responses or a rule), update this file in the same change. `npm test` fails when its paths and methods differ from the routes in the code; it does not compare response bodies.

## Checks

Run these after a change. All three pass on a clean tree.

- `npm run typecheck`
- `npm run lint`
- `npm run format:check`

## Reuse before you write

Each concern below has one home. Extend it instead of adding a parallel one.

- **Request validation**: `validate({ body, query, params })` in `src/middleware/validate.ts`. The parsed body replaces `req.body`; parsed query and params go to `res.locals.query` and `res.locals.params`. Controllers read them from `res.locals` (see `src/media/media.controller.ts`).
- **Schemas**: `src/auth/auth.schema.ts` (`registerSchema`, `loginSchema`) and `src/media/media.schema.ts` (`mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`). Body schemas are `z.strictObject`, so an unknown field is a 400. Build enum schemas from the generated Prisma enums, as `media.schema.ts` does. Take input types from `z.infer` exports in the same files.
- **Status, rating and completedAt**: `applyCompletionRule` in `src/media/completion-rule.ts`. Every create and update goes through it; it is the only place that sets `completedAt`.
- **Errors**: throw `createError(status, message)` from `http-errors` in services. For a field-level rule outside a schema, throw a `ZodError` with the field in `path`, as `completion-rule.ts` does; `errorHandler` (`src/middleware/error-handler.ts`) turns it into a 400 with `errors.<field>`.
- **Auth**: put `authenticate` on the route, then call `getAuthUser(res)` in the controller (`src/middleware/authenticate.ts`). Session cookie helpers live in the same file.
- **Token hashing**: `hashToken` in `src/helpers/hash-token.ts`.
- **Database**: the `prisma` singleton in `src/db/prisma.ts`. **Config**: `env` in `src/config/env.ts`. **Logging**: `logger` in `src/logger.ts`.

## Traps

- **Ownership**: scope every media query by `userId` (`findFirst`/`deleteMany` with `{ id, userId }`). Another user's item answers 404, never 403, so its existence stays hidden.
- **Imports** end in `.ts`. `erasableSyntaxOnly` is on: use union types and `as const` objects in place of TypeScript `enum`, `namespace` and constructor parameter properties.
- **Prisma client** is generated into `generated/prisma` and is gitignored. After an edit to `prisma/schema.prisma`, regenerate it (`npx prisma generate`) and add a migration; edit `generated/` only through that.
- **Tests** reset their own database file, `test.db`; `dev.db` holds the seed. `npm run db:reset` wipes `dev.db`; run it only when the user asks.
- **`NODE_ENV`** sets the cookie `secure` flag (`authenticate.ts`) and silences the logger in `test` (`logger.ts`). It is not in `.env.example`.
- **Product rules** in `PRD.md` marked "Decided, not built" are not in the code yet. Check the code before you assume a rule holds.
