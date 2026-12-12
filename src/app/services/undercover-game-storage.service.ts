import { Injectable } from '@angular/core';
import type {
  EliminationReveal,
  UndercoverLanguage,
  UndercoverPhase,
  UndercoverPlayer,
  UndercoverRole,
  UndercoverWinner,
} from '../models/undercover.model';
import type { UndercoverSetupFormData } from '../types/undercover-form.types';

export interface UndercoverSetupSnapshot {
  phase: UndercoverPhase;
  setup: UndercoverSetupFormData;
}

/** Everything needed to put an interrupted game back exactly where it was. */
export interface UndercoverGameSnapshot {
  version: 1;
  phase: UndercoverPhase;
  setup: UndercoverSetupFormData;
  players: UndercoverPlayer[];
  revealOrder: string[];
  revealIndex: number;
  roundNumber: number;
  roundStarterId: string;
  secondsLeft: number;
  selectedPlayerId: string | null;
  elimination: EliminationReveal | null;
  winner: UndercoverWinner | null;
  resume: UndercoverSetupSnapshot | null;
}

export interface SavedUndercoverGame {
  id: string;
  createdAt: number;
  updatedAt: number;
  snapshot: UndercoverGameSnapshot;
}

interface GamesFile {
  version: 1;
  games: SavedUndercoverGame[];
}

const GAMES_KEY = 'roundtable.undercover.games.v1';
// Before multiple saves existed, a single game lived here. Import it on first load.
const LEGACY_GAME_KEY = 'roundtable.undercover.game.v1';

const PHASES: readonly UndercoverPhase[] = [
  'setup',
  'reveal',
  'discussion',
  'voting',
  'result',
];
const ROLES: readonly UndercoverRole[] = ['civilian', 'undercover', 'mr-white'];
const WINNERS: readonly UndercoverWinner[] = ['civilians', 'impostors'];
const LANGUAGES: readonly UndercoverLanguage[] = ['en', 'ro'];

@Injectable({ providedIn: 'root' })
export class UndercoverGameStorageService {
  private migrationChecked = false;

  /** Saved games, most recently played first. */
  list(): SavedUndercoverGame[] {
    return this.read().sort((left, right) => right.updatedAt - left.updatedAt);
  }

  find(id: string): SavedUndercoverGame | null {
    return this.read().find((game) => game.id === id) ?? null;
  }

  save(id: string, snapshot: UndercoverGameSnapshot): void {
    const games = this.read();
    const index = games.findIndex((game) => game.id === id);
    const now = Date.now();
    if (index >= 0) {
      games[index] = { ...games[index], updatedAt: now, snapshot };
    } else {
      games.push({ id, createdAt: now, updatedAt: now, snapshot });
    }
    this.write(games);
  }

  remove(id: string): void {
    this.write(this.read().filter((game) => game.id !== id));
  }

