import { expect, test } from '@playwright/test';
import { CROSSWORD_CATEGORIES, CROSSWORD_WORDS } from '../src/app/data/crossword-words';
import { normalizeCrosswordAnswer } from '../src/app/utils/crossword-letters';

const ENGLISH_ANSWER = /^[A-Z]{2,12}$/;
const ROMANIAN_ANSWER = /^[A-Z]{2,12}$/;

/** True when the clue uses the answer as a standalone word, not merely inside another word. */
function leaksAnswer(clue: string, answer: string): boolean {
  const escaped = answer
    .toLocaleLowerCase()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, 'u').test(
    clue.toLocaleLowerCase(),
  );
}

test('each category ships 200 unique English crossword entries', () => {
  expect(CROSSWORD_CATEGORIES).toHaveLength(10);

  for (const category of CROSSWORD_CATEGORIES) {
    expect(category.words, category.name).toHaveLength(200);
    const answers = category.words.map((word) => word.answer);
    expect(new Set(answers).size, `${category.name} duplicates`).toBe(200);

    for (const word of category.words) {
      expect(word.answer, `${category.name} answer`).toMatch(ENGLISH_ANSWER);
      expect(word.clue.trim().length, `${word.answer} clue`).toBeGreaterThan(0);
    }
  }
});

test('Romanian crossword answers are folded to base A-Z letters', () => {
  expect(normalizeCrosswordAnswer('ĂÂÎȘȚăâîșț')).toBe('AAISTAAIST');
  expect(normalizeCrosswordAnswer('ȘI')).toBe('SI');
  expect(normalizeCrosswordAnswer('MĂ')).toBe('MA');

  for (const word of CROSSWORD_WORDS.ro) {
    expect(word.answer, `${word.answer} has diacritics`).not.toMatch(/[ĂÂÎȘȚ]/);
    expect(word.answer, `${word.answer} is not A-Z`).toMatch(ROMANIAN_ANSWER);
  }
});

test('both language banks are large and well formed', () => {
  for (const language of ['en', 'ro'] as const) {
    const words = CROSSWORD_WORDS[language];
    const pattern = language === 'en' ? ENGLISH_ANSWER : ROMANIAN_ANSWER;

    expect(words.length, `${language} bank size`).toBeGreaterThanOrEqual(2000);

    const answers = words.map((word) => word.answer);
    expect(new Set(answers).size, `${language} duplicate answers`).toBe(answers.length);

    for (const word of words) {
      expect(word.answer, `${language} ${word.answer}`).toMatch(pattern);
      expect(word.clue.trim().length, `${language} ${word.answer} clue`).toBeGreaterThan(0);

      const clueWords = word.clue.trim().split(/\s+/).length;
      expect(clueWords, `${language} ${word.answer} clue length`).toBeGreaterThanOrEqual(2);
      expect(clueWords, `${language} ${word.answer} clue length`).toBeLessThanOrEqual(14);
      expect(
        leaksAnswer(word.clue, word.answer),
        `${language} ${word.answer} leaks the answer`,
      ).toBe(false);
    }
  }
});
