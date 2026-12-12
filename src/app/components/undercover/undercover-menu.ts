import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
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
      return 'Untitled game';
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
        return resume === null ? 'Setup' : 'Editing setup';
      case 'reveal':
        return 'Passing the word';
      case 'discussion':
        return `Round ${roundNumber} · Discussion`;
      case 'voting':
        return `Round ${roundNumber} · Voting`;
      case 'result':
        return 'Results';
    }
  }

  gameMeta(game: SavedUndercoverGame): string {
    const { playerNames, language } = game.snapshot.setup;
    const languageLabel = language === 'ro' ? 'Română' : 'English';

    return `${playerNames.length} players · ${languageLabel}`;
  }

  updatedLabel(game: SavedUndercoverGame): string {
    const elapsed = Math.max(0, Date.now() - game.updatedAt);

    if (elapsed < MINUTE) {
      return 'Updated just now';
    }

    if (elapsed < HOUR) {
      return `Updated ${Math.floor(elapsed / MINUTE)} min ago`;
    }

    if (elapsed < DAY) {
      return `Updated ${Math.floor(elapsed / HOUR)} h ago`;
    }

    return `Updated ${new Date(game.updatedAt).toLocaleDateString()}`;
  }
}
