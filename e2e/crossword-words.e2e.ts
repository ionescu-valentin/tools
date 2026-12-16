import { expect, test } from '@playwright/test';
import { CROSSWORD_CATALOG } from '../src/app/data/crossword-catalog';
import {
  CROSSWORD_CATEGORIES,
  CROSSWORD_THEMES,
  CROSSWORD_WORDS,
  getTheme,
} from '../src/app/data/crossword-words';
import { EN } from '../src/app/i18n/en';
import { RO } from '../src/app/i18n/ro';
import {
  CROSSWORD_LEVELS,
  seededRng,
  wordDifficulty,
} from '../src/app/utils/crossword.utils';
import {
  catalogTemplateFor,
  generateCatalogCrossword,
} from '../src/app/utils/crossword-catalog.utils';
import { normalizeCrosswordAnswer } from '../src/app/utils/crossword-letters';

const ENGLISH_ANSWER = /^[A-Z]{2,12}$/;
const ROMANIAN_ANSWER = /^[A-Z]{2,12}$/;

/** True when the clue uses the answer as a standalone word, not merely inside another word. */
function leaksAnswer(clue: string, answer: string): boolean {
  const escaped = answer
    .toLocaleLowerCase()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, 'u').test(
    clue.toLocaleLowerCase(),
  );
}

test('each category ships at least 200 unique English crossword entries', () => {
  expect(CROSSWORD_CATEGORIES).toHaveLength(10);

  for (const category of CROSSWORD_CATEGORIES) {
    expect(category.words.length, category.name).toBeGreaterThanOrEqual(200);
    const answers = category.words.map((word) => word.answer);
    expect(new Set(answers).size, `${category.name} duplicates`).toBe(category.words.length);

    for (const word of category.words) {
      expect(word.answer, `${category.name} answer`).toMatch(ENGLISH_ANSWER);
      expect(word.clue.trim().length, `${word.answer} clue`).toBeGreaterThan(0);
    }
  }
});

test('Romanian crossword answers are folded to base A-Z letters', () => {
  expect(normalizeCrosswordAnswer('ĂÂÎȘȚăâîșț')).toBe('AAISTAAIST');
  expect(normalizeCrosswordAnswer('ȘI')).toBe('SI');
  expect(normalizeCrosswordAnswer('MĂ')).toBe('MA');

  for (const word of CROSSWORD_WORDS.ro) {
    expect(word.answer, `${word.answer} has diacritics`).not.toMatch(/[ĂÂÎȘȚ]/);
    expect(word.answer, `${word.answer} is not A-Z`).toMatch(ROMANIAN_ANSWER);
  }
});

test('both language banks are large and well formed', () => {
  for (const language of ['en', 'ro'] as const) {
    const words = CROSSWORD_WORDS[language];
    const pattern = language === 'en' ? ENGLISH_ANSWER : ROMANIAN_ANSWER;

    expect(words.length, `${language} bank size`).toBeGreaterThanOrEqual(5000);

    const answers = words.map((word) => word.answer);
    expect(new Set(answers).size, `${language} duplicate answers`).toBe(answers.length);

    for (const word of words) {
      expect(word.answer, `${language} ${word.answer}`).toMatch(pattern);
      expect(word.clue.trim().length, `${language} ${word.answer} clue`).toBeGreaterThan(0);

      const clueWords = word.clue.trim().split(/\s+/).length;
      expect(clueWords, `${language} ${word.answer} clue length`).toBeGreaterThanOrEqual(2);
      expect(clueWords, `${language} ${word.answer} clue length`).toBeLessThanOrEqual(14);
      expect(
        leaksAnswer(word.clue, word.answer),
        `${language} ${word.answer} leaks the answer`,
      ).toBe(false);
    }
  }
});

