'use client';

import { sound } from '../engine/audio.js';
import { best, chance, CHIPS, divide, handName, shuffled } from '../engine/poker';
import { groupBy } from '../engine/tour';
import { openDialog, state } from '../store';
import type { Player } from '../types';
import { Board, type BoardData } from './board';

export interface Gambler extends Player {
  seat: number;
  chips: number;
  /** Two cards, or none while waiting for the next hand. */
  cards: number[];
  folded: boolean;
  /** Has acted since the last full raise, so may only call or fold. */
  acted: boolean;
  /** Chips put in this round, and in the whole hand. */
  bet: number;
  put: number;
  last: string;
  /** Result of the hand that just ended. */
  net: number | null;
  hand: string;
  /** Chose to show cards nobody had to see. */
  shown?: boolean;
  /** Chips handed out at the start of the tour. */
  start: number;
  /** The hand that took the last chip; 0 while still in. */
  out: number;
}
interface Data extends BoardData<Gambler> {
  phase: 'idle' | 'bet' | 'deal' | 'show';
  board: number[];
  dealer: number;
  turnId: string | null;
  high: number;
  minRaise: number;
  hands: number;
  /** Cards face up: a showdown, or nobody can bet any more. */
  open: boolean;
  /** Chips of people who left during the hand. */
  gone: number[];
  note: string;
  /** A tour runs from the first deal until one player has every chip, or the host ends it. */
  ended: boolean;
  /** What people who left the tour had, so coming back brings no new chips. */
  saved: Record<string, Pick<Gambler, 'chips' | 'start' | 'out'>>;
}

/** Everyone starts a tour with this much. */
export const stack = () => state.room?.stack ?? 1000;
/** Seconds between two hands unless the room says otherwise. */
export const NEXT_HAND = 120;
let deck: number[] = []; // host only

export const poker: Board<Gambler, Data> = new Board<Gambler, Data>({
  create: () => ({
    status: 'waiting', players: [], endsAt: 0, results: null, phase: 'idle', board: [], dealer: -1, turnId: null,
    high: 0, minRaise: 0, hands: 0, open: false, gone: [], note: '', ended: false, saved: {}
  }),
  seat(player, data) {
    const taken = new Set(data.players.map(p => p.seat));
    const seat = [0, 1, 2, 3, 4, 5, 6, 7].find(n => !taken.has(n))!;
    return { ...player, seat, chips: stack(), start: stack(), out: 0, ...(inTour(data) && data.saved[player.id]), cards: [], folded: false, acted: false, bet: 0, put: 0, last: '', net: null, hand: '' };
  },
  isOpen: () => true,
  act(player, action) {
    const { data } = poker;
    if (action.t === 'start') {
      if (state.room?.hostId === player.id) deal();
      return;
    }
    if (action.t === 'end') {
      if (state.room?.hostId !== player.id || !inTour(data) || data.phase !== 'show') return;
      data.ended = true;
      poker.clearTimers();
      return poker.push();
    }
    if (action.t === 'show') {
      if (data.phase !== 'show' || !player.cards.length || isSeen(player)) return;
      player.shown = true;
      return poker.push();
    }
    // `n` drops a tap that was meant for an earlier bet
    if (data.phase !== 'bet' || data.turnId !== player.id || action.n !== data.high) return;
    if (action.t === 'fold') fold(player);
    else if (action.t === 'call') call(player);
    else if (action.t !== 'raise' || !raise(player, Number(action.to))) return;
    advance(player.seat);
    poker.push();
  },
  left(player) {
    const { data } = poker;
    if (inTour(data)) data.saved[player.id] = { chips: player.chips, start: player.start, out: player.out };
    if (data.status !== 'playing') return checkTour();
    if (!player.cards.length) return;
    data.gone.push(player.put);
    // While cards are being turned over the timer goes on by itself, unless only one is left
    if (alive().length < 2) finish();
    else if (data.turnId === player.id) advance(player.seat);
  },
  resume() {
    const { data } = poker;
    if (data.status !== 'playing') return waitForNext();
    // The deck was with the previous host
    deck = shuffled([...data.board, ...data.players.flatMap(p => p.cards)]);
    const player = poker.find(data.turnId);
    if (data.phase === 'bet' && player) giveTurn(player);
    else poker.later(1200, nextStreet);
  },
  tour: {
    start: deal,
    outcome: () => ({ places: groupBy(poker.data.players, p => p.chips * 1000 + p.out), over: poker.data.ended })
  },
  changed(before, after) {
    if (!before) return;
    // Leave the last cards on the table for a moment, unless the host ended it between hands
    if (after.ended && !before.ended && !state.room?.tour) setTimeout(() => { if (poker.data.ended) showRanking(); }, before.phase === 'show' ? 0 : 4000);
    if (after.hands !== before.hands) sound.playShuffle();
    else if (after.board.length > before.board.length) sound.playCard();
    else if (after.phase === 'show' && before.phase !== 'show') {
      if ((poker.me()?.net ?? 0) > 0) sound.playWin();
    } else if (after.turnId === state.user?.id && before.turnId !== after.turnId) sound.playClick();
    else if (total(after) > total(before)) sound.playCoin();
  }
});

