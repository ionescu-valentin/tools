import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import type { Quiz } from '../../../models/quiz.model';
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
  readonly description = computed(
    () => this.quiz().description.trim() || 'A quiz for curious minds.',
  );

  deleteQuiz(): void {
    this.quizStore.deleteQuiz(this.quiz().id);
  }
}