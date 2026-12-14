import { Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CROSSWORD_WORDS } from '../../data/crossword-words';
import { I18nService } from '../../i18n/i18n.service';
import type {
  CrosswordLanguage,
  CrosswordPuzzle,
  PlacedWord,
} from '../../models/crossword.model';
import { LanguageService } from '../../services/language.service';
import {
  CROSSWORD_LEVELS,
  type CrosswordLevel,
  generateCrossword,
  seededRng,
} from '../../utils/crossword.utils';
import { normalizeCrosswordLetter } from '../../utils/crossword-letters';
import { CrosswordBoard } from './crossword-board';

const KEYBOARD_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

@Component({
  imports: [CrosswordBoard, MatButtonModule, RouterLink],
  selector: 'app-crossword-game',
  templateUrl: './crossword-game.html',
  styleUrl: './crossword-game.scss',
})
export class CrosswordGame {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly appLanguage = inject(LanguageService);

  readonly i18n = inject(I18nService);

  readonly language = signal<CrosswordLanguage>(this.appLanguage.language());
  readonly level = signal<CrosswordLevel>(resolveLevel(this.route.snapshot.queryParamMap.get('level')));
  readonly seed = signal(resolveSeed(this.route.snapshot.queryParamMap.get('seed')));
  readonly puzzle = signal<CrosswordPuzzle>(this.createPuzzle());

  readonly letters = signal<Record<string, string>>({});
  readonly revealed = signal<ReadonlySet<string>>(new Set());
  readonly solvedWordIds = signal<ReadonlySet<string>>(new Set());
  readonly wrongWordIds = signal<ReadonlySet<string>>(new Set());
  readonly activeWordId = signal<string | null>(null);
  readonly activeCellKey = signal<string | null>(null);

  readonly hintsLeft = signal(3);
  readonly hintsUsed = signal(0);
  readonly secondsTotal = signal(CROSSWORD_LEVELS[this.level()].seconds);
  readonly secondsLeft = signal(this.secondsTotal());
  readonly timerRunning = signal(true);
  readonly finished = signal(false);
  readonly won = signal(false);
  readonly keyboardMode = signal(false);
  readonly checked = signal(false);

  private timerHandle: ReturnType<typeof setInterval> | null = null;

  readonly activeWord = computed(() => {
    const id = this.activeWordId();
    if (!id) {
      return null;
    }
    return this.puzzle().words.find((word) => word.id === id) ?? null;
  });

  readonly solvedCount = computed(() => this.solvedWordIds().size);
  readonly timerLabel = computed(() => formatTime(this.secondsLeft()));
  readonly elapsedLabel = computed(() =>
    formatTime(this.secondsTotal() - this.secondsLeft()),
  );
  readonly paused = computed(() => !this.timerRunning() && !this.finished());

  readonly trayLetters = computed(() => {
    const letters = new Set<string>();
    for (const word of this.puzzle().words) {
      for (const letter of word.answer) {
        letters.add(letter);
      }
    }
    return [...letters].sort((left, right) => left.localeCompare(right, 'ro'));
  });

  readonly keyboardRows = computed(() => KEYBOARD_ROWS);

  constructor() {
    this.destroyRef.onDestroy(() => this.stopTimer());
    this.timerHandle = setInterval(() => this.tick(), 1000);
  }

