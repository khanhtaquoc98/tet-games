'use client';

import { frames, newQuan, playQuan, quanOver, thinkQuan, type QuanBoard, type Sowing } from '../engine/oanquan';
import { createDuel } from './duel';

/** One frame of the sowing on screen. Long turns go faster. */
export const beat = (count: number) => Math.min(230, 9000 / count);

export const lastFrames = (board: QuanBoard) =>
  board.last ? frames(board.last.before, board.last.side, board.last, board.young, board.turns - 1) : [];

export const oanquan = createDuel<QuanBoard, Sowing>({
  sides: ['Đi trước', 'Đi sau'],
  canDraw: false,
  create: mode => newQuan(mode !== 'any'),
  play: (board, side, move) => (move ? playQuan(board, side, move) : null),
  over: quanOver,
  think: thinkQuan,
  pause: board => {
    const count = lastFrames(board).length;
    return count * beat(count) + 500;
  }
});
export const game = oanquan.table.module;
