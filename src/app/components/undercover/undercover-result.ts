import { Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { I18nService } from '../../i18n/i18n.service';
import type { UndercoverRole, UndercoverPlayer } from '../../models/undercover.model';
import { roleLabelKey } from '../../utils/undercover.utils';

interface RosterRow {
  id: string;
  name: string;
  role: UndercoverRole;
  roleLabel: string;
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
  readonly i18n = inject(I18nService);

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
      roleLabel: this.i18n.t(roleLabelKey(player.role)),
      wordDisplay:
        player.role === 'mr-white' ? this.i18n.t('undercover.result.noWord') : player.word,
      eliminatedInRound: player.eliminatedInRound,
    })),
  );
}