  newId(): string {
    const cryptoApi = globalThis.crypto;
    if (typeof cryptoApi?.randomUUID === 'function') {
      return cryptoApi.randomUUID();
    }
    return `game-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  private read(): SavedUndercoverGame[] {
    try {
      const raw = localStorage.getItem(GAMES_KEY);
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw);
        if (isGamesFile(parsed)) {
          return [...parsed.games];
        }
      }
    } catch {
      return [];
    }
    return this.migrateLegacyGame();
  }

  private migrateLegacyGame(): SavedUndercoverGame[] {
    if (this.migrationChecked) {
      return [];
    }
    this.migrationChecked = true;
    try {
      const raw = localStorage.getItem(LEGACY_GAME_KEY);
      if (raw === null) {
        return [];
      }
      localStorage.removeItem(LEGACY_GAME_KEY);
      const parsed: unknown = JSON.parse(raw);
      if (!isGameSnapshot(parsed)) {
        return [];
      }
      const now = Date.now();
      const game: SavedUndercoverGame = {
        id: this.newId(),
        createdAt: now,
        updatedAt: now,
        snapshot: parsed,
      };
      this.write([game]);
      return [game];
    } catch {
      return [];
    }
  }

  private write(games: SavedUndercoverGame[]): void {
    try {
      localStorage.setItem(GAMES_KEY, JSON.stringify({ version: 1, games } satisfies GamesFile));
    } catch {
      // The game is still playable without persistence.
    }
  }
}

function isGamesFile(value: unknown): value is GamesFile {
  return (
    isRecord(value) &&
    value['version'] === 1 &&
    Array.isArray(value['games']) &&
    value['games'].every(isSavedGame)
  );
}

function isSavedGame(value: unknown): value is SavedUndercoverGame {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['createdAt'] === 'number' &&
    typeof value['updatedAt'] === 'number' &&
    isGameSnapshot(value['snapshot'])
  );
}

function isGameSnapshot(value: unknown): value is UndercoverGameSnapshot {
  if (!isRecord(value) || value['version'] !== 1) {
    return false;
  }
  if (!isPhase(value['phase']) || !isSetup(value['setup'])) {
    return false;
  }
  if (!Array.isArray(value['players']) || !value['players'].every(isPlayer)) {
    return false;
  }
  if (value['phase'] !== 'setup' && value['players'].length === 0) {
    return false;
  }
  if (
    !Array.isArray(value['revealOrder']) ||
    !value['revealOrder'].every((id): id is string => typeof id === 'string')
  ) {
    return false;
  }
  if (
    !isNonNegativeInteger(value['revealIndex']) ||
    !isPositiveInteger(value['roundNumber']) ||
    typeof value['roundStarterId'] !== 'string' ||
    !isNonNegativeInteger(value['secondsLeft'])
  ) {
    return false;
  }
  if (value['selectedPlayerId'] !== null && typeof value['selectedPlayerId'] !== 'string') {
    return false;
  }
  if (value['elimination'] !== null && !isElimination(value['elimination'])) {
    return false;
  }
  if (value['winner'] !== null && !isWinner(value['winner'])) {
    return false;
  }
  if (value['resume'] !== null && !isResume(value['resume'])) {
    return false;
  }
  return true;
}

function isSetup(value: unknown): value is UndercoverSetupFormData {
  if (!isRecord(value)) {
    return false;
  }
  const names = value['playerNames'];
  if (!Array.isArray(names) || !names.every(isPlayerName)) {
    return false;
  }
  return (
    isNonNegativeInteger(value['undercoverCount']) &&
    isNonNegativeInteger(value['mrWhiteCount']) &&
    typeof value['category'] === 'string' &&
    isLanguage(value['language']) &&
    typeof value['mrWhiteCanStart'] === 'boolean'
  );
}

function isResume(value: unknown): value is UndercoverSetupSnapshot {
  return isRecord(value) && isPhase(value['phase']) && isSetup(value['setup']);
}

function isPlayerName(value: unknown): boolean {
  return isRecord(value) && typeof value['name'] === 'string';
}

function isPlayer(value: unknown): value is UndercoverPlayer {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value['id'] === 'string' &&
    typeof value['name'] === 'string' &&
    typeof value['word'] === 'string' &&
    ROLES.includes(value['role'] as UndercoverRole) &&
    (value['eliminatedInRound'] === null || isPositiveInteger(value['eliminatedInRound']))
  );
}

function isElimination(value: unknown): value is EliminationReveal {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isPlayer(value['player']) &&
    isPositiveInteger(value['round']) &&
    (value['winner'] === null || isWinner(value['winner'])) &&
    typeof value['reason'] === 'string'
  );
}

function isPhase(value: unknown): value is UndercoverPhase {
  return PHASES.includes(value as UndercoverPhase);
}

function isWinner(value: unknown): value is UndercoverWinner {
  return WINNERS.includes(value as UndercoverWinner);
}

function isLanguage(value: unknown): value is UndercoverLanguage {
  return LANGUAGES.includes(value as UndercoverLanguage);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
