'use client';

import { sound } from '../engine/audio.js';
import { publishRoom } from '../app';
import { realtime } from '../realtime';
import { addChat, commit, state } from '../store';
import type { GameModule, GameStatus, MatchResult, Message, Player } from '../types';

export interface BoardData<P extends Player = Player> {
  status: GameStatus;
  players: P[];
  /** Local clock; 0 = no limit. */
  endsAt: number;
  results: MatchResult[] | null;
}

type Action = { t: string; [key: string]: unknown };

interface Spec<P extends Player, D extends BoardData<P>> {
  create(): D;
  seat(player: Player, data: D): P;
  /** May someone sit down right now. */
  isOpen(data: D): boolean;
  /** Host only from here on. */
  act(player: P, action: Action): void;
  left(player: P): void;
  /** Timers died with the previous host: pick the match up where it stands. */
  resume(): void;
  /** Every device, after each change: sounds and local state. */
  changed?(before: D | null, after: D): void;
}

const BOTS = ['Cô Ba', 'Chú Tư', 'Dì Út', 'Anh Hai', 'Bà Năm', 'Cậu Bảy', 'Mợ Tám', 'Ông Sáu', 'Bé Mận', 'Bé Đào', 'Thím Chín'];
const BEAT = 4000;

/**
 * A game where the host owns the whole state. Others ask with an action and get the new state back,
 * so a lost message costs one repeat and never leaves two devices with different tables.
 */
export class Board<P extends Player, D extends BoardData<P>> {
  data: D;
  private last: D | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private beat: ReturnType<typeof setInterval> | null = null;
  private askedAt = 0;

  constructor(private spec: Spec<P, D>) {
    this.data = spec.create();
  }

  me = () => this.data.players.find(p => p.id === state.user?.id) ?? null;
  find = (id: string | null) => this.data.players.find(p => p.id === id) ?? null;
  hasFreeSeat = () => this.data.players.length < (state.room?.maxPlayers ?? 4);

  /** Something I want to do. The host decides whether it is allowed. */
  act(action: Action) {
    if (!state.isHost) return realtime.send({ type: 'BOARD_ACTION', playerId: state.user?.id, action });
    const me = this.me();
    if (me) this.spec.act(me, action);
  }

  /* ------------------------------------------------------------------- host */

  later(ms: number, job: () => void) {
    this.timers.push(setTimeout(job, ms));
  }

  /** Runs `job` when the time everyone sees has run out. Zero seconds means no limit. */
  deadline(seconds: number, job: () => void, grace = 0) {
    this.data.endsAt = seconds > 0 ? Date.now() + seconds * 1000 : 0;
    if (seconds > 0) this.later(seconds * 1000 + grace, job);
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.data.endsAt = 0;
  }

  /** Call once after changing `data`. */
  push() {
    const before = this.last;
    this.settle();
    this.send();
    if (before?.status !== this.data.status || before.players.length !== this.data.players.length) publishRoom();
    commit();
  }

  addBot() {
    if (!state.isHost || !this.hasFreeSeat() || !this.spec.isOpen(this.data)) return;
    const taken = new Set(this.data.players.map(p => p.name));
    const name = BOTS.find(n => !taken.has(n)) ?? 'Bot';
    sound.playClick();
    this.sit({ id: `bot_${Date.now()}_${Math.floor(Math.random() * 1e4)}`, name, isHost: false, isBot: true, roomScore: 0 });
  }

  private sit(player: Player) {
    if (this.find(player.id) || !this.hasFreeSeat() || !this.spec.isOpen(this.data)) return;
    this.data.players.push(this.spec.seat(player, this.data));
    addChat('Phòng', `${player.name} đã vào bàn.`);
    this.push();
  }

  private startBeat() {
    this.stopBeat();
    this.beat = setInterval(() => {
      const hasCompany = realtime.presence.length > 1 || this.data.players.some(p => !p.isBot && p.id !== state.user?.id);
      if (state.isHost && (hasCompany || !realtime.isConfigured)) this.send();
    }, BEAT);
  }

  private stopBeat() {
    if (this.beat) clearInterval(this.beat);
    this.beat = null;
  }

  /* ----------------------------------------------------------------- shared */

  /** Clocks of two devices differ, so the time left travels, not the moment it ends. */
  private wire() {
    return { ...this.data, endsAt: this.data.endsAt ? Math.max(1, this.data.endsAt - Date.now()) : 0 };
  }

  private send() {
    realtime.send({ type: 'BOARD', board: this.wire() });
  }

  private receive(board: D) {
    this.data = { ...board, endsAt: board.endsAt ? Date.now() + board.endsAt : 0 };
    this.settle();
    this.askForSeat();
  }

  private settle() {
    const { data, last } = this;
    state.status = data.status;
    // A new result, not one that was already there when I came in
    if (last && data.results && last.status === 'playing' && data.status === 'finished') {
      Object.assign(state, { results: data.results, resultsAreHistory: false, dialog: { name: 'results' } });
    } else if (last?.status !== 'playing' && data.status === 'playing' && state.dialog?.name === 'results') {
      state.dialog = null;
    }
    this.spec.changed?.(last, data);
    this.last = structuredClone(data);
  }

  private player(): Player {
    const { id, name } = state.user!;
    return { id, name, isHost: state.isHost, isBot: false, roomScore: 0 };
  }

  private askForSeat() {
    if (this.me() || !this.hasFreeSeat() || !this.spec.isOpen(this.data) || Date.now() - this.askedAt < 1500) return;
    this.askedAt = Date.now();
    realtime.send({ type: 'BOARD_JOIN', player: this.player() });
  }

  readonly module: GameModule = {
    reset: () => {
      this.clearTimers();
      this.stopBeat();
      this.data = this.spec.create();
      this.last = null;
      this.askedAt = 0;
    },
    initHost: () => {
      this.data.players.push(this.spec.seat(this.player(), this.data));
      this.settle();
      this.startBeat();
    },
    enterSynced: data => this.receive(data.board),
    syncPayload: () => ({ board: this.wire() }),
    players: () => this.data.players,
    admit: player => this.sit(player),
    playerLeft: id => {
      const player = this.find(id);
      if (!player) return;
      this.data.players = this.data.players.filter(p => p !== player);
      if (!state.isHost) return;
      this.spec.left(player);
      this.push();
    },
    hostChanged: () => {
      this.clearTimers();
      this.stopBeat();
      if (!state.isHost) return;
      this.startBeat();
      this.spec.resume();
      this.push();
    },
    next: () => { if (state.isHost) this.act({ t: 'start' }); },
    handlers: {
      BOARD: (data: Message) => { if (!state.isHost) this.receive(data.board); },
      BOARD_ACTION: (data: Message) => {
        const player = this.find(data.playerId);
        if (state.isHost && player) this.spec.act(player, data.action);
      },
      BOARD_JOIN: (data: Message) => { if (state.isHost) this.sit(data.player); }
    }
  };
}
