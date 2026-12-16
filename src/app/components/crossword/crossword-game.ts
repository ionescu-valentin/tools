import {
  Component,
  DestroyRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CROSSWORD_CATALOG } from '../../data/crossword-catalog';
import { CROSSWORD_THEMES, CROSSWORD_WORDS, getTheme } from '../../data/crossword-words';
import { I18nService } from '../../i18n/i18n.service';
import type {
  CrosswordLanguage,
  CrosswordMode,
  CrosswordPuzzle,
  PlacedWord,
} from '../../models/crossword.model';
import { LanguageService } from '../../services/language.service';
import {
  CrosswordProgressService,
  crosswordProgressKey,
} from '../../services/crossword-progress.service';
import { generateCatalogCrossword } from '../../utils/crossword-catalog.utils';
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
  private readonly progress = inject(CrosswordProgressService);

  readonly i18n = inject(I18nService);

  readonly language = signal<CrosswordLanguage>(this.appLanguage.language());
  readonly level = signal<CrosswordLevel>(resolveLevel(this.route.snapshot.queryParamMap.get('level')));
  readonly seed = signal(resolveSeed(this.route.snapshot.queryParamMap.get('seed')));
  private readonly requestedTimed = this.route.snapshot.queryParamMap.get('mode') !== 'free';
  readonly timed = signal<boolean>(this.requestedTimed);
  private readonly requestedTheme = this.route.snapshot.queryParamMap.get('theme');
  private requestedCatalog: string | null =
    this.route.snapshot.queryParamMap.get('catalog');
  readonly themeId = signal(
    resolveThemeId(this.requestedTheme, this.seed()),
  );
  readonly puzzle = signal<CrosswordPuzzle>(this.createPuzzle());
  readonly puzzleKey = computed(() =>
    crosswordProgressKey(
      this.level(),
      this.puzzle().themeId,
      this.seed(),
      this.language(),
    ),
  );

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
  readonly timerRunning = signal(this.requestedTimed);
  readonly finished = signal(false);
  readonly won = signal(false);
  readonly keyboardMode = signal(false);
  readonly checked = signal(false);

  private timerHandle: ReturnType<typeof setInterval> | null = null;
  /** True after a filled cell is clicked: retyping may overwrite that word. */
  private overwriteMode = false;

  readonly activeWord = computed(() => {
    const id = this.activeWordId();
    if (!id) {
      return null;
    }
    return this.puzzle().words.find((word) => word.id === id) ?? null;
  });

  readonly solvedCount = computed(() => this.solvedWordIds().size);
  readonly themeLabel = computed(() => {
    const theme = getTheme(this.puzzle().themeId);
    return theme ? this.i18n.t(theme.labelKey) : this.i18n.t('crosswords.menu.anyTheme');
  });
  readonly timerLabel = computed(() => formatTime(this.secondsLeft()));
  readonly elapsedLabel = computed(() =>
    formatTime(this.secondsTotal() - this.secondsLeft()),
  );
  readonly paused = computed(
    () => this.timed() && !this.timerRunning() && !this.finished(),
  );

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
    this.restoreProgress();
    this.syncSeedInUrl();
    this.destroyRef.onDestroy(() => {
      this.persistProgress();
      this.stopTimer();
    });
    this.timerHandle = setInterval(() => this.tick(), 1000);
    effect(() => this.persistProgress());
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

  private restoreProgress(): void {
    const saved = this.progress.load(this.puzzleKey());
    if (!saved) {
      return;
    }
    this.timed.set(saved.timed ?? true);
    this.letters.set(saved.letters);
    this.revealed.set(new Set(saved.revealed));
    this.solvedWordIds.set(new Set(saved.solvedWordIds));
    this.wrongWordIds.set(new Set(saved.wrongWordIds));
    this.hintsLeft.set(saved.hintsLeft ?? 3);
    this.hintsUsed.set(saved.hintsUsed ?? 0);
    this.secondsLeft.set(
      Math.max(0, Math.min(this.secondsTotal(), saved.secondsLeft)),
    );
    this.checked.set(saved.checked ?? false);
    this.finished.set(saved.finished || saved.completed);
    this.won.set(saved.completed);
    this.timerRunning.set(!this.finished() && (saved.timed ?? true));
  }

  private persistProgress(): void {
    const letters = this.letters();
    const hasProgress =
      Object.keys(letters).length > 0 ||
      this.revealed().size > 0 ||
      this.solvedWordIds().size > 0 ||
      this.wrongWordIds().size > 0 ||
      this.hintsUsed() > 0 ||
      this.checked() ||
      this.finished() ||
      (this.timed() && this.secondsLeft() < this.secondsTotal());
    if (!hasProgress) {
      return;
    }

    const mode: CrosswordMode = this.timed() ? 'timed' : 'free';
    const filledWords = this.puzzle().words.filter((word) =>
      word.cells.every((cell) => letters[`${cell.row},${cell.col}`]),
    ).length;
    this.progress.save(this.puzzleKey(), {
      level: this.level(),
      themeId: this.puzzle().themeId,
      seed: this.seed(),
      language: this.language(),
      timed: this.timed(),
      mode,
      letters,
      revealed: [...this.revealed()],
      solvedWordIds: [...this.solvedWordIds()],
      wrongWordIds: [...this.wrongWordIds()],
      hintsLeft: this.hintsLeft(),
      hintsUsed: this.hintsUsed(),
      secondsLeft: this.secondsLeft(),
      checked: this.checked(),
      finished: this.finished(),
      completed: this.won(),
      totalWords: this.puzzle().words.length,
      solvedCount: this.solvedWordIds().size,
      filledWords,
      updatedAt: Date.now(),
    });
  }

  private syncSeedInUrl(): void {
    if (this.route.snapshot.queryParamMap.get('seed') !== null) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { seed: this.seed() },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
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
      this.activeCellKey.set(null);
      this.overwriteMode = false;
    }
    if (this.solvedWordIds().has(word.id)) {
      return;
    }

    const keys = word.cells.map((cell) => `${cell.row},${cell.col}`);
    const active = this.activeCellKey();
    let index = active ? keys.indexOf(active) : -1;

    if (this.overwriteMode) {
      // Explicit cell edit: retyping a filled word deliberately overwrites it.
      if (index < 0) {
        index = 0;
      }
      if (this.revealed().has(keys[index])) {
        index = this.nextRevealedFreeIndex(keys, index + 1);
      }
      if (index < 0) {
        return;
      }
    } else {
      // Clue activation and automatic advance skip filled and hinted cells.
      if (index < 0 || !this.isEditable(keys[index])) {
        index = this.nextEditableIndex(keys, index + 1);
      }
      if (index < 0) {
        return;
      }
    }

    const letter = normalizeCrosswordLetter(raw);
    if (!/^[A-Z]$/.test(letter)) {
      return;
    }
    this.letters.update((current) => ({ ...current, [keys[index]]: letter }));

    if (this.overwriteMode) {
      this.activeCellKey.set(keys[Math.min(index + 1, keys.length - 1)]);
    } else {
      const next = this.nextEditableIndex(keys, index + 1);
      this.activeCellKey.set(next >= 0 ? keys[next] : keys[index]);
    }
    this.clearCheckedState();
  }

  private isEditable(key: string): boolean {
    return !this.letters()[key] && !this.revealed().has(key);
  }

  private nextEditableIndex(keys: readonly string[], start: number): number {
    for (let step = 0; step < keys.length; step += 1) {
      const index = (start + step) % keys.length;
      if (this.isEditable(keys[index])) {
        return index;
      }
    }
    return -1;
  }

  private nextRevealedFreeIndex(keys: readonly string[], start: number): number {
    for (let step = 0; step < keys.length; step += 1) {
      const index = (start + step) % keys.length;
      if (!this.revealed().has(keys[index])) {
        return index;
      }
    }
    return -1;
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
      this.overwriteMode = false;
      this.clearCheckedState();
      return;
    }
  }

  togglePause(): void {
    if (!this.timed() || this.finished()) {
      return;
    }
    this.timerRunning.update((running) => !running);
  }

  toggleKeyboard(): void {
    this.keyboardMode.update((mode) => !mode);
  }

  playAgain(): void {
    this.language.set(this.appLanguage.language());
    this.requestedCatalog = null;
    const nextSeed = Math.floor(Math.random() * 1_000_000_000);
    this.seed.set(nextSeed);
    this.themeId.set(resolveThemeId(this.requestedTheme, nextSeed));
    this.puzzle.set(this.createPuzzle());
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        seed: nextSeed,
        catalog: null,
        mode: this.requestedTimed ? null : 'free',
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.letters.set({});
    this.revealed.set(new Set());
    this.solvedWordIds.set(new Set());
    this.wrongWordIds.set(new Set());
    this.activeWordId.set(null);
    this.activeCellKey.set(null);
    this.overwriteMode = false;
    this.timed.set(this.requestedTimed);
    this.hintsLeft.set(3);
    this.hintsUsed.set(0);
    this.secondsTotal.set(CROSSWORD_LEVELS[this.level()].seconds);
    this.secondsLeft.set(this.secondsTotal());
    this.finished.set(false);
    this.won.set(false);
    this.checked.set(false);
    this.timerRunning.set(this.requestedTimed);
    this.stopTimer();
    this.timerHandle = setInterval(() => this.tick(), 1000);
  }

  newPuzzle(): void {
    void this.router.navigate(['/crosswords']);
  }

  continueWithoutTime(): void {
    if (!this.finished() || this.won() || !this.timed()) {
      return;
    }
    this.timed.set(false);
    this.timerRunning.set(false);
    this.finished.set(false);
    this.won.set(false);
    this.stopTimer();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mode: 'free' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private createPuzzle(): CrosswordPuzzle {
    const config = CROSSWORD_LEVELS[this.level()];
    const theme = getTheme(this.themeId());
    const language = this.language();
    const catalogEntry = this.requestedCatalog
      ? CROSSWORD_CATALOG.find((entry) => entry.id === this.requestedCatalog)
      : undefined;
    if (catalogEntry) {
      return generateCatalogCrossword(
        CROSSWORD_WORDS[language],
        config,
        seededRng(this.seed()),
        {
          themeWords: theme?.words[language] ?? [],
          themeId: theme?.id ?? null,
          seed: this.seed(),
          language,
          templateId: catalogEntry.templateId,
        },
      );
    }
    return generateCrossword(
      CROSSWORD_WORDS[language],
      config,
      seededRng(this.seed()),
      {
        themeWords: theme?.words[language] ?? [],
        themeId: theme?.id ?? null,
      },
    );
  }

  private activateWord(wordId: string, preferredKey?: string): void {
    const word = this.puzzle().words.find((entry) => entry.id === wordId);
    if (!word) {
      return;
    }
    this.activeWordId.set(wordId);
    const keys = word.cells.map((cell) => `${cell.row},${cell.col}`);
    if (preferredKey && keys.includes(preferredKey)) {
      // A tapped letter is an explicit edit, including a correction.
      this.overwriteMode = true;
      this.activeCellKey.set(preferredKey);
      return;
    }

    // A clue tap starts at the first empty cell and typing jumps over filled or
    // hinted letters. A fully filled word falls back to overwrite mode so it can
    // still be retyped after a failed check.
    const firstEmpty = keys.find((key) => this.isEditable(key));
    this.overwriteMode = !firstEmpty;
    this.activeCellKey.set(firstEmpty ?? keys[0] ?? null);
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
    if (!this.timed() || !this.timerRunning() || this.finished()) {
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

function resolveThemeId(requested: string | null, seed: number): string {
  const theme = getTheme(requested);
  if (theme) {
    return theme.id;
  }
  return CROSSWORD_THEMES[Math.abs(seed) % CROSSWORD_THEMES.length].id;
}

export function formatTime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.trunc(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}
