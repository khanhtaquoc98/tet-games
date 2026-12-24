'use client';

import { sound } from '../engine/audio.js';
import { arrange, duel, instantWin, isFoul, rankOf, ROWS, shuffledDeck } from '../engine/binh';
import { groupBy } from '../engine/tour';
import { commit, state } from '../store';
import type { MatchResult, Player } from '../types';
import { Board, type BoardData } from './board';

export interface Arranger extends Player {
  /** Front 3, middle 5, back 5. Empty before the first deal. */
  cards: number[];
  done: boolean;
  /** Tới trắng, so there is nothing to arrange. */
  instant: string | null;
  foul: boolean;
  /** Points per row against everyone, known once the cards are shown. */
  rows: number[];
  net: number;
}
interface Data extends BoardData<Arranger> {
  phase: 'idle' | 'arrange' | 'show';
  deal: number;
  /** Rows already turned over. */
  shown: number;
}

const blank = { cards: [], done: false, instant: null, foul: false, rows: [0, 0, 0], net: 0 };

/** My cards while I move them around; the host sees them when I am done. */
export const hand = { cards: [] as number[], picked: null as number | null };
let handDeal = 0;

export const binh: Board<Arranger, Data> = new Board<Arranger, Data>({
  create: () => {
    hand.cards = [];
    hand.picked = null;
    handDeal = 0;
    return { status: 'waiting', players: [], endsAt: 0, results: null, phase: 'idle', deal: 0, shown: 0 };
  },
  seat: player => ({ ...player, ...blank }),
  isOpen: data => data.status !== 'playing',
  act(player, action) {
    const { data } = binh;
    if (action.t === 'start') {
      if (state.room?.hostId === player.id) deal();
      return;
    }
    if (data.phase !== 'arrange' || player.instant) return;
    if (action.t === 'edit') player.done = false;
    else if (action.t === 'done') {
      const cards = action.cards as number[];
      const same = Array.isArray(cards) && [...cards].sort().join() === [...player.cards].sort().join();
      if (!same) return;
      player.cards = cards;
      player.done = true;
      if (data.players.every(p => p.done)) return show();
    } else return;
    binh.push();
  },
  left(player) {
    const { data } = binh;
    if (data.status !== 'playing') return;
    if (data.players.length < 2) {
      binh.clearTimers();
      Object.assign(data, { status: 'waiting', phase: 'idle' });
    } else if (data.phase === 'arrange' && data.players.every(p => p.done)) show();
    else if (data.phase === 'show') score(); // the points of someone who left do not count
    void player;
  },
  resume() {
    const { data } = binh;
    if (data.phase === 'arrange') countdown();
    else if (data.phase === 'show' && data.status === 'playing') binh.later(1500, turnOver);
  },
  tour: { start: deal, outcome: () => ({ places: groupBy(binh.data.players, p => p.net) }) },
  changed(before, after) {
    if (after.phase === 'arrange' && after.deal !== handDeal) {
      handDeal = after.deal;
      hand.picked = null;
      hand.cards = [...(binh.me()?.cards ?? [])];
      sound.playShuffle();
    }
    if (before && after.phase === 'show' && after.shown > before.shown) sound.playCard();
  }
});

function deal() {
  const { data } = binh;
  if (data.status === 'playing' || data.players.length < 2) return;
  binh.clearTimers();
  const deck = shuffledDeck();
  data.players.forEach(p => {
    const cards = deck.splice(0, 13).sort((a, b) => rankOf(a) - rankOf(b) || a - b);
    const instant = instantWin(cards)?.name ?? null;
    Object.assign(p, blank, { cards: instant || p.isBot ? arrange(cards) : cards, instant, done: !!instant || p.isBot, rows: [0, 0, 0] });
  });
  Object.assign(data, { status: 'playing', phase: 'arrange', deal: data.deal + 1, shown: 0, results: null });
  countdown();
  if (data.players.every(p => p.done)) return show();
  binh.push();
}

function countdown() {
  // Each device hands in its own layout when the time is up; a second of grace lets it arrive
  binh.deadline(state.room?.turnTime ?? 90, () => {
    binh.data.players.filter(p => !p.done).forEach(p => {
      p.cards = arrange(p.cards);
      p.done = true;
    });
    show();
  }, 1200);
}

function score() {
  const { players } = binh.data;
  players.forEach(p => {
    p.foul = !p.instant && isFoul(p.cards);
    p.rows = [0, 0, 0];
    p.net = 0;
    for (const other of players) {
      if (other === p) continue;
      const result = duel(p.cards, other.cards);
      result.rows.forEach((points, i) => { p.rows[i] += points; });
      p.net += result.total;
    }
  });
}

function show() {
  binh.clearTimers();
  score();
  Object.assign(binh.data, { phase: 'show', shown: 0 });
  binh.later(1200, turnOver);
  binh.push();
}

function turnOver() {
  const { data } = binh;
  if (data.shown < 3) {
    data.shown++;
    binh.later(data.shown < 3 ? 2400 : 3200, turnOver);
  } else finish();
  binh.push();
}

function finish() {
  const { data } = binh;
  const bet = state.room!.bet;
  binh.clearTimers();
  data.players.forEach(p => { p.roomScore += p.net * bet; });
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  data.results = [...data.players].sort((a, b) => b.net - a.net).map((p): MatchResult => {
    const swept = data.players.filter(o => o !== p && duel(p.cards, o.cards).sweep && duel(p.cards, o.cards).total > 0);
    return {
      id: p.id,
      name: p.name,
      rankName: p.instant ? 'Tới trắng' : p.foul ? 'Binh lủng' : 'Ba chi',
      metricText: p.instant ?? ROWS.map((row, i) => `${row.toLowerCase()} ${sign(p.rows[i])}`).join(', '),
      deltaCoins: p.net * bet,
      totalRoomScore: p.roomScore,
      details: swept.length ? [`Bắt sập ${swept.map(o => o.name).join(', ')}, nhân đôi`] : []
    };
  });
  data.status = 'finished';
}

/* --------------------------------------------------------------------- my hand */

const canEdit = () => binh.data.phase === 'arrange' && !!binh.me() && !binh.me()!.done;

/** Tap one card, then another: they change places. */
export function tapCard(at: number) {
  if (!canEdit()) return;
  if (hand.picked === null) hand.picked = at;
  else {
    const { cards, picked } = hand;
    [cards[at], cards[picked]] = [cards[picked], cards[at]];
    hand.cards = [...cards];
    hand.picked = null;
  }
  sound.dealCard();
  commit();
}

export function swapBackRows() {
  if (!canEdit()) return;
  hand.cards = [...hand.cards.slice(0, 3), ...hand.cards.slice(8), ...hand.cards.slice(3, 8)];
  hand.picked = null;
  commit();
}

export function suggestLayout() {
  if (!canEdit()) return;
  hand.cards = arrange(hand.cards);
  hand.picked = null;
  sound.dealCard();
  commit();
}

export function handIn() {
  if (!canEdit()) return;
  hand.picked = null;
  binh.act({ t: 'done', cards: hand.cards });
  sound.playClick();
  commit();
}

export const game = binh.module;
