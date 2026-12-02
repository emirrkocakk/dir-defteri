# DIR Defteri — tek imaj: backend API + derlenmiş frontend (NFR-06, F4-02).
# Aynı imaj yerelde `docker compose up` ile, staging'de Render'da çalışır.

# 1) Frontend derlemesi
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY openapi.yaml /app/openapi.yaml
COPY frontend/ ./
RUN npm run build

# 2) Backend derlemesi
FROM node:22-alpine AS backend
ENV PUPPETEER_SKIP_DOWNLOAD=true
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# 3) Çalışma imajı
# Prisma CLI (migrasyon) geliştirme bağımlılığı olduğu için bağımlılıklar budanmaz.
FROM node:22-alpine
RUN apk add --no-cache chromium nss freetype harfbuzz ca-certificates ttf-freefont
ENV NODE_ENV=production \
    PORT=3000 \
    STATIC_DIR=/app/public \
    OPENAPI_PATH=/app/openapi.yaml \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser
WORKDIR /app/backend
COPY --from=backend /app/backend ./
COPY --from=frontend /app/frontend/dist /app/public
COPY openapi.yaml /app/openapi.yaml
RUN chown -R node:node /app
USER node
EXPOSE 3000
# Açılışta bekleyen migrasyonlar uygulanır, sonra sunucu başlar.
CMD ["sh", "-c", "npm run prisma:migrate && node dist/src/index.js"]
