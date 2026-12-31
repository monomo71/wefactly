# weFactly als image. Gebruik docker/wefactly.sh om te installeren en bij te werken.

FROM node:24-trixie-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Alleen om te kunnen bouwen. De echte waarden komen pas bij het starten uit docker/.env.
RUN WEFACTLY_STANDALONE=true DATABASE_URL=postgresql://bouwen@localhost/bouwen BETTER_AUTH_URL=http://localhost BETTER_AUTH_SECRET=alleen-tijdens-het-bouwen-niet-in-gebruik npm run build

FROM node:24-trixie-slim
# pg_dump en pg_restore voor de back-ups, in dezelfde hoofdversie als de database.
RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-client-17 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3200 \
  STORAGE_DIR=/data/storage BACKUP_DIR=/data/backups MIGRATE_ON_START=true
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY public ./public
COPY assets ./assets
COPY drizzle ./drizzle
COPY scripts/make-admin.mjs scripts/reset-two-factor.mjs ./scripts/
COPY CHANGELOG.md LICENSE ./
RUN mkdir -p /data/storage /data/backups .next/cache .next/server/route-cache && chown -R node:node /data .next/cache .next/server/route-cache
USER node
EXPOSE 3200
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=4 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3200/api/gezondheid').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
