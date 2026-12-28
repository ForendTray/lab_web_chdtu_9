import { openDb, hashPassword } from './db.js';

const DEMO_EMAIL = 'demo@chdtu.edu.ua';
const DEMO_PASSWORD = 'DemoPass12345!';

const LESSONS = [
  { title: 'Вища математика', day: 'mon', lesson_time: '08:30', room: 'Ауд. 101' },
  { title: 'Фізика', day: 'mon', lesson_time: '10:15', room: 'Ауд. 205' },
  { title: 'Англійська мова', day: 'tue', lesson_time: '09:00', room: 'Ауд. 310' },
  { title: 'Програмування', day: 'tue', lesson_time: '11:30', room: 'Комп\'ютерна клас 5' },
  { title: 'Бази даних', day: 'wed', lesson_time: '08:30', room: 'Ауд. 112' },
  { title: 'Теорія алгоритмів', day: 'wed', lesson_time: '13:00', room: 'Ауд. 214' },
  { title: "Основи WEB-програмування", day: 'thu', lesson_time: '10:15', room: 'Ауд. 308' },
  { title: 'Історія України', day: 'thu', lesson_time: '12:00', room: 'Ауд. 15' },
  { title: 'Основи кібербезпеки', day: 'fri', lesson_time: '09:00', room: 'Ауд. 222' },
  { title: 'Іноземна мова (німецька)', day: 'fri', lesson_time: '14:30', room: 'Ауд. 315' },
  { title: 'Практикум з програмування', day: 'sat', lesson_time: '09:00', room: 'Комп\'ютерна клас 3' },
  { title: 'Консультація з курсового проєкту', day: 'sat', lesson_time: '11:00', room: 'Каб. викладача' },
];

async function main() {
  const db = openDb('schedule.db');

  // Ідемпотентне створення демонстраційного користувача
  let user = db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_EMAIL);
  if (!user) {
    const { salt, hash } = hashPassword(DEMO_PASSWORD);
    const info = db.prepare('INSERT INTO users (email, salt, hash) VALUES (?, ?, ?)').run(DEMO_EMAIL, salt, hash);
    user = { id: info.lastInsertRowid };
    console.log(`Створено користувача: ${DEMO_EMAIL} (id=${user.id})`);
  } else {
    console.log(`Користувач уже існує: ${DEMO_EMAIL} (id=${user.id})`);
  }

  // Додавання занять, якщо їх ще немає у цього користувача
  const existingCount = db.prepare('SELECT COUNT(*) AS c FROM lessons WHERE owner_id = ?').get(user.id).c;
  if (existingCount === 0) {
    const insert = db.prepare('INSERT INTO lessons (owner_id, title, day, lesson_time, room) VALUES (?, ?, ?, ?, ?)');
    const tx = db.transaction(() => {
      for (const lesson of LESSONS) {
        insert.run(user.id, lesson.title, lesson.day, lesson.lesson_time, lesson.room);
      }
    });
    tx();
    console.log(`Додано ${LESSONS.length} занять для користувача ${DEMO_EMAIL}`);
  } else {
    console.log(`У користувача вже є ${existingCount} занять, пропускаємо seed`);
  }

  db.close();
  console.log('Завершено.');
}

main().catch(err => {
  console.error('Помилка seed:', err);
  process.exit(1);
});
