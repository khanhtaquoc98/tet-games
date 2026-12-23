import { other, type Side } from './search';

/** Pits run in a circle: 0-4 side 0, 5 a quan, 6-10 side 1, 11 the other quan. */
export interface Court {
  pits: number[];
  /** Is the big stone still in pit 5 / pit 11. Worth ten. */
  big: [boolean, boolean];
  won: [number, number];
}
export interface Sowing { pit: number; dir: 1 | -1 }
export interface QuanBoard extends Court {
  /** A quan with fewer than five small stones may not be taken. */
  young: boolean;
  turns: number;
  last: (Sowing & { side: Side; before: Court }) | null;
}
export interface Frame extends Court { at: number; kind: 'pick' | 'drop' | 'take' | 'young' | 'refill' | 'end' }

export const QUAN = 10;
/** Small stones a quan needs before it may be taken, in rooms with that rule. */
export const GROWN = 5;
export const isQuan = (pit: number) => pit === 5 || pit === 11;
const bigOf = (pit: number) => (pit === 5 ? 0 : 1);
export const pitsOf = (side: Side) => Array.from({ length: 5 }, (_, i) => side * 6 + i);
const step = (pit: number, dir: number) => (pit + dir + 12) % 12;
const total = (c: Court, pit: number) => c.pits[pit] + (isQuan(pit) && c.big[bigOf(pit)] ? QUAN : 0);

export const newQuan = (young: boolean): QuanBoard =>
  ({ pits: [5, 5, 5, 5, 5, 0, 5, 5, 5, 5, 5, 0], big: [true, true], won: [0, 0], young, turns: 0, last: null });

/** Two careful players can circle forever: then each side keeps what lies on it. */
const LONGEST = 120;

/** Every moment of one turn, so all devices can show the same hand going round. */
export function frames(start: Court, side: Side, { pit, dir }: Sowing, young: boolean, turns = 0): Frame[] {
  const c: Court = structuredClone({ pits: start.pits, big: start.big, won: start.won });
  const out: Frame[] = [];
  const show = (at: number, kind: Frame['kind']) => out.push({ ...structuredClone(c), at, kind });

  let at = pit;
  for (;;) {
    let hand = c.pits[at];
    c.pits[at] = 0;
    show(at, 'pick');
    while (hand-- > 0) {
      at = step(at, dir);
      c.pits[at]++;
      show(at, 'drop');
    }
    at = step(at, dir);
    if (isQuan(at) || total(c, at) === 0) break;
  }
  // `at` is the pit after the last stone: empty means the one behind it can be taken, and again after that
  while (total(c, at) === 0) {
    const prey = step(at, dir);
    const isYoung = young && isQuan(prey) && c.big[bigOf(prey)] && c.pits[prey] < GROWN;
    if (isYoung) show(prey, 'young');
    if (total(c, prey) === 0 || isYoung) break;
    c.won[side] += total(c, prey);
    c.pits[prey] = 0;
    if (isQuan(prey)) c.big[bigOf(prey)] = false;
    show(prey, 'take');
    at = step(prey, dir);
  }

  const done = (total(c, 5) === 0 && total(c, 11) === 0) || turns + 1 >= LONGEST;
  const next = other(side);
  if (done) {
    // Hết quan, tàn dân, thu quân, kéo về
    for (const s of [0, 1] as Side[]) for (const p of [...pitsOf(s), s ? 11 : 5]) {
      c.won[s] += total(c, p);
      c.pits[p] = 0;
      if (isQuan(p)) c.big[bigOf(p)] = false;
    }
    show(-1, 'end');
  } else if (pitsOf(next).every(p => c.pits[p] === 0)) {
    c.won[next] -= 5;
    for (const p of pitsOf(next)) c.pits[p] = 1;
    show(-1, 'refill');
  }
  return out;
}

export function playQuan(board: QuanBoard, side: Side, move: Sowing): QuanBoard | null {
  if (!pitsOf(side).includes(move.pit) || !board.pits[move.pit] || Math.abs(move.dir) !== 1) return null;
  const { pits, big, won } = frames(board, side, move, board.young, board.turns).at(-1)!;
  return { pits, big, won, young: board.young, turns: board.turns + 1, last: { ...move, side, before: { pits: board.pits, big: board.big, won: board.won } } };
}

export function quanOver(board: QuanBoard): { winner: Side | null; how: string } | null {
  if (board.pits.some(n => n) || board.big.some(Boolean)) return null;
  const [a, b] = board.won;
  return { winner: a === b ? null : a > b ? 0 : 1, how: `${Math.max(a, b)} trên ${Math.min(a, b)} dân` };
}

const movesOf = (c: Court, side: Side): Sowing[] => pitsOf(side).filter(p => c.pits[p]).flatMap(pit => [{ pit, dir: 1 as const }, { pit, dir: -1 as const }]);

function look(board: QuanBoard, side: Side, depth: number): number {
  if (!depth || quanOver(board)) return board.won[side] - board.won[other(side)];
  return Math.max(...movesOf(board, side).map(m => -look(playQuan(board, side, m)!, other(side), depth - 1)));
}

export function thinkQuan(board: QuanBoard, side: Side): Sowing {
  let best = movesOf(board, side)[0], top = -Infinity;
  for (const move of movesOf(board, side)) {
    const score = -look(playQuan(board, side, move)!, other(side), 2) + Math.random();
    if (score > top) { top = score; best = move; }
  }
  return best;
}
