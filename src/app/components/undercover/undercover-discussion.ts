import { Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { I18nService } from '../../i18n/i18n.service';
import type { UndercoverPlayer } from '../../models/undercover.model';

@Component({
  imports: [MatButtonModule],
  selector: 'app-undercover-discussion',
  templateUrl: './undercover-discussion.html',
  styleUrl: './undercover-discussion.scss',
})
export class UndercoverDiscussion {
  readonly i18n = inject(I18nService);

  readonly roundNumber = input.required<number>();
  readonly starterName = input.required<string>();
  readonly alivePlayers = input.required<readonly UndercoverPlayer[]>();
  readonly timerLabel = input.required<string>();
  readonly timerRunning = input.required<boolean>();

  readonly startTimer = output<void>();
  readonly pauseTimer = output<void>();
  readonly resetTimer = output<void>();
  readonly endDiscussion = output<void>();
}
