import { test, expect } from '@playwright/test';

test('вхід → створення заняття → редагування → фільтр за днем → пошук → вихід', async ({ page }) => {
  // Перехід на сторінку входу
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Розклад занять');
  await expect(page.locator('#login')).toBeVisible();

  // Реєстрація нового користувача
  await page.click('#btnShowRegister');
  await page.fill('#regEmail', 'e2e@chdtu.edu.ua');
  await page.fill('#regPassword', 'E2ETestPass12345!');
  await page.click('#btnRegister');

  // Повинно повернути на екран входу з повідомленням
  await expect(page.locator('#login')).toBeVisible();

  // Вхід
  await page.fill('#loginEmail', 'e2e@chdtu.edu.ua');
  await page.fill('#loginPassword', 'E2ETestPass12345!');
  await page.click('#btnLogin');

  // Перехід у кабінет
  await expect(page.locator('#cabinet')).toBeVisible();
  await expect(page.locator('#items')).toBeVisible();

  // Додавання заняття
  await page.fill('#lessonTitle', 'Тестове заняття E2E');
  await page.selectOption('#lessonDay', 'wed');
  await page.fill('#lessonTime', '12:00');
  await page.fill('#lessonRoom', 'Ауд. E2E');
  await page.click('#btnSaveLesson');

  // Перевірка що заняття додано
  await expect(page.locator('#items')).toContainText('Тестове заняття E2E');

  // Редагування заняття
  await page.click('button:has-text("Редагувати")');
  await expect(page.locator('#lessonForm')).toHaveClass(/editing/);
  await page.fill('#lessonTitle', 'Оновлене заняття E2E');
  await page.click('#btnSaveLesson');
  await expect(page.locator('#items')).toContainText('Оновлене заняття E2E');

  // Фільтр за днем (Середа)
  await page.selectOption('#filter', 'wed');
  await expect(page.locator('#items')).toContainText('Середа');
  await expect(page.locator('#items')).toContainText('Оновлене заняття E2E');

  // Пошук
  await page.fill('#search', 'Оновлене');
  await expect(page.locator('#items')).toContainText('Оновлене заняття E2E');

  // Пошук що нічого не знаходить
  await page.fill('#search', 'НеіснуючийПредметXYZ');
  await expect(page.locator('.empty-state')).toBeVisible();

  // Вихід
  await page.click('#btnLogout');
  await expect(page.locator('#login')).toBeVisible();
});
