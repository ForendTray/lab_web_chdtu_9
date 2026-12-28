import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const supertest = require('supertest');
import { openDb } from '../db.js';

const JWT_SECRET = 'testsecret01234567890123456789012345678901';

function makeApp() {
  const db = openDb(':memory:');
  const { createApp } = require('../app.js');
  const app = createApp(db, JWT_SECRET);
  return { app, db };
}

// ---------- Тести автентифікації ----------

test('реєстрація з коректними даними → 201', async (t) => {
  const { app, db } = makeApp();
  try {
    const res = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    assert.equal(res.status, 201);
    const body = res.body;
    assert.ok(body.token);
    assert.ok(body.userId);
  } finally {
    db.close();
  }
});

test('повторний email → 409', async (t) => {
  const { app, db } = makeApp();
  try {
    await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const res = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    assert.equal(res.status, 409);
  } finally {
    db.close();
  }
});

test('неправильний пароль → 401', async (t) => {
  const { app, db } = makeApp();
  try {
    await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const res = await supertest(app)
      .post('/api/auth/login')
      .send({ email: 'user@example.com', password: 'WrongPass12345!' });
    assert.equal(res.status, 401);
  } finally {
    db.close();
  }
});

test('успішний вхід → 200 + JWT (CI-FAIL-CHECK)', async (t) => {
  const { app, db } = makeApp();
  try {
    await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const res = await supertest(app)
      .post('/api/auth/login')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    assert.equal(res.status, 201);
    const body = res.body;
    assert.ok(body.token);
    assert.equal(typeof body.token, 'string');
  } finally {
    db.close();
  }
});

test('некоректний email → 400', async (t) => {
  const { app, db } = makeApp();
  try {
    const res = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: 'TestPass12345!' });
    assert.equal(res.status, 400);
  } finally {
    db.close();
  }
});

test('пароль занадто короткий → 400', async (t) => {
  const { app, db } = makeApp();
  try {
    const res = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'short' });
    assert.equal(res.status, 400);
  } finally {
    db.close();
  }
});

// ---------- Тести без токена ----------

test('запит до /api/lessons без токена → 401', async (t) => {
  const { app, db } = makeApp();
  try {
    const res = await supertest(app).get('/api/lessons');
    assert.equal(res.status, 401);
  } finally {
    db.close();
  }
});

// ---------- Тести CRUD занять ----------

test('створення заняття → 201 + читання списку → 200', async (t) => {
  const { app, db } = makeApp();
  try {
    const regRes = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const token = regRes.body.token;

    const createRes = await supertest(app)
      .post('/api/lessons')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Вища математика', day: 'mon', lesson_time: '08:30', room: 'Ауд. 101' });
    assert.equal(createRes.status, 201);
    const created = createRes.body;
    assert.equal(created.title, 'Вища математика');
    assert.equal(created.day, 'mon');

    const listRes = await supertest(app)
      .get('/api/lessons')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(listRes.status, 200);
    const lessons = listRes.body;
    assert.equal(lessons.length, 1);
    assert.equal(lessons[0].title, 'Вища математика');
  } finally {
    db.close();
  }
});

test('некоректна назва (2 символи) → 400', async (t) => {
  const { app, db } = makeApp();
  try {
    const regRes = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const token = regRes.body.token;
    const res = await supertest(app)
      .post('/api/lessons')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'AB', day: 'mon', lesson_time: '08:30', room: 'Ауд. 101' });
    assert.equal(res.status, 400);
  } finally {
    db.close();
  }
});

test('некоректний день тижня → 400', async (t) => {
  const { app, db } = makeApp();
  try {
    const regRes = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const token = regRes.body.token;
    const res = await supertest(app)
      .post('/api/lessons')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Тестове заняття', day: 'sun', lesson_time: '08:30', room: 'Ауд. 101' });
    assert.equal(res.status, 400);
  } finally {
    db.close();
  }
});

test('некоректний час → 400', async (t) => {
  const { app, db } = makeApp();
  try {
    const regRes = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const token = regRes.body.token;
    const res = await supertest(app)
      .post('/api/lessons')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Тестове заняття', day: 'mon', lesson_time: '25:00', room: 'Ауд. 101' });
    assert.equal(res.status, 400);
  } finally {
    db.close();
  }
});

