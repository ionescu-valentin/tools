import type { TranslationKey } from '../i18n/en';
import type {
  CrosswordCell,
  CrosswordClueBlock,
  CrosswordPuzzle,
  CrosswordWord,
  PlacedWord,
} from '../models/crossword.model';

export type Rng = () => number;

export type CrosswordLevel = 'easy' | 'medium' | 'hard';

export interface CrosswordConfig {
  size: number;
  wordCount: number;
  seconds: number;
  maxWordLength: number;
}

export const CROSSWORD_LEVELS: Record<CrosswordLevel, CrosswordConfig> = {
  easy: { size: 9, wordCount: 20, seconds: 360, maxWordLength: 5 },
  medium: { size: 11, wordCount: 32, seconds: 300, maxWordLength: 5 },
  hard: { size: 13, wordCount: 40, seconds: 240, maxWordLength: 6 },
};

export const CROSSWORD_LEVEL_OPTIONS: readonly {
  value: CrosswordLevel;
  labelKey: TranslationKey;
  detailKey: TranslationKey;
}[] = [
  {
    value: 'easy',
    labelKey: 'crosswords.level.easy',
    detailKey: 'crosswords.level.easyDetail',
  },
  {
    value: 'medium',
    labelKey: 'crosswords.level.medium',
    detailKey: 'crosswords.level.mediumDetail',
  },
  {
    value: 'hard',
    labelKey: 'crosswords.level.hard',
    detailKey: 'crosswords.level.hardDetail',
  },
];

const MIN_LENGTH = 2;
const MAX_LENGTH = 11;

/** Small deterministic PRNG (mulberry32) so puzzles can be replayed by seed. */
export function seededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(rng() * (index + 1));
    const current = result[index];
    result[index] = result[other];
    result[other] = current;
  }
  return result;
}

export function generateCrossword(
  words: readonly CrosswordWord[],
  config: CrosswordConfig,
  rng: Rng,
): CrosswordPuzzle {
  const pool = words.filter(
    (word) =>
      word.answer.length >= MIN_LENGTH &&
      word.answer.length <= Math.min(MAX_LENGTH, config.size, config.maxWordLength),
  );

  let best: PlacedWord[] = [];
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const placed = attemptLayout(pool, config, rng);
    if (placed.length > best.length) {
      best = placed;
    }
    if (placed.length >= config.wordCount) {
      return buildPuzzle(placed, config.size);
    }
  }

  if (best.length >= Math.min(6, config.wordCount)) {
    return buildPuzzle(best, config.size);
  }

  // Guaranteed fallback: one across word, so a puzzle always exists.
  const fallback = pool[Math.floor(rng() * pool.length)];
  if (!fallback) {
    throw new Error('The crossword word bank is empty.');
  }
  const row = Math.floor(config.size / 2);
  const col = Math.max(0, Math.floor((config.size - fallback.answer.length) / 2));
  const clueCell =
    row > 0
      ? { row: row - 1, col }
      : { row, col: col > 0 ? col - 1 : col + fallback.answer.length };
  const placed: PlacedWord[] = [
    {
      id: 'w0',
      answer: fallback.answer,
      clue: fallback.clue,
      row,
      col,
      direction: 'across',
      cells: Array.from({ length: fallback.answer.length }, (_, index) => ({
        row,
        col: col + index,
      })),
      clueCell,
    },
  ];
  return buildPuzzle(placed, config.size);
}

interface Candidate {
  row: number;
  col: number;
  direction: 'across' | 'down';
  crossings: number;
  distance: number;
}

function emptyGrid<T>(size: number, value: T): T[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => value));
}

