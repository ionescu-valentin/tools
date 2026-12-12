import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { form as signalForm } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { UNDERCOVER_CATEGORIES, UNDERCOVER_WORD_PAIRS } from '../../data/undercover-word-pairs';
import type {
  EliminationReveal,
  UndercoverPhase,
  UndercoverPlayer,
  UndercoverWinner,
} from '../../models/undercover.model';
import { UndercoverSettingsService } from '../../services/undercover-settings.service';
import type { UndercoverSetupFormData } from '../../types/undercover-form.types';
import {
  createUndercoverPlayerName,
  createUndercoverSetupFormData,
  setupRangeHint,
  undercoverSetupSchema,
} from '../../utils/undercover-form.utils';
import {
  DISCUSSION_SECONDS,
  MIN_PLAYERS,
  UNDERCOVER_RNG,
  assignRoles,
  clampRoleCount,
  evaluateWinner,
  formatTimer,
  maxRoleCount,
  normalizePlayerName,
  pickStarterId,
  pickWordPair,
  shuffle,
  winnerHeading as buildWinnerHeading,
} from '../../utils/undercover.utils';
import { UndercoverDiscussion } from './undercover-discussion';
import { UndercoverResult } from './undercover-result';
import { UndercoverReveal } from './undercover-reveal';
import { UndercoverSetup } from './undercover-setup';
import { UndercoverVoting } from './undercover-voting';

interface SetupSnapshot {
  setup: UndercoverSetupFormData;
  phase: UndercoverPhase;
}

