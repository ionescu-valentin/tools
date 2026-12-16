import type { TranslationKey } from '../i18n/en';
import type {
  CrosswordArrow,
  CrosswordCell,
  CrosswordClueBlock,
  CrosswordPuzzle,
  CrosswordWord,
  PlacedWord,
} from '../models/crossword.model';

export type Rng = () => number;

export type CrosswordLevel = 'easy' | 'medium' | 'hard';

export type CrosswordDifficulty = 'easy' | 'medium' | 'hard';

export interface CrosswordConfig {
  size: number;
  /** Target number of answers before gap repair starts. */
  wordCount: number;
  /** Hard ceiling, including short words added to close blocked cells. */
  maxWords: number;
  seconds: number;
  maxWordLength: number;
  /** Share of answers taken from the puzzle theme. */
  themeShare: number;
  /** Vocabulary band: easy favours short common words, hard favours rarer ones. */
  difficulty: CrosswordDifficulty;
}

export const CROSSWORD_LEVELS: Record<CrosswordLevel, CrosswordConfig> = {
  easy: {
    size: 9,
    wordCount: 20,
    maxWords: 26,
    seconds: 360,
    maxWordLength: 8,
    themeShare: 0.55,
    difficulty: 'easy',
  },
  medium: {
    size: 11,
    wordCount: 30,
    maxWords: 38,
    seconds: 300,
    maxWordLength: 9,
    themeShare: 0.55,
    difficulty: 'medium',
  },
  hard: {
    size: 13,
    wordCount: 38,
    maxWords: 48,
    seconds: 240,
    maxWordLength: 10,
    themeShare: 0.5,
    difficulty: 'hard',
  },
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
const MAX_LENGTH = 12;
const ATTEMPTS = 34;
const LENGTH_BUCKETS: Record<number, number> = {
  2: 0.24,
  3: 0.26,
  4: 0.22,
  5: 0.14,
  6: 0.09,
  7: 0.03,
  8: 0.02,
};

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

interface GenerateOptions {
  /** Answers that belong to the puzzle's theme. */
  themeWords?: readonly CrosswordWord[];
  themeId?: string | null;
  /** Turn leftover blocked cells into small clued answers. Defaults to true. */
  miniFill?: boolean;
}

interface Buckets {
  all: Map<number, CrosswordWord[]>;
  theme: Map<number, CrosswordWord[]>;
  byAnswer: Map<string, CrosswordWord>;
  scores: Map<string, number>;
  themeAnswers: Set<string>;
}

interface PlacementCandidate {
  row: number;
  col: number;
  direction: 'across' | 'down';
  crossings: number;
  newLetters: number;
  distance: number;
  clueKey: string;
  score: number;
}

interface AttemptResult {
  placed: PlacedWord[];
  blocked: number;
  letters: number;
  themeCount: number;
  crossings: number;
}

export function generateCrossword(
  words: readonly CrosswordWord[],
  config: CrosswordConfig,
  rng: Rng,
  options: GenerateOptions = {},
): CrosswordPuzzle {
  const maxLength = Math.min(MAX_LENGTH, config.size, config.maxWordLength);
  const pool = words.filter(
    (word) => word.answer.length >= MIN_LENGTH && word.answer.length <= maxLength,
  );
  const themeWords = (options.themeWords ?? []).filter(
    (word) => word.answer.length >= MIN_LENGTH && word.answer.length <= maxLength,
  );

  if (pool.length === 0) {
    throw new Error('The crossword word bank is empty.');
  }

  const buckets = buildBuckets(pool, themeWords);
  let best: AttemptResult | null = null;

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const result = attemptLayout(buckets, config, rng, attempt, options.miniFill !== false);
    if (!best || isBetter(result, best, config)) {
      best = result;
    }
    if (best.blocked === 0 && best.themeCount >= themeTarget(config)) {
      break;
    }
  }

  const placed = best?.placed ?? [];
  if (placed.length >= Math.min(6, config.wordCount)) {
    return buildPuzzle(placed, config.size, options.themeId ?? null);
  }

  return buildPuzzle(fallbackLayout(pool, config, rng), config.size, options.themeId ?? null);
}

function themeTarget(config: CrosswordConfig): number {
  return Math.ceil(config.wordCount * config.themeShare);
}

function isBetter(next: AttemptResult, current: AttemptResult, config: CrosswordConfig): boolean {
  const target = themeTarget(config);
  const nextThemeMet = next.themeCount >= target;
  const currentThemeMet = current.themeCount >= target;
  if (nextThemeMet !== currentThemeMet) {
    return nextThemeMet;
  }
  if (next.blocked !== current.blocked) {
    return next.blocked < current.blocked;
  }
  const nextThemeGap = Math.max(0, target - next.themeCount);
  const currentThemeGap = Math.max(0, target - current.themeCount);
  if (nextThemeGap !== currentThemeGap) {
    return nextThemeGap < currentThemeGap;
  }
  if (next.placed.length !== current.placed.length) {
    return next.placed.length > current.placed.length;
  }
  return next.crossings > current.crossings;
}

