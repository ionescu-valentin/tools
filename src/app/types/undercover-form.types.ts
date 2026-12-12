import type { UndercoverLanguage } from '../models/undercover.model';

export interface UndercoverPlayerNameFormData {
  name: string;
}

export interface UndercoverSetupFormData {
  playerNames: UndercoverPlayerNameFormData[];
  undercoverCount: number;
  mrWhiteCount: number;
  category: string;
  language: UndercoverLanguage;
  mrWhiteCanStart: boolean;
}
