const { test, expect } = require('@playwright/test');

async function gotoCleanBoard(page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

async function openAddDialog(page) {
  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();
}

async function fillCardForm(page, { title, description, priority } = {}) {
  if (title !== undefined) {
    await page.getByTestId('card-title-input').fill(title);
  }
  if (description !== undefined) {
    await page.getByTestId('card-description-input').fill(description);
  }
  if (priority !== undefined) {
    await page.getByTestId('card-priority-input').selectOption(priority);
  }
}

async function createCard(page, { title, description = '', priority = 'medium' }) {
  await openAddDialog(page);
  await fillCardForm(page, { title, description, priority });
  await page.getByTestId('save-btn').click();
  await expect(page.getByTestId('card-dialog')).not.toBeVisible();
}

function cardIn(page, column) {
  return page.getByTestId(`cards-${column}`).getByTestId('card');
}

// Это тесты 

test.describe('Канбан-доска', () => {

  test('Тест 1. Страница отображает три колонки', async ({ page }) => {
    await gotoCleanBoard(page);

    await expect(page.getByRole('heading', { name: 'Канбан-доска' })).toBeVisible();
    await expect(page.getByTestId('column-todo')).toBeVisible();
    await expect(page.getByTestId('column-in-progress')).toBeVisible();
    await expect(page.getByTestId('column-done')).toBeVisible();
  });

  test('Тест 2. Пустая доска: счётчики 0, пустые состояния видны', async ({ page }) => {
    await gotoCleanBoard(page);

    await expect(page.getByTestId('empty-todo')).toBeVisible();
    await expect(page.getByTestId('empty-in-progress')).toBeVisible();
    await expect(page.getByTestId('empty-done')).toBeVisible();

    await expect(page.getByTestId('count-todo')).toHaveText('0');
    await expect(page.getByTestId('count-in-progress')).toHaveText('0');
    await expect(page.getByTestId('count-done')).toHaveText('0');

    await expect(page.getByTestId('card')).toHaveCount(0);
  });

  test('Тест 3. Создание карточки с заголовком, описанием и приоритетом', async ({ page }) => {
    await gotoCleanBoard(page);

    await openAddDialog(page);
    await fillCardForm(page, {
      title: 'Написать тесты',
      description: 'E2E',
      priority: 'high',
    });
    await page.getByTestId('save-btn').click();

    await expect(page.getByTestId('card-dialog')).not.toBeVisible();

    const todoCard = cardIn(page, 'todo');
    await expect(todoCard).toHaveCount(1);

    await expect(todoCard.getByTestId('card-title')).toHaveText('Написать тесты');
    await expect(todoCard.getByTestId('card-description')).toHaveText('E2E');
    await expect(todoCard.getByTestId('card-priority')).toHaveText('Высокий');

    await expect(page.getByTestId('count-todo')).toHaveText('1');
    await expect(page.getByTestId('count-in-progress')).toHaveText('0');
    await expect(page.getByTestId('count-done')).toHaveText('0');
  });

  test('Тест 4. Валидация: пустой заголовок не создаёт карточку', async ({ page }) => {
    await gotoCleanBoard(page);

    await openAddDialog(page);
    await fillCardForm(page, { title: '   ', description: 'Описание без заголовка' });
    await page.getByTestId('save-btn').click();

    await expect(page.getByTestId('card-error')).toBeVisible();
    await expect(page.getByTestId('card-error')).toContainText('Заголовок обязателен');

    await expect(page.getByTestId('card')).toHaveCount(0);
    await expect(page.getByTestId('card-dialog')).toBeVisible();
  });

  test('Тест 5. Отмена не создаёт карточку', async ({ page }) => {
    await gotoCleanBoard(page);

    await openAddDialog(page);
    await fillCardForm(page, { title: 'Черновик' });
    await page.getByTestId('cancel-btn').click();

    await expect(page.getByTestId('card-dialog')).not.toBeVisible();
    await expect(page.getByTestId('card')).toHaveCount(0);

    await openAddDialog(page);
    await expect(page.getByTestId('card-title-input')).toHaveValue('');
  });

  test('Тест 6. Редактирование карточки', async ({ page }) => {
    await gotoCleanBoard(page);

    await createCard(page, { title: 'Старый заголовок', priority: 'low' });

    const card = cardIn(page, 'todo');
    await expect(card).toHaveCount(1);
    await card.getByTestId('edit-card').click();

    await expect(page.getByTestId('card-dialog')).toBeVisible();
    await expect(page.getByTestId('card-title-input')).toHaveValue('Старый заголовок');

    await page.getByTestId('card-title-input').fill('Новый заголовок');
    await page.getByTestId('card-priority-input').selectOption('high');
    await page.getByTestId('save-btn').click();

    await expect(page.getByTestId('card-dialog')).not.toBeVisible();

    await expect(card).toHaveCount(1);
    await expect(card.getByTestId('card-title')).toHaveText('Новый заголовок');
    await expect(card.getByTestId('card-priority')).toHaveText('Высокий');
  });

  test('Тест 7. Удаление карточки', async ({ page }) => {
    await gotoCleanBoard(page);

    await createCard(page, { title: 'Первая' });
    await createCard(page, { title: 'Вторая' });

    const todoCards = cardIn(page, 'todo');
    await expect(todoCards).toHaveCount(2);

    const firstCard = todoCards.filter({ hasText: 'Первая' });
    await firstCard.getByTestId('delete-card').click();

    await expect(cardIn(page, 'todo')).toHaveCount(1);
    await expect(cardIn(page, 'todo').getByTestId('card-title')).toHaveText('Вторая');
    await expect(page.getByTestId('count-todo')).toHaveText('1');
  });

  test('Тест 8. Кнопка "Очистить всё"', async ({ page }) => {
    await gotoCleanBoard(page);

    await createCard(page, { title: 'Первая' });
    await createCard(page, { title: 'Вторая' });

    const firstCard = cardIn(page, 'todo').filter({ hasText: 'Первая' });
    await firstCard.getByTestId('move-next').click();

    await expect(cardIn(page, 'in-progress')).toHaveCount(1);
    await expect(cardIn(page, 'todo')).toHaveCount(1);

    await page.getByTestId('clear-all').click();

    await expect(page.getByTestId('card')).toHaveCount(0);
    await expect(page.getByTestId('count-todo')).toHaveText('0');
    await expect(page.getByTestId('count-in-progress')).toHaveText('0');
    await expect(page.getByTestId('count-done')).toHaveText('0');

    await expect(page.getByTestId('empty-todo')).toBeVisible();
    await expect(page.getByTestId('empty-in-progress')).toBeVisible();
    await expect(page.getByTestId('empty-done')).toBeVisible();
  });

  test('Тест 9. Кнопка "→" двигает карточку вперёд', async ({ page }) => {
    await gotoCleanBoard(page);

    await createCard(page, { title: 'Задача' });

    const card = cardIn(page, 'todo');
    await expect(card).toHaveCount(1);
    await card.getByTestId('move-next').click();

    await expect(cardIn(page, 'todo')).toHaveCount(0);
    await expect(cardIn(page, 'in-progress')).toHaveCount(1);

    await expect(page.getByTestId('count-todo')).toHaveText('0');
    await expect(page.getByTestId('count-in-progress')).toHaveText('1');
    await expect(page.getByTestId('count-done')).toHaveText('0');
  });

  test('Тест 10. Кнопка "←" двигает карточку назад', async ({ page }) => {
    await gotoCleanBoard(page);

    await createCard(page, { title: 'Задача' });

    await cardIn(page, 'todo').getByTestId('move-next').click();
    await cardIn(page, 'in-progress').getByTestId('move-next').click();

    await expect(cardIn(page, 'done')).toHaveCount(1);

    await cardIn(page, 'done').getByTestId('move-prev').click();

    await expect(cardIn(page, 'in-progress')).toHaveCount(1);
    await expect(page.getByTestId('count-in-progress')).toHaveText('1');
    await expect(page.getByTestId('count-done')).toHaveText('0');
  });

  test('Тест 11. На границах колонок кнопки перемещения скрыты', async ({ page }) => {
    await gotoCleanBoard(page);

    await createCard(page, { title: 'Задача' });

    const todoCard = cardIn(page, 'todo');
    await expect(todoCard.getByTestId('move-prev')).toHaveCount(0);
    await expect(todoCard.getByTestId('move-next')).toHaveCount(1);

    await todoCard.getByTestId('move-next').click();
    await cardIn(page, 'in-progress').getByTestId('move-next').click();

    const doneCard = cardIn(page, 'done');
    await expect(doneCard.getByTestId('move-next')).toHaveCount(0);
    await expect(doneCard.getByTestId('move-prev')).toHaveCount(1);

    await doneCard.getByTestId('move-prev').click();
    const inProgressCard = cardIn(page, 'in-progress');
    await expect(inProgressCard.getByTestId('move-prev')).toHaveCount(1);
    await expect(inProgressCard.getByTestId('move-next')).toHaveCount(1);
  });

  test('Тест 12. Поиск по заголовку и описанию', async ({ page }) => {
    await gotoCleanBoard(page);

    await createCard(page, { title: 'Купить хлеб', description: 'Продукты' });
    await createCard(page, { title: 'Написать отчёт', description: 'Для работы' });
    await createCard(page, { title: 'Позвонить маме', description: '' });

    const search = page.getByTestId('search');

    await search.fill('хлеб');
    await expect(page.getByTestId('card')).toHaveCount(1);
    await expect(page.getByTestId('card').getByTestId('card-title')).toHaveText('Купить хлеб');

    await search.fill('');
    await search.fill('работы');
    await expect(page.getByTestId('card')).toHaveCount(1);
    await expect(page.getByTestId('card').getByTestId('card-title')).toHaveText('Написать отчёт');

    await search.fill('');
    await expect(page.getByTestId('card')).toHaveCount(3);
  });

  test('Тест 13. Фильтр по приоритету', async ({ page }) => {
    await gotoCleanBoard(page);

    await createCard(page, { title: 'Высокая', priority: 'high' });
    await createCard(page, { title: 'Средняя', priority: 'medium' });
    await createCard(page, { title: 'Низкая', priority: 'low' });

    const filter = page.getByTestId('filter-priority');

    await filter.selectOption('high');
    await expect(cardIn(page, 'todo')).toHaveCount(1);
    await expect(cardIn(page, 'todo').getByTestId('card-priority')).toHaveText('Высокий');

    await filter.selectOption('');
    await expect(page.getByTestId('card')).toHaveCount(3);
  });

});  