function buildBuckets(
  pool: readonly CrosswordWord[],
  themeWords: readonly CrosswordWord[],
): Buckets {
  const all = new Map<number, CrosswordWord[]>();
  const theme = new Map<number, CrosswordWord[]>();
  const byAnswer = new Map<string, CrosswordWord>();
  const scores = new Map<string, number>();
  const themeAnswers = new Set<string>();
  for (const word of pool) {
    pushBucket(all, word.answer.length, word);
    if (!byAnswer.has(word.answer)) {
      byAnswer.set(word.answer, word);
      scores.set(word.answer, wordDifficulty(word));
    }
  }
  for (const word of themeWords) {
    pushBucket(theme, word.answer.length, word);
    themeAnswers.add(word.answer);
    if (!byAnswer.has(word.answer)) {
      byAnswer.set(word.answer, word);
      scores.set(word.answer, wordDifficulty(word));
    }
  }
  return { all, theme, byAnswer, scores, themeAnswers };
}

const RARE_LETTERS = new Set(['J', 'K', 'Q', 'V', 'W', 'X', 'Y', 'Z']);
const ABBREVIATION_CLUE =
  /\b(short|briefly|abbreviation|initials?|acronym|symbol|chemical|element|roman numeral|code|county|state|month)\b/i;
const RO_ABBREVIATION_CLUE =
  /\b(pe scurt|prescurtare|abreviere|simbol|element|număr roman|literă|județ|cod|inițial|lună)\b/i;
const WORDPLAY_CLUE = /^(Start|Middle|End) of |^(Început|Mijloc|Sfârșit) de /i;

/**
 * Relative vocabulary difficulty (0 easy – 100 hard). The score is deliberately
 * cheap and deterministic: length, rare letters, and clue signals (abbreviation
 * or hidden-word pun) are enough to separate everyday fill from trickier fill.
 */
export function wordDifficulty(word: CrosswordWord): number {
  const answer = word.answer;
  let score = Math.max(0, answer.length - 3) * 12;
  if (answer.length <= 3) {
    score -= 6;
  }
  for (const letter of answer) {
    if (RARE_LETTERS.has(letter)) {
      score += 8;
    }
  }
  if (answer.length > 2 && !/[AEIOUY]/.test(answer)) {
    score += 18;
  }
  if (ABBREVIATION_CLUE.test(word.clue) || RO_ABBREVIATION_CLUE.test(word.clue)) {
    score += 22;
  }
  if (WORDPLAY_CLUE.test(word.clue)) {
    score += 12;
  }
  const clueWords = word.clue.trim().split(/\s+/).length;
  if (clueWords > 6) {
    score += (clueWords - 6) * 3;
  }
  return Math.max(0, Math.min(100, score));
}

function pushBucket(
  buckets: Map<number, CrosswordWord[]>,
  length: number,
  word: CrosswordWord,
): void {
  const bucket = buckets.get(length);
  if (bucket) {
    bucket.push(word);
  } else {
    buckets.set(length, [word]);
  }
}

/**
 * Builds a length-stratified sample. Short words do the dense filling work, but
 * longer words give the puzzle its theme, so both are represented. Within each
 * length bucket the requested difficulty ranks the vocabulary.
 */
function sampleWords(
  source: ReadonlyMap<number, CrosswordWord[]>,
  count: number,
  rng: Rng,
  maxLength: number,
  scores: ReadonlyMap<string, number>,
  difficulty: CrosswordDifficulty,
  preferLong = false,
): CrosswordWord[] {
  const available: Array<{ length: number; words: CrosswordWord[] }> = [];
  for (const [length, bucket] of source) {
    if (length <= maxLength) {
      available.push({
        length,
        words: rankWords(bucket, scores, difficulty, rng),
      });
    }
  }
  if (available.length === 0) {
    return [];
  }

  const totalWeight = available.reduce((sum, entry) => {
    const base = lengthWeight(entry.length, difficulty);
    const weighted = preferLong ? base * (1 + entry.length / 4) : base;
    return sum + weighted;
  }, 0);

  const result: CrosswordWord[] = [];
  for (const { length, words } of available) {
    const base = lengthWeight(length, difficulty);
    const weighted = preferLong ? base * (1 + length / 4) : base;
    const share = count * (weighted / totalWeight);
    const take = Math.max(1, Math.round(share));
    result.push(...words.slice(0, take));
  }
  return shuffle(result, rng);
}

function lengthWeight(length: number, difficulty: CrosswordDifficulty): number {
  const base = LENGTH_BUCKETS[length] ?? 0.01;
  if (difficulty === 'easy') {
    return base * (length <= 4 ? 1.5 : length >= 6 ? 0.45 : 1);
  }
  if (difficulty === 'hard') {
    return base * (length >= 5 ? 1.45 : length <= 3 ? 0.55 : 1);
  }
  return base;
}

