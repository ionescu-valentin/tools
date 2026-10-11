import { Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { QuizQuestion } from '../../../models/quiz.model';
import { QuizAnswerOption } from '../quiz-answer-option/quiz-answer-option';

@Component({
  imports: [MatCardModule, QuizAnswerOption],
  selector: 'app-quiz-question-slide',
  templateUrl: './quiz-question-slide.html',
  styleUrl: './quiz-question-slide.scss',
})
export class QuizQuestionSlide {
  readonly question = input.required<QuizQuestion>();
  readonly hasFunFact = computed(() => Boolean(this.question().funFact));
}
