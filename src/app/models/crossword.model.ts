export type CrosswordLanguage = 'en' | 'ro';

export type CrosswordMode = 'timed' | 'free';

export type CrosswordDirection = 'across' | 'down';

/** A dictionary entry: the answer is uppercase and contains letters only. */
export interface CrosswordWord {
  answer: string;
  clue: string;
}

export interface CrosswordCell {
  row: number;
  col: number;
  letter: string | null;
  wordIds: string[];
  kind: 'letter' | 'clue' | 'blocked';
  clueWordId: string | null;
}

export interface PlacedWord {
  id: string;
  answer: string;
  clue: string;
  row: number;
  col: number;
  direction: CrosswordDirection;
  cells: Array<{ row: number; col: number }>;
  clueCell?: { row: number; col: number };
  /** True when the answer came from the puzzle's theme. */
  theme?: boolean;
}

export type CrosswordArrow = 'right' | 'down' | 'down-right' | 'right-down' | 'left-down';

/** A single grid cell that displays a clue, pointing at its word. */
export interface CrosswordClueBlock {
  wordId: string;
  row: number;
  col: number;
  rows: 1;
  cols: 1;
  /** Straight or 90-degree elbow arrow toward the word. */
  arrow: CrosswordArrow;
}

export interface CrosswordPuzzle {
  size: number;
  words: PlacedWord[];
  clues: CrosswordClueBlock[];
  cells: CrosswordCell[];
  /** Theme id chosen for this puzzle, or null for a mixed puzzle. */
  themeId: string | null;
}

export interface CrosswordCategory {
  name: string;
  words: readonly CrosswordWord[];
}
