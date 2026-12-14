import { InjectionToken } from '@angular/core';
import type { TranslationKey } from '../i18n/en';
import type {
  LocalizedWordPair,
  UndercoverPlayer,
  UndercoverRole,
  UndercoverWinner,
  WinEvaluation,
  WordTranslation,
} from '../models/undercover.model';
import { ANY_CATEGORY } from '../data/undercover-word-pairs';

export type Rng = () => number;

export const defaultRng: Rng = () => Math.random();

/** Override this provider to make shuffles, roles and word choices deterministic. */
export const UNDERCOVER_RNG = new InjectionToken<Rng>('UNDERCOVER_RNG', {
  providedIn: 'root',
  factory: () => defaultRng,
});

export const MIN_PLAYERS = 3;
export const DISCUSSION_SECONDS = 180;

export function shuffle<T>(items: readonly T[], rng: Rng = defaultRng): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(rng() * (index + 1));
    const current = result[index];
    result[index] = result[other];
    result[other] = current;
  }
  return result;
}

export function normalizePlayerName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function hasDuplicateNames(names: readonly string[]): boolean {
  const seen = new Set<string>();
  for (const name of names) {
    const key = normalizePlayerName(name).toLocaleLowerCase();
    if (seen.has(key)) {
      return true;
    }
    seen.add(key);
  }
  return false;
}

/** Returns a translation key (see `undercover.validation.*`) or null when valid. */
export function validatePlayerNames(names: readonly string[]): TranslationKey | null {
  if (names.length < MIN_PLAYERS) {
    return 'undercover.validation.minPlayers';
  }
  if (names.some((name) => normalizePlayerName(name).length === 0)) {
    return 'undercover.validation.everyName';
  }
  if (hasDuplicateNames(names)) {
    return 'undercover.validation.duplicateNames';
  }
  return null;
}

/**
 * Counts must be whole numbers, include at least one impostor, and leave a
 * civilian. Returns a translation key (see `undercover.validation.*`) or null.
 */
export function validateRoleCounts(
  undercoverCount: number,
  mrWhiteCount: number,
  playerCount: number,
): TranslationKey | null {
  if (!Number.isInteger(undercoverCount) || undercoverCount < 0) {
    return 'undercover.validation.undercoverWhole';
  }
  if (!Number.isInteger(mrWhiteCount) || mrWhiteCount < 0) {
    return 'undercover.validation.mrWhiteWhole';
  }
  if (undercoverCount + mrWhiteCount < 1) {
    return 'undercover.validation.atLeastOneImpostor';
  }
  if (undercoverCount + mrWhiteCount > playerCount - 1) {
    return 'undercover.validation.leaveCivilian';
  }
  return null;
}

/** The largest role count that still leaves one civilian for the other role. */
export function maxRoleCount(playerCount: number, otherCount: number): number {
  return Math.max(0, playerCount - 1 - otherCount);
}

export function clampRoleCount(count: number, playerCount: number, otherCount: number): number {
  const numeric = Number.isFinite(count) ? Math.trunc(count) : 0;
  return Math.min(Math.max(0, numeric), maxRoleCount(playerCount, otherCount));
}

export function pickWordPair(
  pairs: readonly LocalizedWordPair[],
  category: string,
  rng: Rng = defaultRng,
): LocalizedWordPair | null {
  const pool =
    category === ANY_CATEGORY ? [...pairs] : pairs.filter((pair) => pair.category === category);
  const candidates = pool.length > 0 ? pool : [...pairs];
  if (candidates.length === 0) {
    return null;
  }
  return candidates[Math.floor(rng() * candidates.length)];
}

export function assignRoles(
  playerNames: readonly string[],
  undercoverCount: number,
  mrWhiteCount: number,
  words: WordTranslation,
  rng: Rng = defaultRng,
): UndercoverPlayer[] {
  const shuffledIndexes = shuffle(
    playerNames.map((_, index) => index),
    rng,
  );
  const undercoverIndexes = new Set(shuffledIndexes.slice(0, undercoverCount));
  const mrWhiteIndexes = new Set(
    shuffledIndexes.slice(undercoverCount, undercoverCount + mrWhiteCount),
  );

  return playerNames.map((name, index) => {
    const role: UndercoverRole = undercoverIndexes.has(index)
      ? 'undercover'
      : mrWhiteIndexes.has(index)
        ? 'mr-white'
        : 'civilian';
    const word =
      role === 'undercover' ? words.undercover : role === 'civilian' ? words.civilian : '';
    return {
      id: `player-${index + 1}`,
      name: normalizePlayerName(name),
      role,
      word,
      eliminatedInRound: null,
    };
  });
}

export function isImpostor(role: UndercoverRole): boolean {
  return role === 'undercover' || role === 'mr-white';
}

export function roleLabelKey(role: UndercoverRole): TranslationKey {
  switch (role) {
    case 'civilian':
      return 'undercover.role.civilian';
    case 'undercover':
      return 'undercover.role.undercover';
    case 'mr-white':
      return 'undercover.role.mrWhite';
  }
}

export function pickStarterId(
  players: readonly UndercoverPlayer[],
  allowMrWhite = true,
  rng: Rng = defaultRng,
): string {
  const candidates = allowMrWhite
    ? [...players]
    : players.filter((player) => player.role !== 'mr-white');
  // If only Mr White is left standing, fall back to the full list rather than
  // returning no starter at all.
  const starters = shuffle(candidates.length > 0 ? candidates : [...players], rng);
  return starters[0]?.id ?? '';
}

export function evaluateWinner(players: readonly UndercoverPlayer[]): WinEvaluation {
  const alive = players.filter((player) => player.eliminatedInRound === null);
  const impostorCount = alive.filter((player) => isImpostor(player.role)).length;
  const civilianCount = alive.length - impostorCount;

  // Defensive: no survivors means no impostors remain, so the civilians have won
  // and no count comparison can produce a misleading result.
  if (alive.length === 0 || impostorCount === 0) {
    return { winner: 'civilians', reason: 'undercover.winner.reason.allFound' };
  }
  if (impostorCount >= civilianCount) {
    return {
      winner: 'impostors',
      reason:
        impostorCount === 1
          ? 'undercover.winner.reason.parityOne'
          : 'undercover.winner.reason.parityMany',
    };
  }
  return { winner: null, reason: '' };
}

export function winnerHeading(
  winner: UndercoverWinner,
  totalUndercover: number,
  totalMrWhite: number,
): TranslationKey {
  if (winner === 'civilians') {
    return 'undercover.winner.civilians';
  }
  if (totalUndercover === 1 && totalMrWhite === 0) {
    return 'undercover.winner.undercover';
  }
  if (totalUndercover === 0 && totalMrWhite === 1) {
    return 'undercover.winner.mrWhite';
  }
  if (totalUndercover + totalMrWhite === 0) {
    return 'undercover.winner.impostors';
  }
  return 'undercover.winner.undercoverTeam';
}

export function formatTimer(totalSeconds: number): string {
  const seconds = Math.max(0, Math.trunc(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}
