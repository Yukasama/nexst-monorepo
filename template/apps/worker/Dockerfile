ARG NODE_VERSION

# ---------------------------------------------------
# Stage 1: Pruner
# ---------------------------------------------------
FROM toolchain AS pruner
RUN turbo prune @nexst/worker --docker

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
# Stage 3: Runtime
# ---------------------------------------------------
FROM dhi.io/node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=deps --chown=node:node /app/apps/worker/node_modules ./apps/worker/node_modules
COPY --from=pruner --chown=node:node /app/out/full/packages/tsconfig ./packages/tsconfig
COPY --from=pruner --chown=node:node /app/out/full/packages/queues ./packages/queues
COPY --from=pruner --chown=node:node /app/out/full/apps/worker ./apps/worker

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD ["node", "-e", "new (require('ioredis').default)({ host: process.env.REDIS_HOST || 'localhost', port: Number(process.env.REDIS_PORT) || 6379 }).ping().then(() => process.exit(0), () => process.exit(1))"]

STOPSIGNAL SIGTERM
WORKDIR /app/apps/worker
CMD ["node", "--import", "@oxc-node/core/register", "src/main.ts"]