  @HostListener('window:keydown', ['$event'])
  handleKeydown(event: KeyboardEvent): void {
    if (this.finished()) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      this.backspace();
      return;
    }
    if (event.key === ' ') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      this.togglePause();
      return;
    }
    if (event.key.length === 1 && /^[a-zăâîșț]$/i.test(event.key)) {
      event.preventDefault();
      this.typeLetter(event.key);
    }
  }

  selectCell(cell: { row: number; col: number }): void {
    const target = this.puzzle().cells[cell.row * this.puzzle().size + cell.col];
    if (!target || !target.letter) {
      return;
    }
    const words = target.wordIds
      .map((id) => this.puzzle().words.find((word) => word.id === id))
      .filter((word): word is PlacedWord => word !== undefined);
    if (words.length === 0) {
      return;
    }

    const current = words.find((word) => word.id === this.activeWordId());
    if (current && words.length > 1) {
      const other = words.find((word) => word.id !== current.id);
      if (other) {
        this.activateWord(other.id, `${cell.row},${cell.col}`);
        return;
      }
    }
    this.activateWord(words[0].id, `${cell.row},${cell.col}`);
  }

  selectWord(wordId: string): void {
    this.activateWord(wordId);
  }

  typeLetter(raw: string): void {
    if (this.finished()) {
      return;
    }
    let word = this.activeWord();
    if (!word) {
      word = this.puzzle().words.find((entry) => !this.solvedWordIds().has(entry.id)) ?? null;
      if (!word) {
        return;
      }
      this.activeWordId.set(word.id);
    }
    if (this.solvedWordIds().has(word.id)) {
      return;
    }

    const keys = word.cells.map((cell) => `${cell.row},${cell.col}`);
    let index = keys.indexOf(this.activeCellKey() ?? '');
    if (index < 0) {
      index = keys.findIndex((key) => !this.letters()[key] && !this.revealed().has(key));
    }
    if (index < 0) {
      index = keys.findIndex((key) => !this.revealed().has(key));
    }
    if (index < 0) {
      return;
    }

    // Hinted letters are locked: move forward to the next editable cell.
    while (index < keys.length && this.revealed().has(keys[index])) {
      index += 1;
    }
    if (index >= keys.length) {
      index = keys.findIndex((key) => !this.revealed().has(key));
    }
    if (index < 0) {
      return;
    }

    const letter = normalizeCrosswordLetter(raw);
    if (!/^[A-Z]$/.test(letter)) {
      return;
    }
    this.letters.update((current) => ({ ...current, [keys[index]]: letter }));
    this.activeCellKey.set(keys[Math.min(index + 1, keys.length - 1)]);
    this.clearCheckedState();
  }

  backspace(): void {
    if (this.finished()) {
      return;
    }
    const word = this.activeWord();
    if (!word) {
      return;
    }
    const keys = word.cells.map((cell) => `${cell.row},${cell.col}`);
    let index = keys.indexOf(this.activeCellKey() ?? '');
    if (index < 0) {
      index = keys.findIndex((key) => !this.letters()[key] && !this.revealed().has(key));
      if (index < 0) {
        index = keys.length - 1;
      }
    }

    if (index >= 0 && !this.letters()[keys[index]]) {
      index -= 1;
    }
    while (index >= 0 && this.revealed().has(keys[index])) {
      index -= 1;
    }
    if (index < 0) {
      return;
    }

    const key = keys[index];
    this.letters.update((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    this.activeCellKey.set(key);
    this.clearCheckedState();
  }

  revealHint(): void {
    if (this.finished() || this.hintsLeft() <= 0) {
      return;
    }
    const first = this.activeWord();
    const ordered = first
      ? [first, ...this.puzzle().words.filter((word) => word.id !== first.id)]
      : this.puzzle().words;

    for (const word of ordered) {
      if (this.solvedWordIds().has(word.id)) {
        continue;
      }
      const keys = word.cells.map((cell) => `${cell.row},${cell.col}`);
      const index = keys.findIndex((key) => !this.letters()[key]);
      if (index < 0) {
        continue;
      }
      this.letters.update((current) => ({ ...current, [keys[index]]: word.answer[index] }));
      this.revealed.update((current) => new Set(current).add(keys[index]));
      this.hintsLeft.update((count) => count - 1);
      this.hintsUsed.update((count) => count + 1);
      this.activeWordId.set(word.id);
      this.activeCellKey.set(keys[index]);
      this.clearCheckedState();
      return;
    }
  }

  togglePause(): void {
    if (this.finished()) {
      return;
    }
    this.timerRunning.update((running) => !running);
  }

  toggleKeyboard(): void {
    this.keyboardMode.update((mode) => !mode);
  }

  playAgain(): void {
    this.language.set(this.appLanguage.language());
    this.seed.set(Math.floor(Math.random() * 1_000_000_000));
    this.puzzle.set(this.createPuzzle());
    this.letters.set({});
    this.revealed.set(new Set());
    this.solvedWordIds.set(new Set());
    this.wrongWordIds.set(new Set());
    this.activeWordId.set(null);
    this.activeCellKey.set(null);
    this.hintsLeft.set(3);
    this.hintsUsed.set(0);
    this.secondsTotal.set(CROSSWORD_LEVELS[this.level()].seconds);
    this.secondsLeft.set(this.secondsTotal());
    this.finished.set(false);
    this.won.set(false);
    this.checked.set(false);
    this.timerRunning.set(true);
    this.stopTimer();
    this.timerHandle = setInterval(() => this.tick(), 1000);
  }

  newPuzzle(): void {
    void this.router.navigate(['/crosswords']);
  }

  private createPuzzle(): CrosswordPuzzle {
    const config = CROSSWORD_LEVELS[this.level()];
    return generateCrossword(CROSSWORD_WORDS[this.language()], config, seededRng(this.seed()));
  }

  private activateWord(wordId: string, preferredKey?: string): void {
    const word = this.puzzle().words.find((entry) => entry.id === wordId);
    if (!word) {
      return;
    }
    this.activeWordId.set(wordId);
    const keys = word.cells.map((cell) => `${cell.row},${cell.col}`);
    // A clue tap starts at the first cell so the whole answer can be typed in
    // order; tapping a letter keeps that exact cell.
    const key = preferredKey && keys.includes(preferredKey) ? preferredKey : keys[0];
    this.activeCellKey.set(key ?? null);
  }

  checkAnswers(): void {
    if (this.finished()) {
      return;
    }
    const letters = this.letters();
    const solved = new Set<string>();
    const wrong = new Set<string>();

    for (const word of this.puzzle().words) {
      if (!word.cells.every((cell) => letters[`${cell.row},${cell.col}`])) {
        continue;
      }
      const answer = word.cells
        .map((cell) => letters[`${cell.row},${cell.col}`])
        .join('');
      if (answer === word.answer) {
        solved.add(word.id);
      } else {
        wrong.add(word.id);
      }
    }

    this.solvedWordIds.set(solved);
    this.wrongWordIds.set(wrong);
    this.checked.set(true);
    if (solved.size === this.puzzle().words.length) {
      this.finish(true);
    }
  }

  private clearCheckedState(): void {
    if (!this.checked()) {
      return;
    }
    this.checked.set(false);
    this.solvedWordIds.set(new Set());
    this.wrongWordIds.set(new Set());
  }

  private tick(): void {
    if (!this.timerRunning() || this.finished()) {
      return;
    }
    const next = Math.max(0, this.secondsLeft() - 1);
    this.secondsLeft.set(next);
    if (next === 0) {
      this.checkAnswers();
      this.finish(false);
    }
  }

  private finish(won: boolean): void {
    if (this.finished()) {
      return;
    }
    this.finished.set(true);
    this.won.set(won);
    this.timerRunning.set(false);
    this.stopTimer();
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}

function resolveLevel(value: string | null): CrosswordLevel {
  return value === 'easy' || value === 'hard' ? value : 'medium';
}

function resolveSeed(value: string | null): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : Math.floor(Math.random() * 1_000_000_000);
}

export function formatTime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.trunc(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}
