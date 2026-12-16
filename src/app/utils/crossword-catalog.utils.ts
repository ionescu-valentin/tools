import { CROSSWORD_CATALOG_SOLUTIONS } from '../data/crossword-catalog-solutions';
import { CROSSWORD_CATALOG_TEMPLATES } from '../data/crossword-catalog-templates';
import type {
  CrosswordDirection,
  CrosswordLanguage,
  CrosswordPuzzle,
  CrosswordWord,
  PlacedWord,
} from '../models/crossword.model';
import {
  buildPuzzle,
  wordDifficulty,
  type CrosswordConfig,
  type Rng,
} from './crossword.utils';

/** A fixed, zero-block clue/letter layout with one clue cell per answer slot. */
export interface CrosswordCatalogTemplate {
  id: string;
  size: number;
  /** Row strings of '1' (letter) and '0' (clue) in reading order. */
  rows: readonly string[];
  /**
   * Clue cell coordinates ("row,col") in canonical slot order: all across runs
   * by row and column, then all down runs by row and column.
   */
  clues: readonly string[];
}

export interface CatalogGenerateOptions {
  themeWords?: readonly CrosswordWord[];
  themeId?: string | null;
  /** Picks a template when a size has more than one layout. */
  seed?: number;
  templateId?: string;
  /** Used to select a precomputed solution for the fixed catalog entries. */
  language?: CrosswordLanguage;
}

export interface CatalogSlot {
  index: number;
  direction: CrosswordDirection;
  row: number;
  col: number;
  length: number;
  cells: Array<{ row: number; col: number }>;
}

interface Crossing {
  slot: number;
  pos: number;
}

interface TemplateLayout {
  template: CrosswordCatalogTemplate;
  slots: CatalogSlot[];
  crossings: Crossing[][];
}

const layoutCache = new Map<string, TemplateLayout>();

export function catalogTemplateFor(
  size: number,
  seed = 0,
  templateId?: string,
): CrosswordCatalogTemplate {
  if (templateId) {
    const exact = CROSSWORD_CATALOG_TEMPLATES.find((entry) => entry.id === templateId);
    if (exact && exact.size === size) {
      return exact;
    }
  }
  const matching = CROSSWORD_CATALOG_TEMPLATES.filter((entry) => entry.size === size);
  if (matching.length === 0) {
    throw new Error(`No catalog template is available for size ${size}.`);
  }
  const index = Math.abs(Math.trunc(seed)) % matching.length;
  return matching[index];
}

export function catalogTemplateSlots(template: CrosswordCatalogTemplate): CatalogSlot[] {
  return layoutFor(template).slots;
}

function layoutFor(template: CrosswordCatalogTemplate): TemplateLayout {
  const cached = layoutCache.get(template.id);
  if (cached) {
    return cached;
  }
  const size = template.size;
  if (template.rows.length !== size || template.rows.some((row) => row.length !== size)) {
    throw new Error(`Catalog template ${template.id} has invalid rows.`);
  }

  const slots: CatalogSlot[] = [];
  const addSlot = (direction: CrosswordDirection, row: number, col: number, length: number) => {
    const cells = Array.from({ length }, (_, offset) => ({
      row: row + (direction === 'down' ? offset : 0),
      col: col + (direction === 'across' ? offset : 0),
    }));
    slots.push({ index: slots.length, direction, row, col, length, cells });
  };
  for (let row = 0; row < size; row += 1) {
    let col = 0;
    while (col < size) {
      if (template.rows[row][col] !== '1') {
        col += 1;
        continue;
      }
      let end = col;
      while (end + 1 < size && template.rows[row][end + 1] === '1') {
        end += 1;
      }
      if (end > col) {
        addSlot('across', row, col, end - col + 1);
      }
      col = end + 1;
    }
  }
  for (let col = 0; col < size; col += 1) {
    let row = 0;
    while (row < size) {
      if (template.rows[row][col] !== '1') {
        row += 1;
        continue;
      }
      let end = row;
      while (end + 1 < size && template.rows[end + 1][col] === '1') {
        end += 1;
      }
      if (end > row) {
        addSlot('down', row, col, end - row + 1);
      }
      row = end + 1;
    }
  }
  if (slots.length !== template.clues.length) {
    throw new Error(`Catalog template ${template.id} clue count does not match its slots.`);
  }

  const cellUse = new Map<string, Array<{ slot: number; pos: number }>>();
  for (const slot of slots) {
    for (const [pos, cell] of slot.cells.entries()) {
      const key = `${cell.row},${cell.col}`;
      const list = cellUse.get(key);
      if (list) {
        list.push({ slot: slot.index, pos });
      } else {
        cellUse.set(key, [{ slot: slot.index, pos }]);
      }
    }
  }
  const crossings: Crossing[][] = slots.map((slot) => {
    const result: Crossing[] = [];
    for (const cell of slot.cells) {
      for (const other of cellUse.get(`${cell.row},${cell.col}`) ?? []) {
        if (other.slot !== slot.index) {
          result.push({ slot: other.slot, pos: other.pos });
        }
      }
    }
    return result;
  });

  const layout = { template, slots, crossings };
  layoutCache.set(template.id, layout);
  return layout;
}