function rankWords(
  words: readonly CrosswordWord[],
  scores: ReadonlyMap<string, number>,
  difficulty: CrosswordDifficulty,
  rng: Rng,
): CrosswordWord[] {
  if (difficulty === 'medium') {
    return shuffle(words, rng);
  }
  const jitter = difficulty === 'easy' ? 18 : 22;
  return words
    .map((word) => {
      const score = scores.get(word.answer) ?? 50;
      return {
        word,
        // Lower key wins: easy wants low difficulty, hard wants high difficulty.
        key: (difficulty === 'easy' ? score : 100 - score) + rng() * jitter,
      };
    })
    .sort((left, right) => left.key - right.key)
    .map((entry) => entry.word);
}

function attemptLayout(
  buckets: Buckets,
  config: CrosswordConfig,
  rng: Rng,
  attempt: number,
  miniFill: boolean,
): AttemptResult {
  const size = config.size;
  const grid = emptyGrid<string | null>(size, null);
  const reserved = new Set<string>();
  const placed: PlacedWord[] = [];
  const used = new Set<string>();
  const targetTheme = themeTarget(config);
  const maxLength = Math.min(MAX_LENGTH, size, config.maxWordLength);

  const themeSample = sampleWords(
    buckets.theme,
    Math.max(targetTheme * 5, 30),
    rng,
    maxLength,
    buckets.scores,
    config.difficulty,
    true,
  );
  const fillSample = sampleWords(
    buckets.all,
    Math.max(config.maxWords * 9, 100),
    rng,
    maxLength,
    buckets.scores,
    config.difficulty,
    attempt % 4 === 1,
  );

  const firstCandidates =
    themeSample.length > 0 ? themeSample : fillSample;
  const first =
    config.difficulty === 'hard'
      ? [...firstCandidates]
          .filter((word) => word.answer.length >= 4)
          .sort((left, right) => right.answer.length - left.answer.length)[0] ??
        firstCandidates[0]
      : config.difficulty === 'easy'
        ? [...firstCandidates]
            .filter((word) => word.answer.length >= 3 && word.answer.length <= 5)
            .sort((left, right) => left.answer.length - right.answer.length)[0] ??
          firstCandidates[0]
        : [...firstCandidates]
            .sort((left, right) => right.answer.length - left.answer.length)[0];
  if (first) {
    placeFirst(grid, reserved, placed, first, size, rng);
    used.add(first.answer);
  }

  const themeQuota = targetTheme;
  const orderMode =
    config.difficulty === 'easy' ? 1 : config.difficulty === 'hard' ? 0 : attempt % 3;
  const themeOrder = sortForPlacement(themeSample, orderMode);
  const fillOrder = sortForPlacement(fillSample, orderMode);

  fillLayout(
    grid,
    reserved,
    placed,
    used,
    themeOrder,
    fillOrder,
    themeQuota,
    buckets.themeAnswers,
    config,
    rng,
    attempt,
  );

  // Valid-base mode: after a clean interlocking layout, turn blocked cells into
  // clue squares for 2–4 letter pun answers that sit in adjacent holes. This is
  // a post-pass, so it can never create an un-clued run in the base crossword.
  if (miniFill) {
    fillBlockedRegions(grid, reserved, placed, used, buckets, config, rng);
  }

  return evaluate(grid, reserved, placed, config);
}

function fillLayout(
  grid: (string | null)[][],
  reserved: Set<string>,
  placed: PlacedWord[],
  used: Set<string>,
  themeOrder: readonly CrosswordWord[],
  fillOrder: readonly CrosswordWord[],
  themeQuota: number,
  themeAnswers: ReadonlySet<string>,
  config: CrosswordConfig,
  rng: Rng,
  attempt: number,
): void {
  let progress = true;
  let pass = 0;
  while (progress && placed.length < config.maxWords && pass < 20) {
    progress = false;
    for (const word of themeOrder) {
      if (placed.length >= config.maxWords) {
        break;
      }
      if (placed.filter((entry) => entry.theme).length >= themeQuota) {
        break;
      }
      if (used.has(word.answer)) {
        continue;
      }
      if (
        placeWord(
          grid,
          reserved,
          placed,
          word,
          config.size,
          rng,
          true,
          themeQuota,
          pass,
          attempt,
        )
      ) {
        used.add(word.answer);
        progress = true;
      }
    }
    for (const word of fillOrder) {
      if (placed.length >= config.maxWords) {
        break;
      }
      if (used.has(word.answer)) {
        continue;
      }
      if (
        placeWord(
          grid,
          reserved,
          placed,
          word,
          config.size,
          rng,
          themeAnswers.has(word.answer),
          themeQuota,
          pass,
          attempt,
        )
      ) {
        used.add(word.answer);
        progress = true;
      }
    }
    pass += 1;
  }
}

/**
 * Rebuilds the grid, reserved clue set and used-answer set from a word list.
 * Used when a blocked-region fill has to be rolled back.
 */
