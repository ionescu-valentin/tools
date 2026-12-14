import { Component, computed, forwardRef, inject, input, output } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { FieldTree } from '@angular/forms/signals';
import type { QuizAnswerFormData, QuizQuestionFormData } from '../../../types/quiz-form.types';
import { I18nService } from '../../../i18n/i18n.service';
import { answerLetter } from '../../../utils/answer-letter.utils';
import { QuizAnswerField } from '../quiz-answer-field/quiz-answer-field';

@Component({
  imports: [
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    FormField,
    QuizAnswerField,
    forwardRef(() => QuizQuestionEditor),
  ],
  selector: 'app-quiz-question-editor',
  templateUrl: './quiz-question-editor.html',
  styleUrl: './quiz-question-editor.scss',
})
export class QuizQuestionEditor {
  readonly i18n = inject(I18nService);
  readonly question = input.required<FieldTree<QuizQuestionFormData>>();
  readonly questionNumber = input.required<number>();
  readonly canRemove = input(false);
  readonly allowSubQuestions = input(true);
  readonly addAnswer = output<void>();
  readonly removeAnswer = output<number>();
  readonly removeQuestion = output<void>();
  readonly addSubQuestion = output<void>();
  readonly removeSubQuestion = output<number>();
  readonly addSubAnswer = output<number>();
  readonly removeSubAnswer = output<{ subIndex: number; answerIndex: number }>();

  readonly answers = computed(() => this.question().answers);
  readonly subQuestions = computed(() => this.question().subQuestions);
  readonly answerLetter = answerLetter;
  readonly questionTextHasError = computed(
    () =>
      this.question().text().touched() &&
      this.question()
        .text()
        .errors()
        .some((error) => error.kind === 'required'),
  );
  readonly questionTextLengthExceeded = computed(
    () =>
      this.question().text().touched() &&
      this.question()
        .text()
        .errors()
        .some((error) => error.kind === 'maxLength'),
  );
  readonly funFactLengthExceeded = computed(
    () =>
      this.question().funFact().touched() &&
      this.question()
        .funFact()
        .errors()
        .some((error) => error.kind === 'maxLength'),
  );
  readonly missingCorrectAnswer = computed(
    () =>
      this.question()().touched() &&
      this.question()()
        .errors()
        .some((error) => error.kind === 'missingCorrectAnswer'),
  );
}