const API_BASE = '/api';

let token = '';
let lessonsCache = [];

const els = {
  login: document.getElementById('login'),
  cabinet: document.getElementById('cabinet'),
  authForm: document.getElementById('authForm'),
  registerForm: document.getElementById('registerForm'),
  message: document.getElementById('message'),
  btnLogin: document.getElementById('btnLogin'),
  btnShowRegister: document.getElementById('btnShowRegister'),
  btnShowLogin: document.getElementById('btnShowLogin'),
  btnRegister: document.getElementById('btnRegister'),
  btnLogout: document.getElementById('btnLogout'),
  lessonForm: document.getElementById('lessonForm'),
  lessonId: document.getElementById('lessonId'),
  lessonTitle: document.getElementById('lessonTitle'),
  lessonDay: document.getElementById('lessonDay'),
  lessonTime: document.getElementById('lessonTime'),
  lessonRoom: document.getElementById('lessonRoom'),
  btnSaveLesson: document.getElementById('btnSaveLesson'),
  btnCancelLesson: document.getElementById('btnCancelLesson'),
  search: document.getElementById('search'),
  filter: document.getElementById('filter'),
  items: document.getElementById('items'),
  lessonCount: document.getElementById('lessonCount'),
};

const DAY_LABELS = {
  mon: 'Понеділок',
  tue: 'Вівторок',
  wed: 'Середа',
  thu: 'Четвер',
  fri: 'П\'ятниця',
  sat: 'Субота',
};

function showMessage(text, type = 'info') {
  const m = els.message;
  m.textContent = text;
  m.className = '';
  if (type === 'error') m.classList.add('error-msg');
  if (type === 'success') m.classList.add('success-msg');
}

async function api(path, method = 'GET', body = null) {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : null });
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const err = data && data.error ? data.error : `Помилка ${res.status}`;
    throw new Error(err);
  }
  return data;
}

