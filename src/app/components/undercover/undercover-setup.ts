import { Component, inject, input, output } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { TranslationKey } from '../../i18n/en';
import { I18nService } from '../../i18n/i18n.service';
import type { UndercoverSetupFormData } from '../../types/undercover-form.types';

/** Category values are stored in English; only their labels are translated. */
const CATEGORY_KEYS: Record<string, TranslationKey> = {
  'Any category': 'undercover.category.any',
  'Food & drink': 'undercover.category.foodAndDrink',
  Outdoors: 'undercover.category.outdoors',
  'Everyday life': 'undercover.category.everydayLife',
  Animals: 'undercover.category.animals',
  Travel: 'undercover.category.travel',
  'At home': 'undercover.category.atHome',
  Sports: 'undercover.category.sports',
  'Movies & TV': 'undercover.category.moviesAndTv',
  Music: 'undercover.category.music',
  'Work & school': 'undercover.category.workAndSchool',
};

@Component({
  imports: [FormField, MatButtonModule, MatFormFieldModule, MatInputModule],
  selector: 'app-undercover-setup',
  templateUrl: './undercover-setup.html',
  styleUrl: './undercover-setup.scss',
})
export class UndercoverSetup {
  readonly i18n = inject(I18nService);

  readonly form = input.required<FieldTree<UndercoverSetupFormData>>();
  readonly playerCount = input.required<number>();
  readonly maxUndercoverCount = input.required<number>();
  readonly maxMrWhiteCount = input.required<number>();
  readonly undercoverCount = input.required<number>();
  readonly mrWhiteCount = input.required<number>();
  readonly category = input.required<string>();
  readonly categories = input.required<readonly string[]>();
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
  readonly mrWhiteCanStartChange = output<boolean>();
  readonly startGame = output<void>();
  readonly resumeGame = output<void>();

  categoryLabel(category: string): string {
    const key = CATEGORY_KEYS[category];
    return key ? this.i18n.t(key) : category;
  }

  onCategoryChange(event: Event): void {
    this.categoryChange.emit((event.target as HTMLSelectElement).value);
  }

  onMrWhiteCanStartChange(event: Event): void {
    this.mrWhiteCanStartChange.emit((event.target as HTMLInputElement).checked);
  }
}
