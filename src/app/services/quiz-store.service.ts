import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, resource, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Quiz } from '../models/quiz.model';
import { QUIZ_STORAGE_KEY, isQuizCollection } from '../utils/quiz-data.utils';

@Injectable({ providedIn: 'root' })
export class QuizStore {
  private readonly http = inject(HttpClient);
  private readonly persistenceError = signal<string | null>(null);
  private readonly quizData = resource<Quiz[], void>({
    loader: async () => {
      const seedQuizzes = await firstValueFrom(this.http.get<unknown>('data/quizzes.json'));
      if (!isQuizCollection(seedQuizzes)) {
        throw new Error('The bundled quiz data has an invalid format.');
      }

      const storedValue = localStorage.getItem(QUIZ_STORAGE_KEY);
      if (storedValue === null) {
        return seedQuizzes;
      }

      let storedQuizzes: unknown;
      try {
        storedQuizzes = JSON.parse(storedValue);
      } catch {
        throw new Error(
          'Saved quiz data is corrupted. Clear this site’s local data to restore the bundled quizzes.',
        );
      }

      if (!isQuizCollection(storedQuizzes)) {
        throw new Error(
          'Saved quiz data has an invalid format. Clear this site’s local data to restore the bundled quizzes.',
        );
      }

      return storedQuizzes;
    },
  });

  readonly quizzes = computed(() => this.quizData.value() ?? []);
  readonly loading = computed(() => this.quizData.isLoading());
  readonly error = computed(
    () => this.persistenceError() ?? this.quizData.error()?.message ?? null,
  );

  retryLoading(): void {
    this.persistenceError.set(null);
    this.quizData.reload();
  }

  addQuiz(quiz: Quiz): boolean {
    if (!this.quizData.hasValue()) {
      this.persistenceError.set('Quiz data is not ready yet. Please try saving again.');
      return false;
    }

    const nextQuizzes = [quiz, ...this.quizData.value()];

    return this.persistQuizzes(nextQuizzes);
  }

  updateQuiz(quiz: Quiz): boolean {
    if (!this.quizData.hasValue()) {
      this.persistenceError.set('Quiz data is not ready yet. Please try saving again.');
      return false;
    }

    const currentQuizzes = this.quizData.value();
    const existingIndex = currentQuizzes.findIndex((item) => item.id === quiz.id);
    if (existingIndex === -1) {
      this.persistenceError.set('This quiz could not be found. Please try again.');
      return false;
    }

    const nextQuizzes = [...currentQuizzes];
    nextQuizzes[existingIndex] = quiz;

    return this.persistQuizzes(nextQuizzes);
  }

  deleteQuiz(quizId: string): boolean {
    if (!this.quizData.hasValue()) {
      this.persistenceError.set('Quiz data is not ready yet. Please try again.');
      return false;
    }

    const nextQuizzes = this.quizData.value().filter((quiz) => quiz.id !== quizId);
    return this.persistQuizzes(nextQuizzes);
  }

  replaceQuizzes(quizzes: Quiz[]): boolean {
    return this.persistQuizzes(quizzes);
  }

  importQuizzes(data: unknown): boolean {
    if (!isQuizCollection(data)) {
      this.persistenceError.set('Imported file has an invalid format.');
      return false;
    }

    return this.persistQuizzes(data);
  }

  setError(message: string): void {
    this.persistenceError.set(message);
  }

  private persistQuizzes(quizzes: Quiz[]): boolean {
    try {
      localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(quizzes));
    } catch (error) {
      console.error('Unable to save quiz data to local storage.', error);
      this.persistenceError.set(
        'Your quiz could not be saved on this device. Check available storage and try again.',
      );
      return false;
    }

    this.persistenceError.set(null);
    this.quizData.set(quizzes);
    return true;
  }
}
