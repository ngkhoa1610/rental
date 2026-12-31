# Two images per release: `web` serves the site, `ops` runs migrations and maintenance.
# GitHub builds them (.github/workflows/database.yml): a build needs about 1 GB of memory.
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
RUN ALLOW_SEARCH_INDEXING="$ALLOW_SEARCH_INDEXING" APP_ORIGIN="$APP_ORIGIN" \
  RENTAL_STANDALONE=true npm run build

# Only what the operator scripts import, at the versions in package-lock.json.
FROM deps AS ops-deps
RUN node -e '\
  const fs = require("fs"), file = "package.json", p = JSON.parse(fs.readFileSync(file));\
  const keep = ["@prisma/adapter-pg", "@prisma/client", "dotenv", "nodemailer", "pg", "prisma", "server-only", "tsx", "zod"];\
  for (const group of [p.dependencies, p.devDependencies])\
    for (const name of Object.keys(group)) if (!keep.includes(name)) delete group[name];\
  fs.writeFileSync(file, JSON.stringify(p));' \
  && npm prune --ignore-scripts

FROM ${NODE_IMAGE} AS ops
WORKDIR /app
COPY --from=ops-deps /app/node_modules ./node_modules
COPY package.json prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
COPY scripts ./scripts
# The sample products check that their photos exist.
COPY public/images ./public/images
COPY --from=build /app/src ./src
USER node

FROM ${NODE_IMAGE} AS web
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
# Owned by node: the image optimizer writes to .next/cache.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
