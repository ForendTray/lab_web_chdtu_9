import 'dotenv/config';
import { openDb } from './db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || 'schedule.db';
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('Помилка: JWT_SECRET має бути задано у .env та містити принаймні 32 символи');
  process.exit(1);
}

const db = openDb(DB_PATH);
const app = createApp(db, JWT_SECRET);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Сервер запущено на http://localhost:${PORT}`);
  console.log(`База даних: ${DB_PATH}`);
});