test('short answers and hidden-word pun fillers are plentiful', () => {
  for (const language of ['en', 'ro'] as const) {
    const words = CROSSWORD_WORDS[language];
    const count = (length: number) =>
      words.filter((word) => word.answer.length === length).length;

    expect(count(2), `${language} two-letter answers`).toBeGreaterThanOrEqual(250);
    expect(count(3), `${language} three-letter answers`).toBeGreaterThanOrEqual(500);
    expect(count(4), `${language} four-letter answers`).toBeGreaterThanOrEqual(800);

    const puns = words.filter((word) =>
      /^(Start|Middle|End) of |^(Început|Mijloc|Sfârșit) de /.test(word.clue),
    );
    expect(puns.length, `${language} hidden-word puns`).toBeGreaterThanOrEqual(200);
  }
});

test('interjection answers use wordplay rather than generic labels', () => {
  const generic =
    /^(Exclamation|Interjection|Sound of|Exclamație|Interjecție)\b/iu;
  for (const language of ['en', 'ro'] as const) {
    for (const word of CROSSWORD_WORDS[language]) {
      expect(
        generic.test(word.clue),
        `${language} ${word.answer} has a generic exclamation clue: ${word.clue}`,
      ).toBe(false);
    }
  }
});

test('themes are complete, unique and localized', () => {
  expect(CROSSWORD_THEMES).toHaveLength(14);
  expect(new Set(CROSSWORD_THEMES.map((theme) => theme.id)).size).toBe(14);

  for (const theme of CROSSWORD_THEMES) {
    expect(theme.words.en.length, `${theme.id} EN size`).toBeGreaterThanOrEqual(220);
    expect(theme.words.ro.length, `${theme.id} RO size`).toBeGreaterThanOrEqual(220);
    expect(EN[theme.labelKey], `${theme.id} EN label`).toBeTruthy();
    expect(RO[theme.labelKey], `${theme.id} RO label`).toBeTruthy();

    for (const language of ['en', 'ro'] as const) {
      const answers = theme.words[language].map((word) => word.answer);
      expect(new Set(answers).size, `${theme.id} ${language} duplicates`).toBe(
        answers.length,
      );
    }
  }
});

test('the catalog has unique curated grids with known themes', () => {
  const themeIds = new Set(CROSSWORD_THEMES.map((theme) => theme.id));
  expect(CROSSWORD_CATALOG.length).toBeGreaterThanOrEqual(12);
  expect(new Set(CROSSWORD_CATALOG.map((entry) => entry.id)).size).toBe(
    CROSSWORD_CATALOG.length,
  );
  expect(new Set(CROSSWORD_CATALOG.map((entry) => entry.seed)).size).toBe(
    CROSSWORD_CATALOG.length,
  );
  for (const entry of CROSSWORD_CATALOG) {
    expect(themeIds.has(entry.themeId), `${entry.id} theme`).toBe(true);
    expect(['easy', 'medium', 'hard'], `${entry.id} level`).toContain(entry.level);
    expect(['timed', 'free'], `${entry.id} mode`).toContain(entry.mode);
    const template = catalogTemplateFor(CROSSWORD_LEVELS[entry.level].size, entry.seed, entry.templateId);
    expect(template.id, `${entry.id} template`).toBe(entry.templateId);
    expect(template.size, `${entry.id} template size`).toBe(CROSSWORD_LEVELS[entry.level].size);
  }
  const layoutsBySize = new Map<number, Set<string>>();
  for (const entry of CROSSWORD_CATALOG) {
    const size = CROSSWORD_LEVELS[entry.level].size;
    const template = catalogTemplateFor(size, entry.seed, entry.templateId);
    const layouts = layoutsBySize.get(size) ?? new Set<string>();
    layouts.add(template.rows.join('|'));
    layoutsBySize.set(size, layouts);
  }
  for (const [size, layouts] of layoutsBySize) {
    const count = CROSSWORD_CATALOG.filter(
      (entry) => CROSSWORD_LEVELS[entry.level].size === size,
    ).length;
    expect(layouts.size, `${size}x${size} layouts are distinct`).toBe(count);
  }
});

