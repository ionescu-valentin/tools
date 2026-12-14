import { Component, computed, inject, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { I18nService } from '../../i18n/i18n.service';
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
  readonly i18n = inject(I18nService);

  @ViewChild('fileInput') fileInput?: { nativeElement: HTMLInputElement };

  readonly hasQuizzes = computed(() => this.quizStore.quizzes().length > 0);
  readonly quizCountLabel = computed(() => {
    const count = this.quizStore.quizzes().length;
    return count === 1
      ? this.i18n.t('quizzes.count.one')
      : this.i18n.t('quizzes.count.other', { count });
  });

  retryLoading(): void {
    this.quizStore.retryLoading();
  }

  exportQuizzes(): void {
    const data = JSON.stringify(this.quizStore.quizzes(), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'roundtable-quizzes.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  triggerImport(): void {
    this.fileInput?.nativeElement.click();
  }

  async importQuizzes(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      this.quizStore.importQuizzes(parsed);
    } catch {
      this.quizStore.setError(this.i18n.t('quizzes.error.unreadableImport'));
    } finally {
      input.value = '';
    }
  }
}
