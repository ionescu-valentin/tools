import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { I18nService } from '../../i18n/i18n.service';
import { LanguageService } from '../../services/language.service';
import { CROSSWORD_LEVEL_OPTIONS, type CrosswordLevel } from '../../utils/crossword.utils';

@Component({
  imports: [MatButtonModule],
  selector: 'app-crossword-menu',
  templateUrl: './crossword-menu.html',
  styleUrl: './crossword-menu.scss',
})
export class CrosswordMenu {
  private readonly router = inject(Router);
  private readonly appLanguage = inject(LanguageService);

  readonly i18n = inject(I18nService);
  readonly levels = CROSSWORD_LEVEL_OPTIONS;
  readonly level = signal<CrosswordLevel>('medium');
  readonly language = this.appLanguage.language;
  readonly languageLabel = computed(() => (this.language() === 'ro' ? 'Română' : 'English'));

  setLevel(level: CrosswordLevel): void {
    this.level.set(level);
  }

  start(): void {
    void this.router.navigate(['/crosswords/play'], {
      queryParams: { level: this.level() },
    });
  }
}
