import { Injectable, inject } from '@angular/core';
import { LanguageService } from '../services/language.service';
import { EN, type TranslationKey } from './en';
import { RO } from './ro';
import type { TranslationParams } from './translation.types';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly languageService = inject(LanguageService);

  readonly language = this.languageService.language;

  t(key: TranslationKey, params?: TranslationParams): string {
    const table = this.language() === 'ro' ? RO : EN;
    let text: string = table[key] ?? key;
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        text = text.split(`{${name}}`).join(String(value));
      }
    }
    return text;
  }
}
