FROM node:22-bookworm-slim AS base
WORKDIR /opt/cinefy
FROM base AS controller
COPY control.mjs .
USER node
CMD ["node","control.mjs"]

FROM base AS recorder
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg fonts-liberation ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY capture.mjs monitor.mjs ./
ENV CHROME_BIN=/usr/bin/chromium
USER node
CMD ["node","monitor.mjs"]
