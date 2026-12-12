import { expect, test } from '@playwright/test';

test('create and persist a quiz, then present questions with answer keys', async ({ page }) => {
  await page.goto('/quizzes/new');

  await page.getByRole('textbox', { name: 'Quiz title' }).fill('The test kitchen');
  await page
    .getByRole('textbox', { name: 'A short introduction (optional)' })
    .fill('A taste of the unexpected.');

  await page
    .getByRole('textbox', { name: 'Question', exact: true })
    .nth(0)
    .fill('Which are fruits?');
  await page.getByRole('textbox', { name: 'Answer A' }).fill('Tomato');
  await page.getByRole('checkbox', { name: 'Correct' }).nth(0).check();
  await page.getByRole('button', { name: 'Add answer' }).click();
  await page.getByRole('textbox', { name: 'Answer B' }).fill('Potato');
  await page.getByRole('checkbox', { name: 'Correct' }).nth(1).check();
  await page.getByRole('textbox', { name: 'Fun fact (optional)' }).fill('Tomatoes are berries.');

  await page.getByRole('button', { name: 'Add question' }).click();
  await page
    .getByRole('textbox', { name: 'Question', exact: true })
    .nth(1)
    .fill('Which is a citrus fruit?');
  await page.getByRole('textbox', { name: 'Answer A' }).nth(1).fill('Lemon');
  await page.getByRole('checkbox', { name: 'Correct' }).nth(2).check();
  await page.getByRole('button', { name: 'Save quiz' }).click();

  const quizCard = page.locator('app-quiz-card').filter({ hasText: 'The test kitchen' });
  await expect(quizCard).toContainText('2 questions');
  await page.reload();
  await expect(page.locator('app-quiz-card').filter({ hasText: 'The test kitchen' })).toBeVisible();

  await page
    .locator('app-quiz-card')
    .filter({ hasText: 'The test kitchen' })
    .getByRole('link', { name: 'Present quiz' })
    .click();
  await expect(page.getByRole('heading', { name: 'Which are fruits?' })).toBeVisible();
  await expect(page.getByLabel('Correct answer')).toHaveCount(2);

  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByRole('heading', { name: 'Which is a citrus fruit?' })).toBeVisible();
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.getByRole('heading', { name: 'Which are fruits?' })).toBeVisible();
});

test('present a bundled quiz and navigate through its questions', async ({ page }) => {
  await page.goto('/quizzes');
  const quizCard = page.locator('app-quiz-card').filter({ hasText: 'A trip around the table' });
  await quizCard.getByRole('link', { name: 'Present quiz' }).click();

  await expect(
    page.getByRole('heading', { name: /early ancestor of the croissant/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByRole('heading', { name: /dried stigmas of a flower/i })).toBeVisible();
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(
    page.getByRole('heading', { name: /traditionally made with chickpeas/i }),
  ).toBeVisible();
  await expect(page.getByLabel('Correct answer')).toHaveCount(2);

  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.getByRole('heading', { name: /dried stigmas of a flower/i })).toBeVisible();
});

test('requires quiz details, question text, an answer, and a correct answer', async ({ page }) => {
  await page.goto('/quizzes/new');
  await page.getByRole('button', { name: 'Save quiz' }).click();

  await expect(page.getByText('Give your quiz a title.')).toBeVisible();
  await expect(page.getByText('Write a question before saving.')).toBeVisible();
  await expect(page.getByText('Add answer text.')).toBeVisible();
  await expect(page.getByText('Mark at least one answer as correct.')).toBeVisible();
});
