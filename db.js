import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Відкриває підключення до SQLite БД.
 * @param {string} path - Шлях до файлу БД (за замовчуванням 'schedule.db').
 * @returns {object} Екземпляр better-sqlite3.
 */
export function openDb(path = 'schedule.db') {
  const db = new Database(path);
  db.pragma('foreign_keys = ON');

  // Таблиця користувачів
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      hash TEXT NOT NULL
    )
  `);

  // Таблиця занять (сутність «Заняття» для Варіанту 4)
  db.exec(`
    CREATE TABLE IF NOT EXISTS lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 120),
      day TEXT NOT NULL CHECK(day IN ('mon','tue','wed','thu','fri','sat')),
      lesson_time TEXT NOT NULL CHECK(length(trim(lesson_time)) BETWEEN 4 AND 16),
      room TEXT NOT NULL CHECK(length(trim(room)) BETWEEN 1 AND 60),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Індекс для швидкого пошуку занять власника
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_lessons_owner ON lessons(owner_id)
  `);

  return db;
}

/**
 * Хешує пароль за допомогою scryptSync з унікальною сіллю.
 * @param {string} password - Пароль користувача.
 * @returns {{salt: string, hash: string}} Сіль та хеш у hex-кодуванні.
 */
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

/**
 * Перевіряє пароль користувача за допомогою timingSafeEqual.
 * @param {string} password - Пароль для перевірки.
 * @param {object} user - Об'єкт користувача з полями salt і hash.
 * @returns {boolean} true якщо пароль вірний.
 */
export function verifyPassword(password, user) {
  const hashBuffer = scryptSync(password, user.salt, 64);
  const storedHashBuffer = Buffer.from(user.hash, 'hex');
  if (hashBuffer.length !== storedHashBuffer.length) {
    return false;
  }
  return timingSafeEqual(hashBuffer, storedHashBuffer);
}
