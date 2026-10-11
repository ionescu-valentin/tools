import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form as signalForm } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { Quiz } from '../../models/quiz.model';
import type { QuizEditorFormData } from '../../types/quiz-form.types';
import {
  createAnswerFormData,
  createQuestionFormData,
  createQuizEditorFormData,
  quizEditorSchema,
} from '../../utils/quiz-form.utils';
import { QuizStore } from '../../services/quiz-store.service';
import { FeedbackPanel } from '../shared/feedback-panel/feedback-panel';
import { QuizQuestionEditor } from '../shared/quiz-question-editor/quiz-question-editor';

@Component({
  imports: [
    FeedbackPanel,
    FormField,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    QuizQuestionEditor,
    RouterLink,
  ],
  selector: 'app-quiz-editor',
  templateUrl: './quiz-editor.html',
  styleUrl: './quiz-editor.scss',
})
export class QuizEditor {
  private readonly router = inject(Router);
  readonly quizStore = inject(QuizStore);

  readonly model = signal<QuizEditorFormData>(createQuizEditorFormData());
  readonly form = signalForm(this.model, quizEditorSchema);
  readonly questionsCount = computed(() => this.model().questions.length);
  readonly titleHasError = computed(
    () =>
      this.form.title().touched() &&
      this.form
        .title()
        .errors()
        .some((error) => error.kind === 'required'),
  );
  readonly titleLengthExceeded = computed(
    () =>
      this.form.title().touched() &&
      this.form
        .title()
        .errors()
        .some((error) => error.kind === 'maxLength'),
  );
  readonly descriptionLengthExceeded = computed(
    () =>
      this.form.description().touched() &&
      this.form
        .description()
        .errors()
        .some((error) => error.kind === 'maxLength'),
  );
  readonly canSave = computed(
    () => this.form().valid() && !this.quizStore.loading() && !this.quizStore.error(),
  );

  addQuestion(): void {
    this.model.update((current) => ({
      ...current,
      questions: [...current.questions, createQuestionFormData()],
    }));
  }

  removeQuestion(index: number): void {
    const current = this.model();
    if (current.questions.length > 1) {
      this.model.set({
        ...current,
        questions: current.questions.filter((_, questionIndex) => questionIndex !== index),
      });
    }
  }

  addAnswer(questionIndex: number): void {
    this.model.update((current) => ({
      ...current,
      questions: current.questions.map((question, index) =>
        index === questionIndex
          ? { ...question, answers: [...question.answers, createAnswerFormData()] }
          : question,
      ),
    }));
  }

  removeAnswer(questionIndex: number, answerIndex: number): void {
    const current = this.model();
    const question = current.questions[questionIndex];
    if (question?.answers.length > 1) {
      this.model.set({
        ...current,
        questions: current.questions.map((item, index) =>
          index === questionIndex
            ? {
                ...item,
                answers: item.answers.filter((_, answer) => answer !== answerIndex),
              }
            : item,
        ),
      });
    }
  }

  saveQuiz(event: SubmitEvent): void {
    event.preventDefault();
    this.form().markAsTouched();
    if (!this.canSave()) {
      return;
    }

    const value = this.model();
    const quiz: Quiz = {
      id: crypto.randomUUID(),
      title: value.title.trim(),
      description: value.description.trim(),
      updatedAt: new Date().toISOString(),
      questions: value.questions.map((question) => {
        const funFact = question.funFact.trim();
        return {
          text: question.text.trim(),
          answers: question.answers.map((answer) => ({
            text: answer.text.trim(),
            isCorrect: answer.isCorrect,
          })),
          ...(funFact ? { funFact } : {}),
        };
      }),
    };

    if (this.quizStore.addQuiz(quiz)) {
      void this.router.navigateByUrl('/');
    }
  }
}
