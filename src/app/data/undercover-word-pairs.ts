import type {
  LocalizedWordPair,
  UndercoverLanguage,
  WordPair,
} from '../models/undercover.model';
import { ANIMALS_PAIRS } from './word-pairs/animals';
import { ANIMALS_PAIRS_RO } from './word-pairs/animals.ro';
import { AT_HOME_PAIRS } from './word-pairs/at-home';
import { AT_HOME_PAIRS_RO } from './word-pairs/at-home.ro';
import { EVERYDAY_LIFE_PAIRS } from './word-pairs/everyday-life';
import { EVERYDAY_LIFE_PAIRS_RO } from './word-pairs/everyday-life.ro';
import { FOOD_AND_DRINK_PAIRS } from './word-pairs/food-and-drink';
import { FOOD_AND_DRINK_PAIRS_RO } from './word-pairs/food-and-drink.ro';
import { MOVIES_AND_TV_PAIRS } from './word-pairs/movies-and-tv';
import { MOVIES_AND_TV_PAIRS_RO } from './word-pairs/movies-and-tv.ro';
import { MUSIC_PAIRS } from './word-pairs/music';
import { MUSIC_PAIRS_RO } from './word-pairs/music.ro';
import { OUTDOORS_PAIRS } from './word-pairs/outdoors';
import { OUTDOORS_PAIRS_RO } from './word-pairs/outdoors.ro';
import { SPORTS_PAIRS } from './word-pairs/sports';
import { SPORTS_PAIRS_RO } from './word-pairs/sports.ro';
import { TRAVEL_PAIRS } from './word-pairs/travel';
import { TRAVEL_PAIRS_RO } from './word-pairs/travel.ro';
import { WORK_AND_SCHOOL_PAIRS } from './word-pairs/work-and-school';
import { WORK_AND_SCHOOL_PAIRS_RO } from './word-pairs/work-and-school.ro';

export const ANY_CATEGORY = 'Any category';

export interface UndercoverLanguageOption {
  value: UndercoverLanguage;
  label: string;
}

export const UNDERCOVER_LANGUAGES: readonly UndercoverLanguageOption[] = [
  { value: 'en', label: 'English' },
  { value: 'ro', label: 'Română' },
];

/**
 * Pair an English category file with its Romanian translation. Matching by id
 * keeps the two lists in step even if one is edited later; any pair without a
 * translation falls back to English instead of breaking the game.
 */
function localize(
  english: readonly WordPair[],
  romanian: readonly WordPair[],
): LocalizedWordPair[] {
  const romanianById = new Map(romanian.map((pair) => [pair.id, pair]));
  return english.map((pair) => {
    const translation = romanianById.get(pair.id) ?? pair;
    return {
      id: pair.id,
      category: pair.category,
      en: { civilian: pair.civilian, undercover: pair.undercover },
      ro: { civilian: translation.civilian, undercover: translation.undercover },
    };
  });
}

/** Every word pair in every language. Each category contributes 200 pairs. */
export const UNDERCOVER_WORD_PAIRS: readonly LocalizedWordPair[] = [
  ...localize(FOOD_AND_DRINK_PAIRS, FOOD_AND_DRINK_PAIRS_RO),
  ...localize(OUTDOORS_PAIRS, OUTDOORS_PAIRS_RO),
  ...localize(EVERYDAY_LIFE_PAIRS, EVERYDAY_LIFE_PAIRS_RO),
  ...localize(ANIMALS_PAIRS, ANIMALS_PAIRS_RO),
  ...localize(TRAVEL_PAIRS, TRAVEL_PAIRS_RO),
  ...localize(AT_HOME_PAIRS, AT_HOME_PAIRS_RO),
  ...localize(SPORTS_PAIRS, SPORTS_PAIRS_RO),
  ...localize(MOVIES_AND_TV_PAIRS, MOVIES_AND_TV_PAIRS_RO),
  ...localize(MUSIC_PAIRS, MUSIC_PAIRS_RO),
  ...localize(WORK_AND_SCHOOL_PAIRS, WORK_AND_SCHOOL_PAIRS_RO),
];

export const UNDERCOVER_CATEGORIES: readonly string[] = [
  ANY_CATEGORY,
  ...Array.from(new Set(UNDERCOVER_WORD_PAIRS.map((pair) => pair.category))),
];
