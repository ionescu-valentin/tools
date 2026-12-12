import { expect, type Page, test } from '@playwright/test';

// Each Playwright test gets its own browser context, so localStorage starts empty.
const FOUR_PLAYER_NAMES = ['Ada', 'Ben', 'Cleo', 'Dora'];
const SIX_PLAYER_NAMES = [
  'Player 1',
  'Player 2',
  'Player 3',
  'Player 4',
  'Player 5',
  'Player 6',
];

/** Make shuffles, role assignment and word choice deterministic within a page. */
async function useDeterministicRandom(page: Page): Promise<void> {
  await page.evaluate(() => {
    Math.random = () => 0;
  });
}

async function startFourPlayerGame(page: Page): Promise<void> {
  await page.goto('/undercover');
  for (const [index, name] of FOUR_PLAYER_NAMES.entries()) {
    await page.getByRole('textbox', { name: `Player ${index + 1} name` }).fill(name);
  }
  await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled();
  await page.getByRole('button', { name: 'Start game' }).click();
}

/**
 * Six players, one Undercover and one Mr White, with rng forced to 0.
 * Shuffle then maps player indexes to [1, 2, 3, 4, 5, 0], so Player 2 is the
 * Undercover, Player 3 is Mr White, and the reveal starts with Player 2.
 */
async function startSixPlayerGameWithMrWhite(page: Page): Promise<void> {
  await page.goto('/undercover');
  await useDeterministicRandom(page);

  await expect(page.getByRole('textbox', { name: 'Player 4 name' })).toBeVisible();
  for (let added = 0; added < 2; added += 1) {
    await page.getByRole('button', { name: /add player/i }).click();
  }
  await expect(page.getByRole('textbox', { name: 'Player 6 name' })).toBeVisible();

  for (const [index, name] of SIX_PLAYER_NAMES.entries()) {
    await page.getByRole('textbox', { name: `Player ${index + 1} name` }).fill(name);
  }

  const stepperValue = (heading: string) =>
    page
      .locator('.stepper-card')
      .filter({ has: page.getByRole('heading', { name: heading, exact: true }) })
      .locator('.stepper-value');
  await expect(stepperValue('Undercover')).toHaveText('1');
  await expect(stepperValue('Mr White')).toHaveText('0');
  await page.getByRole('button', { name: 'More Mr White' }).click();
  await expect(stepperValue('Mr White')).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Fewer Mr White' })).toBeEnabled();

  await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled();
  await page.getByRole('button', { name: 'Start game' }).click();
}

async function revealEveryWord(page: Page, names: readonly string[]): Promise<void> {
  for (const [index] of names.entries()) {
    await expect(page.getByText(`Word ${index + 1} of ${names.length}`)).toBeVisible();
    await page.getByRole('button', { name: /show my word/i }).click();
    await expect(page.getByRole('heading', { name: 'Your secret word' })).toBeVisible();
    await expect(page.locator('.secret-word')).toHaveText(/.+/);
    await page.getByRole('button', { name: /pass on/i }).click();
  }
}

/** Reveal all six deterministic players, asserting each role and word exactly. */
async function revealSixDeterministicPlayers(page: Page): Promise<void> {
  await expect(page.getByText('Word 1 of 6')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pass to Player 2' })).toBeVisible();
  await page.getByRole('button', { name: /show my word/i }).click();
  await expect(page.getByRole('heading', { name: 'Your secret word' })).toBeVisible();
  await expect(page.locator('.secret-word')).toHaveText('Tea');
  await page.getByRole('button', { name: /pass on/i }).click();

  await expect(page.getByText('Word 2 of 6')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pass to Player 3' })).toBeVisible();
  await page.getByRole('button', { name: /show my word/i }).click();
  await expect(page.getByRole('heading', { name: 'You are Mr White' })).toBeVisible();
  await expect(page.locator('.secret-word')).toHaveCount(0);
  await page.getByRole('button', { name: /pass on/i }).click();

  // The remaining four players are civilians and all share the same word.
  for (const [index, name] of ['Player 4', 'Player 5', 'Player 6', 'Player 1'].entries()) {
    await expect(page.getByText(`Word ${index + 3} of 6`)).toBeVisible();
    await expect(page.getByRole('heading', { name: `Pass to ${name}` })).toBeVisible();
    await page.getByRole('button', { name: /show my word/i }).click();
    await expect(page.getByRole('heading', { name: 'Your secret word' })).toBeVisible();
    await expect(page.locator('.secret-word')).toHaveText('Coffee');
    await page.getByRole('button', { name: /pass on/i }).click();
  }

  await expect(page.getByRole('heading', { name: 'Talk it through.' })).toBeVisible();
}

async function playUntilResult(page: Page): Promise<void> {
  for (let round = 0; round < 10; round += 1) {
    await expect(page.getByRole('heading', { name: 'Talk it through.' })).toBeVisible();
    await page.getByRole('button', { name: /end discussion & vote/i }).click();

    await expect(page.getByRole('heading', { name: /who is the impostor/i })).toBeVisible();
    await page.locator('app-undercover-voting .player-choice').first().click();
    await page.getByRole('button', { name: /^eliminate/i }).click();
    await expect(page.getByText(/was (the undercover|a civilian|mr white)/i)).toBeVisible();

    const seeResults = page.getByRole('button', { name: 'See results' });
    if (await seeResults.count()) {
      await seeResults.click();
      return;
    }
    await page.getByRole('button', { name: /continue to next round/i }).click();
  }
  throw new Error('The result screen was not reached within 10 rounds.');
}

/** Navigation lives in the global banner; the in-game toolbar has only its own actions. */
async function expectInGameToolbar(page: Page): Promise<void> {
  const toolbar = page.locator('app-undercover-game header');
  await expect(toolbar).toContainText('Undercover');
  await expect(toolbar.getByRole('button', { name: 'Edit setup' })).toBeVisible();
  await expect(toolbar.getByRole('link')).toHaveCount(0);
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'All apps', exact: true }),
  ).toBeVisible();
}

