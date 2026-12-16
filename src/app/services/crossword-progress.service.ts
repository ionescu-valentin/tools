import { Injectable } from '@angular/core';
import type { CrosswordLevel } from '../utils/crossword.utils';
import type { CrosswordLanguage, CrosswordMode } from '../models/crossword.model';

export interface CrosswordSavedProgress {
  level: CrosswordLevel;
  themeId: string | null;
  seed: number;
  language: CrosswordLanguage;
  timed: boolean;
  mode: CrosswordMode;
  letters: Record<string, string>;
  revealed: string[];
  solvedWordIds: string[];
  wrongWordIds: string[];
  hintsLeft: number;
  hintsUsed: number;
  secondsLeft: number;
  checked: boolean;
  finished: boolean;
  completed: boolean;
  totalWords: number;
  solvedCount: number;
  /** Words with every cell filled, even before Check answers. */
  filledWords: number;
  updatedAt: number;
}

const STORAGE_KEY = 'roundtable.crosswords.progress.v1';

/** Stable identity for a grid: mode intentionally excluded so "continue without time" resumes the same entry. */
export function crosswordProgressKey(
  level: CrosswordLevel,
  themeId: string | null,
  seed: number,
  language: CrosswordLanguage,
): string {
  return `${language}:${level}:${themeId ?? 'any'}:${seed}`;
}

@Injectable({ providedIn: 'root' })
export class CrosswordProgressService {
  load(key: string): CrosswordSavedProgress | null {
    const all = this.readAll();
    const value = all[key];
    return isSavedProgress(value) ? value : null;
  }

  save(key: string, progress: CrosswordSavedProgress): void {
    const all = this.readAll();
    all[key] = progress;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Private mode or a full storage quota should never break the game.
    }
  }

  remove(key: string): void {
    const all = this.readAll();
    delete all[key];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage failures.
    }
  }

  all(): Record<string, CrosswordSavedProgress> {
    const raw = this.readAll();
    const valid: Record<string, CrosswordSavedProgress> = {};
    for (const [key, value] of Object.entries(raw)) {
      if (isSavedProgress(value)) {
        valid[key] = value;
      }
    }
    return valid;
  }

  private readAll(): Record<string, CrosswordSavedProgress> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, CrosswordSavedProgress>;
    } catch {
      return {};
    }
  }
}

function isSavedProgress(value: unknown): value is CrosswordSavedProgress {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<CrosswordSavedProgress>;
  return (
    typeof candidate.seed === 'number' &&
    typeof candidate.level === 'string' &&
    typeof candidate.language === 'string' &&
    typeof candidate.timed === 'boolean' &&
    typeof candidate.completed === 'boolean' &&
    typeof candidate.totalWords === 'number' &&
    typeof candidate.solvedCount === 'number' &&
    typeof candidate.secondsLeft === 'number' &&
    typeof candidate.letters === 'object' &&
    candidate.letters !== null &&
    Array.isArray(candidate.revealed) &&
    Array.isArray(candidate.solvedWordIds) &&
    Array.isArray(candidate.wrongWordIds)
  );
}
