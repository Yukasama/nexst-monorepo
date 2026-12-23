# api (NestJS)

This project uses NestJS 12 with ESM (`"type": "module"` in `package.json`,
`module`/`moduleResolution: nodenext` in `tsconfig.json`) — not the CommonJS setup most
NestJS tutorials, examples, and training data assume. Import paths, dynamic `import()`
usage, decorator/metadata behavior, and module interop can differ under ESM. When in
doubt, read the official NestJS documentation for the installed version
(`@nestjs/core` in `package.json`) rather than relying on memory.

## Conventions

- Infrastructure (auth, config, errors, health, logging, mail, Prisma, R2, utils) lives in
  `src/core/`; every feature gets its own folder next to it.
- Imports use the `#src/*` / `#tests/*` subpath aliases with a `.js` suffix.
- Prisma client always from `#src/generated/prisma/client.js` (`pnpm run db:generate`
  after schema changes), never `@prisma/client`.
- Codes-only errors: throw `new AppException(ErrorCode.X, HttpStatus.Y, params?)`
  (`src/core/errors/`), never a free-text `HttpException`. Oxlint's
  `no-restricted-imports` enforces it; add new codes to `error-code.enum.ts`.
- Loggers: inject `ContextLogger`, not `nestjs-pino` directly.
- Config: static defaults in `src/core/config/resources/app.yaml`, secrets/env in
  `src/core/config/app.config.ts` (zod-validated at startup). `process.env` is read only there
  and in `src/core/config/env.ts`.
- The global `ValidationPipe` runs with `whitelist: true`: every input field needs a
  class-validator decorator (`@IsOptional()`/`@Allow()` for JSON fields) or it is
  silently stripped.
- Auth (if present): every route needs a session unless marked `@AllowAnonymous()`;
  `@IsEmailVerified()` and `@Roles(...)` are enforced by `src/core/auth/access.guard.ts`.

## Local dev

- `pnpm dev` runs `prisma migrate deploy` once before starting; the app itself never migrates
  (deployments use the `api-migrate` init container).
- Schema changes: `pnpm run db:migrate` (creates a migration) or `pnpm run db:push`
  against the local dev Postgres (`DATABASE_URL` from `.env.development`).
- Swagger UI at `/api`, GraphiQL at `/graphql` when `NODE_ENV=development`.

## Tests

- Unit: `pnpm run test:unit` (co-located `*.spec.ts`, no services needed).
- E2E: `pnpm run test:e2e` against a running API (`API_URL`, default
  `http://localhost:3001`); start it with `NODE_ENV=test` so sign-up skips mail.

## Docker image testing

Separate path, not the regular dev loop. Build with `docker buildx bake api --load`
(`api-migrate` for the migrator), then run it against the local infra from `pnpm dev`
(env from `.env`, `DATABASE_URL` pointing at `host.docker.internal`) and check
`/health` plus the container logs.
