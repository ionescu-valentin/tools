import { Component, inject, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import type { QuizAnswer } from '../../../models/quiz.model';
import { I18nService } from '../../../i18n/i18n.service';
import { answerLetter } from '../../../utils/answer-letter.utils';

@Component({
  imports: [MatCardModule],
  selector: 'app-quiz-answer-option',
  templateUrl: './quiz-answer-option.html',
  styleUrl: './quiz-answer-option.scss',
})
export class QuizAnswerOption {
  readonly i18n = inject(I18nService);
  readonly answer = input.required<QuizAnswer>();
  readonly letter = input.required<number>();
  readonly compact = input(false);

  readonly answerLetter = answerLetter;
}
