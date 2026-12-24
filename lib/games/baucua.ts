'use client';

import { sound } from '../engine/audio.js';
import { payout, rollDice } from '../engine/baucua';
import { groupBy } from '../engine/tour';
import { state } from '../store';
import type { Player } from '../types';
import { Board, type BoardData } from './board';

export interface Bettor extends Player {
  /** Points on each of the six faces. */
  bets: number[];
  net: number | null;
}
interface Data extends BoardData<Bettor> {
  phase: 'idle' | 'bet' | 'result';
  /** Shakes again by itself after each round. */
  auto: boolean;
  /** Rounds in a row in which no person bet. */
  idle: number;
  dice: number[] | null;
  round: number;
}

/** Most chips of the smallest kind one player may put on one face. */
const LIMIT = 20;
const noBets = () => [0, 0, 0, 0, 0, 0];
export const totalOf = (bets: number[]) => bets.reduce((a, b) => a + b, 0);

/** Seconds to look at the dice before the next shake. */
const GAP = 8;
const BET_TIME = 20;
/** Rounds without a bet from any person before the machine stops shaking for nobody. */
const IDLE_ROUNDS = 3;

/** The machine is the bank: everyone bets, and it shakes and opens by the clock. */
export const baucua: Board<Bettor, Data> = new Board<Bettor, Data>({
  create: () => ({ status: 'waiting', players: [], endsAt: 0, results: null, phase: 'idle', auto: false, idle: 0, dice: null, round: 0 }),
  seat: player => ({ ...player, bets: noBets(), net: null }),
  isOpen: () => true,
  standIn: () => ({ id: state.room!.tvId }) as Bettor,
  act(player, action) {
    const { data } = baucua;
    const room = state.room!;
    if (action.t === 'bet' && player.bets) {
      const face = Number(action.face);
      const amount = Number(action.amount);
      if (data.phase !== 'bet' || !(face in player.bets) || ![1, 2, 5].includes(amount / room.bet)) return;
      const next = Math.min(LIMIT * room.bet, player.bets[face] + amount);
      if (next === player.bets[face]) return;
      player.bets[face] = next;
    } else if (action.t === 'clear' && player.bets && data.phase === 'bet') player.bets = noBets();
    // In a tour only the clock decides
    else if (room.tour || (player.id !== room.hostId && player.id !== room.tvId)) return;
    else if (action.t === 'start' && data.phase !== 'bet' && data.players.length) {
      Object.assign(data, { auto: true, idle: 0 });
      return shake();
    } else if (action.t === 'open' && data.phase === 'bet') return open();
    else if (action.t === 'pause' && data.auto) pause();
    else return;
    baucua.push();
  },
  left() {},
  resume() {
    if (baucua.data.phase === 'bet') countdown();
    else if (baucua.data.phase === 'result') autoStart();
  },
  tour: {
    start: () => shake(),
    outcome: () => ({ places: groupBy(baucua.data.players, p => p.roomScore) })
  },
  changed(before, after) {
    if (!before) return;
    if (after.round !== before.round) sound.playShuffle();
    else if (after.phase === 'result' && before.phase === 'bet') {
      const net = baucua.me()?.net ?? 0;
      if (net > 0) sound.playWin();
      else sound.playCard();
    } else if (after.players.some((p, i) => totalOf(p.bets) > totalOf(before.players[i]?.bets ?? []))) sound.playClick();
  }
});

/** The bowl on the table is still opened; no new one follows. */
function pause() {
  const { data } = baucua;
  data.auto = false;
  if (data.phase === 'result') baucua.clearTimers();
}

function shake() {
  const { data } = baucua;
  baucua.clearTimers();
  Object.assign(data, { status: 'playing', phase: 'bet', dice: null, round: data.round + 1 });
  data.players.forEach(p => { p.bets = noBets(); p.net = null; });
  countdown();
  data.players.filter(p => p.isBot).forEach(bot => {
    for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) {
      baucua.later(1500 + Math.random() * 5000, () => {
        if (data !== baucua.data || data.phase !== 'bet' || !baucua.find(bot.id)) return;
        bot.bets[Math.floor(Math.random() * 6)] += state.room!.bet * [1, 1, 2, 5][Math.floor(Math.random() * 4)];
        baucua.push();
      });
    }
  });
  baucua.push();
}

function countdown() {
  baucua.deadline(state.room?.turnTime || BET_TIME, open);
}

function open() {
  const { data } = baucua;
  baucua.clearTimers();
  // Rolled only now, so nobody can read the dice while bets are still open
  const dice = rollDice();
  data.idle = data.players.some(p => !p.isBot && totalOf(p.bets)) ? 0 : data.idle + 1;
  for (const p of data.players) {
    p.net = payout(p.bets, dice);
    p.roomScore += p.net;
  }
  Object.assign(data, { status: 'finished', phase: 'result', dice });
  if (data.idle >= IDLE_ROUNDS) data.auto = false;
  autoStart();
  baucua.push();
}

function autoStart() {
  // A tour starts its own rounds
  if (!state.room!.tour && baucua.data.auto) baucua.deadline(GAP, shake);
}

export const game = baucua.module;
