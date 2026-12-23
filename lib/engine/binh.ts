/**
 * Binh (mậu binh, xập xám), southern style. A card is 0 to 51: rank (n >> 2) + 2 with the ace 14,
 * suit n & 3 (spade, club, diamond, heart). A layout is 13 cards: front 3, middle 5, back 5.
 */
export const rankOf = (n: number) => (n >> 2) + 2;
export const suitOf = (n: number) => n & 3;

const SUITS = ['bích', 'chuồn', 'rô', 'cơ'];
const RANKS: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const cardName = (n: number) => `${RANKS[rankOf(n)] ?? rankOf(n)} ${SUITS[suitOf(n)]}`;
/** File in public/cards: hearts, diamonds, clubs, spades, each from the ace to the king. */
export const imageOf = (n: number) => (3 - suitOf(n)) * 13 + (rankOf(n) === 14 ? 0 : rankOf(n) - 1);

export const HANDS = ['Mậu thầu', 'Đôi', 'Thú', 'Sám', 'Sảnh', 'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh'];
export const ROWS = ['Chi đầu', 'Chi giữa', 'Chi cuối'];
export const splitRows = (cards: number[]) => [cards.slice(0, 3), cards.slice(3, 8), cards.slice(8)];

const BASE = 15 ** 5;
export const kindOf = (score: number) => Math.floor(score / BASE);

/** One number per hand; the higher one wins, equal ones tie. */
export function evaluate(cards: number[]): number {
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(rankOf(c), (counts.get(rankOf(c)) ?? 0) + 1);
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  let ranks = groups.map(g => g[0]);
  const [first, second] = groups.map(g => g[1]);
  let kind = 0;
  if (first === 4) kind = 7;
  else if (first === 3) kind = second === 2 ? 6 : 3;
  else if (first === 2) kind = second === 2 ? 2 : 1;
  else if (cards.length === 5) {
    const isFlush = cards.every(c => suitOf(c) === suitOf(cards[0]));
    const isWheel = ranks[0] === 14 && ranks[1] === 5; // A 2 3 4 5 is the lowest straight
    const isStraight = isWheel || ranks[0] - ranks[4] === 4;
    if (isWheel) ranks = [5, 4, 3, 2, 1];
    kind = isStraight ? (isFlush ? 8 : 4) : isFlush ? 5 : 0;
  }
  let score = kind;
  for (let i = 0; i < 5; i++) score = score * 15 + (ranks[i] ?? 0);
  return score;
}

/** Binh lủng: a row that is stronger than the row behind it. */
export function isFoul(cards: number[]) {
  const [front, middle, back] = splitRows(cards).map(evaluate);
  return front > middle || middle > back;
}

/* --------------------------------------------------------------- instant win */

const RUNS = (length: number) => Array.from({ length: 15 - length }, (_, i) =>
  Array.from({ length }, (_, k) => (i + 1 + k === 1 ? 14 : i + 1 + k)));

function isThreeStraights(counts: number[]) {
  const use = (run: number[], by: number) => run.forEach(r => { counts[r] -= by; });
  const fits = (run: number[]) => run.every(r => counts[r] > 0);
  for (const front of RUNS(3)) {
    if (!fits(front)) continue;
    use(front, 1);
    for (const middle of RUNS(5)) {
      if (!fits(middle)) continue;
      use(middle, 1);
      const found = RUNS(5).some(fits); // exactly five cards are left
      use(middle, -1);
      if (found) { use(front, -1); return true; }
    }
    use(front, -1);
  }
  return false;
}

/** Tới trắng: thirteen cards that win before they are arranged. */
export function instantWin(cards: number[]): { name: string; points: number } | null {
  const counts = Array<number>(15).fill(0);
  const suits = [0, 0, 0, 0];
  for (const c of cards) { counts[rankOf(c)]++; suits[suitOf(c)]++; }
  const used = counts.filter(Boolean);
  if (used.length === 13) {
    return suits.includes(13) ? { name: 'Sảnh rồng đồng chất', points: 26 } : { name: 'Sảnh rồng', points: 13 };
  }
  if (suits[0] + suits[1] === 13 || suits[2] + suits[3] === 13) return { name: 'Đồng màu', points: 10 };
  const odd = used.filter(n => n % 2);
  if (odd.length === 1) return odd[0] === 3 ? { name: 'Năm đôi một sám', points: 8 } : { name: 'Sáu đôi', points: 6 };
  if (['3,5,5', '10,3', '5,8'].includes(suits.filter(Boolean).sort((a, b) => a - b).join()) || suits.includes(10) && suits.includes(3)) {
    return { name: 'Ba thùng', points: 6 };
  }
  return isThreeStraights(counts) ? { name: 'Ba sảnh', points: 6 } : null;
}

