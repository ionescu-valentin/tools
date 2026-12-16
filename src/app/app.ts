import { Component, computed, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { LanguageService } from './services/language.service';
import { I18nService } from './i18n/i18n.service';

@Component({
  imports: [RouterLink, RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  private readonly languageService = inject(LanguageService);
  private readonly pageTitleService = inject(Title);
  readonly i18n = inject(I18nService);

  private readonly urlAfterRedirects = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  readonly isHub = computed(() => this.urlAfterRedirects().split(/[?#]/, 1)[0] === '/');
  readonly language = this.languageService.language;
  readonly languageLabel = computed(() => (this.language() === 'ro' ? 'RO' : 'EN'));
  readonly languageAria = computed(() =>
    this.i18n.t('shell.languageCurrent', { code: this.languageLabel() }),
  );

  private readonly pageTitle = computed(() => {
    const path = this.urlAfterRedirects().split(/[?#]/, 1)[0];
    if (path === '/') {
      return this.i18n.t('title.hub');
    }
    if (path === '/quizzes') {
      return this.i18n.t('title.quizzes');
    }
    if (path === '/quizzes/new') {
      return this.i18n.t('title.quizNew');
    }
    if (/^\/quizzes\/[^/]+\/edit$/.test(path)) {
      return this.i18n.t('title.quizEdit');
    }
    if (/^\/quizzes\/[^/]+\/present$/.test(path)) {
      return this.i18n.t('title.quizPresent');
    }
    if (path === '/undercover') {
      return this.i18n.t('title.undercover');
    }
    if (path === '/undercover/new') {
      return this.i18n.t('title.undercoverNew');
    }
    if (path.startsWith('/undercover/play/')) {
      return this.i18n.t('title.undercoverPlay');
    }
    if (path === '/crosswords') {
      return this.i18n.t('title.crosswords');
    }
    if (path === '/crosswords/play') {
      return this.i18n.t('title.crosswordsPlay');
    }
    return this.i18n.t('title.fallback');
  });

  constructor() {
    effect(() => {
      this.pageTitleService.setTitle(this.pageTitle());
    });
    effect(() => {
      document.documentElement.lang = this.language();
    });
  }

  toggleLanguage(): void {
    this.languageService.setLanguage(this.language() === 'ro' ? 'en' : 'ro');
  }
}
