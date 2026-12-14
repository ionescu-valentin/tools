import { Injectable, signal } from '@angular/core';
import type { AppLanguage } from '../models/language.model';

const STORAGE_KEY = 'roundtable.language';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly current = signal<AppLanguage>(readStoredLanguage());

  readonly language = this.current.asReadonly();

  setLanguage(language: AppLanguage): void {
    this.current.set(language);
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // The toggle still works for this visit if storage is unavailable.
    }
  }
}

function readStoredLanguage(): AppLanguage {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'ro' ? 'ro' : 'en';
  } catch {
    return 'en';
  }
}
