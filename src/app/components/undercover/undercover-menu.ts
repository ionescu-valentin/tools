import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../i18n/i18n.service';
import {
  UndercoverGameStorageService,
  type SavedUndercoverGame,
} from '../../services/undercover-game-storage.service';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

@Component({
  imports: [RouterLink],
  selector: 'app-undercover-menu',
  templateUrl: './undercover-menu.html',
  styleUrl: './undercover-menu.scss',
})
export class UndercoverMenu {
  private readonly storage = inject(UndercoverGameStorageService);
  readonly i18n = inject(I18nService);

  readonly games = signal<SavedUndercoverGame[]>(this.storage.list());

  deleteGame(id: string, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.storage.remove(id);
    this.games.set(this.storage.list());
  }

  gameTitle(game: SavedUndercoverGame): string {
    const names = game.snapshot.setup.playerNames
      .map((player) => player.name.trim())
      .filter((name) => name.length > 0);

    if (names.length === 0) {
      return this.i18n.t('undercover.menu.untitled');
    }

    if (names.length <= 3) {
      return names.join(', ');
    }

    return `${names[0]}, ${names[1]} +${names.length - 2}`;
  }

  gameStatus(game: SavedUndercoverGame): string {
    const { phase, roundNumber, resume } = game.snapshot;

    switch (phase) {
      case 'setup':
        return this.i18n.t(
          resume === null ? 'undercover.menu.status.setup' : 'undercover.menu.status.editing',
        );
      case 'reveal':
        return this.i18n.t('undercover.menu.status.reveal');
      case 'discussion':
        return this.i18n.t('undercover.menu.status.discussion', { round: roundNumber });
      case 'voting':
        return this.i18n.t('undercover.menu.status.voting', { round: roundNumber });
      case 'result':
        return this.i18n.t('undercover.menu.status.result');
    }
  }

  gameMeta(game: SavedUndercoverGame): string {
    const { playerNames, language } = game.snapshot.setup;
    const languageLabel = language === 'ro' ? 'Română' : 'English';

    return this.i18n.t('undercover.menu.meta', {
      count: playerNames.length,
      language: languageLabel,
    });
  }

  updatedLabel(game: SavedUndercoverGame): string {
    const elapsed = Math.max(0, Date.now() - game.updatedAt);

    if (elapsed < MINUTE) {
      return this.i18n.t('undercover.menu.updatedNow');
    }

    if (elapsed < HOUR) {
      return this.i18n.t('undercover.menu.updatedMinutes', {
        count: Math.floor(elapsed / MINUTE),
      });
    }

    if (elapsed < DAY) {
      return this.i18n.t('undercover.menu.updatedHours', {
        count: Math.floor(elapsed / HOUR),
      });
    }

    return this.i18n.t('undercover.menu.updatedDate', {
      date: new Date(game.updatedAt).toLocaleDateString(this.i18n.language()),
    });
  }
}