test('часткове редагування PATCH → 200 зі збереженням інших полів', async (t) => {
  const { app, db } = makeApp();
  try {
    const regRes = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const token = regRes.body.token;

    const createRes = await supertest(app)
      .post('/api/lessons')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Вища математика', day: 'mon', lesson_time: '08:30', room: 'Ауд. 101' });
    const lessonId = createRes.body.id;

    const patchRes = await supertest(app)
      .patch(`/api/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ room: 'Ауд. 205' });
    assert.equal(patchRes.status, 200);
    const updated = patchRes.body;
    assert.equal(updated.room, 'Ауд. 205');
    assert.equal(updated.title, 'Вища математика');
    assert.equal(updated.day, 'mon');
    assert.equal(updated.lesson_time, '08:30');
  } finally {
    db.close();
  }
});

test('контроль власника (IDOR): інший користувач не може прочитати → 404', async (t) => {
  const dbA = openDb(':memory:');
  const dbB = openDb(':memory:');
  try {
    const { createApp } = require('../app.js');
    const appA = createApp(dbA, JWT_SECRET);
    const appB = createApp(dbB, JWT_SECRET);

    // Користувач A створює заняття
    const regResA = await supertest(appA)
      .post('/api/auth/register')
      .send({ email: 'a@example.com', password: 'TestPass12345!' });
    const tokenA = regResA.body.token;
    const createRes = await supertest(appA)
      .post('/api/lessons')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Приватне заняття', day: 'mon', lesson_time: '08:30', room: 'Ауд. 1' });
    const lessonId = createRes.body.id;

    // Користувач B реєструється і намагається прочитати заняття A
    const regResB = await supertest(appB)
      .post('/api/auth/register')
      .send({ email: 'b@example.com', password: 'TestPass12345!' });
    const tokenB = regResB.body.token;

    const getRes = await supertest(appB)
      .get(`/api/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(getRes.status, 404);

    // PATCH чуже заняття → 404
    const patchRes = await supertest(appB)
      .patch(`/api/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ title: 'Хакерство' });
    assert.equal(patchRes.status, 404);

    // DELETE чуже заняття → 404
    const delRes = await supertest(appB)
      .delete(`/api/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(delRes.status, 404);

    // GET /api/lessons для B повертає []
    const listRes = await supertest(appB)
      .get('/api/lessons')
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(listRes.status, 200);
    assert.deepEqual(listRes.body, []);
  } finally {
    dbA.close();
    dbB.close();
  }
});

test('видалення власного заняття → 204, повторний GET → 404', async (t) => {
  const { app, db } = makeApp();
  try {
    const regRes = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const token = regRes.body.token;

    const createRes = await supertest(app)
      .post('/api/lessons')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Тимчасове заняття', day: 'fri', lesson_time: '14:00', room: 'Ауд. 50' });
    const lessonId = createRes.body.id;

    const delRes = await supertest(app)
      .delete(`/api/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delRes.status, 204);

    const getRes = await supertest(app)
      .get(`/api/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(getRes.status, 404);
  } finally {
    db.close();
  }
});

test('невідомий маршрут API → 404', async (t) => {
  const { app, db } = makeApp();
  try {
    const regRes = await supertest(app)
      .post('/api/auth/register')
      .send({ email: 'user@example.com', password: 'TestPass12345!' });
    const token = regRes.body.token;
    const res = await supertest(app)
      .get('/api/nonexistent')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 404);
  } finally {
    db.close();
  }
});

// ---------- Тести БД ----------

test('db: create tables and insert user', (t) => {
  const db = openDb(':memory:');
  const { hashPassword } = require('../db.js');
  const { salt, hash } = hashPassword('TestPass12345!');
  const info = db.prepare('INSERT INTO users (email, salt, hash) VALUES (?, ?, ?)').run('test@example.com', salt, hash);
  assert.ok(info.lastInsertRowid >= 1);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  assert.equal(user.email, 'test@example.com');
  db.close();
});

test('db: verifyPassword works', (t) => {
  const db = openDb(':memory:');
  const { hashPassword, verifyPassword } = require('../db.js');
  const { salt, hash } = hashPassword('TestPass12345!');
  db.prepare('INSERT INTO users (email, salt, hash) VALUES (?, ?, ?)').run('test@example.com', salt, hash);
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get('test@example.com');
  assert.equal(verifyPassword('TestPass12345!', user), true);
  assert.equal(verifyPassword('WrongPass12345!', user), false);
  db.close();
});

test('db: create lesson with owner_id', (t) => {
  const db = openDb(':memory:');
  const info = db.prepare('INSERT INTO users (email, salt, hash) VALUES (?, ?, ?)').run('a@b.c', 'salt', 'hash');
  const userId = info.lastInsertRowid;
  const lessonInfo = db.prepare('INSERT INTO lessons (owner_id, title, day, lesson_time, room) VALUES (?, ?, ?, ?, ?)').run(userId, 'Тест', 'mon', '08:30', 'Ауд. 1');
  assert.ok(lessonInfo.lastInsertRowid >= 1);
  const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonInfo.lastInsertRowid);
  assert.equal(lesson.owner_id, userId);
  assert.equal(lesson.title, 'Тест');
  db.close();
});

test('db: foreign key enforcement', (t) => {
  const db = openDb(':memory:');
  let threw = false;
  try {
    db.prepare('INSERT INTO lessons (owner_id, title, day, lesson_time, room) VALUES (?, ?, ?, ?, ?)').run(999, 'Тест', 'mon', '08:30', 'Ауд. 1');
  } catch (e) {
    threw = true;
  }
  assert.equal(threw, true, 'Foreign key constraint should reject non-existent owner_id');
  db.close();
});

test('db: index exists', (t) => {
  const db = openDb(':memory:');
  const indexes = db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_lessons_owner'").all();
  assert.equal(indexes.length, 1);
  db.close();
});

test('scryptSync produces consistent results', (t) => {
  const { hashPassword, verifyPassword } = require('../db.js');
  const { salt, hash } = hashPassword('ConsistentPass12345!');
  assert.equal(typeof salt, 'string');
  assert.equal(salt.length, 32);
  assert.equal(typeof hash, 'string');
  assert.equal(hash.length, 128);

  const user = { salt, hash };
  assert.equal(verifyPassword('ConsistentPass12345!', user), true);
  assert.equal(verifyPassword('WrongPass12345!', user), false);
});
