import { Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { I18nService } from '../../i18n/i18n.service';
import type { EliminationReveal, UndercoverPlayer } from '../../models/undercover.model';

@Component({
  imports: [MatButtonModule],
  selector: 'app-undercover-voting',
  templateUrl: './undercover-voting.html',
  styleUrl: './undercover-voting.scss',
})
export class UndercoverVoting {
  readonly i18n = inject(I18nService);

  readonly roundNumber = input.required<number>();
  readonly alivePlayers = input.required<readonly UndercoverPlayer[]>();
  readonly selectedPlayerId = input.required<string | null>();
  readonly elimination = input<EliminationReveal | null>(null);
  readonly winnerLabel = input<string | null>(null);
  readonly winnerReason = input<string | null>(null);

  readonly selectPlayer = output<string>();
  readonly confirmElimination = output<void>();
  readonly continueRound = output<void>();
  readonly showResults = output<void>();

  readonly selectedPlayer = computed(
    () => this.alivePlayers().find((player) => player.id === this.selectedPlayerId()) ?? null,
  );

  readonly revealHeading = computed(() => {
    const reveal = this.elimination();
    if (!reveal) {
      return '';
    }
    const key =
      reveal.player.role === 'civilian'
        ? 'undercover.voting.revealCivilian'
        : reveal.player.role === 'undercover'
          ? 'undercover.voting.revealUndercover'
          : 'undercover.voting.revealMrWhite';
    return this.i18n.t(key, { name: reveal.player.name });
  });

  readonly revealDetail = computed(() => {
    const reveal = this.elimination();
    if (!reveal) {
      return '';
    }
    switch (reveal.player.role) {
      case 'civilian':
        return this.i18n.t(
          reveal.winner ? 'undercover.voting.hiddenWord' : 'undercover.voting.hiddenWordContinue',
        );
      case 'undercover':
        return this.i18n.t('undercover.voting.revealWord', { word: reveal.player.word });
      case 'mr-white':
        return this.i18n.t('undercover.voting.revealNoWord');
    }
  });
}
