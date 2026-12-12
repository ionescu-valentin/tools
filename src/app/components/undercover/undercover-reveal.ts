import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

@Component({
  imports: [MatButtonModule],
  selector: 'app-undercover-reveal',
  templateUrl: './undercover-reveal.html',
  styleUrl: './undercover-reveal.scss',
})
export class UndercoverReveal {
  readonly playerName = input.required<string>();
  readonly progress = input.required<string>();
  readonly word = input.required<string>();
  readonly isMrWhite = input(false);
  readonly wordVisible = input.required<boolean>();

  readonly revealWord = output<void>();
  readonly next = output<void>();
}
