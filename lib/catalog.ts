import type { GameType } from './types';

interface GameInfo {
  name: string;
  /** Room codes start with it, so a link says which game to download. */
  prefix: string;
  blurb: string;
  seats: number[];
  defaultSeats: number;
  /** What one point stake is counted per. */
  per: string;
  turn?: { label: string; seconds: number[]; default: number };
  mark: string;
}

export const GAMES: Record<GameType, GameInfo> = {
  loto: {
    name: 'Lô tô', prefix: 'LOTO', blurb: 'Đến 16 người, có màn hình TV gọi số',
    seats: [2, 4, 8, 16], defaultSeats: 8, per: 'tờ', mark: '90'
  },
  tienlen: {
    name: 'Tiến lên', prefix: 'HEO', blurb: '2 đến 4 người, thiếu người thì thêm bot',
    seats: [2, 3, 4], defaultSeats: 4, per: 'ván', mark: '2♥',
    turn: { label: 'Thời gian mỗi lượt', seconds: [15, 20, 30, 45, 0], default: 20 }
  },
  binh: {
    name: 'Binh', prefix: 'BINH', blurb: '2 đến 4 người, xếp 13 lá thành 3 chi',
    seats: [2, 3, 4], defaultSeats: 4, per: 'chi', mark: '13',
    turn: { label: 'Thời gian xếp bài', seconds: [45, 60, 90, 120, 0], default: 90 }
  },
  baucua: {
    name: 'Bầu cua', prefix: 'BAU', blurb: 'Đến 12 người, thay nhau làm cái',
    seats: [4, 8, 12], defaultSeats: 8, per: 'thẻ nhỏ', mark: '3',
    turn: { label: 'Thời gian đặt', seconds: [15, 30, 60, 0], default: 30 }
  },
  cangua: {
    name: 'Cờ cá ngựa', prefix: 'NGUA', blurb: '2 đến 4 người, đưa ngựa về chuồng',
    seats: [2, 3, 4], defaultSeats: 4, per: 'ván', mark: '6',
    turn: { label: 'Thời gian mỗi lượt', seconds: [15, 20, 30, 0], default: 20 }
  }
};

export const GAME_TYPES = Object.keys(GAMES) as GameType[];

export const typeOfCode = (code: string): GameType =>
  GAME_TYPES.find(type => code.startsWith(`${GAMES[type].prefix}-`)) ?? 'tienlen';
