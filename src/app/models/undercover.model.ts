export type UndercoverPhase = 'setup' | 'reveal' | 'discussion' | 'voting' | 'result';

export type UndercoverRole = 'civilian' | 'undercover' | 'mr-white';

export type UndercoverWinner = 'civilians' | 'impostors';

export type UndercoverLanguage = 'en' | 'ro';

export interface WordPair {
  id: string;
  category: string;
  civilian: string;
  undercover: string;
}

export interface WordTranslation {
  civilian: string;
  undercover: string;
}

/** One source pair translated into every supported language. */
export interface LocalizedWordPair {
  id: string;
  category: string;
  en: WordTranslation;
  ro: WordTranslation;
}

export interface UndercoverPlayer {
  id: string;
  name: string;
  role: UndercoverRole;
  word: string;
  eliminatedInRound: number | null;
}

export interface UndercoverSettings {
  playerNames: string[];
  undercoverCount: number;
  mrWhiteCount: number;
  category: string;
  language: UndercoverLanguage;
  mrWhiteCanStart: boolean;
}

export interface UndercoverStoredSettings {
  playerNames: string[];
  undercoverCount: number;
  mrWhiteCount: number;
  category: string;
  language: UndercoverLanguage;
  mrWhiteCanStart: boolean;
}

export interface UndercoverRound {
  number: number;
  starterId: string;
}

export interface WinEvaluation {
  winner: UndercoverWinner | null;
  reason: string;
}

export interface EliminationReveal {
  player: UndercoverPlayer;
  round: number;
  winner: UndercoverWinner | null;
  reason: string;
}
