# Nexst

pnpm workspace: one lockfile (`pnpm-lock.yaml`), one CI (root
`.github/workflows/`). `apps/*/AGENTS.md` add app-specific rules.

- **web** — Next.js 16, next-intl (en, de), Tailwind 4, React Query.
- **api** — NestJS 12 on Fastify (REST + GraphQL), Prisma 7 on Postgres.
<!-- @if worker -->
- **worker** — BullMQ worker for background jobs the API enqueues; shared queue
  contracts in `packages/queues`.
<!-- @endif -->
- **packages/lint**, **packages/tsconfig** — shared oxlint/oxfmt/knip and TS configs.
  Own lint rules (`local/*`) live in `packages/lint/plugin`, one file and one test per
  rule: put a convention a linter can check there instead of in an `AGENTS.md`.

## Local dev

`pnpm dev` starts the infra from `compose.yaml` and runs all apps in watch mode.
The backend apps have no build step: the api runs `src/*.ts` through the
`@oxc-node/core/register` loader (decorators need it), also in production.
<!-- @if worker -->
worker and `packages/queues` run as plain `node *.ts`.
<!-- @endif -->
Secrets live in each app's `.env`/`.env.development` (see `.env.example`); the dev
scripts load them via `--env-file-if-exists`, `prisma.config.ts` loads its own. The
root `.env` holds the Postgres password for `compose.yaml`.

## Docker

`docker buildx bake <api|api-migrate|web> --load` (arm64, needs `docker login dhi.io`).
Images are DHI Node Alpine and must stay small: pruned lockfile + `--prod`, heavy
optional peers cut via `overrides` in `pnpm-workspace.yaml`, prisma only in the
`prisma` stage, system packages via `apk add --root`. Kustomize manifests per app in
`apps/*/kustomize`; the publish workflow pins new `sha-*` tags into the prod overlays.

## Rules

- Check the installed version (`package.json`, `pnpm-lock.yaml`) and use the docs for exactly
  that version, not training knowledge.
- Superpowers skills (`.agents/plugins/marketplace.json`): `brainstorming` before
  behavior-changing features, then `writing-plans`; `systematic-debugging` before bug
  fixes; `test-driven-development` for app code; `requesting-code-review` for larger
  changes; `verification-before-completion` before claiming done.
- After every TS/JS change, in the affected app: `pnpm run lint` (Oxlint, no ESLint),
  `pnpm run lint:ts`, and the smallest relevant Vitest run (`pnpm exec vitest run <path>`).
  Visible web UI changes also need Playwright (`pnpm run test`) and browser verification;
  api changes to external interfaces, DB or auth need the affected E2E tests.
- Touch `pnpm-lock.yaml` only with an intentional dependency change. Fix root causes; new
  lint-disable comments need a narrow reason (`-- why`, enforced by `local/disable-needs-reason`).
