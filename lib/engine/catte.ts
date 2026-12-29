/** Cát-tê, southern style. Cards are numbered as in binh: rank (n >> 2) + 2 with the ace 14, suit n & 3. */
import { rankOf, suitOf } from './binh';

export interface Play { id: string; card: number; down: boolean }

/** Tricks that earn a "tùng". Whoever has none after them is out. */
export const TUNG = 4;
export const LAST = 6;

export const beats = (card: number, high: number) => suitOf(card) === suitOf(high) && rankOf(card) > rankOf(high);

/** The play that holds the trick so far: the first card, or the highest one on top of it. */
export function holder(plays: Play[]): Play | null {
  let top: Play | null = null;
  for (const p of plays) if (!p.down && (!top || beats(p.card, top.card))) top = p;
  return top;
}

export const sortHand = (cards: number[]) => {
  const order = [0, 2, 1, 3]; // black and red in turn
  return [...cards].sort((a, b) => order[suitOf(a)] - order[suitOf(b)] || rankOf(a) - rankOf(b));
};

/** Tới trắng. The higher `score` wins when two people have one. */
export function whiteWin(cards: number[]): { name: string; score: number } | null {
  const ranks = cards.map(rankOf).sort((a, b) => b - a);
  const four = ranks.find(r => ranks.filter(x => x === r).length === 4);
  if (four) return { name: 'tứ quý', score: 2e7 + four };
  if (cards.every(c => suitOf(c) === suitOf(cards[0]))) return { name: '6 lá đồng chất', score: 1e7 + ranks.reduce((sum, r) => sum * 13 + r - 2, 0) };
  if (ranks[0] <= 6) return { name: '6 lá nhỏ, không lá nào quá 6', score: 100 - ranks.reduce((a, b) => a + b, 0) };
  return null;
}

/** What a bot plays, and what is played for someone whose time is up. */
export function choose(cards: number[], plays: Play[], trick: number, won: number, after: number): { card: number; down: boolean } {
  const low = [...cards].sort((a, b) => rankOf(a) - rankOf(b));
  const high = holder(plays)?.card;
  const best = low[low.length - 1];
  if (high === undefined) return { card: won && trick < TUNG ? low[0] : best, down: false };
  const over = low.filter(c => beats(c, high));
  if (over.length) {
    // Nobody left to answer: the smallest that wins will do
    const card = after ? over[over.length - 1] : over[0];
    // With a tùng already, the two strongest are worth more in the last two tricks
    const saves = won > 0 && trick < TUNG && low.indexOf(card) >= low.length - 2;
    if (!saves) return { card, down: false };
  }
  return { card: low[0], down: true };
}
