import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { EliminationReveal, UndercoverPlayer } from '../../models/undercover.model';

@Component({
  imports: [MatButtonModule],
  selector: 'app-undercover-voting',
  templateUrl: './undercover-voting.html',
  styleUrl: './undercover-voting.scss',
})
export class UndercoverVoting {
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
    const rolePhrase =
      reveal.player.role === 'civilian'
        ? 'a civilian'
        : reveal.player.role === 'undercover'
          ? 'the undercover'
          : 'Mr White';
    return `${reveal.player.name} was ${rolePhrase}.`;
  });

  readonly revealDetail = computed(() => {
    const reveal = this.elimination();
    if (!reveal) {
      return '';
    }
    switch (reveal.player.role) {
      case 'civilian':
        return reveal.winner
          ? 'Their word stays hidden.'
          : 'Their word stays hidden. The game continues.';
      case 'undercover':
        return `Their word was ${reveal.player.word}.`;
      case 'mr-white':
        return 'They had no word.';
    }
  });
}
