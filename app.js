import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { hashPassword, verifyPassword } from './db.js';
import { issueToken, auth as authMiddleware } from './auth.js';

/**
 * Створює Express додаток із маршрутами REST API.
 * @param {import('better-sqlite3').Database.Database} db - Екземпляр БД.
 * @param {string} secret - Секретний ключ JWT.
 * @param {object} opts - Додаткові опції.
 * @param {number} [opts.authRateLimit] - Ліміт запитів на хвилину для маршрутів auth.
 * @returns {import('express').Application} Екземпляр Express додатка.
 */
export function createApp(db, secret, opts = {}) {
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET має містити принаймні 32 символи');
  }

  const app = express();

  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));
  app.use(express.static('public'));

  // Ліміт запитів для маршрутів автентифікації
  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: opts.authRateLimit ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Забагато спроб. Спробуйте пізніше.' }
  });

  // ---------- АВТЕНТИФІКАЦІЯ ----------

  app.post('/api/auth/register', authLimiter, (req, res) => {
    try {
      const { email, password } = req.body;

      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ error: 'Потрібно вказати email і пароль' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({ error: 'Некоректний формат email' });
      }

      if (!password || password.length < 12 || password.length > 128) {
        return res.status(400).json({ error: 'Пароль має містити від 12 до 128 символів' });
      }

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
      if (existing) {
        return res.status(409).json({ error: 'Користувач з таким email вже існує' });
      }

      const { salt, hash } = hashPassword(password);
      const info = db.prepare('INSERT INTO users (email, salt, hash) VALUES (?, ?, ?)').run(normalizedEmail, salt, hash);

      const token = issueToken(info.lastInsertRowid, secret);
      return res.status(201).json({ token, userId: info.lastInsertRowid });
    } catch (err) {
      return res.status(500).json({ error: 'Помилка сервера' });
    }
  });

  app.post('/api/auth/login', authLimiter, (req, res) => {
    try {
      const { email, password } = req.body;

      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ error: 'Потрібно вказати email і пароль' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
      if (!user) {
        return res.status(401).json({ error: 'Невірний email або пароль' });
      }

      if (!verifyPassword(password, user)) {
        return res.status(401).json({ error: 'Невірний email або пароль' });
      }

      const token = issueToken(user.id, secret);
      return res.status(200).json({ token });
    } catch (err) {
      return res.status(500).json({ error: 'Помилка сервера' });
    }
  });

  // ---------- ЗАХИЩЕНІ МАРШРУТИ ЗАНЯТЬ ----------

  app.use('/api/lessons', authMiddleware(secret));

  // Отримати всі заняття поточного користувача
  app.get('/api/lessons', (req, res) => {
    const rows = db.prepare('SELECT * FROM lessons WHERE owner_id = ? ORDER BY day, lesson_time').all(req.userId);
    return res.status(200).json(rows);
  });

  // Отримати одне заняття за ID
  app.get('/api/lessons/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM lessons WHERE id = ? AND owner_id = ?').get(req.params.id, req.userId);
    if (!row) {
      return res.status(404).json({ error: 'Заняття не знайдено' });
    }
    return res.status(200).json(row);
  });

  // Створи нове заняття
  app.post('/api/lessons', (req, res) => {
    try {
      const { title, day, lesson_time, room } = req.body;

      if (typeof title !== 'string' || typeof day !== 'string' || typeof lesson_time !== 'string' || typeof room !== 'string') {
        return res.status(400).json({ error: 'Усі поля є обов\'язковими' });
      }

      const trimmedTitle = title.trim();
      if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
        return res.status(400).json({ error: 'Назва заняття має містити від 3 до 120 символів' });
      }

      const validDays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
      if (!validDays.includes(day)) {
        return res.status(400).json({ error: 'Некоректний день тижня' });
      }

      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(lesson_time.trim())) {
        return res.status(400).json({ error: 'Час заняття має бути у форматі HH:MM (00:00–23:59)' });
      }

      const trimmedRoom = room.trim();
      if (trimmedRoom.length < 1 || trimmedRoom.length > 60) {
        return res.status(400).json({ error: 'Аудиторія має містити від 1 до 60 символів' });
      }

      const info = db.prepare(
        'INSERT INTO lessons (owner_id, title, day, lesson_time, room) VALUES (?, ?, ?, ?, ?)'
      ).run(req.userId, trimmedTitle, day, lesson_time.trim(), trimmedRoom);

      const created = db.prepare('SELECT * FROM lessons WHERE id = ?').get(info.lastInsertRowid);
      return res.status(201).json(created);
    } catch (err) {
      return res.status(500).json({ error: 'Помилка сервера' });
    }
  });

  // Часткове оновлення заняття
  app.patch('/api/lessons/:id', (req, res) => {
    try {
      const existing = db.prepare('SELECT * FROM lessons WHERE id = ? AND owner_id = ?').get(req.params.id, req.userId);
      if (!existing) {
        return res.status(404).json({ error: 'Заняття не знайдено' });
      }

      const updates = {};
      const params = [];

      if (req.body.title !== undefined) {
        if (typeof req.body.title !== 'string') {
          return res.status(400).json({ error: 'Назва має бути рядком' });
        }
        const t = req.body.title.trim();
        if (t.length < 3 || t.length > 120) {
          return res.status(400).json({ error: 'Назва заняття має містити від 3 до 120 символів' });
        }
        updates.title = t;
      }

      if (req.body.day !== undefined) {
        if (typeof req.body.day !== 'string') {
          return res.status(400).json({ error: 'День має бути рядком' });
        }
        const validDays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
        if (!validDays.includes(req.body.day)) {
          return res.status(400).json({ error: 'Некоректний день тижня' });
        }
        updates.day = req.body.day;
      }

      if (req.body.lesson_time !== undefined) {
        if (typeof req.body.lesson_time !== 'string') {
          return res.status(400).json({ error: 'Час має бути рядком' });
        }
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(req.body.lesson_time.trim())) {
          return res.status(400).json({ error: 'Час заняття має бути у форматі HH:MM (00:00–23:59)' });
        }
        updates.lesson_time = req.body.lesson_time.trim();
      }

      if (req.body.room !== undefined) {
        if (typeof req.body.room !== 'string') {
          return res.status(400).json({ error: 'Аудиторія має бути рядком' });
        }
        const r = req.body.room.trim();
        if (r.length < 1 || r.length > 60) {
          return res.status(400).json({ error: 'Аудиторія має містити від 1 до 60 символів' });
        }
        updates.room = r;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(200).json(existing);
      }

      const setClause = Object.keys(updates).map(() => '?').join(', ');
      const values = Object.values(updates);
      values.push(req.params.id, req.userId);

      const setParts = Object.keys(updates).map((key, i) => `${key} = ?`).join(', ');
      db.prepare(`UPDATE lessons SET ${setParts} WHERE id = ? AND owner_id = ?`).run(values);
      const updated = db.prepare('SELECT * FROM lessons WHERE id = ? AND owner_id = ?').get(req.params.id, req.userId);
      return res.status(200).json(updated);
    } catch (err) {
      return res.status(500).json({ error: 'Помилка сервера' });
    }
  });

  // Видалити заняття
  app.delete('/api/lessons/:id', (req, res) => {
    const info = db.prepare('DELETE FROM lessons WHERE id = ? AND owner_id = ?').run(req.params.id, req.userId);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Заняття не знайдено' });
    }
    return res.status(204).end();
  });

  // ---------- ОБРОБКА ПОМИЛОК ----------

  // Невідомі маршрути API
  app.use('/api', (req, res) => {
    return res.status(404).json({ error: 'Маршрут не знайдено' });
  });

  // Глобальний обробник помилок
  app.use((err, req, res, next) => {
    if (err.type === 'entity.too large') {
      return res.status(413).json({ error: 'Некоректний запит' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Помилка сервера' });
  });

  return app;
}
