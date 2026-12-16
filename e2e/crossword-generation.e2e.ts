import { expect, test } from '@playwright/test';
import type { CrosswordWord } from '../src/app/models/crossword.model';
import {
  CROSSWORD_LEVELS,
  type CrosswordLevel,
  generateCrossword,
  seededRng,
} from '../src/app/utils/crossword.utils';

// A self-contained bank keeps the generator test independent of shipped content.
const ANSWERS = [
  'AM', 'AN', 'AS', 'AT', 'BE', 'BY', 'DO', 'GO', 'HE', 'HI', 'IF', 'IN', 'IS',
  'IT', 'ME', 'MY', 'NO', 'OF', 'ON', 'OR', 'SO', 'TO', 'UP', 'US', 'WE', 'OH',
  'HA', 'OX', 'TV', 'OK',
  'CAT', 'DOG', 'SUN', 'MOON', 'STAR', 'TREE', 'ROCK', 'SAND', 'WIND', 'RAIN',
  'SNOW', 'FIRE', 'LAKE', 'HILL', 'CAVE', 'BOAT', 'SHIP', 'ROAD', 'PARK', 'BARN',
  'FORT', 'MILL', 'GATE', 'WALL', 'ROOF', 'DESK', 'LAMP', 'FORK', 'BOWL', 'CUP',
  'JAR', 'MAP', 'KEY', 'ROPE', 'WIRE', 'NAIL', 'BELL', 'DRUM', 'HARP', 'FLUTE',
  'PIANO', 'CELLO', 'ORGAN', 'CHAIR', 'TABLE', 'SHELF', 'CLOCK', 'PHONE', 'RADIO',
  'BREAD', 'CHEESE', 'APPLE', 'GRAPE', 'LEMON', 'PEACH', 'BERRY', 'HONEY', 'SUGAR',
  'SALT', 'PEPPER', 'BUTTER', 'CHEF', 'PLATE', 'SPOON', 'KNIFE', 'GLASS', 'BOTTLE',
  'PLANET', 'ORANGE', 'GARDEN', 'ROCKET', 'WINTER', 'SUMMER', 'PENCIL', 'GUITAR',
  'CASTLE', 'FOREST', 'ISLAND', 'MARKET', 'MIRROR', 'NUMBER', 'OBJECT', 'POCKET',
  'RABBIT', 'SILVER', 'TUNNEL', 'VIOLIN', 'WINDOW', 'YELLOW', 'ANCHOR', 'BRIDGE',
  'CAMERA', 'CANDLE', 'DINNER', 'ENGINE', 'FABRIC', 'FLOWER', 'GALAXY', 'HARBOR',
  'JUNGLE', 'KETTLE', 'LADDER', 'MAGNET', 'NEEDLE', 'OYSTER', 'PARROT', 'QUARRY',
  'RIBBON', 'SAILOR', 'TEMPLE', 'UMBRELLA', 'VALLEY', 'WALNUT', 'YOGURT', 'ZEBRA',
  'BASKET', 'CACTUS', 'DOLPHIN', 'ELEPHANT', 'FEATHER', 'GIRAFFE', 'HAMSTER',
  'ICEBERG', 'JOURNAL', 'KITCHEN', 'LANTERN', 'MACHINE', 'NETWORK', 'OCTOPUS',
  'PENGUIN', 'QUARTER', 'RAINBOW', 'SPIDER', 'TRAFFIC', 'UNICORN', 'VOLCANO',
  'WHISPER', 'YARD', 'ZIGZAG', 'AIRPORT', 'BALCONY', 'COMPASS', 'DIAMOND',
  'EMERALD', 'FREEDOM', 'GLACIER', 'HORIZON', 'IMAGINE', 'JOURNEY',
];
const WORDS: CrosswordWord[] = ANSWERS.map((answer) => ({
  answer,
  clue: `Clue for ${answer.toLowerCase()}`,
}));

const LEVELS: readonly CrosswordLevel[] = ['easy', 'medium', 'hard'];