export const inTour = (data: Data) => data.hands > 0 && !data.ended;
/** Has no chips left and nothing to win in this hand: watches until the tour is over. */
export const isOut = (p: Gambler) => inTour(poker.data) && !p.chips && (poker.data.status !== 'playing' || !p.cards.length);

/** Most chips first, then whoever lasted longest. */
export function showRanking() {
  const ahead = (a: Gambler, b: Gambler) => b.chips - a.chips || b.out - a.out;
  const list = [...poker.data.players].sort(ahead);
  state.results = list.map(p => ({
    name: p.name,
    rankName: `Hạng ${1 + list.filter(o => ahead(o, p) < 0).length}`,
    metricText: p.chips ? `${p.chips.toLocaleString('vi-VN')} chip` : 'hết chip',
    deltaCoins: p.chips - p.start,
    totalRoomScore: p.roomScore,
    details: []
  }));
  state.resultsAreHistory = false;
  openDialog('results');
}

const inHand = () => poker.data.players.filter(p => p.cards.length);
const alive = () => inHand().filter(p => !p.folded);
export const total = (data: Pick<Data, 'players' | 'gone'>) =>
  data.players.reduce((sum, p) => sum + p.put, 0) + data.gone.reduce((a, b) => a + b, 0);

/** Cards everyone may look at. */
export const isSeen = (p: Gambler) => p.cards.length > 0 && ((poker.data.open && !p.folded) || !!p.shown);

/** Players in seat order, beginning after `seat`. */
function after(seat: number, list: Gambler[]) {
  const sorted = [...list].sort((a, b) => a.seat - b.seat);
  return [...sorted.filter(p => p.seat > seat), ...sorted.filter(p => p.seat <= seat)];
}

/** What I may do now. */
export function choices() {
  const { data } = poker;
  const me = poker.me();
  if (!me || data.phase !== 'bet' || data.turnId !== me.id) return null;
  const most = me.bet + me.chips;
  return {
    call: Math.min(data.high - me.bet, me.chips),
    canRaise: !me.acted && most > data.high,
    least: Math.min(data.high + data.minRaise, most),
    most
  };
}
export const send = (t: 'fold' | 'call' | 'raise', to = 0) => poker.act({ t, to, n: poker.data.high });

/* ---------------------------------------------------------------- host only */

function pay(player: Gambler, amount: number) {
  const paid = Math.min(amount, player.chips);
  player.chips -= paid;
  player.bet += paid;
  player.put += paid;
}

function deal() {
  const { data } = poker;
  if (data.status === 'playing' || data.players.length < 2) return;
  const isNew = !inTour(data);
  if (isNew) Object.assign(data, { ended: false, saved: {} });
  poker.clearTimers();
  const small = state.room!.bet;
  data.players.forEach(p => {
    // A new tour follows the latest room settings
    if (isNew) Object.assign(p, { chips: stack(), start: stack(), out: 0 });
    Object.assign(p, { folded: false, acted: false, bet: 0, put: 0, last: '', net: null, hand: '', shown: false, cards: [] });
  });
  const able = data.players.filter(p => p.chips > 0);
  deck = shuffled();
  able.forEach(p => { p.cards = deck.splice(0, 2); });
  data.dealer = after(data.dealer, able)[0].seat;
  const order = after(data.dealer, able);
  // With two players the dealer posts the small blind and acts first
  const [sb, bb] = order.length === 2 ? [order[1], order[0]] : order;
  pay(sb, small);
  sb.last = 'Mù nhỏ';
  pay(bb, small * 2);
  bb.last = 'Mù lớn';
  Object.assign(data, {
    status: 'playing', phase: 'bet', board: [], high: small * 2, minRaise: small * 2, hands: data.hands + 1, open: false, gone: [], note: ''
  });
  advance(bb.seat);
  poker.push();
}

function giveTurn(player: Gambler) {
  const { data } = poker;
  poker.clearTimers();
  data.phase = 'bet';
  data.turnId = player.id;
  if (player.isBot) poker.later(900 + Math.random() * 900, () => { botMove(player); advance(player.seat); poker.push(); });
  else poker.deadline(state.room?.turnTime ?? 30, () => {
    if (data.high > player.bet) fold(player);
    else call(player);
    advance(player.seat);
    poker.push();
  }, 800);
}

function fold(player: Gambler) {
  player.folded = true;
  player.last = 'Bỏ bài';
}

