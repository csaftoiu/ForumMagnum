FROM node:24.13.1-bookworm AS build
WORKDIR /app
ENV NODE_ENV=production \
    ENV_NAME=prodLw \
    FORUM_TYPE=LessWrong \
    NEXT_TELEMETRY_DISABLED=1 \
    OSAI_FORUM_INCLUDE_PERSONAL_BLOGS=true

COPY package.json package-lock.json .npmrc ./
COPY scripts/postinstall.sh scripts/
COPY eslint-plugin-local/ eslint-plugin-local/
COPY excalidraw/ excalidraw/
RUN --mount=type=cache,target=/root/.npm npm ci --include=dev
COPY . .
RUN npm run research-supervisor-build
RUN npm run generate
ARG OSAI_FORUM_URL
RUN test -n "$OSAI_FORUM_URL" && \
    NEXT_STANDALONE=true NODE_OPTIONS=--max-old-space-size=12000 node_modules/.bin/next build && \
    printf '%s\n' "$OSAI_FORUM_URL" > /app/public-origin

FROM node:24.13.1-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssh-client && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production \
    ENV_NAME=prodLw \
    FORUM_TYPE=LessWrong \
    NEXT_TELEMETRY_DISABLED=1 \
    OSAI_FORUM_INCLUDE_PERSONAL_BLOGS=true \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build /app/public-origin ./public-origin
COPY osai/cloudflare/start.sh osai/cloudflare/wait-for-db.cjs ./
USER node
EXPOSE 3000
CMD ["bash", "/app/start.sh"]
