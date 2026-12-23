'use client';

import { caroOver, newCaro, playCaro, thinkCaro, type CaroBoard } from '../engine/caro';
import { createDuel } from './duel';

export const caro = createDuel<CaroBoard, number>({
  sides: ['X', 'O'],
  canDraw: true,
  create: mode => newCaro(mode !== 'five'),
  play: playCaro,
  over: caroOver,
  think: thinkCaro
});
export const game = caro.table.module;
