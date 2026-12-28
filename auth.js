import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { sign, verify } = require('jsonwebtoken');

/**
 * Створює JWT-токен HS256 з терміном дії 30 хвилин.
 * @param {number} id - Ідентифікатор користувача.
 * @param {string} secret - Секретний ключ для підпису токена.
 * @returns {string} JWT-токен.
 */
export function issueToken(id, secret) {
  return sign({ sub: String(id) }, secret, { algorithm: 'HS256', expiresIn: '30m' });
}

/**
 * Middleware автентифікації. Перевіряє JWT-токен у заголовку Authorization: Bearer ...
 * @param {string} secret - Секретний ключ для верифікації токена.
 * @returns {import('express').RequestHandler} Express middleware.
 */
export function auth(secret) {
  return function authenticate(req, res, next) {
    const header = req.headers['authorization'];
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Необхідна автентифікація' });
    }
    const token = header.slice(7);
    try {
      const payload = verify(token, secret, { algorithms: ['HS256'] });
      const userId = Number(payload.sub);
      if (!Number.isSafeInteger(userId) || userId < 1) {
        return res.status(401).json({ error: 'Некоректний токен' });
      }
      req.userId = userId;
      next();
    } catch (err) {
      return res.status(401).json({ error: 'Некоректний або прострочений токен' });
    }
  };
}