function rebuildState(
  grid: (string | null)[][],
  reserved: Set<string>,
  used: Set<string>,
  placed: readonly PlacedWord[],
  size: number,
): void {
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      grid[row][col] = null;
    }
  }
  reserved.clear();
  used.clear();
  for (const word of placed) {
    for (const [index, cell] of word.cells.entries()) {
      grid[cell.row][cell.col] = word.answer[index];
    }
    if (word.clueCell) {
      reserved.add(`${word.clueCell.row},${word.clueCell.col}`);
    }
    used.add(word.answer);
  }
}

interface MiniPlacement {
  word: CrosswordWord;
  row: number;
  col: number;
  direction: 'across' | 'down';
  clueKey: string;
  covered: string[];
  score: number;
}

/**
 * Turns leftover blocked cells into small clued answers. Each mini answer uses
 * one blocked cell as its clue square and the surrounding blocked cells as its
 * letters; the base crossword is already valid, so the pass is accepted only if
 * every letter run still resolves to a clue.
 */
function fillBlockedRegions(
  grid: (string | null)[][],
  reserved: Set<string>,
  placed: PlacedWord[],
  used: Set<string>,
  buckets: Buckets,
  config: CrosswordConfig,
  rng: Rng,
): void {
  const regions = blockedRegions(grid, reserved, config.size);
  if (regions.length === 0) {
    return;
  }

  const shortWords: CrosswordWord[] = [];
  for (const length of [2, 3, 4]) {
    const bucket = buckets.all.get(length);
    if (bucket) {
      shortWords.push(...shuffle(bucket, rng).slice(0, 40));
    }
  }
  if (shortWords.length === 0) {
    return;
  }

  // Small holes are the cheapest wins: a three-cell hole becomes a two-letter
  // answer plus its clue. Larger regions are processed only while the fixed
  // operation budget lasts.
  const ordered = [...regions].sort((left, right) => left.size - right.size);
  let budget = 40;
  for (const region of ordered) {
    if (region.size < 2 || region.size > 20 || budget <= 0) {
      continue;
    }
    const baseLength = placed.length;
    let filled = false;

    for (let attempt = 0; attempt < 2 && !filled && budget > 0; attempt += 1) {
      const remaining = new Set(region);
      const words = shuffle(shortWords, rng);
      let progress = true;
      let mini = 0;
      while (remaining.size >= 2 && progress && mini < 6 && budget > 0) {
        progress = false;
        const best = findMiniPlacement(
          grid,
          reserved,
          used,
          placed,
          words,
          remaining,
          config.size,
          rng,
        );
        if (!best) {
          break;
        }
        addWord(
          grid,
          placed,
          best.word,
          best.row,
          best.col,
          best.direction,
          best.clueKey,
          buckets.themeAnswers.has(best.word.answer),
        );
        reserved.add(best.clueKey);
        used.add(best.word.answer);
        for (const key of best.covered) {
          remaining.delete(key);
        }
        progress = true;
        mini += 1;
        budget -= 1;
      }

      if (promoteRuns(grid, reserved, placed, used, buckets, config.size)) {
        filled = true;
      } else {
        placed.length = baseLength;
        rebuildState(grid, reserved, used, placed, config.size);
      }
    }
  }
}

function blockedRegions(
  grid: readonly (readonly (string | null)[])[],
  reserved: ReadonlySet<string>,
  size: number,
): Set<string>[] {
  const visited = new Set<string>();
  const regions: Set<string>[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const key = `${row},${col}`;
      if (visited.has(key) || grid[row][col] !== null || reserved.has(key)) {
        continue;
      }
      const region = new Set<string>();
      const queue = [{ row, col }];
      visited.add(key);
      while (queue.length > 0) {
        const current = queue.pop();
        if (!current) {
          break;
        }
        region.add(`${current.row},${current.col}`);
        for (const [dr, dc] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ] as const) {
          const nextRow = current.row + dr;
          const nextCol = current.col + dc;
          const nextKey = `${nextRow},${nextCol}`;
          if (
            isInside(nextRow, nextCol, size) &&
            !visited.has(nextKey) &&
            grid[nextRow][nextCol] === null &&
            !reserved.has(nextKey)
          ) {
            visited.add(nextKey);
            queue.push({ row: nextRow, col: nextCol });
          }
        }
      }
      regions.push(region);
    }
  }
  return regions;
}

