FROM node:22-alpine

WORKDIR /app

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source
COPY src ./src

# Drop privileges to non-root user 10000:10000
RUN addgroup -g 10000 -S careertally && \
    adduser -u 10000 -S -G careertally -H careertally && \
    chown -R 10000:10000 /app

USER 10000:10000

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8000

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8000/healthz || exit 1

CMD ["node", "src/index.mjs"]