interface WordBuckets {
  all: Map<number, CrosswordWord[]>;
  theme: Map<number, CrosswordWord[]>;
  byAnswer: Map<string, CrosswordWord>;
  themeAnswers: Set<string>;
}

function buildWordBuckets(
  words: readonly CrosswordWord[],
  themeWords: readonly CrosswordWord[],
): WordBuckets {
  const all = new Map<number, CrosswordWord[]>();
  const theme = new Map<number, CrosswordWord[]>();
  const byAnswer = new Map<string, CrosswordWord>();
  const seenAll = new Set<string>();
  const seenTheme = new Set<string>();
  const themeAnswers = new Set<string>();

  const push = (
    buckets: Map<number, CrosswordWord[]>,
    word: CrosswordWord,
  ) => {
    const list = buckets.get(word.answer.length);
    if (list) {
      list.push(word);
    } else {
      buckets.set(word.answer.length, [word]);
    }
  };

  for (const word of words) {
    if (word.answer.length < 2 || seenAll.has(word.answer)) {
      continue;
    }
    seenAll.add(word.answer);
    byAnswer.set(word.answer, word);
    push(all, word);
  }
  for (const word of themeWords) {
    if (word.answer.length < 2) {
      continue;
    }
    themeAnswers.add(word.answer);
    if (!byAnswer.has(word.answer)) {
      byAnswer.set(word.answer, word);
    }
    if (seenTheme.has(word.answer)) {
      continue;
    }
    seenTheme.add(word.answer);
    push(theme, word);
    if (!seenAll.has(word.answer)) {
      seenAll.add(word.answer);
      push(all, word);
    }
  }
  return { all, theme, byAnswer, themeAnswers };
}

/**
 * Fills a fixed zero-block catalog template. Every slot gets a real bank answer
 * whose crossing letters agree; themed slots are drawn from the selected theme
 * first and the remaining slots use generic vocabulary ranked by difficulty.
 */
