FROM nginx:stable-alpine AS storefront
COPY storefront/ /usr/share/nginx/html/
HEALTHCHECK --interval=5s --timeout=3s --retries=12 CMD wget -q -O /dev/null http://127.0.0.1/catalog.html || exit 1

FROM node:24-bookworm-slim AS build
WORKDIR /app/backend
ENV STRAPI_TELEMETRY_DISABLED=true
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY backend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY backend/ ./
RUN NODE_OPTIONS=--max-old-space-size=4096 npm run build

FROM node:24-bookworm-slim AS backend
WORKDIR /app/backend
ENV HOST=0.0.0.0 PORT=1337 STRAPI_TELEMETRY_DISABLED=true \
    ENV_PATH=/app/backend/.tmp/.env
COPY --from=build /app/backend/node_modules ./node_modules
COPY --from=build /app/backend/build ./build
COPY backend/ ./
COPY storefront/js/products.js /app/storefront/js/products.js
COPY storefront/images/ /app/storefront/images/
RUN mkdir -p .tmp public/uploads && chown node:node .tmp public/uploads
USER node
EXPOSE 1337
HEALTHCHECK --interval=5s --timeout=4s --start-period=60s --retries=12 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:1337/_health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "scripts/start-demo.js"]
