import { expect, test } from '@playwright/test';
import { EN } from '../src/app/i18n/en';
import { RO } from '../src/app/i18n/ro';

async function answerOf(clue: ReturnType<Page['locator']>): Promise<string> {
  const answer = await clue.getAttribute('data-answer');
  if (!answer) {
    throw new Error('A clue block is missing its answer attribute.');
  }
  return answer;
}

test.describe('crosswords', () => {
  test.describe.configure({ timeout: 120_000 });

  test('starts a Romanian easy puzzle from the menu', async ({ page }) => {
    await page.goto('/crosswords');
    await expect(page.getByRole('heading', { name: EN['crosswords.menu.title'] })).toBeVisible();

    const toggle = page.locator('[data-language-toggle]');
    await expect(toggle).toHaveText('EN');
    await toggle.click();
    await expect(toggle).toHaveText('RO');
    await expect(page.getByRole('heading', { name: RO['crosswords.menu.title'] })).toBeVisible();
    await expect(page.locator('.language-note')).toContainText('Română');

    await page.locator('.level-card').first().click();
    await page.locator('.start-button').click();

    await expect(page).toHaveURL(/\/crosswords\/play\?level=easy/);
    const board = page.locator('.crossword-board');
    await expect(board).toHaveAttribute('data-lang', 'ro');
    await expect(board).toHaveAttribute('data-size', '9');
    await expect(page.locator('.board-cell')).toHaveCount(81);
    await expect(page.locator('.clue-block')).not.toHaveCount(0);
    const cellBox = await page.locator('.letter-cell').first().boundingBox();
    const clueBox = await page.locator('.clue-block').first().boundingBox();
    expect(cellBox).not.toBeNull();
    expect(clueBox).not.toBeNull();
    expect(Math.abs((clueBox?.width ?? 0) - (cellBox?.width ?? 0))).toBeLessThan(3);
    expect(Math.abs((clueBox?.height ?? 0) - (cellBox?.height ?? 0))).toBeLessThan(3);
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(page.locator('.game-controls button').first()).toContainText('3');
  });

  test('typing a word from the keyboard and checking answers marks it green', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=7');

    const clue = page.locator('.clue-block').first();
    const answer = await answerOf(clue);
    await clue.click();
    await expect(clue).toHaveClass(/active/);
    await expect(page.locator('.clue-bar-text')).not.toHaveText(/Tap a clue/);

    await page.keyboard.type(answer.toLowerCase());

    // Nothing is marked until the player submits the grid.
    await expect(clue).not.toHaveClass(/solved/);
    await expect(clue).not.toHaveClass(/wrong/);

    await page.getByRole('button', { name: 'Check answers' }).click();
    await expect(clue).toHaveClass(/solved/);
    await expect(page.locator('.clue-block.active .clue-text')).toBeVisible();
  });

  test('check answers flags a wrong word red and clears on the next edit', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=7');

    const clue = page.locator('.clue-block').first();
    const answer = await answerOf(clue);
    const wrongLetter = answer[0] === 'A' ? 'B' : 'A';
    await clue.click();
    await page.keyboard.type(wrongLetter.toLowerCase() + answer.slice(1).toLowerCase());

    await expect(clue).not.toHaveClass(/wrong/);
    await page.getByRole('button', { name: 'Check answers' }).click();
    await expect(clue).toHaveClass(/wrong/);
    await expect(page.getByText(/of \d+ correct/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Puzzle complete.' })).toHaveCount(0);

    await clue.click();
    await page.keyboard.type(answer.toLowerCase());
    await expect(clue).not.toHaveClass(/wrong/);

    await page.getByRole('button', { name: 'Check answers' }).click();
    await expect(clue).toHaveClass(/solved/);
  });

  test('letter tray and on-screen keyboard both enter letters', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=11');

    const first = page.locator('.clue-block').first();
    await first.click();
    const firstAnswer = await answerOf(first);
    for (const letter of firstAnswer) {
      await page.getByRole('button', { name: `Type ${letter}`, exact: true }).click();
    }
    await expect(first).not.toHaveClass(/solved/);

    const second = page.locator('.clue-block').nth(1);
    const secondAnswer = await answerOf(second);
    await second.click();
    await page.getByRole('button', { name: 'Keyboard', exact: true }).click();
    for (const letter of secondAnswer) {
      await page.getByRole('button', { name: `Type ${letter}`, exact: true }).click();
    }

    await page.getByRole('button', { name: 'Check answers' }).click();
    await expect(first).toHaveClass(/solved/);
    await expect(second).toHaveClass(/solved/);

    await expect(page.getByRole('button', { name: 'Delete letter' })).toBeVisible();
  });

  test('a hint reveals a letter and lowers the hint count', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=3');

    const clue = page.locator('.clue-block').first();
    const answer = await answerOf(clue);
    await clue.click();
    await page.getByRole('button', { name: /hint · 3/i }).click();

    await expect(page.getByRole('button', { name: /hint · 2/i })).toBeVisible();
    const revealed = page.locator('.board-cell.revealed').first();
    await expect(revealed).toHaveText(answer[0]);

    // Hinted letters are locked, so typing cannot overwrite them.
    const other = answer[0] === 'Z' ? 'X' : 'Z';
    await page.keyboard.type(other.toLowerCase());
    await expect(revealed).toHaveText(answer[0]);
  });

  test('pause holds the timer until resumed', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=5');

    const timer = page.getByRole('timer');
    await page.waitForTimeout(1200);

    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.waitForTimeout(300);
    const paused = await timer.textContent();
    await page.waitForTimeout(1400);
    expect(await timer.textContent()).toBe(paused);

    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await page.waitForTimeout(1600);
    expect(await timer.textContent()).not.toBe(paused);
  });

  test('Romanian diacritics fold to base letters in the grid', async ({ page }) => {
    await page.goto('/crosswords');
    await page.locator('[data-language-toggle]').click();
    await page.locator('.level-card').first().click();
    await page.locator('.start-button').click();
    await page.waitForSelector('.crossword-board');

    await expect(page.locator('.crossword-board')).toHaveAttribute('data-lang', 'ro');
    const tray = await page.locator('.tray-letter').allTextContents();
    expect(tray.length).toBeGreaterThan(0);
    for (const letter of tray) {
      expect(letter).not.toMatch(/[ĂÂÎȘȚ]/);
    }

    const entries = await page.locator('.clue-block').evaluateAll((elements) =>
      elements.map((element) => ({
        id: element.getAttribute('data-word-id') ?? '',
        answer: element.getAttribute('data-answer') ?? '',
      })),
    );
    const entry = entries.find((item) => /[AITS]/.test(item.answer));
    expect(entry).toBeTruthy();
    if (!entry) {
      return;
    }

    // Type the answer using Romanian diacritics wherever possible. The grid
    // must accept them as the base A/I/S/T letters.
    const withDiacritics = entry.answer
      .replace(/A/g, 'Ă')
      .replace(/I/g, 'Î')
      .replace(/S/g, 'Ș')
      .replace(/T/g, 'Ț');

    const clue = page.locator(`.clue-block[data-word-id="${entry.id}"]`);
    await clue.click();
    // Playwright sends non-ASCII characters as text input rather than keydown,
    // so dispatch the diacritic keys the way a Romanian keyboard would.
    await page.evaluate((word) => {
      for (const letter of word) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: letter, bubbles: true }));
      }
    }, withDiacritics.toLowerCase());
    await page.locator('.check-button').click();
    await expect(clue).toHaveClass(/solved/);
  });

  test('solving every word completes the puzzle', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=7');
    await expect(page.locator('.clue-block').first()).toBeVisible();

    const entries = await page.locator('.clue-block').evaluateAll((elements) =>
      elements.map((element) => ({
        id: element.getAttribute('data-word-id') ?? '',
        answer: element.getAttribute('data-answer') ?? '',
      })),
    );
    expect(entries.length).toBeGreaterThan(0);

    for (const entry of entries) {
      if ((await page.locator('.clue-block').count()) === 0) {
        break;
      }
      const clue = page.locator(`.clue-block[data-word-id="${entry.id}"]`);
      if ((await clue.count()) === 0) {
        continue;
      }
      await clue.click();
      await page.keyboard.type(entry.answer.toLowerCase());
    }

    await page.getByRole('button', { name: 'Check answers' }).click();
    await expect(page.getByRole('heading', { name: 'Puzzle complete.' })).toBeVisible();
    await expect(page.getByText(/\d+ of \d+ words solved/)).toBeVisible();

    await page.getByRole('button', { name: 'Play again' }).click();
    await expect(page.locator('.crossword-board')).toBeVisible();
    const restarted = page.getByRole('timer');
    await expect(restarted).toBeVisible();
    const initial = await restarted.textContent();
    await page.waitForTimeout(1300);
    expect(await restarted.textContent()).not.toBe(initial);
  });
});
