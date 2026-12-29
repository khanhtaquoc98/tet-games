'use client';

import { sound } from '../engine/audio.js';
import { cardName, shuffledDeck } from '../engine/binh';
import { beats, choose, holder, LAST, sortHand, TUNG, whiteWin, type Play } from '../engine/catte';
import { groupBy } from '../engine/tour';
import { addChat, state } from '../store';
import type { MatchResult, Player } from '../types';
import { Board, type BoardData } from './board';

export interface Cat extends Player {
  cards: number[];
  /** What they played in the tricks before this one. Only the card that took a trick stays open, the others are -1. */
  past: number[];
  /** Tricks taken. */
  won: number;
  /** Chết tùng: took none of the first four. */
  out: boolean;
  /** Tới trắng, and with what. */
  white: string | null;
}
interface Data extends BoardData<Cat> {
  /** `take`: the trick is complete and shown for a moment. `last`: final cards open one by one. */
  phase: 'idle' | 'play' | 'take' | 'last' | 'show';
  deal: number;
  trick: number;
  turnId: string | null;
  plays: Play[];
  /** Who took the trick on the table, once it is complete. */
  takerId: string | null;
  winnerId: string | null;
  note: string;
  /** Everyone dealt in, clockwise, so the turn goes on when someone leaves. */
  order: string[];
}

const THINK = 1000;
const LOOK = 1900;
const FLIP = 1300;

export const catte: Board<Cat, Data> = new Board<Cat, Data>({
  create: () => ({
    status: 'waiting', players: [], endsAt: 0, results: null, phase: 'idle', deal: 0, trick: 0, turnId: null,
    plays: [], takerId: null, winnerId: null, note: '', order: []
  }),
  seat: player => ({ ...player, cards: [], past: [], won: 0, out: false, white: null }),
  isOpen: data => data.status !== 'playing',
  standIn: action => (action.t === 'start' ? { id: state.room!.tvId } as Cat : null),
  act(player, action) {
    const { data } = catte;
    if (action.t === 'start') {
      if ([state.room?.hostId, state.room?.tvId].includes(player.id)) deal();
      return;
    }
    if (action.t !== 'play' || data.phase !== 'play' || data.turnId !== player.id) return;
    const card = action.card as number;
    const down = action.down === true;
    const high = holder(data.plays);
    if (!player.cards.includes(card) || (high ? !down && !beats(card, high.card) : down)) return;
    put(player, card, down);
  },
  left(player) {
    const { data } = catte;
    if (data.status !== 'playing' || data.phase === 'show') return;
    const left = alive();
    if (left.length < 2) return end(left[0] ?? data.players[0], `${player.name} rời bàn`);
    if (data.phase === 'play' && data.turnId === player.id) advance(player.id);
  },
  resume() {
    const { data } = catte;
    if (data.status !== 'playing') return;
    if (data.phase === 'play') giveTurn(catte.find(data.turnId) ?? next(data.turnId!) ?? alive()[0]);
    else if (data.phase === 'take') catte.later(LOOK, collect);
    else if (data.phase === 'last') catte.later(FLIP, flip);
    else catte.later(LOOK, finish);
  },
  tour: {
    start: deal,
    outcome: () => ({ places: groupBy(catte.data.players, p => (p.id === catte.data.winnerId ? 2 : p.out || !p.won ? 0 : 1)) })
  },
  changed(before, after) {
    if (!before) return;
    if (after.deal !== before.deal) sound.playShuffle();
    else if (after.plays.length > before.plays.length) sound.playCard();
    else if (after.phase === 'show' && before.phase !== 'show') sound.playChop();
    if (after.phase === 'play' && after.turnId === state.user?.id && (before.turnId !== after.turnId || before.trick !== after.trick)) sound.playClick();
  }
});

/** Still in the match. */
const alive = () => catte.data.players.filter(p => catte.data.order.includes(p.id) && !p.out);

/** Clockwise from `id`, the next one still in who passes `test`. */
function next(id: string, test: (p: Cat) => boolean = () => true): Cat | null {
  const { order } = catte.data;
  const at = order.indexOf(id);
  for (let i = 1; i <= order.length; i++) {
    const p = catte.find(order[(at + i) % order.length]);
    if (p && !p.out && test(p)) return p;
  }
  return null;
}
const toPlay = (id: string) => next(id, p => !catte.data.plays.some(x => x.id === p.id));

function deal() {
  const { data } = catte;
  if (data.status === 'playing' || data.players.length < 2) return;
  catte.clearTimers();
  const deck = shuffledDeck();
  data.players.forEach(p => {
    const cards = sortHand(deck.splice(0, LAST));
    Object.assign(p, { cards, past: [], won: 0, out: false, white: whiteWin(cards)?.name ?? null });
  });
  // Whoever won the last match opens this one
  const first = catte.find(data.winnerId) ?? data.players[Math.floor(Math.random() * data.players.length)];
  Object.assign(data, {
    status: 'playing', phase: 'play', results: null, deal: data.deal + 1, trick: 1, plays: [], takerId: null, winnerId: null,
    note: '', order: data.players.map(p => p.id)
  });
  const white = data.players.filter(p => p.white).sort((a, b) => whiteWin(b.cards)!.score - whiteWin(a.cards)!.score)[0];
  if (white) end(white, `${white.name} tới trắng: ${white.white}`);
  else giveTurn(first);
  catte.push();
}

