import { shellEn } from './locales/en/shell';
import { hubEn } from './locales/en/hub';
import { quizzesEn } from './locales/en/quizzes';
import { editorEn } from './locales/en/editor';
import { presenterEn } from './locales/en/presenter';
import { undercoverEn } from './locales/en/undercover';
import { crosswordsEn } from './locales/en/crosswords';

export const EN = {
  ...shellEn,
  ...hubEn,
  ...quizzesEn,
  ...editorEn,
  ...presenterEn,
  ...undercoverEn,
  ...crosswordsEn,
} as const;

export type TranslationKey = keyof typeof EN;