function findMiniPlacement(
  grid: (string | null)[][],
  reserved: ReadonlySet<string>,
  used: ReadonlySet<string>,
  placed: readonly PlacedWord[],
  words: readonly CrosswordWord[],
  remaining: ReadonlySet<string>,
  size: number,
  rng: Rng,
): MiniPlacement | null {
  const cells = [...remaining].map((key) => {
    const [row, col] = key.split(',').map(Number);
    return { row, col };
  });
  let best: MiniPlacement | null = null;

  for (const word of words) {
    if (used.has(word.answer)) {
      continue;
    }
    for (const direction of ['across', 'down'] as const) {
      const stepRow = direction === 'down' ? 1 : 0;
      const stepCol = direction === 'across' ? 1 : 0;
      for (const anchor of cells) {
        for (let index = 0; index < word.answer.length; index += 1) {
          const row = anchor.row - stepRow * index;
          const col = anchor.col - stepCol * index;
          const wordKeys = new Set<string>();
          let newCells = 0;
          let crossings = 0;
          let valid = true;
          for (let offset = 0; offset < word.answer.length; offset += 1) {
            const cellRow = row + stepRow * offset;
            const cellCol = col + stepCol * offset;
            const key = `${cellRow},${cellCol}`;
            if (!isInside(cellRow, cellCol, size)) {
              valid = false;
              break;
            }
            const existing = grid[cellRow][cellCol];
            if (existing !== null) {
              if (existing !== word.answer[offset]) {
                valid = false;
                break;
              }
              crossings += 1;
            } else if (remaining.has(key)) {
              newCells += 1;
            } else {
              valid = false;
              break;
            }
            wordKeys.add(key);
          }
          if (!valid || newCells === 0 || crossings === word.answer.length) {
            continue;
          }
          const beforeRow = row - stepRow;
          const beforeCol = col - stepCol;
          if (isInside(beforeRow, beforeCol, size) && grid[beforeRow][beforeCol] !== null) {
            continue;
          }
          const afterRow = row + stepRow * word.answer.length;
          const afterCol = col + stepCol * word.answer.length;
          if (isInside(afterRow, afterCol, size) && grid[afterRow][afterCol] !== null) {
            continue;
          }

          const clue = miniClueSide(
            row,
            col,
            direction,
            remaining,
            wordKeys,
            grid,
            reserved,
            placed,
            size,
          );
          if (!clue) {
            continue;
          }

          const distance =
            Math.abs(row - (size - 1) / 2) + Math.abs(col - (size - 1) / 2);
          const score =
            newCells * 10 +
            crossings * 3 +
            clue.quality * 2 -
            distance * 0.02 +
            (rng() - 0.5) * 0.8;
          const placement: MiniPlacement = {
            word,
            row,
            col,
            direction,
            clueKey: clue.key,
            covered: [...wordKeys, clue.key],
            score,
          };
          if (!best || score > best.score) {
            best = placement;
          }
        }
      }
    }
  }

  return best;
}

function miniClueSide(
  row: number,
  col: number,
  direction: 'across' | 'down',
  remaining: ReadonlySet<string>,
  wordKeys: ReadonlySet<string>,
  grid: readonly (readonly (string | null)[])[],
  reserved: ReadonlySet<string>,
  placed: readonly PlacedWord[],
  size: number,
): { key: string; quality: number } | null {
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
  let best: { key: string; quality: number } | null = null;
  for (const side of sides) {
    if (!isInside(side.row, side.col, size)) {
      continue;
    }
    const key = `${side.row},${side.col}`;
    if (wordKeys.has(key) || grid[side.row][side.col] !== null) {
      continue;
    }

    const arrow = arrowForSide(row, col, direction, side);
    if (remaining.has(key) && !reserved.has(key)) {
      const quality = clueQuality(grid, reserved, key, size);
      if (!best || quality > best.quality) {
        best = { key, quality };
      }
      continue;
    }

    // Share an existing clue square when it already has a single clue pointing
    // right or down. The pair is drawn as two halves of the same cell.
    if (!reserved.has(key)) {
      continue;
    }
    const owners = placed.filter(
      (word) => word.clueCell?.row === side.row && word.clueCell?.col === side.col,
    );
    if (owners.length !== 1) {
      continue;
    }
    const existing = clueArrowFor(owners[0]);
    if (!existing || !canShareClues(existing, arrow)) {
      continue;
    }
    if (!best || best.quality < 0.5) {
      best = { key, quality: 0.5 };
    }
  }
  return best;
}

function arrowForSide(
  row: number,
  col: number,
  direction: 'across' | 'down',
  side: { row: number; col: number },
): CrosswordArrow {
  if (direction === 'across') {
    return side.row === row ? 'right' : 'down-right';
  }
  if (side.row === row - 1) {
    return 'down';
  }
  return side.col === col - 1 ? 'right-down' : 'left-down';
}

function clueArrowFor(word: PlacedWord): CrosswordArrow | null {
  return word.clueCell ? arrowFor(word.clueCell, word) : null;
}

function canShareClues(existing: CrosswordArrow, next: CrosswordArrow): boolean {
  return (
    (existing === 'right' && next === 'down') ||
    (existing === 'down' && next === 'right')
  );
}

interface Run {
  answer: string;
  direction: 'across' | 'down';
  row: number;
  col: number;
  cells: Array<{ row: number; col: number }>;
}

