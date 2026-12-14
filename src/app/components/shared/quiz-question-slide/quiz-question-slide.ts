import { Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { I18nService } from '../../../i18n/i18n.service';
import { QuizQuestion } from '../../../models/quiz.model';
import { QuizAnswerOption } from '../quiz-answer-option/quiz-answer-option';

@Component({
  imports: [MatButtonModule, MatCardModule, QuizAnswerOption],
  selector: 'app-quiz-question-slide',
  templateUrl: './quiz-question-slide.html',
  styleUrl: './quiz-question-slide.scss',
})
export class QuizQuestionSlide {
  readonly i18n = inject(I18nService);
  readonly question = input.required<QuizQuestion>();
  readonly hasFunFact = computed(() => Boolean(this.question().funFact));
  readonly showSubQuestions = signal(false);

  toggleSubQuestions(): void {
    this.showSubQuestions.update((value) => !value);
  }
}
