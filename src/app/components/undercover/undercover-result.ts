import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { UndercoverRole, UndercoverPlayer } from '../../models/undercover.model';
import { roleLabel } from '../../utils/undercover.utils';

interface RosterRow {
  id: string;
  name: string;
  role: UndercoverRole;
  roleLabel: ReturnType<typeof roleLabel>;
  wordDisplay: string;
  eliminatedInRound: number | null;
}

@Component({
  imports: [MatButtonModule],
  selector: 'app-undercover-result',
  templateUrl: './undercover-result.html',
  styleUrl: './undercover-result.scss',
})
export class UndercoverResult {
  readonly heading = input.required<string>();
  readonly reason = input.required<string>();
  readonly players = input.required<readonly UndercoverPlayer[]>();

  readonly playAgain = output<void>();
  readonly newGame = output<void>();

  readonly rows = computed<RosterRow[]>(() =>
    this.players().map((player) => ({
      id: player.id,
      name: player.name,
      role: player.role,
      roleLabel: roleLabel(player.role),
      wordDisplay: player.role === 'mr-white' ? 'No word' : player.word,
      eliminatedInRound: player.eliminatedInRound,
    })),
  );
}
