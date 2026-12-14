import { expect, type Page, test } from '@playwright/test';
import { EN } from '../src/app/i18n/en';
import { RO } from '../src/app/i18n/ro';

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
  await page.goto('/undercover/new');
  for (const [index, name] of FOUR_PLAYER_NAMES.entries()) {
    await page.getByRole('textbox', { name: `Player ${index + 1} name` }).fill(name);
  }
  await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled();
  await page.getByRole('button', { name: 'Start game' }).click();
}

/**
 * Six players, one Undercover and one Mr White, with rng forced to 0.
 * Role assignment shuffles player indexes to [1, 2, 3, 4, 5, 0], so Player 2 is
 * the Undercover and Player 3 is Mr White. The word is passed in seating order,
 * so the reveal always starts with Player 1.
 */
async function startSixPlayerGameWithMrWhite(page: Page): Promise<void> {
  await page.goto('/undercover/new');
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

/**
 * Reveal all six deterministic players in seating order, asserting each role
 * and word exactly. Word order is Player 1..6; Player 2 is the Undercover and
 * Player 3 is Mr White, so roles must not follow the seating order.
 */
async function revealSixDeterministicPlayers(page: Page): Promise<void> {
  await expect(page.getByText('Word 1 of 6')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pass to Player 1' })).toBeVisible();
  await page.getByRole('button', { name: /show my word/i }).click();
  await expect(page.getByRole('heading', { name: 'Your secret word' })).toBeVisible();
  await expect(page.locator('.secret-word')).toHaveText('Coffee');
  await page.getByRole('button', { name: /pass on/i }).click();

  await expect(page.getByText('Word 2 of 6')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pass to Player 2' })).toBeVisible();
  await page.getByRole('button', { name: /show my word/i }).click();
  await expect(page.getByRole('heading', { name: 'Your secret word' })).toBeVisible();
  await expect(page.locator('.secret-word')).toHaveText('Tea');
  await page.getByRole('button', { name: /pass on/i }).click();

  await expect(page.getByText('Word 3 of 6')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pass to Player 3' })).toBeVisible();
  await page.getByRole('button', { name: /show my word/i }).click();
  await expect(page.getByRole('heading', { name: 'You are Mr White' })).toBeVisible();
  await expect(page.locator('.secret-word')).toHaveCount(0);
  await page.getByRole('button', { name: /pass on/i }).click();

  // The remaining three players are civilians and all share the same word.
  for (const [index, name] of ['Player 4', 'Player 5', 'Player 6'].entries()) {
    await expect(page.getByText(`Word ${index + 4} of 6`)).toBeVisible();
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

/** Navigation lives in the global banner; the in-game toolbar has its own actions. */
async function expectInGameToolbar(page: Page): Promise<void> {
  const toolbar = page.locator('app-undercover-game header');
  const label = toolbar.getByRole('link', { name: 'Undercover', exact: true });
  await expect(label).toBeVisible();
  await expect(label).toHaveAttribute('href', '/undercover');
  await expect(toolbar.getByRole('button', { name: 'Edit setup' })).toBeVisible();
  await expect(toolbar.getByRole('link')).toHaveCount(1);
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'All apps', exact: true }),
  ).toBeVisible();
}

test.describe('hub and Undercover', () => {
  test.describe.configure({ timeout: 60_000 });

  test('hub is mobile-first, uses the global header, and links to every app', async ({ page }) => {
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
    await expect(cards).toHaveCount(3);
    for (const card of await cards.all()) {
      await expect(card.locator('svg')).toBeVisible();
      await expect(card.locator('.app-card-description')).not.toBeEmpty();
    }
    await expect(cards.first()).toContainText('Quiz Maker');
    await expect(cards.nth(1)).toContainText('Undercover');
    await expect(cards.nth(2)).toContainText('Crosswords');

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
    await expect(page.getByRole('heading', { name: 'Your games.' })).toBeVisible();
    await expect(page.getByRole('link', { name: /new game/i })).toBeVisible();
    await expect(globalHeader.getByRole('link', { name: 'All apps', exact: true })).toBeVisible();
    await expect(page.locator('main').getByRole('link', { name: /all apps/i })).toHaveCount(0);

    await page.getByRole('link', { name: /new game/i }).click();
    await expect(page).toHaveURL(/\/undercover\/new$/);
    await expect(page.getByRole('heading', { name: 'Gather around.' })).toBeVisible();

    // The third hub card opens the crossword start screen.
    await globalHeader.getByRole('link', { name: 'All apps', exact: true }).click();
    await page.getByRole('link', { name: /open crosswords/i }).click();
    await expect(page).toHaveURL(/\/crosswords$/);
    await expect(page.getByRole('heading', { name: /a quiet kind of puzzle/i })).toBeVisible();
    await expect(globalHeader.getByRole('link', { name: 'All apps', exact: true })).toBeVisible();
    await expect(page.locator('main').getByRole('link', { name: /all apps/i })).toHaveCount(0);
  });

  test('language toggle in the page header is shared and persisted', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('[data-language-toggle]');
    await expect(toggle).toHaveText('EN');

    await toggle.click();
    await expect(toggle).toHaveText('RO');
    expect(await page.evaluate(() => localStorage.getItem('roundtable.language'))).toBe('ro');

    await page.reload();
    await expect(page.locator('[data-language-toggle]')).toHaveText('RO');

    await page.getByRole('link', { name: RO['hub.crosswords.action'] }).click();
    await expect(page.getByText(/cuvinte în română/i)).toBeVisible();
    await expect(page.getByRole('link', { name: RO['shell.allApps'], exact: true })).toBeVisible();
  });

  test('the whole interface follows the header language', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: EN['hub.title'] })).toBeVisible();

    await page.locator('[data-language-toggle]').click();
    await expect(page.getByRole('heading', { name: RO['hub.title'] })).toBeVisible();
    await expect(page.getByRole('link', { name: RO['hub.quiz.action'] })).toBeVisible();

    await page.getByRole('link', { name: RO['hub.quiz.action'] }).click();
    await expect(page.getByRole('heading', { name: RO['quizzes.title'] })).toBeVisible();
    await expect(page).toHaveTitle(RO['title.quizzes']);

    await page.getByRole('link', { name: RO['shell.allApps'], exact: true }).click();
    await page.getByRole('link', { name: RO['hub.undercover.action'] }).click();
    await expect(page.getByRole('heading', { name: RO['undercover.menu.title'] })).toBeVisible();
    await expect(page.getByRole('link', { name: RO['undercover.menu.newGame'] })).toBeVisible();
    await expect(page).toHaveTitle(RO['title.undercover']);

    await page.getByRole('link', { name: RO['undercover.menu.newGame'] }).click();
    await expect(page.getByRole('heading', { name: RO['undercover.setup.title'] })).toBeVisible();
    await expect(page.locator('.setup-actions button:last-child')).toContainText(
      RO['undercover.setup.start'],
    );

    await page.getByRole('link', { name: RO['shell.allApps'], exact: true }).click();
    await page.getByRole('link', { name: RO['hub.crosswords.action'] }).click();
    await expect(page.getByRole('heading', { name: RO['crosswords.menu.title'] })).toBeVisible();
    await expect(page).toHaveTitle(RO['title.crosswords']);

    await page.locator('[data-language-toggle]').click();
    await expect(page.getByRole('heading', { name: EN['crosswords.menu.title'] })).toBeVisible();
    await expect(page.locator('[data-language-toggle]')).toHaveText('EN');
  });

  test('six players with Mr White reveal exact roles and reach discussion', async ({ page }) => {
    await startSixPlayerGameWithMrWhite(page);
    await revealSixDeterministicPlayers(page);
    await expectInGameToolbar(page);

    await expect(page.getByText(/starts the questions/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /end discussion & vote/i })).toBeVisible();
  });

  test('the in-game Undercover label returns to the saved-games list', async ({ page }) => {
    await startFourPlayerGame(page);
    await expect(page.getByRole('heading', { name: 'Pass to Ada' })).toBeVisible();

    await page
      .locator('app-undercover-game header')
      .getByRole('link', { name: 'Undercover', exact: true })
      .click();

    await expect(page).toHaveURL(/\/undercover$/);
    await expect(page.getByRole('heading', { name: 'Your games.' })).toBeVisible();
    await expect(page.locator('.saved-game-card')).toHaveCount(1);
  });

  test('setup defaults to any category, English words, and Mr White not starting', async ({
    page,
  }) => {
    await page.goto('/undercover/new');

    const category = page.getByLabel('Word category');
    await expect(category).toHaveValue('Any category');
    await expect(category.locator('option')).toHaveCount(11);
    await expect(category.locator('option').first()).toHaveText('Any category');
    await expect(category.locator('option').nth(1)).toHaveText('Food & drink');

    await expect(page.getByLabel('Word language')).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: 'Mr White can start' })).not.toBeChecked();
  });

  test('plays in Romanian and remembers the language', async ({ page }) => {
    await page.goto('/undercover/new');
    await useDeterministicRandom(page);

    const languageToggle = page.locator('[data-language-toggle]');
    await expect(languageToggle).toHaveText('EN');
    await languageToggle.click();
    await expect(languageToggle).toHaveText('RO');

    const playerInputs = page.locator('.player-row input');
    for (const [index, name] of FOUR_PLAYER_NAMES.entries()) {
      await playerInputs.nth(index).fill(name);
    }
    await page.locator('.setup-actions button:last-child').click();

    // rng 0 picks food-001: Cafea for civilians, Ceai for the undercover.
    // Roles land on Ben (undercover); the device still passes in seating order.
    await expect(page.locator('#reveal-title')).toContainText('Ada');
    await page.locator('.reveal-panel .sticky-action button').click();
    await expect(page.locator('.secret-word')).toHaveText('Cafea');
    await page.locator('.reveal-panel .sticky-action button').click();

    await expect(page.locator('#reveal-title')).toContainText('Ben');
    await page.locator('.reveal-panel .sticky-action button').click();
    await expect(page.locator('.secret-word')).toHaveText('Ceai');
    await page.locator('.reveal-panel .sticky-action button').click();

    // The reload resumes the game and the header keeps the chosen language.
    await page.reload();
    await expect(page.locator('#reveal-title')).toContainText('Cleo');
    await page.locator('.reveal-panel .sticky-action button').click();
    await expect(page.locator('.secret-word')).toHaveText('Cafea');
    await expect(page.locator('[data-language-toggle]')).toHaveText('RO');

    // Setup no longer has its own language control; the header owns it.
    await page.locator('.undercover-topbar button').click();
    await expect(page.locator('#word-language')).toHaveCount(0);
    await expect(page.locator('#word-category')).toHaveValue('Any category');
  });

  test('Mr White is only suggested as starter when the option is enabled', async ({ page }) => {
    await startSixPlayerGameWithMrWhite(page);
    await revealSixDeterministicPlayers(page);

    // Round 1: Player 3 is Mr White, so the suggestion is Player 2 either way.
    await expect(page.getByText('Player 2 starts the questions.')).toBeVisible();
    await page.getByRole('button', { name: /end discussion & vote/i }).click();
    await page.getByRole('button', { name: 'Player 1', exact: true }).click();
    await page.getByRole('button', { name: 'Eliminate Player 1' }).click();
    await page.getByRole('button', { name: 'Continue to next round' }).click();

    // Alive: Players 2-6. With Mr White excluded the random pick is Player 4.
    await expect(page.getByText('Player 4 starts the questions.')).toBeVisible();

    // Enable the option and start again; the same path now picks Mr White.
    await page.getByRole('button', { name: 'Edit setup' }).click();
    const toggle = page.getByRole('checkbox', { name: 'Mr White can start' });
    await expect(toggle).not.toBeChecked();
    await toggle.check();
    await expect(toggle).toBeChecked();
    await page.getByRole('button', { name: 'Start game' }).click();
    await revealSixDeterministicPlayers(page);

    await page.getByRole('button', { name: /end discussion & vote/i }).click();
    await page.getByRole('button', { name: 'Player 1', exact: true }).click();
    await page.getByRole('button', { name: 'Eliminate Player 1' }).click();
    await page.getByRole('button', { name: 'Continue to next round' }).click();
    await expect(page.getByText('Player 3 starts the questions.')).toBeVisible();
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
    await expect(page.getByRole('heading', { name: 'Pass to Player 1' })).toBeVisible();

    // The edited category and all six names survive the restart.
    await page.getByRole('button', { name: 'Edit setup' }).click();
    await expect(page.getByLabel('Word category')).toHaveValue('Food & drink');
    for (const [index, name] of SIX_PLAYER_NAMES.entries()) {
      await expect(page.getByRole('textbox', { name: `Player ${index + 1} name` })).toHaveValue(
        name,
      );
    }
  });

  test('an in-progress game resumes after reload and a hub detour', async ({ page }) => {
    await startSixPlayerGameWithMrWhite(page);
    await revealSixDeterministicPlayers(page);
    await expect(page.getByText('Player 2 starts the questions.')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Talk it through.' })).toBeVisible();
    await expect(page.getByText('Round 1', { exact: true })).toBeVisible();
    await expect(page.getByText('Player 2 starts the questions.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Gather around.' })).toHaveCount(0);

    // Reload in the middle of a voting reveal keeps the elimination on screen.
    await page.getByRole('button', { name: /end discussion & vote/i }).click();
    await page.getByRole('button', { name: 'Player 1', exact: true }).click();
    await page.getByRole('button', { name: 'Eliminate Player 1' }).click();
    await expect(page.locator('app-undercover-voting')).toContainText('Player 1 was a civilian.');

    await page.reload();
    const voting = page.locator('app-undercover-voting');
    await expect(voting).toContainText('Player 1 was a civilian.');
    await page.getByRole('button', { name: 'Continue to next round' }).click();
    await expect(page.getByText('Round 2', { exact: true })).toBeVisible();

    // Leaving for the hub and coming back shows the saved game to resume.
    await page.getByRole('banner').getByRole('link', { name: 'All apps', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole('link', { name: /play undercover/i }).click();
    const savedCard = page.locator('.saved-game-card').first();
    await expect(savedCard).toBeVisible();
    await expect(savedCard).toContainText('Round 2');
    await savedCard.getByRole('link').click();
    await expect(page.getByText('Round 2', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Talk it through.' })).toBeVisible();
  });

  test('a reload during reveal keeps the current player and hides the word', async ({ page }) => {
    await startSixPlayerGameWithMrWhite(page);
    await expect(page.getByRole('heading', { name: 'Pass to Player 1' })).toBeVisible();
    await page.getByRole('button', { name: /show my word/i }).click();
    await expect(page.locator('.secret-word')).toHaveText('Coffee');

    await page.reload();
    await expect(page.getByText('Word 1 of 6')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pass to Player 1' })).toBeVisible();
    await expect(page.locator('.secret-word')).toHaveCount(0);

    // The resume point follows the reveal index, not just the phase.
    await page.getByRole('button', { name: /show my word/i }).click();
    await page.getByRole('button', { name: /pass on/i }).click();
    await expect(page.getByRole('heading', { name: 'Pass to Player 2' })).toBeVisible();
    await page.reload();
    await expect(page.getByText('Word 2 of 6')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pass to Player 2' })).toBeVisible();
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
    await expect(page).toHaveURL(/\/undercover\/new$/);
    await expect(page.getByRole('heading', { name: 'Gather around.' })).toBeVisible();
    for (const [index, name] of FOUR_PLAYER_NAMES.entries()) {
      await expect(page.getByRole('textbox', { name: `Player ${index + 1} name` })).toHaveValue(
        name,
      );
    }
    await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled();

    // New game discards this save, so a reload lands back on fresh setup.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Gather around.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to game' })).toHaveCount(0);
    await expect(page.getByText(/Word \d of \d/)).toHaveCount(0);
  });

  test('saves several games in parallel and deletes one on demand', async ({ page }) => {
    await page.goto('/undercover');
    await expect(page.getByRole('heading', { name: 'Your games.' })).toBeVisible();
    await expect(page.getByText('No saved games yet.')).toBeVisible();
    await expect(page.locator('.saved-game-card')).toHaveCount(0);

    // First game.
    await page.getByRole('link', { name: /new game/i }).click();
    await expect(page).toHaveURL(/\/undercover\/new$/);
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page).toHaveURL(/\/undercover\/play\/[^/]+$/);
    const firstGameUrl = page.url();

    // Second game, started without touching the first one.
    await page.getByRole('banner').getByRole('link', { name: 'All apps', exact: true }).click();
    await page.getByRole('link', { name: /play undercover/i }).click();
    await expect(page.getByRole('heading', { name: 'Your games.' })).toBeVisible();
    await expect(page.locator('.saved-game-card')).toHaveCount(1);
    await page.getByRole('link', { name: /new game/i }).click();
    await expect(page).toHaveURL(/\/undercover\/new$/);
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page).toHaveURL(/\/undercover\/play\/[^/]+$/);
    expect(page.url()).not.toBe(firstGameUrl);

    // Both games appear on the menu.
    await page.getByRole('banner').getByRole('link', { name: 'All apps', exact: true }).click();
    await page.getByRole('link', { name: /play undercover/i }).click();
    const cards = page.locator('.saved-game-card');
    await expect(cards).toHaveCount(2);

    // Deleting stays on the menu and leaves the other game intact.
    await cards.first().getByRole('button', { name: 'Delete game' }).click();
    await expect(cards).toHaveCount(1);
    await expect(page).toHaveURL(/\/undercover$/);

    await page.reload();
    await expect(page.locator('.saved-game-card')).toHaveCount(1);

    // The surviving card still resumes its game.
    await page.locator('.saved-game-card').first().getByRole('link').click();
    await expect(page).toHaveURL(/\/undercover\/play\/[^/]+$/);
    await expect(
      page.getByRole('button', { name: /show my word|end discussion & vote/i }),
    ).toBeVisible();
  });

  test('imports a game saved by the previous single-game build', async ({ page }) => {
    await page.goto('/undercover/new');
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page).toHaveURL(/\/undercover\/play\/[^/]+$/);

    // Pretend the game was written by the earlier single-save build.
    await page.evaluate(() => {
      const file = JSON.parse(localStorage.getItem('roundtable.undercover.games.v1') ?? 'null');
      localStorage.setItem(
        'roundtable.undercover.game.v1',
        JSON.stringify(file.games[0].snapshot),
      );
      localStorage.removeItem('roundtable.undercover.games.v1');
    });

    await page.goto('/undercover');
    await expect(page.locator('.saved-game-card')).toHaveCount(1);

    const storage = await page.evaluate(() => {
      const file = JSON.parse(localStorage.getItem('roundtable.undercover.games.v1') ?? 'null');
      return {
        legacy: localStorage.getItem('roundtable.undercover.game.v1'),
        games: file.games.length as number,
      };
    });
    expect(storage.legacy).toBeNull();
    expect(storage.games).toBe(1);
  });
});
