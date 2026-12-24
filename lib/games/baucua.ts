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
  bankerId: string | null;
  dice: number[] | null;
  round: number;
}

/** Most chips of the smallest kind one player may put on one face. */
const LIMIT = 20;
const noBets = () => [0, 0, 0, 0, 0, 0];
export const totalOf = (bets: number[]) => bets.reduce((a, b) => a + b, 0);

export const baucua: Board<Bettor, Data> = new Board<Bettor, Data>({
  create: () => ({ status: 'waiting', players: [], endsAt: 0, results: null, phase: 'idle', bankerId: null, dice: null, round: 0 }),
  seat(player, data) {
    // A person takes the bank over from a bot that sat down first
    if (!data.bankerId || (!data.round && !player.isBot && data.players.find(p => p.id === data.bankerId)?.isBot)) data.bankerId = player.id;
    return { ...player, bets: noBets(), net: null };
  },
  isOpen: () => true,
  standIn: (action): Bettor | null => (action.t === 'start' || action.t === 'open' ? baucua.find(baucua.data.bankerId) : null),
  act(player, action) {
    const { data } = baucua;
    const isBanker = player.id === data.bankerId;
    // In a tour the clock opens the bowl, or the banker could do it before anyone has placed a chip
    if (state.room!.tour && !['bet', 'clear'].includes(action.t)) return;
    if (action.t === 'bet') {
      const face = Number(action.face);
      const amount = Number(action.amount);
      const unit = state.room!.bet;
      if (data.phase !== 'bet' || isBanker || !(face in player.bets) || ![1, 2, 5].includes(amount / unit)) return;
      const next = Math.min(LIMIT * unit, player.bets[face] + amount);
      if (next === player.bets[face]) return;
      player.bets[face] = next;
    } else if (action.t === 'clear' && data.phase === 'bet') player.bets = noBets();
    else if (action.t === 'start' && isBanker && data.phase !== 'bet' && data.players.length > 1) return shake();
    else if (action.t === 'open' && isBanker && data.phase === 'bet') return open();
    else if (action.t === 'pass' && isBanker && data.phase !== 'bet') passBank();
    else return;
    baucua.push();
  },
  left(player) {
    const { data } = baucua;
    if (player.id !== data.bankerId) return;
    const next = data.players.find(p => !p.isBot) ?? data.players[0];
    data.bankerId = next?.id ?? null;
    if (next) next.bets = noBets(); // the banker does not play against himself
  },
  resume() {
    if (baucua.data.phase === 'bet') countdown();
    else if (baucua.data.phase === 'result') autoStart();
  },
  tour: {
    start() {
      // Everyone is banker in turn
      if (baucua.data.round) passBank();
      shake();
    },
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

function passBank() {
  const { data } = baucua;
  const people = data.players;
  const at = people.findIndex(p => p.id === data.bankerId);
  data.bankerId = people[(at + 1) % people.length].id;
  autoStart();
}

function shake() {
  const { data } = baucua;
  baucua.clearTimers();
  Object.assign(data, { status: 'playing', phase: 'bet', dice: null, round: data.round + 1 });
  data.players.forEach(p => { p.bets = noBets(); p.net = null; });
  countdown();
  data.players.filter(p => p.isBot && p.id !== data.bankerId).forEach(bot => {
    for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) {
      baucua.later(1500 + Math.random() * 5000, () => {
        if (data !== baucua.data || data.phase !== 'bet' || bot.id === data.bankerId || !baucua.find(bot.id)) return;
        bot.bets[Math.floor(Math.random() * 6)] += state.room!.bet * [1, 1, 2, 5][Math.floor(Math.random() * 4)];
        baucua.push();
      });
    }
  });
  baucua.push();
}

function countdown() {
  const isBotBank = baucua.find(baucua.data.bankerId)?.isBot;
  baucua.deadline(state.room?.turnTime || (isBotBank ? 20 : 0), open);
}

function open() {
  const { data } = baucua;
  baucua.clearTimers();
  // Rolled only now, so nobody can read the dice while bets are still open
  const dice = rollDice();
  let bank = 0;
  for (const p of data.players) {
    if (p.id === data.bankerId) continue;
    p.net = payout(p.bets, dice);
    p.roomScore += p.net;
    bank -= p.net;
  }
  const banker = baucua.find(data.bankerId);
  if (banker) {
    banker.net = bank;
    banker.roomScore += bank;
  }
  Object.assign(data, { status: 'finished', phase: 'result', dice });
  autoStart();
  baucua.push();
}

/** A bot does not press buttons. */
function autoStart() {
  if (state.room!.tour) return;
  if (baucua.find(baucua.data.bankerId)?.isBot) baucua.later(6000, () => {
    if (baucua.find(baucua.data.bankerId)?.isBot && baucua.data.phase !== 'bet') shake();
  });
}

export const game = baucua.module;
