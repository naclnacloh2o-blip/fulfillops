FROM node:24.22.2-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends openssl procps \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
RUN npm ci

COPY . .
RUN npm run setup
