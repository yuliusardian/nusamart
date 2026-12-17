FROM node:26-alpine AS builder

WORKDIR /apps/nestjs

COPY package.json package-lock.json ./

RUN npm ci --force

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src

RUN npm run build \
    && npm prune --omit=dev --force

FROM node:26-alpine AS runner

RUN apk add --no-cache tzdata \
    && cp /usr/share/zoneinfo/Asia/Jakarta /etc/localtime \
    && echo "Asia/Jakarta" > /etc/timezone

ENV NODE_ENV=production

USER node

WORKDIR /apps/nestjs

COPY --chown=node:node --from=builder /apps/nestjs/node_modules ./node_modules
COPY --chown=node:node --from=builder /apps/nestjs/dist ./dist
COPY --chown=node:node --from=builder /apps/nestjs/package.json ./
COPY --chown=node:node --from=builder /apps/nestjs/tsconfig.json ./

EXPOSE 3000

CMD ["node", "dist/main.js"]
