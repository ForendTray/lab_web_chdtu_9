# Каталог навчального проєкту «Розклад занять» (Варіант 4)

## Опис

Статичний_full-stack вебзастосунок «Розклад занять» на базі Node.js (ES modules) + Express + SQLite (better-sqlite3) + Vanilla JS/HTML/CSS.

Функціонал:
- Реєстрація, вхід, вихід (scrypt + сіль + timingSafeEqual, JWT HS256)
- Повний CRUD занять (створити, прочитати, оновити, видалити)
- Серверний контроль доступу за власником (owner_id)
- Пошук за назвою/аудиторією
- Фільтр за днем тижня (Варіант 4)
- Адаптивний інтерфейс

## Стек

- Node.js 22 LTS, Express
- SQLite (better-sqlite3)
- Vanilla JS / HTML5 / CSS3
- Vitest/Supertest для інтеграційних тестів
- Playwright для E2E-тестування
- Docker (multi-stage, іменований том для БД)

## Вимоги

- Node.js 22 LTS або сумісна новіша LTS-версія
- npm
- Git

## Встановлення та запуск

```bash
# 1. Клонувати репозиторій
git clone https://github.com/ForendTray/lab_web_chdtu_9.git
cd lab_web_chdtu_9

# 2. Встановити залежності
npm ci

# 3. Налаштувати .env (скопіювати з .env.example та згенерувати JWT_SECRET)
cp .env.example .env
# Відредагувати .env, вставивши випадковий секрет:
# node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

# 4. Наповнити базу даних демонстраційними даними
npm run seed

# 5. Запустити сервер
npm start

# 6. Відкрити http://localhost:3000 у браузері
```

## Тестування

```bash
# Запустити всі інтеграційні тести
npm test

# Запустити E2E-тести (потрібен запущений сервер)
npm run test:e2e
```

## Docker

```bash
# Побудова образу
docker build -t schedule-app:1.0 .

# Запуск з іменованим томом для БД
docker run --rm -d --name schedule \
  --env-file .env \
  -e DB_PATH=/data/schedule.db \
  -v schedule-data:/data \
  -p 127.0.0.1:3000:3000 \
  schedule-app:1.0
```

## Структура проєкту

```
schedule-app/
  .github/workflows/ci.yml
  public/index.html
  public/style.css
  public/app.js
  test/api.test.js
  e2e/schedule.spec.js
  db.js
  auth.js
  app.js
  server.js
  seed.js
  Dockerfile
  .dockerignore
  .env.example
  .gitignore
  package.json
  package-lock.json
  README.md
```

## Джерела

- Express: https://expressjs.com/
- SQLite: https://www.sqlite.org/docs.html
- MDN Fetch API: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API
- OWASP API Security: https://owasp.org/API-Security/
- Node.js Test Runner: https://nodejs.org/api/test.html
- GitHub Actions: https://docs.github.com/en/actions
- Docker: https://docs.docker.com/
