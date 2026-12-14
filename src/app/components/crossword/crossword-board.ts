import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import type {
  CrosswordArrow,
  CrosswordCell,
  CrosswordLanguage,
  CrosswordPuzzle,
  PlacedWord,
} from '../../models/crossword.model';

@Component({
  selector: 'app-crossword-board',
  templateUrl: './crossword-board.html',
  styleUrl: './crossword-board.scss',
})
export class CrosswordBoard {
  readonly i18n = inject(I18nService);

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

  clueFor(cell: CrosswordCell): { word: PlacedWord; arrow: CrosswordArrow } | null {
    if (cell.kind !== 'clue' || !cell.clueWordId) {
      return null;
    }
    const word = this.puzzle().words.find((entry) => entry.id === cell.clueWordId);
    if (!word) {
      return null;
    }
    const clue = this.puzzle().clues.find((entry) => entry.wordId === word.id);
    return { word, arrow: clue?.arrow ?? 'right' };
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
