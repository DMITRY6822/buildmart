FROM node:24-alpine AS deps
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --no-fund --no-audit

FROM deps AS build
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-alpine AS runtime
WORKDIR /app/backend
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/backend/node_modules ./node_modules
COPY --from=build /app/backend/dist ./dist
COPY storefront /app/storefront
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --retries=10 CMD ["node","-e","fetch('http://127.0.0.1:'+process.env.PORT+'/api/products?limit=1').then(r=>process.exit(r.ok?0:1))"]
CMD ["node","dist/main.js"]