function giveTurn(player: Cat) {
  const { data } = catte;
  catte.clearTimers();
  Object.assign(data, { phase: 'play', turnId: player.id });
  const go = () => {
    const after = alive().filter(p => p !== player && !data.plays.some(x => x.id === p.id)).length;
    const { card, down } = choose(player.cards, data.plays, data.trick, player.won, after);
    put(player, card, down);
  };
  if (player.isBot) catte.later(THINK, go);
  else catte.deadline(state.room?.turnTime ?? 20, go);
}

function put(player: Cat, card: number, down: boolean) {
  player.cards = player.cards.filter(c => c !== card);
  catte.data.plays.push({ id: player.id, card, down });
  advance(player.id);
  catte.push();
}

/** On to the next person, or the trick is complete. */
function advance(from: string) {
  const { data } = catte;
  const player = toPlay(from);
  if (player) return giveTurn(player);
  catte.clearTimers();
  const taker = takes();
  taker.won++;
  Object.assign(data, { phase: 'take', turnId: null, takerId: taker.id });
  catte.later(LOOK, collect);
}

/** Someone who left cannot take the trick: it goes to the best card of those still here. */
function takes(): Cat {
  const { plays } = catte.data;
  const top = catte.find(holder(plays)?.id ?? null);
  if (top) return top;
  const lead = plays[0];
  const here = plays.filter(p => catte.find(p.id));
  // Measured against the suit alone, below any real card
  const best = lead && holder([{ ...lead, card: (lead.card & 3) - 4 }, ...here.filter(p => !p.down)]);
  return catte.find(best?.id ?? null) ?? next(lead?.id ?? catte.data.order[0])!;
}

function collect() {
  const { data } = catte;
  const taker = catte.find(data.takerId) ?? next(data.takerId!)!;
  if (data.trick === TUNG) {
    const dead = alive().filter(p => !p.won);
    if (dead.length < alive().length) dead.forEach(p => { p.out = true; });
    if (dead.length) addChat('Phòng', `Chết tùng: ${dead.map(p => p.name).join(', ')}.`);
    const left = alive();
    if (left.length === 1) {
      end(left[0], `${left[0].name} ăn hết, cả bàn chết tùng`);
      return catte.push();
    }
  }
  data.plays.forEach(x => catte.find(x.id)?.past.push(x.id === data.takerId ? x.card : -1));
  Object.assign(data, { trick: data.trick + 1, plays: [], takerId: null });
  if (data.trick === LAST) {
    // One card each and nothing to choose: they open in turn
    Object.assign(data, { phase: 'last', turnId: taker.id });
    catte.clearTimers();
    catte.later(FLIP, flip);
  } else giveTurn(taker);
  catte.push();
}

function flip() {
  const { data } = catte;
  const player = data.plays.length ? toPlay(data.plays[data.plays.length - 1].id) : catte.find(data.turnId) ?? next(data.turnId!);
  if (player) {
    data.plays.push({ id: player.id, card: player.cards[0], down: false });
    player.cards = [];
    data.turnId = null;
    catte.later(FLIP, flip);
  } else {
    const winner = takes();
    const card = data.plays.find(p => p.id === winner.id)?.card;
    end(winner, `${winner.name} ăn chưng${card === undefined ? '' : ` với ${cardName(card)}`}`);
  }
  catte.push();
}

/** The table stays in sight for a moment before the results cover it. */
function end(winner: Cat, note: string) {
  const { data } = catte;
  catte.clearTimers();
  Object.assign(data, { phase: 'show', turnId: null, takerId: winner.id, winnerId: winner.id, note });
  catte.later(winner.white || data.trick === LAST ? 4500 : 2600, finish);
}

function finish() {
  const { data } = catte;
  const winner = catte.find(data.winnerId);
  catte.clearTimers();
  if (!winner) {
    Object.assign(data, { status: 'waiting', phase: 'idle', plays: [], note: '' });
    return catte.push();
  }
  const bet = state.room!.bet;
  const twice = (p: Cat) => !!winner.white || (p.out && state.room!.mode !== 'same');
  const losers = data.players.filter(p => p !== winner && data.order.includes(p.id)).sort((a, b) => Number(a.out) - Number(b.out));
  const line = (p: Cat, rankName: string, metricText: string, deltaCoins: number, details: string[] = []): MatchResult => {
    p.roomScore += deltaCoins;
    return { id: p.id, name: p.name, rankName, metricText, deltaCoins, totalRoomScore: p.roomScore, details };
  };
  const last = data.trick === LAST ? data.plays.find(p => p.id === winner.id) : null;
  const pot = losers.reduce((sum, p) => sum + bet * (twice(p) ? 2 : 1), 0);
  data.results = [
    line(winner, winner.white ? 'Tới trắng' : last ? 'Ăn chưng' : 'Thắng', winner.white ?? (last ? `lá cuối ${cardName(last.card)}` : data.note), pot),
    ...losers.map(p => line(p, p.out ? 'Chết tùng' : 'Thua', p.out ? 'không ăn được vòng nào trong 4 vòng đầu' : winner.white ? 'chưa kịp đánh' : `ăn được ${p.won} vòng`, -bet * (twice(p) ? 2 : 1), twice(p) ? ['Trả gấp đôi'] : []))
  ];
  data.status = 'finished';
  catte.push();
}

export const game = catte.module;
