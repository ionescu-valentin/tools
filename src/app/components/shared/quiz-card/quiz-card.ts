import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import type { Quiz } from '../../../models/quiz.model';
import { I18nService } from '../../../i18n/i18n.service';
import { QuizStore } from '../../../services/quiz-store.service';

@Component({
  imports: [MatButtonModule, MatCardModule, RouterLink],
  selector: 'app-quiz-card',
  templateUrl: './quiz-card.html',
  styleUrl: './quiz-card.scss',
})
export class QuizCard {
  readonly quiz = input.required<Quiz>();
  readonly number = input.required<number>();
  readonly quizStore = inject(QuizStore);
  readonly i18n = inject(I18nService);
  readonly description = computed(
    () => this.quiz().description.trim() || this.i18n.t('quizzes.defaultDescription'),
  );
  readonly questionCountLabel = computed(() => {
    const count = this.quiz().questions.length;
    return count === 1
      ? this.i18n.t('quizzes.questionCount.one')
      : this.i18n.t('quizzes.questionCount.other', { count });
  });

  deleteQuiz(): void {
    this.quizStore.deleteQuiz(this.quiz().id);
  }
}
