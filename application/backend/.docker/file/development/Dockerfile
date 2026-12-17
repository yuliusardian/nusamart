FROM node:26-alpine

ENV WORKING_DIRECTORY=/apps/nest

RUN apk add --no-cache bash curl tzdata busybox-extras \
    && cp /usr/share/zoneinfo/Asia/Jakarta /etc/localtime \
    && echo "Asia/Jakarta" > /etc/timezone

WORKDIR ${WORKING_DIRECTORY}
RUN chown node:node ${WORKING_DIRECTORY}

USER node

COPY --chown=node:node package.json package-lock.json ./

RUN npm ci --force && npm cache clean --force

COPY --chown=node:node . .

EXPOSE 3000 9229

CMD ["npx", "nest", "start", "--debug", "0.0.0.0:9229", "--watch"]
