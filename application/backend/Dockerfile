# Stage 1: Build NestJS TypeScript backend
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --force --no-audit --no-fund

COPY . .
RUN npm run build

# Stage 2: Lean production runtime
FROM node:22-alpine
WORKDIR /app

ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --force --omit=dev --no-audit --no-fund

COPY --from=builder /app/dist ./dist

EXPOSE 3000

# Idempotent boot: run migrations + ingest candidate/data (safe on restart), then start API
CMD ["sh", "-c", "node dist/infrastructure/db/seeds/ingest-data.js && node dist/main.js"]
