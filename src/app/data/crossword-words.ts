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
import { SPORTS_EN, SPORTS_RO } from './crossword-words/sports';
import { TECHNOLOGY_EN, TECHNOLOGY_RO } from './crossword-words/technology';
import { TRAVEL_EN, TRAVEL_RO } from './crossword-words/travel';
import { TWO_LETTER_EN, TWO_LETTER_RO } from './crossword-words/two-letter';
import { WORK_AND_SCHOOL_EN, WORK_AND_SCHOOL_RO } from './crossword-words/work-and-school';

export const CROSSWORD_CATEGORIES: readonly CrosswordCategory[] = [
  { name: 'Food & drink', words: FOOD_AND_DRINK_EN },
  { name: 'Outdoors', words: OUTDOORS_EN },
  { name: 'Everyday life', words: EVERYDAY_LIFE_EN },
  { name: 'Animals', words: ANIMALS_EN },
  { name: 'Travel', words: TRAVEL_EN },
  { name: 'At home', words: AT_HOME_EN },
  { name: 'Sports', words: SPORTS_EN },
  { name: 'Movies & TV', words: MOVIES_AND_TV_EN },
  { name: 'Music', words: MUSIC_EN },
  { name: 'Work & school', words: WORK_AND_SCHOOL_EN },
];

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

export const CROSSWORD_WORDS: Record<CrosswordLanguage, readonly CrosswordWord[]> = {
  en: dedupe([
    ...TWO_LETTER_EN,
    ...FOOD_AND_DRINK_EN,
    ...OUTDOORS_EN,
    ...EVERYDAY_LIFE_EN,
    ...ANIMALS_EN,
    ...TRAVEL_EN,
    ...AT_HOME_EN,
    ...SPORTS_EN,
    ...MOVIES_AND_TV_EN,
    ...MUSIC_EN,
    ...WORK_AND_SCHOOL_EN,
    ...CLOTHING_EN,
    ...BUILDINGS_EN,
    ...TECHNOLOGY_EN,
    ...BODY_AND_HEALTH_EN,
  ]),
  ro: dedupe([
    ...TWO_LETTER_RO,
    ...FOOD_AND_DRINK_RO,
    ...OUTDOORS_RO,
    ...EVERYDAY_LIFE_RO,
    ...ANIMALS_RO,
    ...TRAVEL_RO,
    ...AT_HOME_RO,
    ...SPORTS_RO,
    ...MOVIES_AND_TV_RO,
    ...MUSIC_RO,
    ...WORK_AND_SCHOOL_RO,
    ...CLOTHING_RO,
    ...BUILDINGS_RO,
    ...TECHNOLOGY_RO,
    ...BODY_AND_HEALTH_RO,
  ]),
};