function collectRuns(
  grid: readonly (readonly (string | null)[])[],
  size: number,
): Run[] {
  const runs: Run[] = [];
  for (let row = 0; row < size; row += 1) {
    let col = 0;
    while (col < size) {
      if (grid[row][col] === null) {
        col += 1;
        continue;
      }
      let end = col;
      while (end + 1 < size && grid[row][end + 1] !== null) {
        end += 1;
      }
      if (end > col) {
        runs.push({
          answer: Array.from({ length: end - col + 1 }, (_, index) => grid[row][col + index]).join(''),
          direction: 'across',
          row,
          col,
          cells: Array.from({ length: end - col + 1 }, (_, index) => ({
            row,
            col: col + index,
          })),
        });
      }
      col = end + 1;
    }
  }
  for (let col = 0; col < size; col += 1) {
    let row = 0;
    while (row < size) {
      if (grid[row][col] === null) {
        row += 1;
        continue;
      }
      let end = row;
      while (end + 1 < size && grid[end + 1][col] !== null) {
        end += 1;
      }
      if (end > row) {
        runs.push({
          answer: Array.from({ length: end - row + 1 }, (_, index) => grid[row + index][col]).join(''),
          direction: 'down',
          row,
          col,
          cells: Array.from({ length: end - row + 1 }, (_, index) => ({
            row: row + index,
            col,
          })),
        });
      }
      row = end + 1;
    }
  }
  return runs;
}

function promoteRuns(
  grid: (string | null)[][],
  reserved: Set<string>,
  placed: PlacedWord[],
  used: Set<string>,
  buckets: Buckets,
  size: number,
): boolean {
  const covered = new Set(
    placed.map(
      (word) =>
        `${word.direction}:${word.cells.map((cell) => `${cell.row},${cell.col}`).join('|')}`,
    ),
  );
  const runs = collectRuns(grid, size);
  // Short accidental runs are the easiest to turn into real answers; promoting
  // them first also frees nothing, so order is only about clue allocation.
  runs.sort((left, right) => left.answer.length - right.answer.length);

  let missingWord = 0;
  let missingClue = 0;
  let duplicate = 0;
  for (const run of runs) {
    const key = `${run.direction}:${run.cells.map((cell) => `${cell.row},${cell.col}`).join('|')}`;
    if (covered.has(key)) {
      continue;
    }
    const word = buckets.byAnswer.get(run.answer);
    if (!word) {
      missingWord += 1;
      continue;
    }
    if (used.has(run.answer)) {
      duplicate += 1;
      continue;
    }
    const clueKey = clueSideForPromotion(
      grid,
      reserved,
      placed,
      run.row,
      run.col,
      run.direction,
      size,
    );
    if (!clueKey) {
      missingClue += 1;
      continue;
    }
    addWord(grid, placed, word, run.row, run.col, run.direction, clueKey);
    reserved.add(clueKey);
    used.add(run.answer);
    covered.add(key);
  }
  if (missingWord + missingClue + duplicate > 0 && (globalThis as { __cwDebug?: boolean }).__cwDebug) {
    console.log('promotion', { runs: runs.length, missingWord, missingClue, duplicate, placed: placed.length });
  }
  return missingWord + missingClue + duplicate === 0;
}

function sortForPlacement(
  words: readonly CrosswordWord[],
  mode: number,
): CrosswordWord[] {
  const result = [...words];
  if (mode === 0) {
    result.sort((left, right) => right.answer.length - left.answer.length);
  } else if (mode === 1) {
    result.sort((left, right) => left.answer.length - right.answer.length);
  }
  return result;
}

function placeFirst(
  grid: (string | null)[][],
  reserved: Set<string>,
  placed: PlacedWord[],
  word: CrosswordWord,
  size: number,
  rng: Rng,
): boolean {
  const direction = rng() < 0.5 ? 'across' : 'down';
  const row = Math.floor((size - (direction === 'down' ? word.answer.length : 1)) / 2);
  const col = Math.floor((size - (direction === 'across' ? word.answer.length : 1)) / 2);
  const clueKey = bestClueSide(row, col, direction, grid, reserved, size);
  if (!clueKey) {
    return false;
  }
  addWord(grid, placed, word, row, col, direction, clueKey);
  reserved.add(clueKey);
  return true;
}

