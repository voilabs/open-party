FROM oven/bun:1.3-alpine
WORKDIR /srv
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile --production || bun install --production
COPY . .
# A fresh named volume copies this ownership, so uploads are writable by the unprivileged user.
RUN mkdir -p /data/uploads/avatars && chown -R bun:bun /data
USER bun
EXPOSE 3000
CMD ["sh", "-c", "bun src/migrate.ts && bun src/index.ts"]
