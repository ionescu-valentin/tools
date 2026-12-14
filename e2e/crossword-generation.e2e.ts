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
      const puzzle = generateCrossword(WORDS, config, seededRng(seed));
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
      const occupied = new Set<string>();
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

        for (let row = clue.row; row < clue.row + clue.rows; row += 1) {
          for (let col = clue.col; col < clue.col + clue.cols; col += 1) {
            expect(row, context).toBeGreaterThanOrEqual(0);
            expect(col, context).toBeGreaterThanOrEqual(0);
            expect(row, context).toBeLessThan(puzzle.size);
            expect(col, context).toBeLessThan(puzzle.size);

            const key = `${row},${col}`;
            expect(letterCells.has(key), `${context} clue over letter`).toBe(false);
            expect(occupied.has(key), `${context} overlapping clues`).toBe(false);
            occupied.add(key);
          }
        }
      }
    }
  }
});

test('the same seed produces the same puzzle', () => {
  const config = CROSSWORD_LEVELS.medium;
  const first = generateCrossword(WORDS, config, seededRng(42));
  const second = generateCrossword(WORDS, config, seededRng(42));

  expect(second.words.map((word) => word.answer)).toEqual(
    first.words.map((word) => word.answer),
  );
  expect(second.cells).toEqual(first.cells);
  expect(second.clues).toEqual(first.clues);
});
