import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import type {
  CrosswordArrow,
  CrosswordCell,
  CrosswordLanguage,
  CrosswordPuzzle,
  PlacedWord,
} from '../../models/crossword.model';
import { fitClueText } from '../../utils/clue-fit.utils';

@Component({
  selector: 'app-crossword-board',
  templateUrl: './crossword-board.html',
  styleUrl: './crossword-board.scss',
})
export class CrosswordBoard {
  readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly board = viewChild<ElementRef<HTMLElement>>('board');
  private readonly boardWidth = signal(0);
  private readonly clueSizes = signal<Readonly<Record<string, number>>>({});
  private lastFit: {
    puzzle: CrosswordPuzzle;
    language: CrosswordLanguage;
    width: number;
  } | null = null;

  readonly puzzle = input.required<CrosswordPuzzle>();
  readonly language = input.required<CrosswordLanguage>();
  readonly letters = input.required<Readonly<Record<string, string>>>();
  readonly revealed = input.required<ReadonlySet<string>>();
  readonly solvedWordIds = input.required<ReadonlySet<string>>();
  readonly wrongWordIds = input.required<ReadonlySet<string>>();
  readonly activeWordId = input<string | null>(null);
  readonly activeCellKey = input<string | null>(null);

  readonly cellSelect = output<{ row: number; col: number }>();
  readonly wordSelect = output<string>();

  constructor() {
    afterNextRender(() => {
      const board = this.board()?.nativeElement;
      if (!board) {
        return;
      }
      this.boardWidth.set(Math.round(board.getBoundingClientRect().width * 100) / 100);
      const observer = new ResizeObserver(() => {
        this.boardWidth.set(
          Math.round(board.getBoundingClientRect().width * 100) / 100,
        );
      });
      observer.observe(board);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });

    afterRenderEffect(() => {
      const puzzle = this.puzzle();
      const language = this.language();
      const width = this.boardWidth();
      untracked(() => {
        const last = this.lastFit;
        if (
          last &&
          last.puzzle === puzzle &&
          last.language === language &&
          last.width === width
        ) {
          return;
        }
        this.lastFit = { puzzle, language, width };
        this.fitClues();
      });
    });
  }

  clueFontSize(wordId: string): number | null {
    return this.clueSizes()[wordId] ?? null;
  }

  private fitClues(): void {
    const board = this.board()?.nativeElement;
    if (!board) {
      return;
    }
    const texts = Array.from(board.querySelectorAll<HTMLElement>('.clue-text'));
    const probe = texts[0];
    if (!probe) {
      return;
    }
    probe.style.fontSize = '';
    const preferred = parseFloat(getComputedStyle(probe).fontSize);
    if (!Number.isFinite(preferred) || preferred <= 0) {
      return;
    }

    const previous = this.clueSizes();
    const next: Record<string, number> = {};
    let changed = false;
    for (const text of texts) {
      const block = text.closest<HTMLElement>('.clue-block');
      const wordId = block?.dataset['wordId'];
      if (!block || !wordId) {
        continue;
      }
      const size = fitClueText(text, block, preferred);
      next[wordId] = size;
      if (previous[wordId] !== size) {
        changed = true;
      }
    }
    if (changed || Object.keys(previous).length !== Object.keys(next).length) {
      this.clueSizes.set(next);
    }
  }

  readonly solvedCellKeys = computed(() => {
    const keys = new Set<string>();
    const solved = this.solvedWordIds();
    for (const word of this.puzzle().words) {
      if (!solved.has(word.id)) {
        continue;
      }
      for (const cell of word.cells) {
        keys.add(this.cellKey(cell));
      }
    }
    return keys;
  });

  readonly wrongCellKeys = computed(() => {
    const keys = new Set<string>();
    const wrong = this.wrongWordIds();
    for (const word of this.puzzle().words) {
      if (!wrong.has(word.id)) {
        continue;
      }
      for (const cell of word.cells) {
        if (!this.solvedCellKeys().has(this.cellKey(cell))) {
          keys.add(this.cellKey(cell));
        }
      }
    }
    return keys;
  });

  readonly activeCellKeys = computed(() => {
    const keys = new Set<string>();
    const word = this.activeWord();
    if (!word) {
      return keys;
    }
    for (const cell of word.cells) {
      keys.add(this.cellKey(cell));
    }
    return keys;
  });

  readonly activeWord = computed(() => {
    const id = this.activeWordId();
    if (!id) {
      return null;
    }
    return this.puzzle().words.find((word) => word.id === id) ?? null;
  });

  cellKey(cell: { row: number; col: number }): string {
    return `${cell.row},${cell.col}`;
  }

  clueBlocksFor(
    cell: CrosswordCell,
  ): Array<{ word: PlacedWord; arrow: CrosswordArrow }> {
    if (cell.kind !== 'clue') {
      return [];
    }
    return this.puzzle()
      .clues.filter((entry) => entry.row === cell.row && entry.col === cell.col)
      .map((entry) => {
        const word = this.puzzle().words.find((item) => item.id === entry.wordId);
        return word ? { word, arrow: entry.arrow } : null;
      })
      .filter(
        (entry): entry is { word: PlacedWord; arrow: CrosswordArrow } => entry !== null,
      )
      .sort((left, right) => {
        const rank = (arrow: CrosswordArrow) =>
          arrow === 'right' ? 0 : arrow === 'down' ? 1 : 2;
        return rank(left.arrow) - rank(right.arrow);
      });
  }

  letterFor(row: number, col: number): string {
    return this.letters()[`${row},${col}`] ?? '';
  }

  cellLabel(row: number, col: number): string {
    return this.i18n.t('crosswords.board.cell', {
      row: row + 1,
      column: col + 1,
      letter: this.letterFor(row, col) || this.i18n.t('crosswords.board.empty'),
    });
  }

  clueLabel(clue: string): string {
    return this.i18n.t('crosswords.board.clueAria', { clue });
  }

  isActiveCell(row: number, col: number): boolean {
    return this.activeCellKey() === `${row},${col}`;
  }

  selectCell(row: number, col: number): void {
    this.cellSelect.emit({ row, col });
  }

  selectWord(wordId: string): void {
    this.wordSelect.emit(wordId);
  }
}
