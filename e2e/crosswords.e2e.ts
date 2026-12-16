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

/** Letters the answer still needs, in order, skipping cells already filled. */
async function missingLetters(page: Page, answer: string): Promise<string[]> {
  const existing = (await page.locator('.letter-cell.active').allTextContents()).map((text) =>
    text.trim(),
  );
  const missing = [...answer].filter((_, index) => !existing[index]);
  return missing.length > 0 ? missing : [...answer];
}

async function activateClue(
  page: Page,
  clue: ReturnType<Page['locator']>,
): Promise<void> {
  const wordId = await clue.getAttribute('data-word-id');
  await clue.click();
  await expect(page.locator('.clue-block.active')).toHaveAttribute(
    'data-word-id',
    wordId ?? '',
  );
}

async function typeAnswer(
  page: Page,
  clue: ReturnType<Page['locator']>,
  answer: string,
): Promise<void> {
  await activateClue(page, clue);
  const letters = await missingLetters(page, answer);
  await page.keyboard.type(letters.join('').toLowerCase());
}

test.describe('crosswords', () => {
  test.describe.configure({ timeout: 120_000 });

  test('starts a Romanian easy puzzle from the menu', async ({ page }) => {
    await page.goto('/crosswords');
    await expect(page.getByRole('heading', { name: EN['crosswords.menu.title'] })).toBeVisible();

    const toggle = page.locator('[data-language-toggle]');
    await expect(toggle).toHaveText('EN');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await toggle.click();
    await expect(toggle).toHaveText('RO');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ro');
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
    const clueBox = await page.locator('.clue-block:not(.clue-half)').first().boundingBox();
    expect(cellBox).not.toBeNull();
    expect(clueBox).not.toBeNull();
    expect(Math.abs((clueBox?.width ?? 0) - (cellBox?.width ?? 0))).toBeLessThan(3);
    expect(Math.abs((clueBox?.height ?? 0) - (cellBox?.height ?? 0))).toBeLessThan(3);
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(page.locator('.game-controls button').first()).toContainText('3');
  });

  test('starts a themed puzzle from the menu', async ({ page }) => {
    await page.goto('/crosswords');
    await expect(page.locator('#crossword-theme option')).toHaveCount(15);

    await page.selectOption('#crossword-theme', 'animals');
    await page.locator('.level-card').first().click();
    await page.locator('.start-button').click();

    await expect(page).toHaveURL(/\/crosswords\/play\?.*theme=animals/);
    await expect(page.locator('.theme-line')).toContainText(EN['crosswords.theme.animals']);
    await expect(page.locator('.clue-block')).not.toHaveCount(0);
    await expect(page.locator('.crossword-board')).toHaveAttribute('data-size', '9');
  });

  test('theme menu and board fit a 320 px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto('/crosswords');
    await expect(page.locator('#crossword-theme')).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);

    await page.selectOption('#crossword-theme', 'music');
    await page.locator('.level-card').first().click();
    await page.locator('.start-button').click();
    await expect(page.locator('.theme-line')).toContainText(EN['crosswords.theme.music']);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });

  test('catalog lists curated grids and persists progress', async ({ page }) => {
    await page.goto('/crosswords');

    const card = page.locator('[data-catalog-id="catalog-food-easy"]');
    await expect(page.locator('.catalog-card')).toHaveCount(16);
    await expect(card).toBeVisible();
    await expect(card).toContainText(EN['crosswords.catalog.new']);

    await card.click();
    await expect(page).toHaveURL(/catalog=catalog-food-easy/);
    await expect(page.locator('.theme-line')).toContainText(
      EN['crosswords.theme.foodAndDrink'],
    );
    await expect(page.locator('.blocked-cell')).toHaveCount(0);
    await expect(page.locator('.board-cell')).toHaveCount(81);
    await expect(page.getByRole('timer')).toBeVisible();

    const clue = page.locator('.clue-block').first();
    const answer = await answerOf(clue);
    await typeAnswer(page, clue, answer);
    await page.waitForFunction(() => {
      const raw = localStorage.getItem('roundtable.crosswords.progress.v1');
      if (!raw) {
        return false;
      }
      const all = JSON.parse(raw) as Record<string, { letters?: Record<string, string> }>;
      return Object.values(all).some(
        (entry) => Object.keys(entry.letters ?? {}).length > 0,
      );
    });

    await page.goto('/crosswords');
    await expect(card).toContainText(EN['crosswords.catalog.inProgress']);

    await card.click();
    await expect(page.locator('.crossword-board')).toBeVisible();
    expect(
      await page
        .locator('.letter-cell')
        .evaluateAll((cells) => cells.some((cell) => cell.textContent?.trim())),
    ).toBe(true);
  });

  test('clue squares share typography and every clue shows a square visible arrow', async ({
    page,
  }) => {
    await page.goto('/crosswords');
    await page.locator('[data-catalog-id="catalog-food-easy"]').click();
    await expect(page.locator('.crossword-board')).toBeVisible();

    const clues = page.locator('.crossword-board .clue-block');
    await expect(clues).toHaveCount(28);
    const styles = await clues.evaluateAll((blocks) =>
      blocks.map((block) => {
        const text = block.querySelector('.clue-text') as HTMLElement;
        const arrow = block.querySelector('.clue-arrow') as SVGElement;
        const textStyle = getComputedStyle(text);
        const arrowStyle = getComputedStyle(arrow);
        const arrowBox = arrow.getBoundingClientRect();
        const stackingHost = (block.closest('.clue-pair') ?? block) as HTMLElement;
        const blockStyle = getComputedStyle(block);
        const box = text.getBoundingClientRect();
        const contentWidth =
          block.clientWidth -
          parseFloat(blockStyle.paddingLeft) -
          parseFloat(blockStyle.paddingRight);
        const contentHeight =
          block.clientHeight -
          parseFloat(blockStyle.paddingTop) -
          parseFloat(blockStyle.paddingBottom);
        return {
          family: textStyle.fontFamily,
          size: parseFloat(textStyle.fontSize),
          weight: textStyle.fontWeight,
          clamped: !['', 'none'].includes(
            textStyle.getPropertyValue('-webkit-line-clamp'),
          ),
          fitsWidth: box.width <= contentWidth + 0.7 && text.scrollWidth <= text.clientWidth + 1,
          fitsHeight: box.height <= contentHeight + 0.7,
          arrowVisible:
            arrowStyle.display !== 'none' &&
            arrowStyle.visibility === 'visible' &&
            Number(arrowStyle.opacity) > 0,
          arrowWidth: arrowBox.width,
          arrowHeight: arrowBox.height,
          zIndex: Number(getComputedStyle(stackingHost).zIndex),
        };
      }),
    );

    expect(new Set(styles.map((item) => item.family)).size).toBe(1);
    for (const item of styles) {
      expect(item.weight).toBe('400');
      expect(item.size).toBeGreaterThan(0);
      expect(item.clamped).toBeFalsy();
      expect(item.fitsWidth).toBe(true);
      expect(item.fitsHeight).toBe(true);
      expect(item.arrowVisible).toBe(true);
      expect(item.arrowWidth).toBeGreaterThan(0);
      expect(Math.abs(item.arrowWidth - item.arrowHeight)).toBeLessThan(0.5);
      expect(item.zIndex).toBeGreaterThan(1);
    }
  });

  test('13x13 catalog board fits a 320 px viewport with legible clues and arrows', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(
      '/crosswords/play?level=hard&theme=animals&seed=43009&catalog=catalog-animals-hard',
    );
    const board = page.locator('.crossword-board');
    await expect(board).toHaveAttribute('data-size', '13');
    await expect(page.locator('.board-cell')).toHaveCount(169);
    await expect(page.locator('.blocked-cell')).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);

    const metrics = await page.locator('.crossword-board .clue-block').evaluateAll((blocks) =>
      blocks.map((block) => {
        const text = block.querySelector('.clue-text') as HTMLElement;
        const arrow = block.querySelector('.clue-arrow') as SVGElement;
        const textStyle = getComputedStyle(text);
        const arrowBox = arrow.getBoundingClientRect();
        const stackingHost = (block.closest('.clue-pair') ?? block) as HTMLElement;
        const blockStyle = getComputedStyle(block);
        const box = text.getBoundingClientRect();
        const contentWidth =
          block.clientWidth -
          parseFloat(blockStyle.paddingLeft) -
          parseFloat(blockStyle.paddingRight);
        const contentHeight =
          block.clientHeight -
          parseFloat(blockStyle.paddingTop) -
          parseFloat(blockStyle.paddingBottom);
        return {
          family: textStyle.fontFamily,
          size: parseFloat(textStyle.fontSize),
          weight: textStyle.fontWeight,
          clamped: !['', 'none'].includes(
            textStyle.getPropertyValue('-webkit-line-clamp'),
          ),
          boxHeight: box.height,
          contentHeight,
          boxWidth: box.width,
          contentWidth,
          scrollFits:
            text.scrollHeight <= text.clientHeight + 1 &&
            text.scrollWidth <= text.clientWidth + 1,
          arrowWidth: arrowBox.width,
          arrowHeight: arrowBox.height,
          zIndex: Number(getComputedStyle(stackingHost).zIndex),
        };
      }),
    );

    expect(new Set(metrics.map((item) => item.family)).size).toBe(1);
    for (const item of metrics) {
      expect(item.weight).toBe('400');
      expect(item.size).toBeGreaterThan(0);
      expect(item.clamped).toBeFalsy();
      expect(item.boxHeight).toBeLessThanOrEqual(item.contentHeight + 0.7);
      expect(item.boxWidth).toBeLessThanOrEqual(item.contentWidth + 0.7);
      expect(item.scrollFits).toBe(true);
      expect(item.arrowWidth).toBeGreaterThanOrEqual(7.5);
      expect(Math.abs(item.arrowWidth - item.arrowHeight)).toBeLessThan(0.5);
      expect(item.zIndex).toBeGreaterThan(1);
    }
  });

  test('catalog marks a completed grid and saves it', async ({ page }) => {
    await page.goto('/crosswords');
    await page.locator('[data-catalog-id="catalog-outdoors-easy"]').click();
    await expect(page.locator('.crossword-board')).toBeVisible();

    const entries = await page.locator('.clue-block').evaluateAll((elements) =>
      elements.map((element) => ({
        id: element.getAttribute('data-word-id') ?? '',
        answer: element.getAttribute('data-answer') ?? '',
      })),
    );
    expect(entries.length).toBeGreaterThan(0);

    for (const entry of entries) {
      const clue = page.locator(`.clue-block[data-word-id="${entry.id}"]`);
      if ((await clue.count()) === 0) {
        continue;
      }
      await activateClue(page, clue);
      const letters = await missingLetters(page, entry.answer);
      await page.keyboard.type(letters.join('').toLowerCase());
    }

    await page.getByRole('button', { name: 'Check answers' }).click();
    await expect(page.getByRole('heading', { name: 'Puzzle complete.' })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() =>
          localStorage.getItem('roundtable.crosswords.progress.v1'),
        ),
      )
      .toContain('"completed":true');

    await page.goto('/crosswords');
    const card = page.locator('[data-catalog-id="catalog-outdoors-easy"]');
    await expect(card).toContainText(EN['crosswords.catalog.completed']);
    await expect(card.locator('.catalog-action')).toContainText(
      EN['crosswords.catalog.view'],
    );
  });

  test('free play starts without a running timer', async ({ page }) => {
    await page.clock.install();
    await page.goto('/crosswords');
    await page.selectOption('#crossword-mode', 'free');
    await page.locator('.level-card').first().click();
    await page.locator('.start-button').click();

    await expect(page).toHaveURL(/mode=free/);
    await expect(page).toHaveURL(/seed=\d+/);
    expect(page.url()).not.toContain('catalog=');
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.locator('.free-play-stat')).toContainText(
      EN['crosswords.game.freePlay'],
    );
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toHaveCount(0);

    await page.clock.runFor(20 * 60 * 1000);
    await expect(page.locator('.crossword-board')).toBeVisible();
    await expect(page.getByRole('heading', { name: "Time's up." })).toHaveCount(0);
  });

  test('time up offers continue without time and resumes in free play', async ({ page }) => {
    await page.clock.install();
    await page.goto('/crosswords/play?level=easy&seed=7');
    await expect(page.locator('.crossword-board')).toBeVisible();

    await page.clock.runFor(361_000);
    await expect(page.getByRole('heading', { name: "Time's up." })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'New puzzle' })).toBeVisible();

    await page.getByRole('button', { name: 'Continue without time' }).click();
    await expect(page.locator('.crossword-board')).toBeVisible();
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.locator('.free-play-stat')).toContainText(
      EN['crosswords.game.freePlay'],
    );

    await page.clock.runFor(10 * 60 * 1000);
    await expect(page.locator('.crossword-board')).toBeVisible();
    await expect(page.getByRole('heading', { name: "Time's up." })).toHaveCount(0);
  });

  test('grid selection uses the blue accent', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=7');
    await page.locator('.clue-block').first().click();

    const selected = page.locator('.letter-cell.selected');
    await expect(selected).toBeVisible();
    const shadow = await selected.evaluate((element) => getComputedStyle(element).boxShadow);
    expect(shadow).toContain('47, 95, 150');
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

  test('clicking a clue skips letters already filled by crossing words', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=7');

    const firstClue = page.locator('.clue-block').first();
    const firstAnswer = await answerOf(firstClue);
    await typeAnswer(page, firstClue, firstAnswer);

    const clues = page.locator('.clue-block');
    const count = await clues.count();
    for (let index = 0; index < count; index += 1) {
      await activateClue(page, clues.nth(index));
      const active = (await page.locator('.letter-cell.active').allTextContents()).map((text) =>
        text.trim(),
      );
      if (active.some((text) => !text)) {
        await expect(page.locator('.letter-cell.selected')).toHaveText('');
      }
    }
  });

  test('letter tray and on-screen keyboard both enter letters', async ({ page }) => {
    await page.goto('/crosswords/play?level=easy&seed=11');

    const first = page.locator('.clue-block').first();
    await activateClue(page, first);
    const firstAnswer = await answerOf(first);
    const firstLetters = await missingLetters(page, firstAnswer);
    for (const letter of firstLetters) {
      await page.getByRole('button', { name: `Type ${letter}`, exact: true }).click();
    }
    await expect(first).not.toHaveClass(/solved/);

    const second = page.locator('.clue-block').nth(1);
    const secondAnswer = await answerOf(second);
    await activateClue(page, second);
    const secondLetters = await missingLetters(page, secondAnswer);
    await page.getByRole('button', { name: 'Keyboard', exact: true }).click();
    for (const letter of secondLetters) {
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
      await activateClue(page, clue);
      const letters = await missingLetters(page, entry.answer);
      await page.keyboard.type(letters.join('').toLowerCase());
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
