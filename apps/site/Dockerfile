FROM oven/bun:1.3-alpine AS build
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install
COPY . .
RUN bun run build
# The marketing site: pages built ahead of time plus the few rendered with live data, served unprivileged on 8080.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
COPY server.mjs ./
COPY dokploy ./dokploy
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