function placeWord(
  grid: (string | null)[][],
  reserved: Set<string>,
  placed: PlacedWord[],
  word: CrosswordWord,
  size: number,
  rng: Rng,
  themed: boolean,
  themeTargetCount: number,
  pass: number,
  attempt: number,
): boolean {
  const candidates = findPlacements(grid, reserved, word.answer, size);
  if (candidates.length === 0) {
    return false;
  }

  const themeCount = placed.filter((entry) => entry.theme).length;
  const themeBonus = themed && themeCount < themeTargetCount ? 4 : 0;
  const balance = placed.filter((entry) => entry.direction === 'across').length;
  const total = Math.max(1, placed.length);
  const acrossShare = balance / total;
  const acrossBonus = acrossShare < 0.45 ? 0.8 : acrossShare > 0.55 ? -0.8 : 0;

  for (const candidate of candidates) {
    const clueKey = bestClueSide(
      candidate.row,
      candidate.col,
      candidate.direction,
      grid,
      reserved,
      size,
    );
    if (!clueKey) {
      candidate.score = -Infinity;
      continue;
    }
    candidate.clueKey = clueKey;
    const directionBonus =
      candidate.direction === 'across' ? acrossBonus : -acrossBonus;
    const randomJitter = (rng() - 0.5) * (attempt % 2 === 0 ? 1.2 : 2.4);
    candidate.score =
      candidate.newLetters * 10 +
      candidate.crossings * 1.4 -
      candidate.distance * 0.06 +
      themeBonus +
      directionBonus +
      clueQuality(grid, reserved, clueKey, size) * 1.1 +
      randomJitter -
      pass * 0.05;
  }

  const viable = candidates
    .filter((candidate) => Number.isFinite(candidate.score))
    .sort((left, right) => right.score - left.score);
  if (viable.length === 0) {
    return false;
  }

  // Occasionally take the second-best placement so repeated attempts explore
  // different shapes instead of converging on the same greedy layout.
  const pick = viable[Math.min(viable.length - 1, rng() < 0.18 ? 1 : 0)];
  addWord(
    grid,
    placed,
    word,
    pick.row,
    pick.col,
    pick.direction,
    pick.clueKey,
    themed,
  );
  reserved.add(pick.clueKey);
  return true;
}

function addWord(
  grid: (string | null)[][],
  placed: PlacedWord[],
  word: CrosswordWord,
  row: number,
  col: number,
  direction: 'across' | 'down',
  clueKey: string,
  themed = false,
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
    theme: themed,
  });
}

/**
 * Scores a possible clue cell by how many occupied neighbours it has. Clue
 * squares consume a cell, so parking them beside existing letters keeps the
 * remaining empty area compact and easier to fill.
 */
function clueQuality(
  grid: readonly (readonly (string | null)[])[],
  reserved: ReadonlySet<string>,
  key: string,
  size: number,
): number {
  const [row, col] = key.split(',').map(Number);
  let score = 0;
  for (const [dr, dc] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const) {
    const nextRow = row + dr;
    const nextCol = col + dc;
    if (!isInside(nextRow, nextCol, size)) {
      continue;
    }
    if (grid[nextRow][nextCol] !== null || reserved.has(`${nextRow},${nextCol}`)) {
      score += 1;
    }
  }
  return score;
}

/**
 * The clue cell must touch the first letter. Prefer the cell behind the word so
 * the arrow is straight; otherwise use a perpendicular cell and a 90° elbow.
 * The cell in front of the word and the cell below the start are never used.
 */
interface ClueOption {
  key: string;
  arrow: CrosswordArrow;
  quality: number;
  shared: boolean;
}

function bestClueSide(
  row: number,
  col: number,
  direction: 'across' | 'down',
  grid: readonly (readonly (string | null)[])[],
  reserved: ReadonlySet<string>,
  size: number,
  excludeKey?: string,
): string | null {
  return (
    bestClueOption(
      row,
      col,
      direction,
      grid,
      reserved,
      [],
      size,
      false,
      excludeKey,
    )?.key ?? null
  );
}

function bestClueOption(
  row: number,
  col: number,
  direction: 'across' | 'down',
  grid: readonly (readonly (string | null)[])[],
  reserved: ReadonlySet<string>,
  placed: readonly PlacedWord[],
  size: number,
  allowShared: boolean,
  excludeKey?: string,
): ClueOption | null {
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

  let best: ClueOption | null = null;
  for (const side of sides) {
    if (!isInside(side.row, side.col, size) || grid[side.row][side.col] !== null) {
      continue;
    }
    const key = `${side.row},${side.col}`;
    if (key === excludeKey) {
      continue;
    }
    const arrow = arrowForSide(row, col, direction, side);

    if (!reserved.has(key)) {
      const quality = clueQuality(grid, reserved, key, size);
      if (!best || quality > best.quality) {
        best = { key, arrow, quality, shared: false };
      }
      continue;
    }

    if (!allowShared) {
      continue;
    }
    const owners = placed.filter(
      (word) => word.clueCell?.row === side.row && word.clueCell?.col === side.col,
    );
    if (owners.length !== 1) {
      continue;
    }
    const existing = clueArrowFor(owners[0]);
    if (existing && canShareClues(existing, arrow) && (!best || best.quality < 0.5)) {
      best = { key, arrow, quality: 0.5, shared: true };
    }
  }
  return best;
}

/**
 * Promotion sometimes finds a valid run whose start has no free neighbour
 * because every side cell already holds another word's clue. Move that clue to
 * one of its other valid sides and hand the freed cell to the new run.
 */
