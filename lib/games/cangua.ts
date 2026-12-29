'use client';

import { sound } from '../engine/audio.js';
import { countHome, diceText, isHome, isLucky, legalMoves, pickMove, type Move } from '../engine/cangua';
import { groupBy } from '../engine/tour';
import { addChat, state } from '../store';
import type { MatchResult, Player } from '../types';
import { Board, type BoardData } from './board';

export interface Rider extends Player {
  color: number;
  horses: number[];
}
interface Data extends BoardData<Rider> {
  /** `wait`: a horse is walking, or there is nothing to choose. */
  phase: 'idle' | 'roll' | 'move' | 'wait';
  turnId: string | null;
  dice: number[];
  rolls: number;
  note: string;
}

export const COLORS = ['Đỏ', 'Vàng', 'Xanh lá', 'Xanh dương'];
const HOP = 110; // ms per cell, the same as the walk on screen
const stable = () => Array<number>(state.room?.horses ?? 4).fill(-1);

export const cangua: Board<Rider, Data> = new Board<Rider, Data>({
  create: () => ({ status: 'waiting', players: [], endsAt: 0, results: null, phase: 'idle', turnId: null, dice: [6], rolls: 0, note: '' }),
  seat(player, data) {
    const taken = new Set(data.players.map(p => p.color));
    // Two players sit across from each other
    return { ...player, color: [0, 2, 1, 3].find(c => !taken.has(c))!, horses: stable() };
  },
  isOpen: data => data.status !== 'playing',
  standIn: action => (action.t === 'start' ? { id: state.room!.tvId } as Rider : null),
  act(player, action) {
    const { data } = cangua;
    if (action.t === 'start') {
      if ([state.room?.hostId, state.room?.tvId].includes(player.id)) start();
      return;
    }
    if (data.status !== 'playing' || data.turnId !== player.id) return;
    if (action.t === 'roll' && data.phase === 'roll') roll();
    else if (action.t === 'move' && data.phase === 'move') {
      const move = legalMoves(data.players, player.color, data.dice).find(m => m.horse === action.horse);
      if (move) go(player, move);
    }
  },
  left(player) {
    const { data } = cangua;
    if (data.status !== 'playing') return;
    if (data.players.length < 2) return finish(data.players[0], `${player.name} đã rời bàn`);
    if (data.turnId === player.id) giveTurn(after(player.color));
  },
  resume() {
    const { data } = cangua;
    const player = cangua.find(data.turnId);
    if (data.status === 'playing') giveTurn(player ?? data.players[0]);
  },
  tour: {
    start,
    outcome() {
      const winner = cangua.data.results?.[0].id;
      const steps = (p: Rider) => p.horses.reduce((sum, h) => sum + Math.max(0, h + 1), 0);
      return { places: groupBy(cangua.data.players, p => (p.id === winner ? 1e6 : countHome(p.horses) * 1000 + steps(p))) };
    }
  },
  changed(before, after) {
    if (!before || after.status !== 'playing') return;
    if (after.rolls !== before.rolls) sound.dealCard();
    if (after.players.some(p => p.horses.some((h, i) => h === -1 && (before.players.find(b => b.id === p.id)?.horses[i] ?? -1) >= 0))) sound.playChop();
    else if (after.turnId === state.user?.id && after.phase === 'roll' && before.turnId !== after.turnId) sound.playClick();
  }
});

/** What I can do with the die on the table. */
export const myMoves = (): Move[] => {
  const { data } = cangua;
  const me = cangua.me();
  return me && data.turnId === me.id ? movesNow() : [];
};

/** What whoever is on turn can do with it. */
export const movesNow = (): Move[] => {
  const { data } = cangua;
  const player = cangua.find(data.turnId);
  return player && data.phase === 'move' ? legalMoves(data.players, player.color, data.dice) : [];
};

function start() {
  const { data } = cangua;
  if (data.status === 'playing' || data.players.length < 2) return;
  data.players.sort((a, b) => a.color - b.color);
  data.players.forEach(p => { p.horses = stable(); });
  Object.assign(data, { status: 'playing', results: null });
  giveTurn(data.players[Math.floor(Math.random() * data.players.length)]);
  cangua.push();
}

function after(color: number) {
  const sorted = [...cangua.data.players].sort((a, b) => a.color - b.color);
  return sorted.find(p => p.color > color) ?? sorted[0];
}

function giveTurn(player: Rider, note = '') {
  const { data } = cangua;
  cangua.clearTimers();
  Object.assign(data, { turnId: player.id, phase: 'roll', note });
  if (player.isBot) cangua.later(900, roll);
  else cangua.deadline(state.room?.turnTime ?? 20, roll);
}

function roll() {
  const { data } = cangua;
  const player = cangua.find(data.turnId);
  if (!player || data.phase !== 'roll') return;
  cangua.clearTimers();
  data.dice = Array.from({ length: state.room?.dice ?? 1 }, () => 1 + Math.floor(Math.random() * 6));
  data.rolls++;
  const moves = legalMoves(data.players, player.color, data.dice);
  if (moves.length > 1 && !player.isBot) {
    data.phase = 'move';
    data.note = '';
    cangua.deadline(state.room?.turnTime ?? 20, () => go(player, pickMove(moves, player.horses)));
  } else {
    data.phase = 'wait';
    data.note = moves.length ? '' : `${player.name} đổ ${diceText(data.dice)}, không đi được`;
    cangua.later(moves.length ? 900 : 1500, () => (moves.length ? go(player, pickMove(moves, player.horses)) : pass(player)));
  }
  cangua.push();
}

function go(player: Rider, move: Move) {
  const { data } = cangua;
  if (!cangua.find(player.id)) return;
  cangua.clearTimers();
  const from = player.horses[move.horse];
  player.horses[move.horse] = move.to;
  data.phase = 'wait';
  data.note = '';
  if (move.kicks) {
    const victim = data.players.find(p => p.color === move.kicks!.color)!;
    victim.horses[move.kicks.horse] = -1;
    data.note = `${player.name} đá ngựa của ${victim.name}`;
    addChat('Phòng', data.note + '.');
  }
  const steps = from < 0 ? 1 : move.to - from;
  cangua.later(steps * HOP + 500, () => {
    if (isHome(player.horses)) {
      finish(player, 'Đưa hết ngựa về chuồng');
      cangua.push();
    } else pass(player);
  });
  cangua.push();
}

/** A lucky throw earns another one. */
function pass(player: Rider) {
  const again = isLucky(cangua.data.dice);
  giveTurn(again ? player : after(player.color), again ? `${player.name} đổ ${diceText(cangua.data.dice)}, được đổ tiếp` : '');
  cangua.push();
}

function finish(winner: Rider, how: string) {
  const { data } = cangua;
  const bet = state.room!.bet;
  cangua.clearTimers();
  const losers = data.players.filter(p => p !== winner).sort((a, b) => countHome(b.horses) - countHome(a.horses));
  losers.forEach(p => { p.roomScore -= bet; });
  winner.roomScore += bet * losers.length;
  const line = (p: Rider, rankName: string, metricText: string, deltaCoins: number): MatchResult =>
    ({ id: p.id, name: p.name, rankName, metricText, deltaCoins, totalRoomScore: p.roomScore, details: [] });
  data.results = [
    line(winner, 'Về nhất', how, bet * losers.length),
    ...losers.map(p => line(p, 'Thua', `${countHome(p.horses)} trên ${p.horses.length} ngựa về chuồng`, -bet))
  ];
  Object.assign(data, { status: 'finished', phase: 'idle', turnId: null, note: '' });
}

export const game = cangua.module;