function attemptLayout(
  pool: readonly CrosswordWord[],
  config: CrosswordConfig,
  rng: Rng,
): PlacedWord[] {
  const size = config.size;
  const grid = emptyGrid<string | null>(size, null);
  const reserved = new Set<string>();
  const placed: PlacedWord[] = [];
  const bank = shuffle(pool, rng)
    .slice(0, Math.min(pool.length, config.wordCount * 14))
    .sort((left, right) => right.answer.length - left.answer.length);

  const first = bank[0];
  if (!first || first.answer.length > size) {
    return placed;
  }

  const firstRow = Math.floor(size / 2);
  const firstCol = Math.floor((size - first.answer.length) / 2);
  const firstClue = findClueSide(firstRow, firstCol, 'across', grid, reserved, size);
  if (!firstClue) {
    return placed;
  }
  addWord(grid, placed, first, firstRow, firstCol, 'across', firstClue);
  reserved.add(firstClue);

  // Retry skipped words after each pass: a word that did not fit early can find
  // a new crossing once shorter words have filled the grid.
  let progress = true;
  let pass = 0;
  while (progress && placed.length < config.wordCount && pass < 6) {
    progress = false;
    for (const word of bank) {
      if (placed.length >= config.wordCount) {
        break;
      }
      if (placed.some((entry) => entry.answer === word.answer)) {
        continue;
      }
      const candidates = findPlacements(grid, word.answer, size, reserved);
      if (candidates.length === 0) {
        continue;
      }
      candidates.sort(
        (left, right) =>
          right.crossings - left.crossings ||
          left.distance - right.distance ||
          left.row - right.row ||
          left.col - right.col,
      );

      const viable = candidates
        .map((candidate) => ({
          candidate,
          clue: findClueSide(
            candidate.row,
            candidate.col,
            candidate.direction,
            grid,
            reserved,
            size,
          ),
        }))
        .filter((entry): entry is { candidate: Candidate; clue: string } => entry.clue !== null);

      const choice = viable[0];
      if (!choice) {
        continue;
      }

      addWord(
        grid,
        placed,
        word,
        choice.candidate.row,
        choice.candidate.col,
        choice.candidate.direction,
        choice.clue,
      );
      reserved.add(choice.clue);
      progress = true;
    }
    pass += 1;
  }

  return placed;
}

/**
 * The clue cell must touch the first letter. Prefer the cell behind the word so
 * the arrow is straight; otherwise use a perpendicular cell and a 90° elbow.
 * The cell in front of the word and the cell below the start are never used.
 */
function findClueSide(
  row: number,
  col: number,
  direction: 'across' | 'down',
  grid: readonly (readonly (string | null)[])[],
  reserved: ReadonlySet<string>,
  size: number,
): string | null {
  const sides =
    direction === 'across'
      ? [
          { row, col: col - 1 },
          { row: row - 1, col },
        ]
      : [
          { row: row - 1, col },
          { row, col: col - 1 },
          { row, col: col + 1 },
        ];

  for (const side of sides) {
    if (!isInside(side.row, side.col, size) || grid[side.row][side.col] !== null) {
      continue;
    }
    const key = `${side.row},${side.col}`;
    if (!reserved.has(key)) {
      return key;
    }
  }
  return null;
}

function addWord(
  grid: (string | null)[][],
  placed: PlacedWord[],
  word: CrosswordWord,
  row: number,
  col: number,
  direction: 'across' | 'down',
  clueKey: string,
): void {
  const stepRow = direction === 'down' ? 1 : 0;
  const stepCol = direction === 'across' ? 1 : 0;
  const cells = Array.from({ length: word.answer.length }, (_, index) => ({
    row: row + stepRow * index,
    col: col + stepCol * index,
  }));
  for (const [index, cell] of cells.entries()) {
    grid[cell.row][cell.col] = word.answer[index];
  }
  const [clueRow, clueCol] = clueKey.split(',').map(Number);
  placed.push({
    id: `w${placed.length}`,
    answer: word.answer,
    clue: word.clue,
    row,
    col,
    direction,
    cells,
    clueCell: { row: clueRow, col: clueCol },
  });
}

function findPlacements(
  grid: (string | null)[][],
  answer: string,
  size: number,
  reserved: ReadonlySet<string>,
): Candidate[] {
  const candidates: Candidate[] = [];
  const seen = new Set<string>();
  const center = (size - 1) / 2;

  for (let index = 0; index < answer.length; index += 1) {
    const letter = answer[index];
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        if (grid[row][col] !== letter) {
          continue;
        }
        for (const direction of ['across', 'down'] as const) {
          const startRow = direction === 'down' ? row - index : row;
          const startCol = direction === 'across' ? col - index : col;
          const key = `${startRow},${startCol},${direction}`;
          if (seen.has(key)) {
            continue;
          }
          seen.add(key);
          const crossings = canPlace(
            grid,
            answer,
            startRow,
            startCol,
            direction,
            size,
            reserved,
          );
          if (crossings === null || crossings === 0) {
            continue;
          }
          candidates.push({
            row: startRow,
            col: startCol,
            direction,
            crossings,
            distance: Math.abs(startRow - center) + Math.abs(startCol - center),
          });
        }
      }
    }
  }

  return candidates;
}