function call(player: Gambler) {
  const missing = poker.data.high - player.bet;
  pay(player, missing);
  player.acted = true;
  player.last = !missing ? 'Xem' : player.chips ? 'Theo' : 'All-in';
}

function raise(player: Gambler, to: number) {
  const { data } = poker;
  const most = player.bet + player.chips;
  if (!Number.isInteger(to) || player.acted || to <= data.high || to > most) return false;
  const by = to - data.high;
  if ((by < data.minRaise || to % CHIPS[0]) && to < most) return false;
  pay(player, to - player.bet);
  player.last = player.chips ? `Tố ${to.toLocaleString('vi-VN')}` : 'All-in';
  data.high = to;
  // An all-in smaller than a full raise does not let those who already acted raise again
  if (by >= data.minRaise) {
    data.minRaise = by;
    data.players.forEach(p => { p.acted = false; });
  }
  player.acted = true;
  return true;
}

/** Someone has just acted: who is next, or on to the next cards. */
function advance(seat: number) {
  const { data } = poker;
  poker.clearTimers();
  if (alive().length < 2) return finish();
  const able = alive().filter(p => p.chips > 0);
  // The last one with chips only has to match what the others could really pay
  const due = able.length > 1 ? data.high : Math.max(...alive().filter(p => p !== able[0]).map(p => p.bet));
  const next = after(seat, able).find(p => p.bet < due || (!p.acted && able.length > 1));
  if (next) return giveTurn(next);
  data.phase = 'deal';
  data.turnId = null;
  if (able.length < 2) data.open = true;
  poker.later(data.open ? 1700 : 900, nextStreet);
}

function nextStreet() {
  const { data } = poker;
  if (data.board.length >= 5) {
    finish();
    return poker.push();
  }
  data.board = [...data.board, ...deck.splice(0, data.board.length ? 1 : 3)];
  data.players.forEach(p => {
    p.bet = 0;
    p.acted = false;
    if (!p.folded && p.chips) p.last = '';
  });
  data.high = 0;
  data.minRaise = state.room!.bet * 2;
  advance(data.dealer);
  poker.push();
}

function finish() {
  const { data } = poker;
  poker.clearTimers();
  const order = after(data.dealer, inHand());
  const isShowdown = alive().length > 1;
  const scores = order.map(p => (p.folded ? null : isShowdown ? best([...p.cards, ...data.board]) : 1));
  const won = divide([...order.map((p, i) => ({ put: p.put, score: scores[i] })), ...data.gone.map(put => ({ put, score: null }))], CHIPS[0]);
  order.forEach((p, i) => {
    p.net = won[i] - p.put;
    p.chips += won[i];
    p.roomScore += p.net;
    p.hand = isShowdown && scores[i] !== null ? handName(scores[i]!) : '';
    p.last = '';
    if (!p.chips) p.out = data.hands;
  });
  const top = Math.max(...order.map(p => p.net!));
  const winners = order.filter(p => p.net === top && top > 0);
  data.note = winners.length
    ? `${winners.map(p => p.name).join(' và ')} ${isShowdown ? `thắng với ${winners[0].hand.toLowerCase()}` : 'thắng, mọi người đã bỏ bài'}`
    : 'Chia đều, không ai thắng';
  Object.assign(data, { status: 'finished', phase: 'show', turnId: null, open: isShowdown });
  checkTour();
  waitForNext();
}

/** The next hand is dealt by itself, so a busy or absent host does not hold up the table. */
function waitForNext() {
  if (inTour(poker.data)) poker.deadline(state.room?.nextHand ?? NEXT_HAND, deal);
}

/** Over when one player has all the chips, or only bots still have some. */
function checkTour() {
  const { data } = poker;
  const left = data.players.filter(p => p.chips > 0);
  if (inTour(data) && (left.length < 2 || left.every(p => p.isBot))) {
    data.ended = true;
    poker.clearTimers();
  }
}

function botMove(bot: Gambler) {
  const { data } = poker;
  const pot = total(data);
  const toCall = Math.min(data.high - bot.bet, bot.chips);
  const win = chance(bot.cards, data.board, alive().length - 1);
  const fair = 1 / alive().length;
  const isBold = Math.random();
  if (!bot.acted && (win > fair * 1.6 || (win > .8)) && isBold < .6 || (!bot.acted && !toCall && isBold < .08)) {
    const wish = data.high + Math.max(data.minRaise, Math.round(pot * (win > .75 ? .8 : .5) / state.room!.bet) * state.room!.bet);
    if (raise(bot, Math.min(wish, bot.bet + bot.chips))) return;
  }
  // Worth paying when the chance to win beats the price, with some caution about big bets
  const price = toCall / (pot + toCall);
  if (!toCall || win > price + (toCall > bot.chips / 3 ? .08 : 0)) call(bot);
  else fold(bot);
}

export const game = poker.module;