export function generateCatalogCrossword(
  words: readonly CrosswordWord[],
  config: CrosswordConfig,
  rng: Rng,
  options: CatalogGenerateOptions = {},
): CrosswordPuzzle {
  const template = catalogTemplateFor(config.size, options.seed ?? 0, options.templateId);
  const layout = layoutFor(template);
  const buckets = buildWordBuckets(words, options.themeWords ?? []);
  if (buckets.all.size === 0) {
    throw new Error('The crossword word bank is empty.');
  }

  const eligibleThemeSlots = layout.slots.filter((slot) => {
    const candidates = buckets.theme.get(slot.length);
    return Boolean(candidates && candidates.length > 0);
  });
  const slotsByLength = new Map<number, number>();
  for (const slot of layout.slots) {
    slotsByLength.set(slot.length, (slotsByLength.get(slot.length) ?? 0) + 1);
  }
  let themeCapacity = 0;
  for (const [length, slotCount] of slotsByLength) {
    const themeCount = buckets.theme.get(length)?.length ?? 0;
    themeCapacity += Math.min(slotCount, themeCount);
  }
  const desiredThemeTarget = Math.min(
    themeCapacity,
    Math.max(5, Math.ceil(layout.slots.length * 0.35)),
  );
  const minimumThemeTarget = Math.min(
    desiredThemeTarget,
    Math.max(4, Math.ceil(layout.slots.length * 0.22)),
  );

  let solution: CrosswordWord[] | null = precomputedSolution(layout, buckets, options);
  if (solution) {
    // Curated catalog entries use their stored, validated solution directly.
  } else if (eligibleThemeSlots.length === 0 || desiredThemeTarget === 0) {
    solution = solveOnce(layout, buckets, new Set(), config, rng);
  } else {
    // Try to lock in a strong theme share first. Only if crossing constraints
    // make that impossible, relax the lock step by step while keeping a floor.
    outer: for (
      let target = desiredThemeTarget;
      target >= minimumThemeTarget && !solution;
      target -= 1
    ) {
      const attempts = target === desiredThemeTarget ? 4 : 3;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        const forced = chooseThemeSlots(
          eligibleThemeSlots,
          buckets,
          target,
          rng,
          attempt === 0,
        );
        solution = solveOnce(layout, buckets, forced, config, rng);
        if (solution) {
          break outer;
        }
      }
    }
    if (!solution) {
      solution = solveOnce(layout, buckets, new Set(), config, rng);
    }
  }

  if (!solution) {
    throw new Error(`Unable to fill catalog template ${template.id}.`);
  }

  const placed: PlacedWord[] = layout.slots.map((slot, index) => {
    const [clueRow, clueCol] = template.clues[index].split(',').map(Number);
    const answer = solution?.[index];
    if (!answer) {
      throw new Error(`Missing answer for catalogue slot ${index}.`);
    }
    return {
      id: `w${index}`,
      answer: answer.answer,
      clue: answer.clue,
      row: slot.row,
      col: slot.col,
      direction: slot.direction,
      cells: slot.cells,
      clueCell: { row: clueRow, col: clueCol },
      theme: buckets.themeAnswers.has(answer.answer),
    };
  });
  return buildPuzzle(placed, template.size, options.themeId ?? null);
}

function precomputedSolution(
  layout: TemplateLayout,
  buckets: WordBuckets,
  options: CatalogGenerateOptions,
): CrosswordWord[] | null {
  if (!options.themeId || options.seed === undefined) {
    return null;
  }
  const languages: CrosswordLanguage[] = options.language
    ? [options.language]
    : ['en', 'ro'];
  for (const language of languages) {
    const key = `${language}:${options.themeId}:${options.seed}`;
    const answers = CROSSWORD_CATALOG_SOLUTIONS[key];
    if (!answers || answers.length !== layout.slots.length) {
      continue;
    }
    const result: CrosswordWord[] = [];
    const seen = new Set<string>();
    let valid = true;
    for (const [index, answer] of answers.entries()) {
      const word = buckets.byAnswer.get(answer);
      if (
        !word ||
        word.answer.length !== layout.slots[index].length ||
        seen.has(answer)
      ) {
        valid = false;
        break;
      }
      seen.add(answer);
      result.push(word);
    }
    if (valid) {
      for (const [slotIndex, crossings] of layout.crossings.entries()) {
        const slot = layout.slots[slotIndex];
        for (const crossing of crossings) {
          const other = layout.slots[crossing.slot];
          const otherCell = other.cells[crossing.pos];
          const pos = slot.cells.findIndex(
            (cell) => cell.row === otherCell.row && cell.col === otherCell.col,
          );
          if (result[slotIndex].answer[pos] !== result[crossing.slot].answer[crossing.pos]) {
            valid = false;
            break;
          }
        }
        if (!valid) {
          break;
        }
      }
    }
    if (valid) {
      return result;
    }
  }
  return null;
}

function chooseThemeSlots(
  eligible: readonly CatalogSlot[],
  buckets: WordBuckets,
  target: number,
  rng: Rng,
  firstAttempt: boolean,
): Set<number> {
  const ranked = eligible
    .map((slot) => {
      const available = buckets.theme.get(slot.length)?.length ?? 0;
      // Longer slots with a deep theme bucket carry the theme letters best.
      return {
        slot,
        score:
          Math.min(available, 90) * (slot.length + 1) +
          (firstAttempt ? 0 : rng() * 250),
      };
    })
    .sort((left, right) => right.score - left.score);
  const chosen = new Set<number>();
  const usedByLength = new Map<number, number>();
  for (const entry of ranked) {
    if (chosen.size >= target) {
      break;
    }
    const length = entry.slot.length;
    const available = buckets.theme.get(length)?.length ?? 0;
    const used = usedByLength.get(length) ?? 0;
    if (used >= available) {
      continue;
    }
    usedByLength.set(length, used + 1);
    chosen.add(entry.slot.index);
  }
  return chosen;
}

