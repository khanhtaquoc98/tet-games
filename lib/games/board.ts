'use client';

import { sound } from '../engine/audio.js';
import { publishRoom } from '../app';
import { realtime } from '../realtime';
import { addChat, commit, isPresent, state, toast } from '../store';
import type { GameModule, TableTour, GameStatus, MatchResult, Message, Player } from '../types';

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
  /** Who the shared screen acts for when someone presses a button on it. */
  standIn?(action: Action): P | null;
  /** Timers died with the previous host: pick the match up where it stands. */
  resume(): void;
  tour: TableTour;
  /** Every device, after each change: sounds and local state. */
  changed?(before: D | null, after: D): void;
}

const BOTS = ['Cô Ba', 'Chú Tư', 'Dì Út', 'Anh Hai', 'Bà Năm', 'Cậu Bảy', 'Mợ Tám', 'Ông Sáu', 'Bé Mận', 'Bé Đào', 'Thím Chín'];
const BEAT = 4000;
/** Long enough to reload a page on a slow phone. */
const KEEP_CHAIR = 25000;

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
  /** This device is the table everyone looks at, and holds no seat. */
  tv = false;
  /** Tour tables: points of people who lost their seat, for when they come back. */
  private kept = new Map<string, number>();
  private chairs = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(private spec: Spec<P, D>) {
    this.data = spec.create();
  }

  me = () => this.data.players.find(p => p.id === state.user?.id) ?? null;
  find = (id: string | null) => this.data.players.find(p => p.id === id) ?? null;
  hasFreeSeat = () => this.data.players.length < (state.room?.maxPlayers ?? 4);

  /** Something I want to do. The host decides whether it is allowed. */
  act(action: Action) {
    if (!state.isHost) return realtime.send({ type: 'BOARD_ACTION', playerId: state.user?.id, action });
    this.perform(state.user!.id, action);
  }

  private perform(id: string, action: Action) {
    const player = this.find(id) ?? (id === state.room?.tvId ? this.spec.standIn?.(action) : null);
    if (player) this.spec.act(player, action);
  }

  /** The table is on another screen, so this phone only shows what is mine. */
  isRemote = () => !!state.room?.tvId && !this.tv && !!this.me();

  toggleTv() {
    const { room, user } = state;
    if (!room || !user) return;
    if (this.data.status === 'playing') return toast('Đang chơi. Hết ván rồi hãy bật hoặc tắt TV.');
    if (!this.tv && room.tvId) return toast('Phòng này đã có một màn hình TV');
    if (this.tv && !this.hasFreeSeat()) return toast('Bàn đã đủ người chơi, máy này chưa vào ngồi được.');
    this.tv = !this.tv;
    room.tvId = this.tv ? user.id : null;
    this.setUrl();
    this.askedAt = 0;
    if (!state.isHost) this.takePlace();
    else if (this.tv) this.clearSeat(user.id);
    else this.sit(this.player());
    commit();
  }

  /** Reloading a TV brings it back as the TV. */
  private setUrl() {
    if (window.location.pathname.startsWith('/room/')) {
      window.history.replaceState(null, '', `/room/${state.room!.id}${this.tv ? '?tv=1' : ''}`);
    }
  }

  private clearSeat(id: string) {
    if (this.find(id)) this.remove(id);
    else this.push();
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

  private forgetChairs() {
    this.chairs.forEach(clearTimeout);
    this.chairs.clear();
  }

  private keepChair(player: P) {
    player.away = true;
    clearTimeout(this.chairs.get(player.id));
    this.chairs.set(player.id, setTimeout(() => this.remove(player.id), KEEP_CHAIR));
    this.push();
  }

  private remove(id: string) {
    const player = this.find(id);
    clearTimeout(this.chairs.get(id));
    this.chairs.delete(id);
    if (!player) return;
    this.data.players = this.data.players.filter(p => p !== player);
    this.kept.set(id, player.roomScore);
    if (!state.isHost) return;
    this.spec.left(player);
    this.push();
  }

  private sit(player: Player) {
    if (state.room?.tvId === player.id) state.room.tvId = null; // was the TV, plays now
    const known = this.find(player.id);
    if (known?.away) {
      clearTimeout(this.chairs.get(player.id));
      this.chairs.delete(player.id);
      delete known.away;
      this.push();
    }
    if (state.room?.tour) {
      if (known || !this.seatOf(player.id) || !this.spec.isOpen(this.data)) return;
      this.seatTour(player.id);
      return this.push();
    }
    if (known || !this.hasFreeSeat() || !this.spec.isOpen(this.data)) return;
    this.data.players.push(this.spec.seat(player, this.data));
    addChat('Phòng', `${player.name} đã vào bàn.`);
    this.push();
  }

  private seatOf = (id: string) => state.room!.tour!.seats.find(s => s.id === id);

  /** Everyone of the table has a seat from the start; whoever is late plays by the clock. */
  private seatTour(only?: string) {
    state.room!.tour!.seats.filter(s => !this.find(s.id) && (only ? s.id === only : isPresent(s.id))).forEach(s => {
      const player = { ...s, isHost: false, roomScore: this.kept.get(s.id) ?? 0 };
      this.data.players.push(this.spec.seat(player, this.data));
    });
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
    return { ...this.data, tvId: state.room?.tvId ?? null, endsAt: this.data.endsAt ? Math.max(1, this.data.endsAt - Date.now()) : 0 };
  }

  private send() {
    realtime.send({ type: 'BOARD', board: this.wire() });
  }

  private receive({ tvId, ...board }: D & { tvId: string | null }) {
    this.data = { ...board, endsAt: board.endsAt ? Date.now() + board.endsAt : 0 } as unknown as D;
    if (!this.tv) state.room!.tvId = tvId;
    this.settle();
    if (this.tv ? tvId !== state.user!.id || this.me() : true) this.takePlace();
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

  /** Repeated with every table received until the host has it right. */
  private takePlace() {
    if (this.tv) {
      if (Date.now() - this.askedAt < 1500) return;
      this.askedAt = Date.now();
      return realtime.send({ type: 'CHECK_IN', playerId: state.user!.id, player: null, isTv: true });
    }
    if (state.viewer || this.me() || !this.hasFreeSeat() || !this.spec.isOpen(this.data) || Date.now() - this.askedAt < 1500) return;
    this.askedAt = Date.now();
    realtime.send({ type: 'BOARD_JOIN', player: this.player() });
  }

  readonly module: GameModule = {
    reset: () => {
      this.clearTimers();
      this.stopBeat();
      this.forgetChairs();
      this.data = this.spec.create();
      this.last = null;
      this.askedAt = 0;
      this.tv = false;
      this.kept.clear();
    },
    initHost: () => {
      this.tv = state.room!.tvId === state.user!.id;
      if (state.room!.tour) this.seatTour();
      else if (!this.tv) this.data.players.push(this.spec.seat(this.player(), this.data));
      this.settle();
      this.startBeat();
    },
    enterSynced: (data, { tv }) => {
      this.tv = tv;
      if (tv) state.room!.tvId = state.user!.id;
      this.receive(data.board);
    },
    syncPayload: () => ({ board: this.wire() }),
    players: () => this.data.players,
    admit: player => this.sit(player),
    tvArrived: id => this.clearSeat(id),
    playerLeft: (id, mayReturn) => {
      if (state.room?.tvId === id) {
        state.room.tvId = null; // phones show the whole table again
        if (state.isHost) this.push();
        return;
      }
      const player = this.find(id);
      if (!player || !mayReturn) return this.remove(id);
      if (state.isHost) this.keepChair(player);
    },
    hostChanged: () => {
      this.clearTimers();
      this.stopBeat();
      if (!state.isHost) return;
      this.startBeat();
      this.forgetChairs();
      this.data.players.filter(p => p.away).forEach(p => this.keepChair(p));
      this.spec.resume();
      this.push();
    },
    tour: {
      start: () => {
        if (this.spec.isOpen(this.data)) this.seatTour();
        this.spec.tour.start();
      },
      outcome: () => this.spec.tour.outcome()
    },
    next: () => { if (state.isHost) this.act({ t: 'start' }); },
    handlers: {
      BOARD: (data: Message) => { if (!state.isHost) this.receive(data.board); },
      BOARD_ACTION: (data: Message) => {
        if (state.isHost) this.perform(data.playerId, data.action);
      },
      BOARD_JOIN: (data: Message) => { if (state.isHost) this.sit(data.player); }
    }
  };
}
