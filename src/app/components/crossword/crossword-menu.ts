import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { CROSSWORD_CATALOG, type CrosswordCatalogEntry } from '../../data/crossword-catalog';
import { CROSSWORD_THEMES, getTheme } from '../../data/crossword-words';
import { I18nService } from '../../i18n/i18n.service';
import { LanguageService } from '../../services/language.service';
import {
  CrosswordProgressService,
  crosswordProgressKey,
  type CrosswordSavedProgress,
} from '../../services/crossword-progress.service';
import {
  CROSSWORD_LEVEL_OPTIONS,
  type CrosswordLevel,
} from '../../utils/crossword.utils';

@Component({
  imports: [MatButtonModule, RouterLink],
  selector: 'app-crossword-menu',
  templateUrl: './crossword-menu.html',
  styleUrl: './crossword-menu.scss',
})
export class CrosswordMenu {
  private readonly router = inject(Router);
  private readonly appLanguage = inject(LanguageService);
  private readonly progress = inject(CrosswordProgressService);

  readonly i18n = inject(I18nService);
  readonly levels = CROSSWORD_LEVEL_OPTIONS;
  readonly themes = CROSSWORD_THEMES;
  readonly catalog = CROSSWORD_CATALOG;
  readonly level = signal<CrosswordLevel>('medium');
  readonly theme = signal<string>('any');
  readonly mode = signal<'timed' | 'free'>('timed');
  readonly language = this.appLanguage.language;
  readonly languageLabel = computed(() => (this.language() === 'ro' ? 'Română' : 'English'));
  readonly selectedThemeLabel = computed(() => {
    const selected = this.theme();
    const theme = CROSSWORD_THEMES.find((entry) => entry.id === selected);
    return theme ? this.i18n.t(theme.labelKey) : this.i18n.t('crosswords.menu.anyTheme');
  });
  readonly saved = signal<Record<string, CrosswordSavedProgress>>(this.progress.all());

  setLevel(level: CrosswordLevel): void {
    this.level.set(level);
  }

  setTheme(theme: string): void {
    this.theme.set(theme);
  }

  setMode(mode: string): void {
    this.mode.set(mode === 'free' ? 'free' : 'timed');
  }

  start(): void {
    void this.router.navigate(['/crosswords/play'], {
      queryParams: {
        level: this.level(),
        theme: this.theme() === 'any' ? undefined : this.theme(),
        mode: this.mode() === 'free' ? 'free' : undefined,
        seed: Math.floor(Math.random() * 1_000_000_000),
      },
    });
  }

  catalogParams(entry: CrosswordCatalogEntry): Record<string, string | number | null> {
    return {
      level: entry.level,
      theme: entry.themeId,
      mode: entry.mode === 'free' ? 'free' : null,
      seed: entry.seed,
      catalog: entry.id,
    };
  }

  themeLabel(entry: CrosswordCatalogEntry): string {
    const theme = getTheme(entry.themeId);
    return theme ? this.i18n.t(theme.labelKey) : entry.themeId;
  }

  levelLabel(entry: CrosswordCatalogEntry): string {
    const option = CROSSWORD_LEVEL_OPTIONS.find((item) => item.value === entry.level);
    return option ? this.i18n.t(option.labelKey) : entry.level;
  }

  modeLabel(entry: CrosswordCatalogEntry): string {
    return this.i18n.t(
      entry.mode === 'free' ? 'crosswords.menu.freePlay' : 'crosswords.menu.timed',
    );
  }

  savedFor(entry: CrosswordCatalogEntry): CrosswordSavedProgress | null {
    return (
      this.saved()[
        crosswordProgressKey(entry.level, entry.themeId, entry.seed, this.language())
      ] ?? null
    );
  }

  statusLabel(entry: CrosswordCatalogEntry): string {
    const saved = this.savedFor(entry);
    if (!saved) {
      return this.i18n.t('crosswords.catalog.new');
    }
    return saved.completed
      ? this.i18n.t('crosswords.catalog.completed')
      : this.i18n.t('crosswords.catalog.inProgress');
  }

  statusKey(entry: CrosswordCatalogEntry): 'new' | 'progress' | 'completed' {
    const saved = this.savedFor(entry);
    if (!saved) {
      return 'new';
    }
    return saved.completed ? 'completed' : 'progress';
  }

  actionLabel(entry: CrosswordCatalogEntry): string {
    const saved = this.savedFor(entry);
    if (!saved) {
      return this.i18n.t('crosswords.catalog.play');
    }
    return saved.completed
      ? this.i18n.t('crosswords.catalog.view')
      : this.i18n.t('crosswords.catalog.continue');
  }

  progressPercent(entry: CrosswordCatalogEntry): number {
    const saved = this.savedFor(entry);
    if (!saved || saved.totalWords <= 0) {
      return 0;
    }
    const filled = saved.filledWords ?? saved.solvedCount;
    return Math.min(100, Math.round((filled / saved.totalWords) * 100));
  }

  filledWords(entry: CrosswordCatalogEntry): number {
    const saved = this.savedFor(entry);
    return saved ? (saved.filledWords ?? saved.solvedCount) : 0;
  }
}