function solveOnce(
  layout: TemplateLayout,
  buckets: WordBuckets,
  forcedThemeSlots: ReadonlySet<number>,
  config: CrosswordConfig,
  rng: Rng,
): CrosswordWord[] | null {
  const slots = layout.slots;
  const domains: CrosswordWord[][] = slots.map((slot, index) => {
    const source =
      forcedThemeSlots.has(index)
        ? buckets.theme.get(slot.length) ?? []
        : buckets.all.get(slot.length) ?? [];
    const unique: CrosswordWord[] = [];
    const seen = new Set<string>();
    for (const word of source) {
      if (seen.has(word.answer)) {
        continue;
      }
      seen.add(word.answer);
      unique.push(word);
    }
    return rankDomain(unique, config, buckets, forcedThemeSlots.has(index), rng);
  });
  if (domains.some((domain) => domain.length === 0)) {
    return null;
  }

  const assigned: Array<CrosswordWord | null> = slots.map(() => null);
  const used = new Set<string>();
  let nodes = 0;
  const nodeLimit = 160000;

  const search = (): boolean => {
    nodes += 1;
    if (nodes > nodeLimit) {
      return false;
    }
    let pick = -1;
    let bestWeight = Number.POSITIVE_INFINITY;
    for (let index = 0; index < slots.length; index += 1) {
      if (assigned[index]) {
        continue;
      }
      const length = domains[index].length;
      if (length === 0) {
        return false;
      }
      // Place locked theme answers early so generic fillers can fit around them.
      const weight = forcedThemeSlots.has(index) ? length * 0.35 : length;
      if (weight < bestWeight) {
        bestWeight = weight;
        pick = index;
        if (length === 1 && !forcedThemeSlots.has(index)) {
          break;
        }
      }
    }
    if (pick < 0) {
      return true;
    }
    const slot = slots[pick];
    for (const word of domains[pick]) {
      if (used.has(word.answer)) {
        continue;
      }
      assigned[pick] = word;
      used.add(word.answer);
      const snapshots: Array<[number, CrosswordWord[]]> = [];
      let valid = true;
      for (const crossing of layout.crossings[pick]) {
        if (assigned[crossing.slot]) {
          continue;
        }
        const targetCell = slots[crossing.slot].cells[crossing.pos];
        const myPos = slot.cells.findIndex(
          (cell) => cell.row === targetCell.row && cell.col === targetCell.col,
        );
        const required = word.answer[myPos];
        const previous = domains[crossing.slot];
        const filtered = previous.filter(
          (candidate) =>
            candidate.answer[crossing.pos] === required &&
            !used.has(candidate.answer),
        );
        if (filtered.length === 0) {
          valid = false;
          break;
        }
        if (filtered.length !== previous.length) {
          snapshots.push([crossing.slot, previous]);
          domains[crossing.slot] = filtered;
        }
      }
      if (valid && search()) {
        return true;
      }
      for (const [index, previous] of snapshots) {
        domains[index] = previous;
      }
      assigned[pick] = null;
      used.delete(word.answer);
      if (nodes > nodeLimit) {
        return false;
      }
    }
    return false;
  };

  if (!search()) {
    return null;
  }
  return assigned.map((word, index) => {
    if (!word) {
      throw new Error(`Unfilled slot ${index}.`);
    }
    return word;
  });
}

function rankDomain(
  words: readonly CrosswordWord[],
  config: CrosswordConfig,
  buckets: WordBuckets,
  forcedTheme: boolean,
  rng: Rng,
): CrosswordWord[] {
  if (words.length === 0) {
    return [];
  }
  return words
    .map((word) => {
      const difficulty = wordDifficulty(word);
      let score = rng() * 14;
      if (config.difficulty === 'easy') {
        score -= difficulty * 1.5;
      } else if (config.difficulty === 'hard') {
        score += difficulty * 1.6;
      } else {
        // Medium deliberately mixes vocabulary: only a small random jitter.
        score += rng() * 24;
      }
      if (!forcedTheme && buckets.themeAnswers.has(word.answer)) {
        score += 32;
      }
      return { word, score };
    })
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.word);
}
