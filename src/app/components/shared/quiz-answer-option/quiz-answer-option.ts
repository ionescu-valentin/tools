import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import type { QuizAnswer } from '../../../models/quiz.model';
import { answerLetter } from '../../../utils/answer-letter.utils';

@Component({
  imports: [MatCardModule],
  selector: 'app-quiz-answer-option',
  templateUrl: './quiz-answer-option.html',
  styleUrl: './quiz-answer-option.scss',
})
export class QuizAnswerOption {
  readonly answer = input.required<QuizAnswer>();
  readonly letter = input.required<number>();
  readonly compact = input(false);

  readonly answerLetter = answerLetter;
}
