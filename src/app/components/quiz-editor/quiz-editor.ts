import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormField, form as signalForm } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { map } from 'rxjs';
import type { Quiz } from '../../models/quiz.model';
import type { QuizEditorFormData } from '../../types/quiz-form.types';
import {
  createAnswerFormData,
  createQuestionFormData,
  createQuizEditorFormData,
  mapQuestionFormData,
  quizEditorSchema,
  quizToQuizEditorFormData,
} from '../../utils/quiz-form.utils';
import { QuizStore } from '../../services/quiz-store.service';
import { I18nService } from '../../i18n/i18n.service';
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
  private readonly route = inject(ActivatedRoute);
  readonly quizStore = inject(QuizStore);
  readonly i18n = inject(I18nService);

  private readonly quizId = toSignal(
    this.route.paramMap.pipe(
      map((params) => params.get('quizId') ?? params.get('id')),
    ),
    {
      initialValue:
        this.route.snapshot.paramMap.get('quizId') ??
        this.route.snapshot.paramMap.get('id'),
    },
  );
  readonly quiz = computed(() =>
    this.quizStore.quizzes().find((quiz) => quiz.id === this.quizId()),
  );
  readonly isEditing = computed(() => this.quizId() !== null);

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

  private initializedQuizId: string | null = null;

  constructor() {
    effect(() => {
      const quiz = this.quiz();
      if (quiz && this.initializedQuizId !== quiz.id) {
        this.model.set(quizToQuizEditorFormData(quiz));
        this.initializedQuizId = quiz.id;
      }
    });
  }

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

  addSubQuestion(questionIndex: number): void {
    this.model.update((current) => ({
      ...current,
      questions: current.questions.map((question, index) =>
        index === questionIndex
          ? {
              ...question,
              subQuestions: [...question.subQuestions, createQuestionFormData()],
            }
          : question,
      ),
    }));
  }

  removeSubQuestion(questionIndex: number, subIndex: number): void {
    this.model.update((current) => ({
      ...current,
      questions: current.questions.map((question, index) =>
        index === questionIndex
          ? {
              ...question,
              subQuestions: question.subQuestions.filter(
                (_, nestedIndex) => nestedIndex !== subIndex,
              ),
            }
          : question,
      ),
    }));
  }

  addSubAnswer(questionIndex: number, subIndex: number): void {
    this.model.update((current) => ({
      ...current,
      questions: current.questions.map((question, index) =>
        index === questionIndex
          ? {
              ...question,
              subQuestions: question.subQuestions.map((subQuestion, nestedIndex) =>
                nestedIndex === subIndex
                  ? {
                      ...subQuestion,
                      answers: [...subQuestion.answers, createAnswerFormData()],
                    }
                  : subQuestion,
              ),
            }
          : question,
      ),
    }));
  }

  removeSubAnswer(
    questionIndex: number,
    subIndex: number,
    answerIndex: number,
  ): void {
    this.model.update((current) => ({
      ...current,
      questions: current.questions.map((question, index) =>
        index === questionIndex
          ? {
              ...question,
              subQuestions: question.subQuestions.map((subQuestion, nestedIndex) =>
                nestedIndex === subIndex && subQuestion.answers.length > 1
                  ? {
                      ...subQuestion,
                      answers: subQuestion.answers.filter(
                        (_, answer) => answer !== answerIndex,
                      ),
                    }
                  : subQuestion,
              ),
            }
          : question,
      ),
    }));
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
      id: this.quizId() ?? crypto.randomUUID(),
      title: value.title.trim(),
      description: value.description.trim(),
      updatedAt: new Date().toISOString(),
      questions: value.questions.map((question) => mapQuestionFormData(question)),
    };

    const saved =
      this.isEditing() && this.quizId()
        ? this.quizStore.updateQuiz(quiz)
        : this.quizStore.addQuiz(quiz);

    if (saved) {
      void this.router.navigateByUrl('/quizzes');
    }
  }
}