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
ARG OSAI_SSO_V3
ARG OSAI_WWW_URL
ARG OSAI_CHAT_URL
ARG OSAI_ROCKET_URL
ARG OSAI_FORUM_INLINE_CSS
RUN test -n "$OSAI_FORUM_URL" && \
    touch /app/public-site-origins && \
    if [ "$OSAI_SSO_V3" = true ]; then \
      : "${OSAI_WWW_URL:?}" "${OSAI_CHAT_URL:?}" "${OSAI_ROCKET_URL:?}" && \
      printf '%s\n' "$OSAI_WWW_URL" "$OSAI_CHAT_URL" "$OSAI_ROCKET_URL" > /app/public-site-origins; \
    fi && \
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
COPY --from=build /app/public-origin /app/public-site-origins ./
COPY osai/cloudflare/start.sh osai/cloudflare/wait-for-db.cjs ./
USER node
EXPOSE 3000
CMD ["bash", "/app/start.sh"]