/* -------------------------------------------------------------------- scoring */

/** What the winner of a row collects. */
function rowPoints(row: number, score: number) {
  const kind = kindOf(score);
  if (row === 0) return kind === 3 ? 3 : 1;
  if (row === 1) return kind === 8 ? 10 : kind === 7 ? 8 : kind === 6 ? 2 : 1;
  return kind === 8 ? 5 : kind === 7 ? 4 : 1;
}

export interface Duel { rows: number[]; total: number; sweep: boolean }

/** From the point of view of `a`. */
export function duel(a: number[], b: number[]): Duel {
  const none: Duel = { rows: [0, 0, 0], total: 0, sweep: false };
  const instantA = instantWin(a)?.points ?? 0;
  const instantB = instantWin(b)?.points ?? 0;
  if (instantA || instantB) return { ...none, total: instantA > instantB ? instantA : instantA < instantB ? -instantB : 0 };
  const foulA = isFoul(a);
  const foulB = isFoul(b);
  if (foulA && foulB) return none;
  const rowsA = splitRows(a).map(evaluate);
  const rowsB = splitRows(b).map(evaluate);
  const rows = rowsA.map((score, i) =>
    foulA ? -rowPoints(i, rowsB[i])
    : foulB || score > rowsB[i] ? rowPoints(i, score)
    : score < rowsB[i] ? -rowPoints(i, rowsB[i]) : 0);
  const sweep = rows.every(p => p > 0) || rows.every(p => p < 0);
  return { rows, total: (rows[0] + rows[1] + rows[2]) * (sweep ? 2 : 1), sweep };
}

/* ----------------------------------------------------------------- arranging */

/** Roughly how often a row wins, by kind of hand: [from the weakest, to the strongest] of that kind. */
const CHANCE = [
  [[0, .45], [.5, .96], [1, 1], [.97, 1]],
  [[0, .08], [.1, .38], [.4, .64], [.65, .77], [.78, .87], [.88, .95], [.96, .99], [1, 1], [1, 1]],
  [[0, .01], [.01, .06], [.07, .25], [.26, .36], [.37, .55], [.56, .76], [.77, .93], [.95, .99], [1, 1]]
];

function worth(row: number, score: number) {
  const kind = kindOf(score);
  const [low, high] = CHANCE[row][kind];
  const strength = ((score % BASE) / BASE - 2 / 15) / (13 / 15);
  return (low + (high - low) * Math.min(1, Math.max(0, strength))) * rowPoints(row, score);
}

function combinations(n: number, k: number): number[][] {
  const out: number[][] = [];
  const pick = (from: number, chosen: number[]) => {
    if (chosen.length === k) { out.push(chosen); return; }
    for (let i = from; i <= n - (k - chosen.length); i++) pick(i + 1, [...chosen, i]);
  };
  pick(0, []);
  return out;
}
const maskOf = (indexes: number[]) => indexes.reduce((m, i) => m | (1 << i), 0);
let FIVES: { mask: number; at: number[] }[] | null = null;

/** The best legal layout: every split of the thirteen cards is looked at. */
export function arrange(cards: number[]): number[] {
  FIVES ??= combinations(13, 5).map(at => ({ mask: maskOf(at), at }));
  const fives = FIVES.map(({ mask, at }) => ({ mask, at, score: evaluate(at.map(i => cards[i])) }));
  const fronts = new Map<number, number>();
  const all = (1 << 13) - 1;
  let best = -1;
  let layout = { front: 0, middle: fives[0], back: fives[0] };
  for (const back of fives) {
    const backWorth = worth(2, back.score);
    for (const middle of fives) {
      if (middle.mask & back.mask || middle.score > back.score) continue;
      const front = all ^ back.mask ^ middle.mask;
      let score = fronts.get(front);
      if (score === undefined) fronts.set(front, (score = evaluate(cards.filter((_, i) => front & (1 << i)))));
      if (score > middle.score) continue;
      const value = backWorth + worth(1, middle.score) + worth(0, score);
      if (value > best) { best = value; layout = { front, middle, back }; }
    }
  }
  const order = (row: number[]) => {
    const count = (c: number) => row.filter(o => rankOf(o) === rankOf(c)).length;
    return row.sort((a, b) => count(b) - count(a) || b - a);
  };
  return [
    ...order(cards.filter((_, i) => layout.front & (1 << i))),
    ...order(layout.middle.at.map(i => cards[i])),
    ...order(layout.back.at.map(i => cards[i]))
  ];
}

export function shuffledDeck() {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
