import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { I18nService } from '../../i18n/i18n.service';
import { QuizStore } from '../../services/quiz-store.service';
import { FeedbackPanel } from '../shared/feedback-panel/feedback-panel';
import { QuizQuestionSlide } from '../shared/quiz-question-slide/quiz-question-slide';

@Component({
  imports: [FeedbackPanel, MatButtonModule, MatProgressBarModule, QuizQuestionSlide, RouterLink],
  selector: 'app-quiz-presenter',
  templateUrl: './quiz-presenter.html',
  styleUrl: './quiz-presenter.scss',
})
export class QuizPresenter {
  readonly quizStore = inject(QuizStore);
  readonly i18n = inject(I18nService);
  private readonly route = inject(ActivatedRoute);
  private readonly quizId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('quizId'))),
    { initialValue: this.route.snapshot.paramMap.get('quizId') },
  );
  readonly questionIndex = signal(0);
  readonly quiz = computed(() =>
    this.quizStore.quizzes().find((quiz) => quiz.id === this.quizId()),
  );
  readonly question = computed(() => this.quiz()?.questions[this.questionIndex()] ?? null);
  readonly questionNumber = computed(() => this.questionIndex() + 1);
  readonly hasPreviousQuestion = computed(() => this.questionIndex() > 0);
  readonly hasNextQuestion = computed(
    () => this.questionIndex() < (this.quiz()?.questions.length ?? 0) - 1,
  );
  readonly progress = computed(() => {
    const total = this.quiz()?.questions.length ?? 0;
    return total ? (this.questionNumber() / total) * 100 : 0;
  });
  readonly progressLabel = computed(() =>
    this.i18n.t('presenter.progressLabel', {
      number: this.questionNumber(),
      total: this.quiz()?.questions.length ?? 0,
    }),
  );

  constructor() {
    effect(() => {
      this.quizId();
      this.questionIndex.set(0);
    });
  }

  previousQuestion(): void {
    this.questionIndex.update((index) => Math.max(0, index - 1));
  }

  nextQuestion(): void {
    const lastIndex = (this.quiz()?.questions.length ?? 1) - 1;
    this.questionIndex.update((index) => Math.min(lastIndex, index + 1));
  }
}
