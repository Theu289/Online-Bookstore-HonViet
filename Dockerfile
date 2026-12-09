# ---- Giai đoạn 1: build frontend ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Giai đoạn 2: chạy production ----
FROM node:24-alpine
WORKDIR /app
RUN apk add --no-cache sqlite

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3001 \
    DATABASE_PATH=/data/bookstore.sqlite \
    UPLOAD_PATH=/data/uploads

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist
COPY server ./server
COPY data ./data
COPY public ./public

# /data là volume bền vững: chứa SQLite và ảnh tải lên
RUN mkdir -p /data/uploads
VOLUME ["/data"]

EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/api/health || exit 1

CMD ["node", "server/index.js"]
