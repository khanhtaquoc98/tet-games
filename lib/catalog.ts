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
  /** House rules people disagree about. The first one is the default. */
  modes?: { label: string; options: [string, string][] };
  /** Can have a shared screen; what that screen and the phones do. */
  tv?: string;
  mark: string;
}

export const GAMES: Record<GameType, GameInfo> = {
  loto: {
    name: 'Lô tô', prefix: 'LOTO', blurb: 'Đến 16 người, có màn hình TV gọi số',
    seats: [2, 4, 8, 16], defaultSeats: 8, per: 'tờ', mark: '90',
    tv: 'Máy này hiện mã QR và gọi số. Mỗi người xem vé trên điện thoại của mình.'
  },
  tienlen: {
    name: 'Tiến lên', prefix: 'HEO', blurb: '2 đến 4 người, thiếu người thì thêm bot',
    seats: [2, 3, 4], defaultSeats: 4, per: 'ván', mark: '2♥',
    turn: { label: 'Thời gian mỗi lượt', seconds: [15, 20, 30, 45, 0], default: 20 },
    modes: { label: 'Kiểu tính điểm', options: [['nhat_nhi_ba_bet', 'Nhất nhì ba bét'], ['dem_la', 'Đếm lá']] }
  },
  binh: {
    name: 'Binh', prefix: 'BINH', blurb: '2 đến 4 người, xếp 13 lá thành 3 chi',
    seats: [2, 3, 4], defaultSeats: 4, per: 'chi', mark: '13',
    turn: { label: 'Thời gian xếp bài', seconds: [45, 60, 90, 120, 0], default: 90 }
  },
  catte: {
    name: 'Cát-tê', prefix: 'CATTE', blurb: '2 đến 6 người, có bàn chung trên TV',
    seats: [2, 3, 4, 5, 6], defaultSeats: 6, per: 'ván', mark: '6',
    tv: 'Máy này hiện mã QR và bàn chung. Mỗi người cầm bài trên điện thoại của mình.',
    turn: { label: 'Thời gian mỗi lượt', seconds: [15, 20, 30, 45, 0], default: 20 },
    modes: { label: 'Chết tùng (4 vòng đầu không ăn vòng nào)', options: [['double', 'Trả gấp đôi'], ['same', 'Trả như thua thường']] }
  },
  poker: {
    name: 'Poker', prefix: 'POKER', blurb: '2 đến 8 người, Texas Hold’em',
    seats: [2, 4, 6, 8], defaultSeats: 8, per: 'ván', mark: 'A♠',
    turn: { label: 'Thời gian mỗi lượt', seconds: [15, 30, 60, 0], default: 30 }
  },
  baucua: {
    name: 'Bầu cua', prefix: 'BAU', blurb: 'Đến 12 người, có bàn chung trên TV',
    seats: [4, 8, 12], defaultSeats: 8, per: 'thẻ nhỏ', mark: '3',
    tv: 'Máy này hiện mã QR và bàn chung. Mỗi người đặt trên điện thoại của mình.',
    turn: { label: 'Thời gian đặt', seconds: [10, 15, 20, 30, 60], default: 20 }
  },
  cangua: {
    name: 'Cờ cá ngựa', prefix: 'NGUA', blurb: '2 đến 4 người, có bàn chung trên TV',
    seats: [2, 3, 4], defaultSeats: 4, per: 'ván', mark: '6',
    tv: 'Máy này hiện mã QR và bàn cờ. Mỗi người đổ xúc xắc trên điện thoại của mình.',
    turn: { label: 'Thời gian mỗi lượt', seconds: [15, 20, 30, 0], default: 20 }
  },
  oanquan: {
    name: 'Ô ăn quan', prefix: 'QUAN', blurb: '2 người, rải sỏi ăn quan',
    seats: [2], defaultSeats: 2, per: 'ván', mark: '10',
    turn: { label: 'Thời gian mỗi lượt', seconds: [30, 60, 120, 0], default: 60 },
    modes: { label: 'Ô quan có dưới 5 dân (quan non)', options: [['young', 'Chưa được ăn'], ['any', 'Ăn được luôn']] }
  },
  caro: {
    name: 'Caro', prefix: 'CARO', blurb: '2 người, 5 quân liền nhau là thắng',
    seats: [2], defaultSeats: 2, per: 'ván', mark: 'X',
    turn: { label: 'Thời gian mỗi lượt', seconds: [30, 60, 120, 0], default: 60 },
    modes: { label: 'Bị chặn hai đầu', options: [['strict', 'Không tính thắng'], ['five', 'Đủ 5 vẫn thắng']] }
  },
  cotuong: {
    name: 'Cờ tướng', prefix: 'TUONG', blurb: '2 người, có chữ Hán và chữ Việt',
    seats: [2], defaultSeats: 2, per: 'ván', mark: '帥',
    turn: { label: 'Thời gian mỗi nước', seconds: [60, 120, 300, 0], default: 120 }
  },
  covua: {
    name: 'Cờ vua', prefix: 'VUA', blurb: '2 người, chiếu hết vua là thắng',
    seats: [2], defaultSeats: 2, per: 'ván', mark: 'K',
    turn: { label: 'Thời gian mỗi nước', seconds: [60, 120, 300, 0], default: 120 }
  }
};

/** What is played for, in a line of text. */
export const stakeText = (r: { gameType: GameType; bet: number; mode?: string }) =>
  r.gameType === 'poker' ? `mù ${r.bet}/${r.bet * 2}` : `${r.bet} điểm mỗi ${stakePer(r.gameType, r.mode)}`;
/** "điểm mỗi ...": counting cards stakes each card instead of the match. */
export const stakePer = (type: GameType, mode?: string) => (mode === 'dem_la' ? 'lá' : GAMES[type].per);

export const GAME_TYPES = Object.keys(GAMES) as GameType[];

export const typeOfCode = (code: string): GameType =>
  GAME_TYPES.find(type => code.startsWith(`${GAMES[type].prefix}-`)) ?? 'tienlen';
