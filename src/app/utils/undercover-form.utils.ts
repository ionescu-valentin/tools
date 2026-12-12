import { applyEach, maxLength, schema, validate } from '@angular/forms/signals';
import { ANY_CATEGORY } from '../data/undercover-word-pairs';
import type { UndercoverLanguage } from '../models/undercover.model';
import type {
  UndercoverPlayerNameFormData,
  UndercoverSetupFormData,
} from '../types/undercover-form.types';
import {
  MIN_PLAYERS,
  clampRoleCount,
  normalizePlayerName,
  validatePlayerNames,
  validateRoleCounts,
} from './undercover.utils';

export const DEFAULT_PLAYER_COUNT = 4;

export function createUndercoverPlayerName(name = ''): UndercoverPlayerNameFormData {
  return { name };
}

export function createUndercoverSetupFormData(
  playerNames: readonly string[] = [],
  undercoverCount = 1,
  mrWhiteCount = 0,
  category = ANY_CATEGORY,
  language: UndercoverLanguage = 'en',
  mrWhiteCanStart = false,
): UndercoverSetupFormData {
  const names =
    playerNames.length > 0
      ? [...playerNames]
      : Array.from({ length: DEFAULT_PLAYER_COUNT }, (_, index) => `Player ${index + 1}`);
  const clampedUndercover = clampRoleCount(undercoverCount, names.length, mrWhiteCount);
  const clampedMrWhite = clampRoleCount(mrWhiteCount, names.length, clampedUndercover);

  return {
    playerNames: names.map((name) => createUndercoverPlayerName(name)),
    undercoverCount: clampedUndercover,
    mrWhiteCount: clampedMrWhite,
    category,
    language,
    mrWhiteCanStart,
  };
}

const playerNameSchema = schema<UndercoverPlayerNameFormData>((player) => {
  maxLength(player.name, 40);
  validate(player.name, ({ value }) =>
    normalizePlayerName(value()).length > 0
      ? undefined
      : { kind: 'required', message: 'Enter a name for every player.' },
  );
});

export const undercoverSetupSchema = schema<UndercoverSetupFormData>((setup) => {
  applyEach(setup.playerNames, playerNameSchema);

  validate(setup.playerNames, ({ value }) => {
    const message = validatePlayerNames(value().map((player) => player.name));
    return message ? { kind: 'players', message } : undefined;
  });

  validate(setup.undercoverCount, ({ value, valueOf }) => {
    const message = validateRoleCounts(
      value(),
      valueOf(setup.mrWhiteCount),
      valueOf(setup.playerNames).length,
    );
    return message ? { kind: 'undercoverCount', message } : undefined;
  });

  validate(setup.mrWhiteCount, ({ value, valueOf }) => {
    const message = validateRoleCounts(
      valueOf(setup.undercoverCount),
      value(),
      valueOf(setup.playerNames).length,
    );
    return message ? { kind: 'mrWhiteCount', message } : undefined;
  });

  validate(setup.category, ({ value }) =>
    value().length > 0 ? undefined : { kind: 'category', message: 'Choose a word category.' },
  );
});

export function setupRangeHint(): string {
  return `Use ${MIN_PLAYERS} or more players. Names must be filled in and unique. Add at least one impostor and leave at least one civilian.`;
}