async function loadLessons() {
  try {
    lessonsCache = await api('/api/lessons');
    renderLessons(lessonsCache);
    els.lessonCount.textContent = `${lessonsCache.length} занять`;
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

function renderLessons(lessons) {
  const query = els.search.value.trim().toLocaleLowerCase('uk');
  const dayFilter = els.filter.value;

  const filtered = lessons.filter(l => {
    const matchQuery = !query ||
      l.title.toLocaleLowerCase('uk').includes(query) ||
      l.room.toLocaleLowerCase('uk').includes(query);
    const matchDay = !dayFilter || l.day === dayFilter;
    return matchQuery && matchDay;
  });

  const dayOrder = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const groups = {};
  for (const day of dayOrder) {
    groups[day] = filtered.filter(l => l.day === day);
  }

  els.items.replaceChildren();
  let anyShown = false;

  for (const day of dayOrder) {
    const items = groups[day];
    if (items.length === 0) continue;
    anyShown = true;

    const group = document.createElement('div');
    group.className = 'day-group';

    const h2 = document.createElement('h2');
    h2.textContent = `${DAY_LABELS[day]} (${items.length})`;
    group.appendChild(h2);

    const ul = document.createElement('ul');
    for (const lesson of items.sort((a, b) => a.lesson_time.localeCompare(b.lesson_time))) {
      const li = document.createElement('li');

      const timeBadge = document.createElement('span');
      timeBadge.className = 'time-badge';
      timeBadge.textContent = lesson.lesson_time;

      const info = document.createElement('div');
      info.className = 'lesson-info';

      const title = document.createElement('span');
      title.className = 'lesson-title';
      title.textContent = lesson.title;
      info.appendChild(title);

      const room = document.createElement('span');
      room.className = 'lesson-room';
      room.textContent = lesson.room;
      info.appendChild(room);

      const actions = document.createElement('div');
      actions.className = 'lesson-actions';

      const btnEdit = document.createElement('button');
      btnEdit.textContent = 'Редагувати';
      btnEdit.type = 'button';
      btnEdit.addEventListener('click', () => openEdit(lesson));
      actions.appendChild(btnEdit);

      const btnDelete = document.createElement('button');
      btnDelete.textContent = 'Видалити';
      btnDelete.type = 'button';
      btnDelete.addEventListener('click', () => deleteLesson(lesson.id));
      actions.appendChild(btnDelete);

      li.appendChild(timeBadge);
      li.appendChild(info);
      li.appendChild(actions);
      ul.appendChild(li);
    }
    group.appendChild(ul);
    els.items.appendChild(group);
  }

  if (!anyShown) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'Занять за цим запитом не знайдено';
    els.items.appendChild(empty);
  }
}

async function handleLogin(e) {
  e.preventDefault();
  try {
    const email = els.authForm.elements.email.value;
    const password = els.authForm.elements.password.value;
    const data = await api('/api/auth/login', 'POST', { email, password });
    token = data.token;
    showMessage('Успішний вхід', 'success');
    els.authForm.reset();
    els.login.classList.add('hidden');
    els.cabinet.classList.remove('hidden');
    loadLessons();
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  try {
    const email = els.registerForm.elements.email.value;
    const password = els.registerForm.elements.password.value;
    await api('/api/auth/register', 'POST', { email, password });
    showMessage('Обліковий запис створено. Увійдіть.', 'success');
    els.registerForm.reset();
    els.registerForm.classList.add('hidden');
    els.authForm.classList.remove('hidden');
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

function handleLogout() {
  token = '';
  lessonsCache = [];
  els.lessonId.value = '';
  els.lessonForm.reset();
  els.lessonForm.classList.remove('visible', 'editing');
  els.cabinet.classList.add('hidden');
  els.login.classList.remove('hidden');
  showMessage('');
}

async function handleSaveLesson(e) {
  e.preventDefault();
  try {
    const title = els.lessonTitle.value;
    const day = els.lessonDay.value;
    const lesson_time = els.lessonTime.value;
    const room = els.lessonRoom.value;

    if (editingId) {
      await api(`/api/lessons/${editingId}`, 'PATCH', { title, day, lesson_time, room });
      showMessage('Заняття оновлено', 'success');
      editingId = null;
      els.lessonId.value = '';
      els.btnSaveLesson.textContent = 'Зберегти';
      els.lessonForm.classList.remove('editing');
    } else {
      await api('/api/lessons', 'POST', { title, day, lesson_time, room });
      showMessage('Заняття додано', 'success');
    }
    els.lessonForm.reset();
    els.lessonForm.classList.remove('visible');
    loadLessons();
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

function openEdit(lesson) {
  editingId = lesson.id;
  els.lessonId.value = lesson.id;
  els.lessonTitle.value = lesson.title;
  els.lessonDay.value = lesson.day;
  els.lessonTime.value = lesson.lesson_time;
  els.lessonRoom.value = lesson.room;
  els.btnSaveLesson.textContent = 'Оновити';
  els.lessonForm.classList.add('visible', 'editing');
  els.lessonTitle.focus();
}

els.btnCancelLesson.addEventListener('click', () => {
  editingId = null;
  els.lessonId.value = '';
  els.lessonForm.reset();
  els.lessonForm.classList.remove('visible', 'editing');
  showMessage('');
});

async function deleteLesson(id) {
  if (!confirm('Видалити це заняття?')) return;
  try {
    await api(`/api/lessons/${id}`, 'DELETE');
    showMessage('Заняття видалено', 'success');
    loadLessons();
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

els.search.addEventListener('input', () => renderLessons(lessonsCache));
els.filter.addEventListener('change', () => renderLessons(lessonsCache));

let editingId = null;

async function init() {
  els.authForm.addEventListener('submit', handleLogin);
  els.registerForm.addEventListener('submit', handleRegister);
  els.btnShowRegister.addEventListener('click', () => {
    els.authForm.classList.add('hidden');
    els.registerForm.classList.remove('hidden');
    showMessage('');
  });
  els.btnShowLogin.addEventListener('click', () => {
    els.registerForm.classList.add('hidden');
    els.authForm.classList.remove('hidden');
    showMessage('');
  });
  els.btnLogout.addEventListener('click', handleLogout);
  els.lessonForm.addEventListener('submit', handleSaveLesson);

  els.login.classList.remove('hidden');
  els.cabinet.classList.add('hidden');
}

init();
