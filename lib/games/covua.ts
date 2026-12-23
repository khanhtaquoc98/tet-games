'use client';

import { chessOver, legalMoves, newChess, playChess, thinkChess, type ChessBoard } from '../engine/covua';
import type { Step } from '../engine/search';
import { createDuel } from './duel';

export const covua = createDuel<ChessBoard, Step>({
  sides: ['Trắng', 'Đen'],
  canDraw: true,
  create: newChess,
  play(board, side, step) {
    const legal = board.turn === side && legalMoves(board).find(s => s.from === step?.from && s.to === step.to && s.promo === step.promo);
    return legal ? playChess(board, legal) : null;
  },
  over: chessOver,
  think: thinkChess
});
export const game = covua.table.module;
