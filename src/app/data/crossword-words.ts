import type { TranslationKey } from '../i18n/en';
import type { CrosswordCategory, CrosswordLanguage, CrosswordWord } from '../models/crossword.model';
import { normalizeCrosswordAnswer } from '../utils/crossword-letters';
import { ANIMALS_EN, ANIMALS_RO } from './crossword-words/animals';
import { AT_HOME_EN, AT_HOME_RO } from './crossword-words/at-home';
import { BODY_AND_HEALTH_EN, BODY_AND_HEALTH_RO } from './crossword-words/body-and-health';
import { BUILDINGS_EN, BUILDINGS_RO } from './crossword-words/buildings';
import { CLOTHING_EN, CLOTHING_RO } from './crossword-words/clothing';
import { EVERYDAY_LIFE_EN, EVERYDAY_LIFE_RO } from './crossword-words/everyday-life';
import { FOOD_AND_DRINK_EN, FOOD_AND_DRINK_RO } from './crossword-words/food-and-drink';
import { MOVIES_AND_TV_EN, MOVIES_AND_TV_RO } from './crossword-words/movies-and-tv';
import { MUSIC_EN, MUSIC_RO } from './crossword-words/music';
import { OUTDOORS_EN, OUTDOORS_RO } from './crossword-words/outdoors';
import { SHORT_FIVE_EN, SHORT_FIVE_RO } from './crossword-words/short-five';
import { SHORT_FOUR_A_EN, SHORT_FOUR_A_RO } from './crossword-words/short-four-a';
import { SHORT_FOUR_B_EN, SHORT_FOUR_B_RO } from './crossword-words/short-four-b';
import { SHORT_THREE_A_EN, SHORT_THREE_A_RO } from './crossword-words/short-three-a';
import { SHORT_THREE_B_EN, SHORT_THREE_B_RO } from './crossword-words/short-three-b';
import { SPORTS_EN, SPORTS_RO } from './crossword-words/sports';
import { TECHNOLOGY_EN, TECHNOLOGY_RO } from './crossword-words/technology';
import { TRAVEL_EN, TRAVEL_RO } from './crossword-words/travel';
import { TWO_LETTER_EN, TWO_LETTER_RO } from './crossword-words/two-letter';
import { WORK_AND_SCHOOL_EN, WORK_AND_SCHOOL_RO } from './crossword-words/work-and-school';
import { WORDPLAY_EN, WORDPLAY_RO } from './crossword-words/wordplay';

function dedupe(words: readonly CrosswordWord[]): CrosswordWord[] {
  const seen = new Set<string>();
  const result: CrosswordWord[] = [];
  for (const word of words) {
    // Fold Romanian diacritics before deduplicating, so ȘI/SI or MĂ/MA do not
    // produce two answers with the same grid letters.
    const answer = normalizeCrosswordAnswer(word.answer);
    if (seen.has(answer)) {
      continue;
    }
    seen.add(answer);
    result.push({ ...word, answer });
  }
  return result;
}

export interface CrosswordTheme {
  id: string;
  labelKey: TranslationKey;
  words: Record<CrosswordLanguage, readonly CrosswordWord[]>;
}

function theme(
  id: string,
  labelKey: TranslationKey,
  en: readonly CrosswordWord[],
  ro: readonly CrosswordWord[],
): CrosswordTheme {
  return { id, labelKey, words: { en: dedupe(en), ro: dedupe(ro) } };
}

export const CROSSWORD_THEMES: readonly CrosswordTheme[] = [
  theme('food-and-drink', 'crosswords.theme.foodAndDrink', FOOD_AND_DRINK_EN, FOOD_AND_DRINK_RO),
  theme('outdoors', 'crosswords.theme.outdoors', OUTDOORS_EN, OUTDOORS_RO),
  theme('everyday-life', 'crosswords.theme.everydayLife', EVERYDAY_LIFE_EN, EVERYDAY_LIFE_RO),
  theme('animals', 'crosswords.theme.animals', ANIMALS_EN, ANIMALS_RO),
  theme('travel', 'crosswords.theme.travel', TRAVEL_EN, TRAVEL_RO),
  theme('at-home', 'crosswords.theme.atHome', AT_HOME_EN, AT_HOME_RO),
  theme('sports', 'crosswords.theme.sports', SPORTS_EN, SPORTS_RO),
  theme('movies-and-tv', 'crosswords.theme.moviesAndTv', MOVIES_AND_TV_EN, MOVIES_AND_TV_RO),
  theme('music', 'crosswords.theme.music', MUSIC_EN, MUSIC_RO),
  theme('work-and-school', 'crosswords.theme.workAndSchool', WORK_AND_SCHOOL_EN, WORK_AND_SCHOOL_RO),
  theme('clothing', 'crosswords.theme.clothing', CLOTHING_EN, CLOTHING_RO),
  theme('buildings', 'crosswords.theme.buildings', BUILDINGS_EN, BUILDINGS_RO),
  theme('technology', 'crosswords.theme.technology', TECHNOLOGY_EN, TECHNOLOGY_RO),
  theme('body-and-health', 'crosswords.theme.bodyAndHealth', BODY_AND_HEALTH_EN, BODY_AND_HEALTH_RO),
];

/** The ten original categories, kept as a stable browsing/test surface. */
export const CROSSWORD_CATEGORIES: readonly CrosswordCategory[] = CROSSWORD_THEMES.slice(0, 10).map(
  (entry) => ({ name: entry.id, words: entry.words.en }),
);

const SHORT_EN = [
  ...SHORT_THREE_A_EN,
  ...SHORT_THREE_B_EN,
  ...SHORT_FOUR_A_EN,
  ...SHORT_FOUR_B_EN,
  ...SHORT_FIVE_EN,
];
const SHORT_RO = [
  ...SHORT_THREE_A_RO,
  ...SHORT_THREE_B_RO,
  ...SHORT_FOUR_A_RO,
  ...SHORT_FOUR_B_RO,
  ...SHORT_FIVE_RO,
];

export const CROSSWORD_WORDS: Record<CrosswordLanguage, readonly CrosswordWord[]> = {
  en: dedupe([
    ...TWO_LETTER_EN,
    ...SHORT_EN,
    ...CROSSWORD_THEMES.flatMap((entry) => entry.words.en),
    ...WORDPLAY_EN,
  ]),
  ro: dedupe([
    ...TWO_LETTER_RO,
    ...SHORT_RO,
    ...CROSSWORD_THEMES.flatMap((entry) => entry.words.ro),
    ...WORDPLAY_RO,
  ]),
};

export function getTheme(id: string | null): CrosswordTheme | null {
  if (!id) {
    return null;
  }
  return CROSSWORD_THEMES.find((entry) => entry.id === id) ?? null;
}