function clueSideForPromotion(
  grid: readonly (readonly (string | null)[])[],
  reserved: Set<string>,
  placed: PlacedWord[],
  row: number,
  col: number,
  direction: 'across' | 'down',
  size: number,
): string | null {
  const direct = bestClueSide(row, col, direction, grid, reserved, size);
  if (direct) {
    return direct;
  }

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
      continue;
    }
    const owner = placed.find(
      (word) =>
        word.clueCell?.row === side.row && word.clueCell?.col === side.col,
    );
    if (!owner) {
      continue;
    }
    const previous = owner.clueCell;
    reserved.delete(key);
    const alternative = bestClueSide(
      owner.row,
      owner.col,
      owner.direction,
      grid,
      reserved,
      size,
      key,
    );
    if (alternative) {
      const [altRow, altCol] = alternative.split(',').map(Number);
      owner.clueCell = { row: altRow, col: altCol };
      reserved.add(alternative);
      return key;
    }
    if (previous) {
      owner.clueCell = previous;
    }
    reserved.add(key);
  }
  return null;
}

function findPlacements(
  grid: (string | null)[][],
  reserved: ReadonlySet<string>,
  answer: string,
  size: number,
): PlacementCandidate[] {
  const candidates: PlacementCandidate[] = [];
  const seen = new Set<string>();
  const center = (size - 1) / 2;
  const occupied: Array<{ row: number; col: number; letter: string }> = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const letter = grid[row][col];
      if (letter !== null) {
        occupied.push({ row, col, letter });
      }
    }
  }

  for (const [index, letter] of [...answer].entries()) {
    for (const cell of occupied) {
      if (cell.letter !== letter) {
        continue;
      }
      for (const direction of ['across', 'down'] as const) {
        const startRow = direction === 'down' ? cell.row - index : cell.row;
        const startCol = direction === 'across' ? cell.col - index : cell.col;
        const key = `${startRow},${startCol},${direction}`;
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        const result = canPlace(grid, reserved, answer, startRow, startCol, direction, size);
        if (!result || result.crossings === 0) {
          continue;
        }
        candidates.push({
          row: startRow,
          col: startCol,
          direction,
          crossings: result.crossings,
          newLetters: answer.length - result.crossings,
          distance:
            Math.abs(startRow - center) +
            Math.abs(startCol + (direction === 'across' ? answer.length / 2 : 0) - center),
          clueKey: '',
          score: 0,
        });
      }
    }
  }

  return candidates;
}

/** Returns placement facts, or null when the placement is invalid. */
function canPlace(
  grid: (string | null)[][],
  reserved: ReadonlySet<string>,
  answer: string,
  row: number,
  col: number,
  direction: 'across' | 'down',
  size: number,
): { crossings: number } | null {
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

    // A new letter may not sit beside another word running in parallel: that
    // would merge two runs into an un-clued sequence.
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

  if (crossings === answer.length) {
    return null;
  }
  return { crossings };
}

function evaluate(
  grid: (string | null)[][],
  reserved: ReadonlySet<string>,
  placed: PlacedWord[],
  config: CrosswordConfig,
): AttemptResult {
  let blocked = 0;
  let letters = 0;
  for (let row = 0; row < config.size; row += 1) {
    for (let col = 0; col < config.size; col += 1) {
      if (grid[row][col] !== null) {
        letters += 1;
      } else if (!reserved.has(`${row},${col}`)) {
        blocked += 1;
      }
    }
  }
  const crossings = placed.reduce((total, entry) => total + entry.answer.length, 0) - letters;
  return {
    placed,
    blocked,
    letters,
    themeCount: placed.filter((entry) => entry.theme).length,
    crossings,
  };
}

function fallbackLayout(
  pool: readonly CrosswordWord[],
  config: CrosswordConfig,
  rng: Rng,
): PlacedWord[] {
  const word = pool[Math.floor(rng() * pool.length)];
  if (!word) {
    throw new Error('The crossword word bank is empty.');
  }
  const row = Math.floor(config.size / 2);
  const col = Math.max(0, Math.floor((config.size - word.answer.length) / 2));
  const clueCell =
    row > 0
      ? { row: row - 1, col }
      : { row, col: col > 0 ? col - 1 : col + word.answer.length };
  return [
    {
      id: 'w0',
      answer: word.answer,
      clue: word.clue,
      row,
      col,
      direction: 'across',
      cells: Array.from({ length: word.answer.length }, (_, index) => ({
        row,
        col: col + index,
      })),
      clueCell,
    },
  ];
}

function emptyGrid<T>(size: number, value: T): T[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => value));
}

function isInside(row: number, col: number, size: number): boolean {
  return row >= 0 && col >= 0 && row < size && col < size;
}

export function buildPuzzle(
  placed: readonly PlacedWord[],
  size: number,
  themeId: string | null,
): CrosswordPuzzle {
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

  const clueWordByCell = new Map<string, string[]>();
  for (const [wordId, key] of clueByWord) {
    const list = clueWordByCell.get(key);
    if (list) {
      list.push(wordId);
    } else {
      clueWordByCell.set(key, [wordId]);
    }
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
        const clueIds = clueWordByCell.get(key) ?? [];
        cells.push({
          row,
          col,
          letter: null,
          wordIds: [],
          kind: 'clue',
          clueWordId: clueIds[0] ?? null,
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

  return { size, words, clues, cells, themeId };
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
