import { Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';

@Component({
  imports: [MatCardModule],
  selector: 'app-feedback-panel',
  templateUrl: './feedback-panel.html',
  styleUrl: './feedback-panel.scss',
})
export class FeedbackPanel {
  readonly title = input.required<string>();
  readonly message = input<string>();
  readonly hasMessage = computed(() => Boolean(this.message()));
}
