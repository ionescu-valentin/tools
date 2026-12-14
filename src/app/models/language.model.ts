export type AppLanguage = 'en' | 'ro';

export interface AppLanguageOption {
  value: AppLanguage;
  label: string;
  short: string;
}

export const APP_LANGUAGES: readonly AppLanguageOption[] = [
  { value: 'en', label: 'English', short: 'EN' },
  { value: 'ro', label: 'Română', short: 'RO' },
];