/** Returns the number of shared letters, or null when the placement is invalid. */
function canPlace(
  grid: (string | null)[][],
  answer: string,
  row: number,
  col: number,
  direction: 'across' | 'down',
  size: number,
  reserved: ReadonlySet<string>,
): number | null {
  const stepRow = direction === 'down' ? 1 : 0;
  const stepCol = direction === 'across' ? 1 : 0;
  const endRow = row + stepRow * (answer.length - 1);
  const endCol = col + stepCol * (answer.length - 1);

  if (row < 0 || col < 0 || endRow >= size || endCol >= size) {
    return null;
  }

  const beforeRow = row - stepRow;
  const beforeCol = col - stepCol;
  if (isInside(beforeRow, beforeCol, size) && grid[beforeRow][beforeCol] !== null) {
    return null;
  }
  const afterRow = endRow + stepRow;
  const afterCol = endCol + stepCol;
  if (isInside(afterRow, afterCol, size) && grid[afterRow][afterCol] !== null) {
    return null;
  }

  let crossings = 0;
  for (let index = 0; index < answer.length; index += 1) {
    const letter = answer[index];
    const cellRow = row + stepRow * index;
    const cellCol = col + stepCol * index;
    if (reserved.has(`${cellRow},${cellCol}`)) {
      return null;
    }
    const existing = grid[cellRow][cellCol];

    if (existing !== null) {
      if (existing !== letter) {
        return null;
      }
      crossings += 1;
      continue;
    }

    // A new letter may not sit beside another word running in parallel.
    if (direction === 'across') {
      if (cellRow > 0 && grid[cellRow - 1][cellCol] !== null) {
        return null;
      }
      if (cellRow < size - 1 && grid[cellRow + 1][cellCol] !== null) {
        return null;
      }
    } else {
      if (cellCol > 0 && grid[cellRow][cellCol - 1] !== null) {
        return null;
      }
      if (cellCol < size - 1 && grid[cellRow][cellCol + 1] !== null) {
        return null;
      }
    }
  }

  return crossings;
}

function isInside(row: number, col: number, size: number): boolean {
  return row >= 0 && col >= 0 && row < size && col < size;
}

function buildPuzzle(placed: readonly PlacedWord[], size: number): CrosswordPuzzle {
  const letters = emptyGrid<string | null>(size, null);
  const wordIds = emptyGrid<string[]>(size, []);
  const words = placed.map((word, index) => ({ ...word, id: `w${index}` }));

  for (const word of words) {
    for (const [index, cell] of word.cells.entries()) {
      letters[cell.row][cell.col] = word.answer[index];
      wordIds[cell.row][cell.col] = [...wordIds[cell.row][cell.col], word.id];
    }
  }

  const clueByWord = new Map<string, string>();
  for (const word of words) {
    if (word.clueCell) {
      clueByWord.set(word.id, `${word.clueCell.row},${word.clueCell.col}`);
    }
  }
  const clueCells = new Set(clueByWord.values());

  const clueWordByCell = new Map<string, string>();
  for (const [wordId, key] of clueByWord) {
    clueWordByCell.set(key, wordId);
  }

  const clues: CrosswordClueBlock[] = [];
  for (const word of words) {
    const key = clueByWord.get(word.id);
    if (!key) {
      continue;
    }
    const [row, col] = key.split(',').map(Number);
    clues.push({
      wordId: word.id,
      row,
      col,
      rows: 1,
      cols: 1,
      arrow: arrowFor({ row, col }, word),
    });
  }

  const cells: CrosswordCell[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const key = `${row},${col}`;
      if (letters[row][col] !== null) {
        cells.push({
          row,
          col,
          letter: letters[row][col],
          wordIds: wordIds[row][col],
          kind: 'letter',
          clueWordId: null,
        });
      } else if (clueWordByCell.has(key)) {
        cells.push({
          row,
          col,
          letter: null,
          wordIds: [],
          kind: 'clue',
          clueWordId: clueWordByCell.get(key) ?? null,
        });
      } else {
        cells.push({
          row,
          col,
          letter: null,
          wordIds: [],
          kind: 'blocked',
          clueWordId: null,
        });
      }
    }
  }

  return { size, words, clues, cells };
}

function arrowFor(
  clueCell: { row: number; col: number },
  word: PlacedWord,
): 'right' | 'down' | 'down-right' | 'right-down' | 'left-down' {
  const start = word.cells[0];
  const clueAbove = clueCell.row === start.row - 1 && clueCell.col === start.col;
  const clueLeft = clueCell.row === start.row && clueCell.col === start.col - 1;
  const clueRight = clueCell.row === start.row && clueCell.col === start.col + 1;

  if (word.direction === 'across') {
    if (clueLeft) {
      return 'right';
    }
    if (clueAbove) {
      return 'down-right';
    }
  } else {
    if (clueAbove) {
      return 'down';
    }
    if (clueLeft) {
      return 'right-down';
    }
    if (clueRight) {
      return 'left-down';
    }
  }
  return 'right';
}
