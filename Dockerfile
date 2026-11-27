# syntax=docker/dockerfile:1

# ==================================================================
# DeliFood · imagen unica (API Express + tienda React compilada)
# ==================================================================

# ---------- 1. dependencias del API ----------
FROM node:20-alpine AS api-deps
WORKDIR /app/server
COPY server/package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# ---------- 2. build del frontend ----------
FROM node:20-alpine AS web-build
WORKDIR /app/client
COPY client/package.json ./
RUN npm install --no-audit --no-fund
COPY client/ ./
RUN npm run build

# ---------- 3. runtime ----------
FROM node:20-alpine AS runtime
WORKDIR /app/server

ENV NODE_ENV=production \
    PORT=4000

COPY --from=api-deps /app/server/node_modules ./node_modules
COPY server/ ./
COPY --from=web-build /app/client/dist /app/client/dist
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh

RUN chmod +x /usr/local/bin/entrypoint.sh \
    && sed -i 's/\r$//' /usr/local/bin/entrypoint.sh \
    && chown -R node:node /app

USER node
EXPOSE 4000

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
