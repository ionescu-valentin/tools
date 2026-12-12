import { Injectable } from '@angular/core';
import { UNDERCOVER_CATEGORIES } from '../data/undercover-word-pairs';
import type { UndercoverStoredSettings } from '../models/undercover.model';
import {
  MIN_PLAYERS,
  validatePlayerNames,
  validateRoleCounts,
} from '../utils/undercover.utils';

const SETTINGS_KEY = 'roundtable.undercover.settings.v2';

@Injectable({ providedIn: 'root' })
export class UndercoverSettingsService {
  load(): UndercoverStoredSettings | null {
    try {
      const stored = localStorage.getItem(SETTINGS_KEY);
      if (stored === null) {
        return null;
      }
      const parsed: unknown = JSON.parse(stored);
      if (typeof parsed !== 'object' || parsed === null) {
        return null;
      }

      const value = parsed as Record<string, unknown>;
      if (
        !Array.isArray(value['playerNames']) ||
        !value['playerNames'].every((name): name is string => typeof name === 'string') ||
        validatePlayerNames(value['playerNames']) !== null ||
        !isValidCount(value['undercoverCount']) ||
        !isValidCount(value['mrWhiteCount']) ||
        validateRoleCounts(
          value['undercoverCount'] as number,
          value['mrWhiteCount'] as number,
          value['playerNames'].length,
        ) !== null ||
        typeof value['category'] !== 'string' ||
        !UNDERCOVER_CATEGORIES.includes(value['category'])
      ) {
        return null;
      }

      return {
        playerNames: [...value['playerNames']],
        undercoverCount: value['undercoverCount'] as number,
        mrWhiteCount: value['mrWhiteCount'] as number,
        category: value['category'],
      };
    } catch {
      return null;
    }
  }

  save(settings: UndercoverStoredSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // The game is playable without persistence.
    }
  }

  isPlayerCountAllowed(count: number): boolean {
    return Number.isInteger(count) && count >= MIN_PLAYERS;
  }
}

function isValidCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}
