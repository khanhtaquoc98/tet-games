export type GameType = 'tienlen' | 'loto' | 'binh' | 'catte' | 'poker' | 'baucua' | 'cangua' | 'oanquan' | 'caro' | 'cotuong' | 'covua';
export type GameStatus = 'waiting' | 'playing' | 'finished';

export interface User {
  id: string;
  username: string;
  name: string;
  provider: string;
  isAuthenticated: true;
}

export interface RoomConfig {
  name: string;
  bet: number;
  maxPlayers: number;
  turnTime: number;
  mode: string;
  drawInterval: number;
  maxSheets: number;
  /** Cờ cá ngựa: horses per player. */
  horses?: number;
  /** Cờ cá ngựa: dice per throw, 1 or 2. */
  dice?: number;
  /** Poker: chips everyone starts a tour with. `bet` is the small blind. */
  stack?: number;
  /** Poker: seconds until the next hand is dealt by itself, 0 = the host deals. */
  nextHand?: number;
  allowBots: boolean;
  isPrivate: boolean;
}

export interface Room extends RoomConfig {
  id: string;
  gameType: GameType;
  hostId: string;
  hostName: string;
  tvId: string | null;
  /** Goes up each time the host changes, so a host that was away knows it was replaced. */
  term?: number;
  /** A table of a tour: only these people play here, and rounds start by themselves. */
  tour?: { code: string; seats: { id: string; name: string; isBot: boolean }[] };
}

export interface RoomSummary {
  id: string;
  name: string;
  gameType: GameType;
  hostId: string;
  hostName: string;
  bet: number;
  mode?: string;
  maxPlayers: number;
  playerCount: number;
  isPrivate: boolean;
  status: GameStatus;
  /** A tour, whose first game is `gameType`. */
  tour?: { games: GameType[] };
  source?: string;
  updatedAt?: number;
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  roomScore: number;
  /** The page was closed or reloaded; the chair is kept for a moment. */
  away?: boolean;
}

export interface LotoPlayer extends Player {
  sheetIds: string[];
  waitingNumbers: number[];
}

export interface Seat extends Player {
  isReady: boolean;
  cardCount: number;
}

export interface MatchResult {
  id?: string;
  name: string;
  rankName: string;
  metricText: string;
  deltaCoins: number;
  totalRoomScore: number;
  details: string[];
}

/** Anything sent over the room channel. The fields depend on `type`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Message = { type: string; [key: string]: any };

/** How a tour runs a game: the host of the table starts rounds and reads who came first. */
export interface TableTour {
  start(): void;
  /** After a round: best first, people on the same place together. `over`: no more rounds are possible. */
  outcome(): { places: string[][]; over?: boolean };
}

/** One per game. Loaded on demand, so a loto phone never downloads the card game and vice versa. */
export interface GameModule {
  reset(): void;
  initHost(): void;
  enterSynced(data: Message, options: { tv: boolean }): void;
  syncPayload(): Record<string, unknown>;
  players(): Player[];
  /** `mayReturn`: the page went away without pressing leave. */
  playerLeft(id: string, mayReturn?: boolean): void;
  hostChanged(id: string): void;
  /** Host: make sure this player is in the game. */
  admit(player: Player): void | false;
  /** No chair left for this newcomer, who cannot watch either. */
  isFull?(data: Message, userId: string): boolean;
  /** Host: sent every few seconds so others notice what they missed, or that the host is gone. */
  beat?(): Message | null;
  /** Host: this device is the shared screen now, not a player. */
  tvArrived?(id: string): void;
  reconnected?(): void;
  tour: TableTour;
  /** The button under the results: on to the next match. */
  next(): void;
  handlers: Record<string, (data: Message) => void>;
}
