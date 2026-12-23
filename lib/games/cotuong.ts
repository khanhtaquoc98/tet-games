'use client';

import { legalMoves, newXiangqi, playXiangqi, thinkXiangqi, xiangqiOver, type XiangqiBoard } from '../engine/cotuong';
import type { Step } from '../engine/search';
import { createDuel } from './duel';

export const cotuong = createDuel<XiangqiBoard, Step>({
  sides: ['Đỏ', 'Đen'],
  canDraw: true,
  create: newXiangqi,
  play(board, side, step) {
    const legal = board.turn === side && legalMoves(board).find(s => s.from === step?.from && s.to === step.to);
    return legal ? playXiangqi(board, legal) : null;
  },
  over: xiangqiOver,
  think: thinkXiangqi
});
export const game = cotuong.table.module;