@Component({
  imports: [
    MatButtonModule,
    UndercoverDiscussion,
    UndercoverResult,
    UndercoverReveal,
    UndercoverSetup,
    UndercoverVoting,
  ],
  selector: 'app-undercover-game',
  templateUrl: './undercover-game.html',
  styleUrl: './undercover-game.scss',
})
export class UndercoverGame {
  private readonly rng = inject(UNDERCOVER_RNG);
  private readonly settings = inject(UndercoverSettingsService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly storedSettings = this.settings.load();

  readonly setupModel = signal<UndercoverSetupFormData>(
    createUndercoverSetupFormData(
      this.storedSettings?.playerNames,
      this.storedSettings?.undercoverCount,
      this.storedSettings?.mrWhiteCount,
      this.storedSettings?.category,
    ),
  );
  readonly setupForm = signalForm(this.setupModel, undercoverSetupSchema);
  readonly categories = UNDERCOVER_CATEGORIES;
  readonly hint = setupRangeHint();

  readonly phase = signal<UndercoverPhase>('setup');
  readonly players = signal<UndercoverPlayer[]>([]);
  readonly revealOrder = signal<readonly string[]>([]);
  readonly revealIndex = signal(0);
  readonly wordVisible = signal(false);
  readonly roundNumber = signal(1);
  readonly roundStarterId = signal('');
  readonly secondsLeft = signal(DISCUSSION_SECONDS);
  readonly timerRunning = signal(false);
  readonly selectedPlayerId = signal<string | null>(null);
  readonly elimination = signal<EliminationReveal | null>(null);
  readonly winner = signal<UndercoverWinner | null>(null);
  private readonly resumeSnapshot = signal<SetupSnapshot | null>(null);

  private timerHandle: ReturnType<typeof setInterval> | null = null;

  readonly playerCount = computed(() => this.setupModel().playerNames.length);
  readonly undercoverCount = computed(() => this.setupModel().undercoverCount);
  readonly mrWhiteCount = computed(() => this.setupModel().mrWhiteCount);
  readonly category = computed(() => this.setupModel().category);
  readonly maxUndercoverCount = computed(() =>
    maxRoleCount(this.playerCount(), this.mrWhiteCount()),
  );
  readonly maxMrWhiteCount = computed(() =>
    maxRoleCount(this.playerCount(), this.undercoverCount()),
  );
  readonly canRemovePlayer = computed(() => this.playerCount() > MIN_PLAYERS);
  readonly canStart = computed(() => this.setupForm().valid());
  readonly canResume = computed(
    () => this.resumeSnapshot() !== null && this.players().length > 0,
  );
  readonly validationMessage = computed(() => {
    const messages = [...new Set(this.setupForm().errorSummary().map((error) => error.message))];
    return messages.length > 0 ? messages.join(' ') : null;
  });

  readonly alivePlayers = computed(() =>
    this.players().filter((player) => player.eliminatedInRound === null),
  );
  readonly revealPlayer = computed(() => {
    const id = this.revealOrder()[this.revealIndex()];
    return this.players().find((player) => player.id === id) ?? null;
  });
  readonly revealName = computed(() => this.revealPlayer()?.name ?? '');
  readonly revealWord = computed(() => this.revealPlayer()?.word ?? '');
  readonly revealIsMrWhite = computed(() => {
    const player = this.revealPlayer();
    return player !== null && player.word.length === 0;
  });
  readonly revealProgress = computed(
    () => `Word ${this.revealIndex() + 1} of ${this.revealOrder().length}`,
  );
  readonly starterName = computed(
    () =>
      this.players().find((player) => player.id === this.roundStarterId())?.name ??
      this.alivePlayers()[0]?.name ??
      '',
  );
  readonly timerLabel = computed(() => formatTimer(this.secondsLeft()));
  readonly winnerHeading = computed(() => {
    const winner = this.winner();
    if (!winner) {
      return '';
    }
    const setup = this.setupModel();
    return buildWinnerHeading(winner, setup.undercoverCount, setup.mrWhiteCount);
  });
  readonly winnerReason = computed(() => this.elimination()?.reason ?? '');

  constructor() {
    this.destroyRef.onDestroy(() => this.stopTimer());
  }

  addPlayer(): void {
    this.setupModel.update((current) => ({
      ...current,
      playerNames: [...current.playerNames, createUndercoverPlayerName()],
    }));
    this.clampRoleCounts();
  }

  removePlayer(index: number): void {
    if (!this.canRemovePlayer()) {
      return;
    }
    this.setupModel.update((current) => ({
      ...current,
      playerNames: current.playerNames.filter((_, playerIndex) => playerIndex !== index),
    }));
    this.clampRoleCounts();
  }

  setUndercoverCount(count: number): void {
    const current = this.setupModel();
    const clamped = clampRoleCount(count, current.playerNames.length, current.mrWhiteCount);
    this.setupModel.set({ ...current, undercoverCount: clamped });
    this.clampRoleCounts();
  }

  setMrWhiteCount(count: number): void {
    const current = this.setupModel();
    const clamped = clampRoleCount(count, current.playerNames.length, current.undercoverCount);
    this.setupModel.set({ ...current, mrWhiteCount: clamped });
    this.clampRoleCounts();
  }

  setCategory(category: string): void {
    const current = this.setupModel();
    this.setupModel.set({ ...current, category });
  }

  startGame(): void {
    this.setupForm().markAsTouched();
    if (!this.canStart()) {
      return;
    }
    const setup = this.setupModel();
    const names = setup.playerNames.map((player) => normalizePlayerName(player.name));
    this.resumeSnapshot.set(null);
    this.beginGame(names, setup.undercoverCount, setup.mrWhiteCount, setup.category);
    this.settings.save({
      playerNames: names,
      undercoverCount: setup.undercoverCount,
      mrWhiteCount: setup.mrWhiteCount,
      category: setup.category,
    });
  }

  editSetup(): void {
    if (this.phase() === 'setup') {
      return;
    }
    this.resumeSnapshot.set({ setup: cloneSetup(this.setupModel()), phase: this.phase() });
    this.wordVisible.set(false);
    this.setPhase('setup');
  }

  resumeGame(): void {
    const snapshot = this.resumeSnapshot();
    if (!snapshot || this.players().length === 0) {
      return;
    }
    this.setupModel.set(cloneSetup(snapshot.setup));
    this.resumeSnapshot.set(null);
    this.setPhase(snapshot.phase);
  }

  showWord(): void {
    this.wordVisible.set(true);
  }

  advanceReveal(): void {
    this.wordVisible.set(false);
    if (this.revealIndex() >= this.revealOrder().length - 1) {
      this.beginDiscussion();
      return;
    }
    this.revealIndex.update((index) => index + 1);
  }

  startTimer(): void {
    if (this.timerRunning() || this.timerHandle !== null) {
      return;
    }
    if (this.secondsLeft() <= 0) {
      this.secondsLeft.set(DISCUSSION_SECONDS);
    }
    this.timerRunning.set(true);
    this.timerHandle = setInterval(() => {
      const next = this.secondsLeft() - 1;
      if (next <= 0) {
        this.secondsLeft.set(0);
        this.stopTimer();
        return;
      }
      this.secondsLeft.set(next);
    }, 1000);
  }

  pauseTimer(): void {
    this.stopTimer();
  }

  resetTimer(): void {
    this.stopTimer();
    this.secondsLeft.set(DISCUSSION_SECONDS);
  }

  endDiscussion(): void {
    this.selectedPlayerId.set(null);
    this.elimination.set(null);
    this.setPhase('voting');
  }

  selectPlayer(playerId: string): void {
    this.selectedPlayerId.set(playerId);
  }

  confirmElimination(): void {
    const playerId = this.selectedPlayerId();
    if (!playerId) {
      return;
    }
    const target = this.players().find(
      (player) => player.id === playerId && player.eliminatedInRound === null,
    );
    if (!target) {
      return;
    }

    const round = this.roundNumber();
    this.players.update((players) =>
      players.map((player) =>
        player.id === playerId ? { ...player, eliminatedInRound: round } : player,
      ),
    );
    const evaluated = evaluateWinner(this.players());
    const eliminated = this.players().find((player) => player.id === playerId);
    if (!eliminated) {
      return;
    }

    this.elimination.set({
      player: eliminated,
      round,
      winner: evaluated.winner,
      reason: evaluated.reason,
    });
    this.winner.set(evaluated.winner);
    this.selectedPlayerId.set(null);
  }

  continueRound(): void {
    if (this.winner()) {
      this.setPhase('result');
      return;
    }
    this.roundNumber.update((round) => round + 1);
    this.beginDiscussion();
  }

  showResults(): void {
    this.setPhase('result');
  }

  playAgain(): void {
    const setup = this.setupModel();
    const names = setup.playerNames.map((player) => normalizePlayerName(player.name));
    this.resumeSnapshot.set(null);
    this.beginGame(names, setup.undercoverCount, setup.mrWhiteCount, setup.category);
  }

  newGame(): void {
    this.stopTimer();
    this.resumeSnapshot.set(null);
    this.winner.set(null);
    this.elimination.set(null);
    this.selectedPlayerId.set(null);
    this.players.set([]);
    this.revealOrder.set([]);
    this.revealIndex.set(0);
    this.wordVisible.set(false);
    this.roundNumber.set(1);
    this.roundStarterId.set('');
    this.secondsLeft.set(DISCUSSION_SECONDS);
    this.setPhase('setup');
  }

  private clampRoleCounts(): void {
    const current = this.setupModel();
    const playerCount = current.playerNames.length;
    const undercover = clampRoleCount(current.undercoverCount, playerCount, current.mrWhiteCount);
    const mrWhite = clampRoleCount(current.mrWhiteCount, playerCount, undercover);
    if (undercover !== current.undercoverCount || mrWhite !== current.mrWhiteCount) {
      this.setupModel.set({ ...current, undercoverCount: undercover, mrWhiteCount: mrWhite });
    }
  }

  private beginGame(
    names: readonly string[],
    undercoverCount: number,
    mrWhiteCount: number,
    category: string,
  ): void {
    const pair = pickWordPair(UNDERCOVER_WORD_PAIRS, category, this.rng);
    if (!pair) {
      return;
    }

    this.players.set(assignRoles(names, undercoverCount, mrWhiteCount, pair, this.rng));
    this.revealOrder.set(
      shuffle(
        this.players().map((player) => player.id),
        this.rng,
      ),
    );
    this.revealIndex.set(0);
    this.wordVisible.set(false);
    this.roundNumber.set(1);
    this.roundStarterId.set('');
    this.winner.set(null);
    this.elimination.set(null);
    this.selectedPlayerId.set(null);
    this.secondsLeft.set(DISCUSSION_SECONDS);
    this.setPhase('reveal');
  }

  private beginDiscussion(): void {
    this.secondsLeft.set(DISCUSSION_SECONDS);
    this.selectedPlayerId.set(null);
    this.elimination.set(null);
    this.roundStarterId.set(pickStarterId(this.alivePlayers(), this.rng));
    this.setPhase('discussion');
  }

  private setPhase(next: UndercoverPhase): void {
    this.stopTimer();
    this.phase.set(next);
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
    this.timerRunning.set(false);
  }
}

function cloneSetup(setup: UndercoverSetupFormData): UndercoverSetupFormData {
  return {
    ...setup,
    playerNames: setup.playerNames.map((player) => ({ ...player })),
  };
}
