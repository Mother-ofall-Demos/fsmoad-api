# Match the Node version used for local development (.nvmrc).
FROM node:24.14.1-alpine AS base
WORKDIR /fsmoad-api

FROM base AS dependencies
COPY package.json package-lock.json ./

# The lockfile has no runtime install hooks. Skip prepare, which requires dev-only Husky.
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

# Explicit one-off migrations use the same runtime and lockfile, including CLI tooling.
FROM base AS migrations
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund
COPY tsconfig.json .sequelizerc.cjs ./
COPY src ./src
USER node
CMD ["npm", "run", "db:migrate"]

FROM base AS production
ENV NODE_ENV=production \
    SERVER_HOST=0.0.0.0 \
    SERVER_PORT=8080 \
    STORAGE_PATH=/fsmoad-api/srv/file-storage \
    LOG_DIRECTORY=/fsmoad-api/logs

COPY --from=dependencies /fsmoad-api/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.json ./
# Node 24 runs the TypeScript source directly; no compiled bundle is needed.
COPY src ./src

# Keep application code root-owned and allow writes only in the data directories.
RUN mkdir -p srv/file-storage logs \
    && chown -R node:node srv logs

USER node
EXPOSE 8080
STOPSIGNAL SIGTERM

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.SERVER_PORT || 8080) + '/health/ready', { signal: AbortSignal.timeout(3000) }).then(response => process.exit(response.ok ? 0 : 1)).catch(() => process.exit(1))"]

# Start the application through its production npm script.
CMD ["npm", "run", "server:prod"]
