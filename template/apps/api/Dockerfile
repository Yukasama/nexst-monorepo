ARG NODE_VERSION

# ---------------------------------------------------
# Stage 1: Pruner
# ---------------------------------------------------
FROM toolchain AS pruner
RUN turbo prune @nexst/api --docker

# ---------------------------------------------------
# Stage 2: Deps
# ---------------------------------------------------
FROM dhi.io/node:${NODE_VERSION}-alpine-dev AS deps
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN --mount=type=cache,id=npm,sharing=locked,target=/root/.npm \
    --mount=type=cache,id=pnpm-store,sharing=locked,target=/pnpm-store \
    npm install -g $(node -p 'require("./package.json").packageManager') && \
    pnpm install --frozen-lockfile --prod --store-dir /pnpm-store

# ---------------------------------------------------
# Stage 3: Prisma
# ---------------------------------------------------
# prisma/@prisma/client are pinned exactly in package.json, so these installs match the lockfile.
FROM dhi.io/node:${NODE_VERSION}-alpine-dev AS prisma
WORKDIR /app/apps/api
ENV PATH="/app/apps/api/node_modules/.bin:${PATH}"
RUN --mount=type=bind,from=pruner,source=/app/out/json/apps/api/package.json,target=/tmp/package.json \
    --mount=type=cache,id=npm,sharing=locked,target=/root/.npm \
    npm install --omit=peer prisma@$(node -p 'require("/tmp/package.json").devDependencies.prisma') && \
    find node_modules -path '*@prisma/engines/schema-engine-*' -type f | grep -q .
COPY --from=pruner /app/out/full/apps/api/prisma ./prisma
COPY --from=pruner /app/out/full/apps/api/prisma.config.ts ./

# ---------------------------------------------------
# Stage 4: Builder
# ---------------------------------------------------
FROM prisma AS builder
RUN --mount=type=bind,from=pruner,source=/app/out/json/apps/api/package.json,target=/tmp/package.json \
    --mount=type=cache,id=npm,sharing=locked,target=/root/.npm \
    npm install --omit=peer @prisma/client@$(node -p 'require("/tmp/package.json").devDependencies["@prisma/client"]') && \
    prisma generate

# ---------------------------------------------------
# Stage 5: Migrator
# ---------------------------------------------------
FROM prisma AS migrator
ENV NODE_ENV=production
USER node
CMD ["prisma", "migrate", "deploy"]

# ---------------------------------------------------
# Stage 6: Runtime
# ---------------------------------------------------
FROM dhi.io/node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PRISMA_AUTO_MIGRATE=false

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=deps --chown=node:node /app/apps/api/node_modules ./apps/api/node_modules
# oxc-node reads the decorator settings from the tsconfig chain at runtime.
COPY --from=pruner --chown=node:node /app/out/full/packages/tsconfig ./packages/tsconfig
# @if worker
COPY --from=pruner --chown=node:node /app/out/full/packages/queues ./packages/queues
# @endif
COPY --from=pruner --chown=node:node /app/out/full/apps/api ./apps/api
COPY --from=builder --chown=node:node /app/apps/api/src/generated ./apps/api/src/generated

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD ["node", "-e", "require('http').get('http://localhost:3001/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1) }).on('error', () => process.exit(1))"]

EXPOSE 3001
STOPSIGNAL SIGTERM
WORKDIR /app/apps/api
CMD ["node", "--import", "@oxc-node/core/register", "src/main.ts"]
