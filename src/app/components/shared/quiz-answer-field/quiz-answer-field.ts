import { Component, computed, inject, input, output } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { FieldTree } from '@angular/forms/signals';
import type { QuizAnswerFormData } from '../../../types/quiz-form.types';
import { I18nService } from '../../../i18n/i18n.service';

@Component({
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, FormField],
  selector: 'app-quiz-answer-field',
  templateUrl: './quiz-answer-field.html',
  styleUrl: './quiz-answer-field.scss',
})
export class QuizAnswerField {
  readonly i18n = inject(I18nService);
  readonly answer = input.required<FieldTree<QuizAnswerFormData>>();
  readonly letter = input.required<string>();
  readonly remove = output<void>();
  readonly textHasError = computed(
    () =>
      this.answer().text().touched() &&
      this.answer()
        .text()
        .errors()
        .some((error) => error.kind === 'required'),
  );
  readonly textLengthExceeded = computed(
    () =>
      this.answer().text().touched() &&
      this.answer()
        .text()
        .errors()
        .some((error) => error.kind === 'maxLength'),
  );
}