test('crossword generation builds valid, connected grids at every level', () => {
  for (const level of LEVELS) {
    const config = CROSSWORD_LEVELS[level];

    for (let seed = 1; seed <= 12; seed += 1) {
      const puzzle = generateCrossword(WORDS, config, seededRng(seed), { miniFill: false });
      const context = `${level} seed ${seed}`;

      expect(puzzle.size, context).toBe(config.size);
      expect(puzzle.words.length, context).toBeGreaterThanOrEqual(6);

      const answers = puzzle.words.map((word) => word.answer);
      expect(new Set(answers).size, `${context} duplicate answers`).toBe(answers.length);

      const letterCells = new Map<string, string>();
      for (const word of puzzle.words) {
        expect(word.cells.length, `${context} ${word.answer} length`).toBe(word.answer.length);

        for (const [index, cell] of word.cells.entries()) {
          expect(cell.row, context).toBeGreaterThanOrEqual(0);
          expect(cell.col, context).toBeGreaterThanOrEqual(0);
          expect(cell.row, context).toBeLessThan(puzzle.size);
          expect(cell.col, context).toBeLessThan(puzzle.size);

          const key = `${cell.row},${cell.col}`;
          const expected = word.answer[index];
          const existing = letterCells.get(key);
          if (existing !== undefined) {
            expect(existing, `${context} crossing ${key}`).toBe(expected);
          }
          letterCells.set(key, expected);
        }
      }

      expect(puzzle.clues.length, `${context} clue count`).toBe(puzzle.words.length);
      const cluesByWord = new Map(puzzle.clues.map((clue) => [clue.wordId, clue]));
      for (const word of puzzle.words) {
        expect(cluesByWord.has(word.id), `${context} ${word.answer} clue`).toBe(true);
      }
      const clueWords = new Set<string>();
      const cluesByCell = new Map<
        string,
        Array<(typeof puzzle.clues)[number]>
      >();
      for (const clue of puzzle.clues) {
        const word = puzzle.words.find((entry) => entry.id === clue.wordId);
        expect(word, `${context} clue word`).toBeTruthy();
        if (!word) {
          continue;
        }
        const start = word.cells[0];
        expect(
          Math.abs(clue.row - start.row) + Math.abs(clue.col - start.col),
          `${context} clue ${clue.row},${clue.col} not adjacent to ${word.answer}`,
        ).toBe(1);
        expect(clue.row, `${context} clue below start`).toBeLessThanOrEqual(start.row);
        const allowed =
          (clue.row === start.row - 1 && clue.col === start.col) ||
          (clue.row === start.row && clue.col === start.col - 1) ||
          (word.direction === 'down' &&
            clue.row === start.row &&
            clue.col === start.col + 1);
        expect(allowed, `${context} clue side for ${word.answer}`).toBe(true);
        expect(
          ['right', 'down', 'down-right', 'right-down', 'left-down'],
          `${context} arrow for ${word.answer}`,
        ).toContain(clue.arrow);
        expect(clue.rows, `${context} clue rows`).toBe(1);
        expect(clue.cols, `${context} clue cols`).toBe(1);
        expect(clueWords.has(clue.wordId), `${context} duplicate clue`).toBe(false);
        clueWords.add(clue.wordId);

        expect(clue.row, context).toBeGreaterThanOrEqual(0);
        expect(clue.col, context).toBeGreaterThanOrEqual(0);
        expect(clue.row, context).toBeLessThan(puzzle.size);
        expect(clue.col, context).toBeLessThan(puzzle.size);
        const key = `${clue.row},${clue.col}`;
        expect(letterCells.has(key), `${context} clue over letter`).toBe(false);
        const cellClues = cluesByCell.get(key) ?? [];
        cellClues.push(clue);
        cluesByCell.set(key, cellClues);
      }

      for (const [key, cellClues] of cluesByCell) {
        expect(cellClues.length, `${context} clues at ${key}`).toBeLessThanOrEqual(2);
        if (cellClues.length === 2) {
          const arrows = cellClues.map((clue) => clue.arrow).sort();
          expect(arrows, `${context} shared clue arrows at ${key}`).toEqual([
            'down',
            'right',
          ]);
        }
      }
    }
  }
});

test('a selected theme biases answers without replacing the generic fill', () => {
  const themeWords = WORDS.filter(
    (word) => word.answer.length >= 4 && word.answer.length <= 6,
  );
  const config = CROSSWORD_LEVELS.easy;

  for (let seed = 1; seed <= 3; seed += 1) {
    const puzzle = generateCrossword(WORDS, config, seededRng(seed), {
      themeWords,
      themeId: 'animals',
      miniFill: false,
    });
    const themedWords = puzzle.words.filter((word) => word.theme);
    const totalLetters = puzzle.words.reduce(
      (total, word) => total + word.answer.length,
      0,
    );
    const themeLetters = themedWords.reduce(
      (total, word) => total + word.answer.length,
      0,
    );

    expect(puzzle.themeId).toBe('animals');
    expect(themedWords.length, `seed ${seed} themed answers`).toBeGreaterThanOrEqual(5);
    expect(themeLetters / totalLetters, `seed ${seed} theme letter share`).toBeGreaterThan(
      0.3,
    );
    expect(themedWords.length, `seed ${seed} still has generic fill`).toBeLessThan(
      puzzle.words.length,
    );
  }
});

test('difficulty changes vocabulary, not only grid size', () => {
  const base = {
    size: 9,
    wordCount: 20,
    maxWords: 24,
    seconds: 360,
    maxWordLength: 9,
    themeShare: 0,
  };

  let easyLength = 0;
  let hardLength = 0;
  let easyCount = 0;
  let hardCount = 0;
  for (let seed = 1; seed <= 8; seed += 1) {
    const easy = generateCrossword(
      WORDS,
      { ...base, difficulty: 'easy' },
      seededRng(seed),
      { miniFill: false },
    );
    const hard = generateCrossword(
      WORDS,
      { ...base, difficulty: 'hard' },
      seededRng(seed),
      { miniFill: false },
    );
    for (const word of easy.words) {
      easyLength += word.answer.length;
      easyCount += 1;
    }
    for (const word of hard.words) {
      hardLength += word.answer.length;
      hardCount += 1;
    }
  }

  expect(hardCount, 'hard placed answers').toBeGreaterThan(0);
  expect(easyCount, 'easy placed answers').toBeGreaterThan(0);
  expect(hardLength / hardCount, 'hard average answer length').toBeGreaterThan(
    easyLength / easyCount + 0.4,
  );
});

test('the same seed produces the same puzzle', () => {
  const config = CROSSWORD_LEVELS.medium;
  const first = generateCrossword(WORDS, config, seededRng(42), { miniFill: false });
  const second = generateCrossword(WORDS, config, seededRng(42), { miniFill: false });

  expect(second.words.map((word) => word.answer)).toEqual(
    first.words.map((word) => word.answer),
  );
  expect(second.cells).toEqual(first.cells);
  expect(second.clues).toEqual(first.clues);
});
