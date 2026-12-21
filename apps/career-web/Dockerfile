FROM node:22-alpine AS builder

WORKDIR /build

COPY package*.json ./
RUN npm ci && npm cache clean --force

COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine-slim

COPY --chown=101:101 nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --chown=101:101 docker-entrypoint.d/40-runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh
COPY --from=builder --chown=101:101 /build/dist /usr/share/nginx/html

USER root
RUN chmod +x /docker-entrypoint.d/40-runtime-config.sh && \
    chown -R 101:101 /etc/nginx/conf.d /etc/nginx/templates /tmp

USER 101:101

ENV API_UPSTREAM=http://career-api:8000 \
    API_BASE_URL= \
    APP_TITLE="Career Tally — Obsidian Telemetry" \
    FEATURE_FLAGS_JSON="{}"

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/nginx-healthz || exit 1
