import type { TranslationKey } from './en';
import { shellRo } from './locales/ro/shell';
import { hubRo } from './locales/ro/hub';
import { quizzesRo } from './locales/ro/quizzes';
import { editorRo } from './locales/ro/editor';
import { presenterRo } from './locales/ro/presenter';
import { undercoverRo } from './locales/ro/undercover';
import { crosswordsRo } from './locales/ro/crosswords';

export const RO: Record<TranslationKey, string> = {
  ...shellRo,
  ...hubRo,
  ...quizzesRo,
  ...editorRo,
  ...presenterRo,
  ...undercoverRo,
  ...crosswordsRo,
};
