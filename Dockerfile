# syntax=docker/dockerfile:1

# ---- build: compile backend (tsc) + export web (expo) ----
FROM node:24-slim AS build
WORKDIR /app
# EXPO_PUBLIC_API_BASE_URL='' bakes relative API calls so web + API share one origin.
# Override (docker build --build-arg) only if the API lives on a different domain.
ARG EXPO_PUBLIC_API_BASE_URL=""
ENV EXPO_PUBLIC_API_BASE_URL=$EXPO_PUBLIC_API_BASE_URL
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/mobile/package.json apps/mobile/
RUN npm ci
COPY . .
RUN npm run build

# ---- runtime: prod deps only + built artifacts ----
FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=8080 WALLET_DB_PATH=/data/wallet.sqlite
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/mobile/package.json apps/mobile/
# Runtime only serves the prebuilt web + backend API, so install backend prod deps only
# (skips mobile's expo/react-native). npm ci can't scope to a workspace, so use install.
RUN npm install --omit=dev --no-audit --no-fund -w @momo-demo/backend
COPY scripts/serve-prod.mjs scripts/serve-prod.mjs
COPY --from=build /app/apps/backend/dist apps/backend/dist
COPY --from=build /app/apps/mobile/dist apps/mobile/dist
# ledger.js reads ../../../specs/database-schema.sql at startup -> /app/specs/...
COPY --from=build /app/specs/database-schema.sql specs/database-schema.sql
EXPOSE 8080
CMD ["node", "scripts/serve-prod.mjs"]