test('catalog grids are pattern-first zero-block puzzles in both languages', () => {
  const difficultyByLevel: Record<string, number[]> = { easy: [], medium: [], hard: [] };

  for (const language of ['en', 'ro'] as const) {
    for (const entry of CROSSWORD_CATALOG) {
      const theme = getTheme(entry.themeId);
      expect(theme, `${entry.id} theme lookup`).toBeTruthy();
      if (!theme) {
        continue;
      }
      const config = CROSSWORD_LEVELS[entry.level];
      const puzzle = generateCatalogCrossword(
        CROSSWORD_WORDS[language],
        config,
        seededRng(entry.seed),
        {
          themeWords: theme.words[language],
          themeId: entry.themeId,
          seed: entry.seed,
          language,
          templateId: entry.templateId,
        },
      );
      const context = `${language} ${entry.id}`;

      expect(puzzle.size, `${context} size`).toBe(config.size);
      expect(puzzle.cells, `${context} cell count`).toHaveLength(puzzle.size * puzzle.size);
      expect(
        puzzle.cells.filter((cell) => cell.kind === 'blocked').length,
        `${context} blocked cells`,
      ).toBe(0);
      expect(
        puzzle.cells.every((cell) => cell.kind === 'letter' || cell.kind === 'clue'),
        `${context} all cells used`,
      ).toBe(true);

      const letterAt = new Map<string, string>();
      for (const word of puzzle.words) {
        expect(word.answer.length, `${context} ${word.answer} length`).toBe(
          word.cells.length,
        );
        for (const [index, cell] of word.cells.entries()) {
          const key = `${cell.row},${cell.col}`;
          const expected = word.answer[index];
          const existing = letterAt.get(key);
          if (existing !== undefined) {
            expect(existing, `${context} crossing at ${key}`).toBe(expected);
          }
          letterAt.set(key, expected);
        }
      }
      for (const cell of puzzle.cells) {
        if (cell.kind === 'letter') {
          expect(
            letterAt.get(`${cell.row},${cell.col}`),
            `${context} letter cell ${cell.row},${cell.col}`,
          ).toBe(cell.letter);
        }
      }

      const answers = puzzle.words.map((word) => word.answer);
      expect(new Set(answers).size, `${context} duplicate answers`).toBe(answers.length);

      // Every maximal letter run must be a clued word (no accidental runs).
      const runs = new Map<string, string>();
      for (let row = 0; row < puzzle.size; row += 1) {
        let col = 0;
        while (col < puzzle.size) {
          if (!letterAt.has(`${row},${col}`)) {
            col += 1;
            continue;
          }
          let end = col;
          while (letterAt.has(`${row},${end + 1}`)) {
            end += 1;
          }
          if (end > col) {
            let answer = '';
            for (let x = col; x <= end; x += 1) {
              answer += letterAt.get(`${row},${x}`) ?? '';
            }
            runs.set(`across:${row},${col}`, answer);
          }
          col = end + 1;
        }
      }
      for (let col = 0; col < puzzle.size; col += 1) {
        let row = 0;
        while (row < puzzle.size) {
          if (!letterAt.has(`${row},${col}`)) {
            row += 1;
            continue;
          }
          let end = row;
          while (letterAt.has(`${end + 1},${col}`)) {
            end += 1;
          }
          if (end > row) {
            let answer = '';
            for (let y = row; y <= end; y += 1) {
              answer += letterAt.get(`${y},${col}`) ?? '';
            }
            runs.set(`down:${row},${col}`, answer);
          }
          row = end + 1;
        }
      }
      expect(runs.size, `${context} run count`).toBe(puzzle.words.length);
      for (const word of puzzle.words) {
        expect(
          runs.get(`${word.direction}:${word.row},${word.col}`),
          `${context} ${word.answer} run`,
        ).toBe(word.answer);
      }

      expect(puzzle.clues.length, `${context} clue count`).toBe(puzzle.words.length);
      const wordById = new Map(puzzle.words.map((word) => [word.id, word]));
      const clueCellOwners = new Map<string, typeof puzzle.clues>();
      const wordClueCounts = new Map<string, number>();
      for (const clue of puzzle.clues) {
        const word = wordById.get(clue.wordId);
        expect(word, `${context} clue word`).toBeTruthy();
        if (!word) {
          continue;
        }
        const start = word.cells[0];
        expect(
          Math.abs(clue.row - start.row) + Math.abs(clue.col - start.col),
          `${context} ${word.answer} clue adjacency`,
        ).toBe(1);
        const allowedSide =
          (clue.row === start.row - 1 && clue.col === start.col) ||
          (clue.row === start.row && clue.col === start.col - 1) ||
          (word.direction === 'down' &&
            clue.row === start.row &&
            clue.col === start.col + 1);
        expect(allowedSide, `${context} ${word.answer} clue side`).toBe(true);
        expect(clue.row, `${context} clue below ${word.answer}`).toBeLessThanOrEqual(
          start.row,
        );
        expect(
          ['right', 'down', 'down-right', 'right-down', 'left-down'],
          `${context} ${word.answer} arrow`,
        ).toContain(clue.arrow);
        const clueKey = `${clue.row},${clue.col}`;
        expect(letterAt.has(clueKey), `${context} clue over letter`).toBe(false);
        expect(
          puzzle.cells[clue.row * puzzle.size + clue.col].kind,
          `${context} clue cell kind`,
        ).toBe('clue');
        clueCellOwners.set(clueKey, [
          ...(clueCellOwners.get(clueKey) ?? []),
          clue,
        ]);
        wordClueCounts.set(word.id, (wordClueCounts.get(word.id) ?? 0) + 1);
      }
      for (const word of puzzle.words) {
        expect(
          wordClueCounts.get(word.id),
          `${context} ${word.answer} clue count`,
        ).toBe(1);
      }
      for (const [key, owners] of clueCellOwners) {
        expect(owners.length, `${context} clues at ${key}`).toBeLessThanOrEqual(2);
        if (owners.length === 2) {
          expect(
            owners.map((clue) => clue.arrow).sort(),
            `${context} shared arrows at ${key}`,
          ).toEqual(['down', 'right']);
        }
      }
      expect(
        clueCellOwners.size,
        `${context} every clue cell used`,
      ).toBe(puzzle.cells.filter((cell) => cell.kind === 'clue').length);

      const themeAnswers = new Set(theme.words[language].map((word) => word.answer));
      const themed = puzzle.words.filter((word) => word.theme);
      for (const word of puzzle.words) {
        expect(word.theme, `${context} ${word.answer} theme flag`).toBe(
          themeAnswers.has(word.answer),
        );
      }
      const totalLetters = puzzle.words.reduce(
        (sum, word) => sum + word.answer.length,
        0,
      );
      const themeLetters = themed.reduce((sum, word) => sum + word.answer.length, 0);
      expect(themed.length, `${context} themed answers`).toBeGreaterThanOrEqual(5);
      expect(themed.length, `${context} generic fill`).toBeLessThan(
        puzzle.words.length,
      );
      expect(themeLetters / totalLetters, `${context} theme letter share`).toBeGreaterThan(
        0.3,
      );

      const averageDifficulty =
        puzzle.words.reduce((sum, word) => sum + wordDifficulty(word), 0) /
        puzzle.words.length;
      difficultyByLevel[entry.level].push(averageDifficulty);
    }
  }

  const average = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  expect(average(difficultyByLevel['medium'])).toBeGreaterThan(
    average(difficultyByLevel['easy']) + 2,
  );
  expect(average(difficultyByLevel['hard'])).toBeGreaterThan(
    average(difficultyByLevel['medium']),
  );

  const firstEntry = CROSSWORD_CATALOG[0];
  const firstTheme = getTheme(firstEntry.themeId);
  if (firstTheme) {
    const options = {
      themeWords: firstTheme.words.en,
      themeId: firstEntry.themeId,
      seed: firstEntry.seed,
      language: 'en' as const,
      templateId: firstEntry.templateId,
    };
    const first = generateCatalogCrossword(
      CROSSWORD_WORDS.en,
      CROSSWORD_LEVELS[firstEntry.level],
      seededRng(firstEntry.seed),
      options,
    );
    const second = generateCatalogCrossword(
      CROSSWORD_WORDS.en,
      CROSSWORD_LEVELS[firstEntry.level],
      seededRng(firstEntry.seed),
      options,
    );
    expect(second.cells).toEqual(first.cells);
    expect(second.words.map((word) => word.answer)).toEqual(
      first.words.map((word) => word.answer),
    );
  }
});
