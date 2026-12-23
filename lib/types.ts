export type GameType = 'tienlen' | 'loto' | 'binh' | 'baucua' | 'cangua';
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
  allowBots: boolean;
  isPrivate: boolean;
}

export interface Room extends RoomConfig {
  id: string;
  gameType: GameType;
  hostId: string;
  hostName: string;
  tvId: string | null;
}

export interface RoomSummary {
  id: string;
  name: string;
  gameType: GameType;
  hostId: string;
  hostName: string;
  bet: number;
  maxPlayers: number;
  playerCount: number;
  isPrivate: boolean;
  status: GameStatus;
  source?: string;
  updatedAt?: number;
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  roomScore: number;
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

/** One per game. Loaded on demand, so a loto phone never downloads the card game and vice versa. */
export interface GameModule {
  reset(): void;
  initHost(): void;
  enterSynced(data: Message, options: { tv: boolean }): void;
  syncPayload(): Record<string, unknown>;
  players(): Player[];
  playerLeft(id: string): void;
  hostChanged(id: string): void;
  /** Host: make sure this player is in the game. */
  admit(player: Player): void;
  reconnected?(): void;
  /** The button under the results: on to the next match. */
  next(): void;
  handlers: Record<string, (data: Message) => void>;
}
