import { expect, test } from '@playwright/test';
import {
  ANY_CATEGORY,
  UNDERCOVER_CATEGORIES,
  UNDERCOVER_WORD_PAIRS,
} from '../src/app/data/undercover-word-pairs';

// The word data is plain TypeScript with type-only imports, so it can be
// validated directly in Node without booting the app.
test('word data has ten categories with 200 unique pairs per language', () => {
  const categories = UNDERCOVER_CATEGORIES.filter((category) => category !== ANY_CATEGORY);
  expect(UNDERCOVER_CATEGORIES[0]).toBe(ANY_CATEGORY);
  expect(categories).toHaveLength(10);

  for (const category of categories) {
    const pairs = UNDERCOVER_WORD_PAIRS.filter((pair) => pair.category === category);
    expect(pairs, `${category} pair count`).toHaveLength(200);

    for (const language of ['en', 'ro'] as const) {
      const words = pairs.flatMap((pair) => [pair[language].civilian, pair[language].undercover]);
      const duplicates = words.filter((word, index) => words.indexOf(word) !== index);
      expect(duplicates, `${category} (${language}) duplicate words`).toEqual([]);

      for (const pair of pairs) {
        const translation = pair[language];
        expect(
          translation.civilian.trim().length,
          `${pair.id} ${language} civilian`,
        ).toBeGreaterThan(0);
        expect(
          translation.undercover.trim().length,
          `${pair.id} ${language} undercover`,
        ).toBeGreaterThan(0);
        expect(translation.civilian, `${pair.id} ${language} distinct words`).not.toBe(
          translation.undercover,
        );
      }
    }
  }

  const ids = UNDERCOVER_WORD_PAIRS.map((pair) => pair.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(UNDERCOVER_WORD_PAIRS).toHaveLength(2000);
});

test('the default word pair stays stable in both languages', () => {
  expect(UNDERCOVER_WORD_PAIRS[0]).toEqual({
    id: 'food-001',
    category: 'Food & drink',
    en: { civilian: 'Coffee', undercover: 'Tea' },
    ro: { civilian: 'Cafea', undercover: 'Ceai' },
  });
});
