FROM node:22-bookworm-slim

WORKDIR /app

# Встановлюємо інструменти для збирання нативних модулів (better-sqlite3)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev

COPY db.js auth.js app.js server.js seed.js ./
COPY public ./public

# Створюємо директорію для бази даних та надаємо права користувачу node
RUN mkdir -p /data && chown node:node /data

USER node

ENV DB_PATH=/data/schedule.db
EXPOSE 3000

CMD ["node", "server.js"]
