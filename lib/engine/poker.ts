/** Texas hold'em. Cards are numbered as in binh: rank (n >> 2) + 2 with the ace 14, suit n & 3. */
import { rankOf, suitOf } from './binh';

export const HANDS = ['Mậu thầu', 'Đôi', 'Thú', 'Sám', 'Sảnh', 'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh'];
const BASE = 15 ** 5;
export const handName = (score: number) => HANDS[Math.floor(score / BASE)];

const pack = (kind: number, ranks: number[]) => [0, 1, 2, 3, 4].reduce((sum, i) => sum * 15 + (ranks[i] ?? 0), kind);

/** Highest card of a straight in a rank bitmask, or 0. The ace also counts as one. */
function straightIn(mask: number) {
  if (mask & (1 << 14)) mask |= 2;
  for (let top = 14; top >= 5; top--) if (((mask >> (top - 4)) & 31) === 31) return top;
  return 0;
}

/** The best five of up to seven cards, as one number: higher wins, equal ties. */
export function best(cards: number[]): number {
  const counts = Array<number>(15).fill(0);
  const suits = [0, 0, 0, 0];
  const masks = [0, 0, 0, 0];
  for (const c of cards) {
    counts[rankOf(c)]++;
    suits[suitOf(c)]++;
    masks[suitOf(c)] |= 1 << rankOf(c);
  }
  const flush = suits.findIndex(n => n >= 5);
  const straightFlush = flush >= 0 ? straightIn(masks[flush]) : 0;
  if (straightFlush) return pack(8, [straightFlush]);

  const high: number[] = [];
  const pairs: number[] = [];
  const threes: number[] = [];
  let four = 0;
  for (let r = 14; r >= 2; r--) {
    if (counts[r]) high.push(r);
    if (counts[r] === 4) four = r;
    else if (counts[r] === 3) threes.push(r);
    else if (counts[r] === 2) pairs.push(r);
  }
  const kickers = (n: number, ...used: number[]) => high.filter(r => !used.includes(r)).slice(0, n);
  if (four) return pack(7, [four, ...kickers(1, four)]);
  const under = Math.max(threes[1] ?? 0, pairs[0] ?? 0);
  if (threes.length && under) return pack(6, [threes[0], under]);
  if (flush >= 0) return pack(5, high.filter(r => masks[flush] & (1 << r)).slice(0, 5));
  const straight = straightIn(masks[0] | masks[1] | masks[2] | masks[3]);
  if (straight) return pack(4, [straight]);
  if (threes.length) return pack(3, [threes[0], ...kickers(2, threes[0])]);
  if (pairs.length > 1) return pack(2, [pairs[0], pairs[1], ...kickers(1, pairs[0], pairs[1])]);
  if (pairs.length) return pack(1, [pairs[0], ...kickers(3, pairs[0])]);
  return pack(0, high.slice(0, 5));
}

/** The five cards that make the best hand. */
export function bestFive(cards: number[]): number[] {
  const goal = best(cards);
  for (let a = 0; a < cards.length; a++) for (let b = a; b < cards.length; b++) {
    const five = cards.filter((_, i) => i !== a && i !== b);
    if (five.length === 5 && best(five) === goal) return five;
  }
  return cards.length === 5 ? cards : [];
}

/** Chip values. Every amount in a game is a multiple of the smallest. */
export const CHIPS = [5, 10, 50, 100, 500, 1000, 5000];
export const STACKS = [1000, 2000, 5000, 10000, 20000];

/**
 * An amount in as few chips as possible, smallest first: [value, count].
 * As it only depends on the amount, small chips won in a hand are changed up by themselves.
 */
export function change(amount: number): [number, number][] {
  const out: [number, number][] = [];
  CHIPS.forEach((value, i) => {
    const next = CHIPS[i + 1];
    const count = next ? (amount % next) / value : amount / value;
    if (count) out.push([value, count]);
    amount -= count * value;
  });
  return out;
}

export function shuffled(without: number[] = []) {
  const deck = Array.from({ length: 52 }, (_, i) => i).filter(c => !without.includes(c));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export interface Stake { put: number; /** Strength at showdown; null after folding or leaving. */ score: number | null }

/**
 * What each stake gets back. Every level of money is its own pot, won by the best hand that paid for it.
 * `unit` is the smallest chip. Odd ones go to the earliest winner in the list, so pass stakes in order from the dealer's left.
 */
export function divide(stakes: Stake[], unit = 1): number[] {
  const won = stakes.map(() => 0);
  let floor = 0;
  let carried = 0; // money only folded players paid goes with the next pot, or back down to the last one
  let last: number[] = [];
  const pay = (winners: number[], amount: number) => {
    const share = Math.floor(amount / winners.length / unit) * unit;
    winners.forEach((w, i) => { won[w] += share + (i * unit < amount - share * winners.length ? unit : 0); });
  };
  for (const level of [...new Set(stakes.map(s => s.put))].filter(n => n > 0).sort((a, b) => a - b)) {
    const pot = carried + stakes.filter(s => s.put >= level).length * (level - floor);
    floor = level;
    const able = stakes.map((_, i) => i).filter(i => stakes[i].put >= level && stakes[i].score !== null);
    if (!able.length) { carried = pot; continue; }
    const top = Math.max(...able.map(i => stakes[i].score!));
    last = able.filter(i => stakes[i].score === top);
    pay(last, pot);
    carried = 0;
  }
  if (carried && last.length) pay(last, carried);
  return won;
}

/** How often these two cards win against `rivals` random hands. Only looks at what this player can see. */
export function chance(cards: number[], board: number[], rivals: number, rounds = 160) {
  let wins = 0;
  for (let n = 0; n < rounds; n++) {
    const deck = shuffled([...cards, ...board]);
    const full = [...board, ...deck.splice(0, 5 - board.length)];
    const mine = best([...cards, ...full]);
    let share = 1;
    for (let r = 0; r < rivals; r++) {
      const theirs = best([...deck.splice(0, 2), ...full]);
      if (theirs > mine) { share = 0; break; }
      if (theirs === mine) share /= 2;
    }
    wins += share;
  }
  return wins / rounds;
}