test.describe('hub and Undercover', () => {
  test.describe.configure({ timeout: 60_000 });

  test('hub is mobile-first, uses the global header, and links to both apps', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: /one table\. a few good ways to play/i }),
    ).toBeVisible();
    await expect(page.getByText(/more at the table soon/i)).toBeVisible();

    const globalHeader = page.getByRole('banner');
    await expect(globalHeader).toContainText(/roundtable/i);
    // All apps is a global-header link and is hidden on the hub itself.
    await expect(globalHeader.getByRole('link', { name: 'All apps', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Apps', exact: true })).toHaveCount(0);

    const cards = page.locator('app-app-card');
    await expect(cards).toHaveCount(2);
    for (const card of await cards.all()) {
      await expect(card.locator('svg')).toBeVisible();
      await expect(card.locator('.app-card-description')).not.toBeEmpty();
    }
    await expect(cards.first()).toContainText('Quiz Maker');
    await expect(cards.nth(1)).toContainText('Undercover');

    await page.getByRole('link', { name: /quiz maker/i }).click();
    await expect(page).toHaveURL(/\/quizzes$/);
    await expect(
      page.getByRole('heading', { name: /a good quiz brings everyone in/i }),
    ).toBeVisible();
    await expect(globalHeader.getByRole('link', { name: 'All apps', exact: true })).toBeVisible();
    await expect(page.locator('main').getByRole('link', { name: /all apps/i })).toHaveCount(0);

    await globalHeader.getByRole('link', { name: 'All apps', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(globalHeader.getByRole('link', { name: 'All apps', exact: true })).toHaveCount(0);

    await page.getByRole('link', { name: /play undercover/i }).click();
    await expect(page).toHaveURL(/\/undercover$/);
    await expect(page.getByRole('heading', { name: 'Gather around.' })).toBeVisible();
    await expect(globalHeader.getByRole('link', { name: 'All apps', exact: true })).toBeVisible();
    await expect(page.locator('main').getByRole('link', { name: /all apps/i })).toHaveCount(0);
  });

  test('six players with Mr White reveal exact roles and reach discussion', async ({ page }) => {
    await startSixPlayerGameWithMrWhite(page);
    await revealSixDeterministicPlayers(page);
    await expectInGameToolbar(page);

    await expect(page.getByText(/starts the questions/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /end discussion & vote/i })).toBeVisible();
  });

  test('editing setup mid-game keeps names and restores the exact phase', async ({ page }) => {
    await startSixPlayerGameWithMrWhite(page);
    await revealSixDeterministicPlayers(page);
    await expectInGameToolbar(page);

    await page.getByRole('button', { name: 'Edit setup' }).click();
    await expect(page.getByRole('heading', { name: 'Gather around.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to game' })).toBeVisible();
    for (const [index, name] of SIX_PLAYER_NAMES.entries()) {
      await expect(page.getByRole('textbox', { name: `Player ${index + 1} name` })).toHaveValue(
        name,
      );
    }

    await page.getByLabel('Word category').selectOption('Food & drink');
    await page.getByRole('button', { name: 'Back to game' }).click();

    // Resume returns to the same discussion phase rather than restarting reveal.
    await expect(page.getByRole('heading', { name: 'Talk it through.' })).toBeVisible();
    await expect(page.getByText('Round 1', { exact: true })).toBeVisible();
    await expect(page.getByText('Word 1 of 6')).toHaveCount(0);

    // Reopening setup after a resume restores the snapshot, not the discarded edit.
    await page.getByRole('button', { name: 'Edit setup' }).click();
    await expect(page.getByLabel('Word category')).toHaveValue('Any category');
    await page.getByLabel('Word category').selectOption('Food & drink');
    await useDeterministicRandom(page);
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page.getByText('Word 1 of 6')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pass to Player 2' })).toBeVisible();

    // The edited category and all six names survive the restart.
    await page.getByRole('button', { name: 'Edit setup' }).click();
    await expect(page.getByLabel('Word category')).toHaveValue('Food & drink');
    for (const [index, name] of SIX_PLAYER_NAMES.entries()) {
      await expect(page.getByRole('textbox', { name: `Player ${index + 1} name` })).toHaveValue(
        name,
      );
    }
  });

  test('hides eliminated civilians words, continues rounds, and reveals every role', async ({
    page,
  }) => {
    await startSixPlayerGameWithMrWhite(page);
    await revealSixDeterministicPlayers(page);
    const voting = page.locator('app-undercover-voting');

    // Round 1: a civilian is eliminated. Their word must stay hidden.
    await page.getByRole('button', { name: /end discussion & vote/i }).click();
    await expect(page.getByText('Round 1', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /who is the impostor/i })).toBeVisible();
    await page.getByRole('button', { name: 'Player 1', exact: true }).click();
    await page.getByRole('button', { name: 'Eliminate Player 1' }).click();
    await expect(voting).toContainText('Player 1 was a civilian.');
    await expect(voting).toContainText('Their word stays hidden.');
    await expect(voting).not.toContainText('Their word was');
    await expect(page.getByRole('button', { name: 'Continue to next round' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue to next round' }).click();

    // Round 2: another civilian. Two impostors now match two civilians, so the
    // impostors win and the game stops here (parity ends the game).
    await expect(page.getByRole('heading', { name: 'Talk it through.' })).toBeVisible();
    await page.getByRole('button', { name: /end discussion & vote/i }).click();
    await expect(page.getByText('Round 2', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /who is the impostor/i })).toBeVisible();
    await page.getByRole('button', { name: 'Player 4', exact: true }).click();
    await page.getByRole('button', { name: 'Eliminate Player 4' }).click();
    await expect(voting).toContainText('Player 4 was a civilian.');
    await expect(voting).toContainText('Their word stays hidden.');
    await expect(voting).not.toContainText('Their word was');
    await expect(voting).toContainText(/wins\./i);
    await expect(page.getByRole('button', { name: 'See results' })).toBeVisible();
    await page.getByRole('button', { name: 'See results' }).click();

    const result = page.locator('app-undercover-result');
    const row = (name: string) => result.locator('.roster-row').filter({ hasText: name });
    await expect(row('Player 2')).toContainText('Undercover');
    await expect(row('Player 3')).toContainText('Mr White');
    await expect(row('Player 3')).toContainText('No word');
    for (const name of ['Player 1', 'Player 4', 'Player 5', 'Player 6']) {
      await expect(row(name)).toContainText('Civilian');
    }
    await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'All apps', exact: true }),
    ).toBeVisible();
    await expect(result.getByRole('link', { name: /all apps/i })).toHaveCount(0);

    await page.getByRole('button', { name: 'Play again' }).click();
    await expect(page.getByText('Word 1 of 6')).toBeVisible();
  });

  test('plays a full Undercover game with edited names and offers play again', async ({ page }) => {
    await startFourPlayerGame(page);
    await revealEveryWord(page, FOUR_PLAYER_NAMES);

    await expect(page.getByRole('heading', { name: 'Talk it through.' })).toBeVisible();
    await expect(page.getByText(/starts the questions/i)).toBeVisible();
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Reset' }).click();

    await playUntilResult(page);

    await expect(
      page.getByRole('heading', { name: /the (civilians|undercovers?) win/i }),
    ).toBeVisible();
    const result = page.locator('app-undercover-result');
    for (const name of FOUR_PLAYER_NAMES) {
      await expect(result).toContainText(name);
    }
    await expect(result).toContainText('Undercover');
    await expect(result).toContainText('Civilian');
    await expect(result).toContainText('Word:');
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'All apps', exact: true }),
    ).toBeVisible();
    await expect(result.getByRole('link', { name: /all apps/i })).toHaveCount(0);

    await page.getByRole('button', { name: 'Play again' }).click();
    await expect(page.getByText('Word 1 of 4')).toBeVisible();
    await expect(page.getByRole('button', { name: /show my word/i })).toBeVisible();
  });

  test('new game returns to setup with the same player names', async ({ page }) => {
    await startFourPlayerGame(page);
    await revealEveryWord(page, FOUR_PLAYER_NAMES);
    await playUntilResult(page);

    await page.getByRole('button', { name: 'New game' }).click();
    await expect(page.getByRole('heading', { name: 'Gather around.' })).toBeVisible();
    for (const [index, name] of FOUR_PLAYER_NAMES.entries()) {
      await expect(page.getByRole('textbox', { name: `Player ${index + 1} name` })).toHaveValue(
        name,
      );
    }
    await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled();
  });
});
