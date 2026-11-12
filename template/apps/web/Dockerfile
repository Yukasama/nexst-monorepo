ARG NODE_VERSION

# ---------------------------------------------------
# Stage 1: Pruner
# ---------------------------------------------------
FROM toolchain AS pruner
RUN turbo prune @nexst/web --docker

# ---------------------------------------------------
# Stage 2: Builder
# ---------------------------------------------------
FROM dhi.io/node:${NODE_VERSION}-alpine-dev AS builder
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN --mount=type=cache,id=npm,sharing=locked,target=/root/.npm \
    --mount=type=cache,id=pnpm-store,sharing=locked,target=/pnpm-store \
    npm install -g $(node -p 'require("./package.json").packageManager') && \
    pnpm install --frozen-lockfile --store-dir /pnpm-store
COPY --from=pruner /app/out/full/ .

ARG NEXT_PUBLIC_HOST_URL
ARG NEXT_PUBLIC_API_URL
# @if auth
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
# @endif

RUN cd apps/web && \
    pnpm run build && \
    cd .next/standalone/node_modules/.pnpm && \
    rm -rf sharp@* @img+sharp-* node_modules/sharp node_modules/@img/sharp-* next@*/node_modules/sharp

# ---------------------------------------------------
# Stage 3: Runtime
# ---------------------------------------------------
FROM dhi.io/node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD ["node", "-e", "require('http').get('http://localhost:3000/api/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1) }).on('error', () => process.exit(1))"]

EXPOSE 3000
STOPSIGNAL SIGTERM
CMD ["node", "apps/web/server.js"]
