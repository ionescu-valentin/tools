import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { form as signalForm } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UNDERCOVER_CATEGORIES, UNDERCOVER_WORD_PAIRS } from '../../data/undercover-word-pairs';
import type { TranslationKey } from '../../i18n/en';
import { I18nService } from '../../i18n/i18n.service';
import type {
  EliminationReveal,
  UndercoverLanguage,
  UndercoverPhase,
  UndercoverPlayer,
  UndercoverWinner,
} from '../../models/undercover.model';
import { UndercoverGameStorageService } from '../../services/undercover-game-storage.service';
import { UndercoverSettingsService } from '../../services/undercover-settings.service';
import { LanguageService } from '../../services/language.service';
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
    RouterLink,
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
  private readonly gameStorage = inject(UndercoverGameStorageService);
  private readonly appLanguage = inject(LanguageService);
  readonly i18n = inject(I18nService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly storedSettings = this.settings.load();
  private readonly initialGameId = this.route.snapshot.paramMap.get('id');
  private gameId: string | null = this.initialGameId;
  private readonly storedGame = this.initialGameId
    ? (this.gameStorage.find(this.initialGameId)?.snapshot ?? null)
    : null;

  readonly setupModel = signal<UndercoverSetupFormData>(
    this.storedGame
      ? cloneSetup(this.storedGame.setup)
      : createUndercoverSetupFormData(
          this.storedSettings?.playerNames,
          this.storedSettings?.undercoverCount,
          this.storedSettings?.mrWhiteCount,
          this.storedSettings?.category,
          this.storedSettings?.language,
          this.storedSettings?.mrWhiteCanStart,
          (index) =>
            this.i18n.t('undercover.setup.defaultPlayer', { number: index + 1 }),
        ),
  );
  readonly setupForm = signalForm(this.setupModel, undercoverSetupSchema);
  readonly categories = UNDERCOVER_CATEGORIES;
  readonly hint = computed(() => this.i18n.t(setupRangeHint(), { count: MIN_PLAYERS }));

  readonly phase = signal<UndercoverPhase>(this.storedGame?.phase ?? 'setup');
  readonly players = signal<UndercoverPlayer[]>(this.storedGame?.players ?? []);
  readonly revealOrder = signal<readonly string[]>(this.storedGame?.revealOrder ?? []);
  readonly revealIndex = signal(this.restoredRevealIndex());
  readonly wordVisible = signal(false);
  readonly roundNumber = signal(this.storedGame?.roundNumber ?? 1);
  readonly roundStarterId = signal(this.storedGame?.roundStarterId ?? '');
  readonly secondsLeft = signal(this.storedGame?.secondsLeft ?? DISCUSSION_SECONDS);
  readonly timerRunning = signal(false);
  readonly selectedPlayerId = signal<string | null>(this.storedGame?.selectedPlayerId ?? null);
  readonly elimination = signal<EliminationReveal | null>(this.storedGame?.elimination ?? null);
  readonly winner = signal<UndercoverWinner | null>(this.storedGame?.winner ?? null);
  private readonly resumeSnapshot = signal<SetupSnapshot | null>(this.storedGame?.resume ?? null);

  private timerHandle: ReturnType<typeof setInterval> | null = null;

  readonly playerCount = computed(() => this.setupModel().playerNames.length);
  readonly undercoverCount = computed(() => this.setupModel().undercoverCount);
  readonly mrWhiteCount = computed(() => this.setupModel().mrWhiteCount);
  readonly category = computed(() => this.setupModel().category);
  readonly mrWhiteCanStart = computed(() => this.setupModel().mrWhiteCanStart);
  readonly maxUndercoverCount = computed(() =>
    maxRoleCount(this.playerCount(), this.mrWhiteCount()),
  );
  readonly maxMrWhiteCount = computed(() =>
    maxRoleCount(this.playerCount(), this.undercoverCount()),
  );
  readonly canRemovePlayer = computed(() => this.playerCount() > MIN_PLAYERS);
  readonly canStart = computed(() => this.setupForm().valid());
  readonly canResume = computed(() => this.resumeSnapshot() !== null && this.players().length > 0);
  readonly validationMessage = computed(() => {
    const messages = [
      ...new Set(
        this.setupForm()
          .errorSummary()
          .map((error) => error.message),
      ),
    ];
    return messages.length > 0
      ? messages
          .map((message) => this.i18n.t(message as TranslationKey, { count: MIN_PLAYERS }))
          .join(' ')
      : null;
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
  readonly revealProgress = computed(() =>
    this.i18n.t('undercover.reveal.progress', {
      current: this.revealIndex() + 1,
      total: this.revealOrder().length,
    }),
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
    return this.i18n.t(buildWinnerHeading(winner, setup.undercoverCount, setup.mrWhiteCount));
  });
  readonly winnerReason = computed(() => {
    const reason = this.elimination()?.reason ?? '';
    return reason.length > 0 ? this.i18n.t(reason as TranslationKey) : '';
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.stopTimer());
    // A stale link to a deleted game falls back to the saved-games menu.
    if (this.initialGameId && !this.storedGame) {
      void this.router.navigate(['/undercover'], { replaceUrl: true });
    }
    // Persist every meaningful change so a reload returns to the same phase,
    // round and player.
    effect(() => this.persistGame());
  }

  addPlayer(): void {
    this.setupModel.update((current) => ({
      ...current,
      playerNames: [...current.playerNames, createUndercoverPlayerName()],
    }));
    this.clampRoleCounts();
    this.persistGame();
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
    this.persistGame();
  }

  setUndercoverCount(count: number): void {
    const current = this.setupModel();
    const clamped = clampRoleCount(count, current.playerNames.length, current.mrWhiteCount);
    this.setupModel.set({ ...current, undercoverCount: clamped });
    this.clampRoleCounts();
    this.persistGame();
  }

  setMrWhiteCount(count: number): void {
    const current = this.setupModel();
    const clamped = clampRoleCount(count, current.playerNames.length, current.undercoverCount);
    this.setupModel.set({ ...current, mrWhiteCount: clamped });
    this.clampRoleCounts();
    this.persistGame();
  }

  setCategory(category: string): void {
    const current = this.setupModel();
    this.setupModel.set({ ...current, category });
    this.persistGame();
  }

  setMrWhiteCanStart(mrWhiteCanStart: boolean): void {
    const current = this.setupModel();
    this.setupModel.set({ ...current, mrWhiteCanStart });
    this.persistGame();
  }

  startGame(): void {
    this.setupForm().markAsTouched();
    if (!this.canStart()) {
      return;
    }
    this.syncLanguage();
    const setup = this.setupModel();
    const names = setup.playerNames.map((player) => normalizePlayerName(player.name));
    if (!this.gameId) {
      this.gameId = this.gameStorage.newId();
    }
    this.resumeSnapshot.set(null);
    this.beginGame(
      names,
      setup.undercoverCount,
      setup.mrWhiteCount,
      setup.category,
      setup.language,
    );
    this.settings.save({
      playerNames: names,
      undercoverCount: setup.undercoverCount,
      mrWhiteCount: setup.mrWhiteCount,
      category: setup.category,
      language: setup.language,
      mrWhiteCanStart: setup.mrWhiteCanStart,
    });
    this.persistGame();
    // Move from the throwaway /new route to the addressable game URL so the
    // saved game can be reloaded or revisited from the menu.
    if (!this.initialGameId && this.gameId) {
      void this.router.navigate(['/undercover/play', this.gameId], { replaceUrl: true });
    }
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
    this.persistGame();
  }

  startTimer(): void {
    if (this.timerRunning() || this.timerHandle !== null) {
      return;
    }
    if (this.secondsLeft() <= 0) {
      this.secondsLeft.set(DISCUSSION_SECONDS);
    }
    this.timerRunning.set(true);
    this.persistGame();
    this.timerHandle = setInterval(() => {
      const next = this.secondsLeft() - 1;
      if (next <= 0) {
        this.secondsLeft.set(0);
        this.stopTimer();
      } else {
        this.secondsLeft.set(next);
      }
      this.persistGame();
    }, 1000);
  }

  pauseTimer(): void {
    this.stopTimer();
    this.persistGame();
  }

  resetTimer(): void {
    this.stopTimer();
    this.secondsLeft.set(DISCUSSION_SECONDS);
    this.persistGame();
  }

  endDiscussion(): void {
    this.selectedPlayerId.set(null);
    this.elimination.set(null);
    this.setPhase('voting');
  }

  selectPlayer(playerId: string): void {
    this.selectedPlayerId.set(playerId);
    this.persistGame();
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
    this.persistGame();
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
    this.syncLanguage();
    const setup = this.setupModel();
    const names = setup.playerNames.map((player) => normalizePlayerName(player.name));
    this.resumeSnapshot.set(null);
    this.beginGame(
      names,
      setup.undercoverCount,
      setup.mrWhiteCount,
      setup.category,
      setup.language,
    );
  }

  newGame(): void {
    this.stopTimer();
    const id = this.gameId;
    this.gameId = null;
    if (id) {
      this.gameStorage.remove(id);
    }
    void this.router.navigate(['/undercover/new']);
  }

  private syncLanguage(): void {
    const language = this.appLanguage.language();
    const current = this.setupModel();
    if (current.language !== language) {
      this.setupModel.set({ ...current, language });
    }
  }

  private restoredRevealIndex(): number {
    const game = this.storedGame;
    if (!game || game.revealOrder.length === 0) {
      return 0;
    }
    return Math.min(Math.max(0, game.revealIndex), game.revealOrder.length - 1);
  }

  private persistGame(): void {
    const id = this.gameId;
    if (!id) {
      return;
    }
    const players = this.players();
    const resume = this.resumeSnapshot();
    if (players.length === 0 && resume === null) {
      this.gameStorage.remove(id);
      return;
    }
    this.gameStorage.save(id, {
      version: 1,
      phase: this.phase(),
      setup: cloneSetup(this.setupModel()),
      players,
      revealOrder: [...this.revealOrder()],
      revealIndex: this.revealIndex(),
      roundNumber: this.roundNumber(),
      roundStarterId: this.roundStarterId(),
      secondsLeft: this.secondsLeft(),
      selectedPlayerId: this.selectedPlayerId(),
      elimination: this.elimination(),
      winner: this.winner(),
      resume: resume ? { phase: resume.phase, setup: cloneSetup(resume.setup) } : null,
    });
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
    language: UndercoverLanguage,
  ): void {
    const pair = pickWordPair(UNDERCOVER_WORD_PAIRS, category, this.rng);
    if (!pair) {
      return;
    }

    this.players.set(assignRoles(names, undercoverCount, mrWhiteCount, pair[language], this.rng));
    // Pass the device around in seating order so the word is revealed Player 1,
    // Player 2, and so on rather than in a random sequence.
    this.revealOrder.set(this.players().map((player) => player.id));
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
    this.roundStarterId.set(pickStarterId(this.alivePlayers(), this.mrWhiteCanStart(), this.rng));
    this.setPhase('discussion');
  }

  private setPhase(next: UndercoverPhase): void {
    this.stopTimer();
    this.phase.set(next);
    this.persistGame();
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
