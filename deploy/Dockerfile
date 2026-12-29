# Two images per release: `web` serves the site, `ops` runs migrations and maintenance.
ARG NODE_IMAGE=node:22-slim

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

FROM deps AS build
COPY . .
# Read while building: "true" opens the site to search engines.
ARG ALLOW_SEARCH_INDEXING=""
ARG APP_ORIGIN=""
ENV NEXT_TELEMETRY_DISABLED=1
RUN ALLOW_SEARCH_INDEXING="$ALLOW_SEARCH_INDEXING" APP_ORIGIN="$APP_ORIGIN" npm run build \
  && rm -rf .next/cache

FROM deps AS prod-deps
RUN npm prune --omit=dev --ignore-scripts

FROM ${NODE_IMAGE} AS ops
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
COPY scripts ./scripts
COPY --from=build /app/src ./src
USER node

FROM ${NODE_IMAGE} AS web
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/src ./src
COPY package.json next.config.ts tsconfig.json ./
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "--port", "3000"]
