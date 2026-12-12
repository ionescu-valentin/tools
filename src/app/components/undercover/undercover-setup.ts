import { Component, input, output } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { UndercoverLanguageOption } from '../../data/undercover-word-pairs';
import type { UndercoverLanguage } from '../../models/undercover.model';
import type { UndercoverSetupFormData } from '../../types/undercover-form.types';

@Component({
  imports: [FormField, MatButtonModule, MatFormFieldModule, MatInputModule],
  selector: 'app-undercover-setup',
  templateUrl: './undercover-setup.html',
  styleUrl: './undercover-setup.scss',
})
export class UndercoverSetup {
  readonly form = input.required<FieldTree<UndercoverSetupFormData>>();
  readonly playerCount = input.required<number>();
  readonly maxUndercoverCount = input.required<number>();
  readonly maxMrWhiteCount = input.required<number>();
  readonly undercoverCount = input.required<number>();
  readonly mrWhiteCount = input.required<number>();
  readonly category = input.required<string>();
  readonly categories = input.required<readonly string[]>();
  readonly language = input.required<UndercoverLanguage>();
  readonly languages = input.required<readonly UndercoverLanguageOption[]>();
  readonly mrWhiteCanStart = input.required<boolean>();
  readonly hint = input.required<string>();
  readonly validationMessage = input<string | null>(null);
  readonly canRemovePlayer = input.required<boolean>();
  readonly canStart = input.required<boolean>();
  readonly canResume = input(false);

  readonly addPlayer = output<void>();
  readonly removePlayer = output<number>();
  readonly undercoverCountChange = output<number>();
  readonly mrWhiteCountChange = output<number>();
  readonly categoryChange = output<string>();
  readonly languageChange = output<UndercoverLanguage>();
  readonly mrWhiteCanStartChange = output<boolean>();
  readonly startGame = output<void>();
  readonly resumeGame = output<void>();

  onCategoryChange(event: Event): void {
    this.categoryChange.emit((event.target as HTMLSelectElement).value);
  }

  onLanguageChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.languageChange.emit(value === 'ro' ? 'ro' : 'en');
  }

  onMrWhiteCanStartChange(event: Event): void {
    this.mrWhiteCanStartChange.emit((event.target as HTMLInputElement).checked);
  }
}
