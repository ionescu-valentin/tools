import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { FeedbackPanel } from '../shared/feedback-panel/feedback-panel';
import { QuizCard } from '../shared/quiz-card/quiz-card';
import { QuizStore } from '../../services/quiz-store.service';

@Component({
  imports: [
    FeedbackPanel,
    MatButtonModule,
    MatCardModule,
    MatProgressBarModule,
    QuizCard,
    RouterLink,
  ],
  selector: 'app-quiz-list',
  templateUrl: './quiz-list.html',
  styleUrl: './quiz-list.scss',
})
export class QuizList {
  readonly quizStore = inject(QuizStore);

  readonly hasQuizzes = computed(() => this.quizStore.quizzes().length > 0);
  readonly quizCountLabel = computed(() => {
    const count = this.quizStore.quizzes().length;
    return `${count} ${count === 1 ? 'quiz' : 'quizzes'}`;
  });

  retryLoading(): void {
    this.quizStore.retryLoading();
  }
}
