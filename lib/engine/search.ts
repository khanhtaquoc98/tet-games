/** Shared by cờ vua and cờ tướng. Upper case letters are side 0, lower case side 1, '.' is empty. */
export type Side = 0 | 1;
export type Cells = string[];
export interface Step { from: number; to: number; promo?: string }

export const other = (side: Side): Side => (side ? 0 : 1);
export const sideOf = (piece: string): Side | -1 => (piece === '.' ? -1 : piece < 'a' ? 0 : 1);

/** Small numbers instead of whole boards: every device gets the list with each snapshot. */
export function hash(text: string) {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x5bd1e995);
  }
  return ((a >>> 0) & 0xfffff) * 0x100000000 + (b >>> 0);
}

export interface Rules {
  /** Moves without looking at check. */
  gen(cells: Cells, side: Side): Step[];
  apply(cells: Cells, step: Step): Cells;
  worth(piece: string, at: number): number;
}

const KING = 100000;

function evaluate(rules: Rules, cells: Cells, side: Side) {
  let sum = 0;
  for (let i = 0; i < cells.length; i++) {
    const s = sideOf(cells[i]);
    if (s !== -1) sum += s === side ? rules.worth(cells[i], i) : -rules.worth(cells[i], i);
  }
  return sum;
}

function negamax(rules: Rules, cells: Cells, side: Side, depth: number, alpha: number, beta: number): number {
  const still = evaluate(rules, cells, side);
  // Below zero only captures are followed, so a trade is not judged halfway
  if (depth <= 0) {
    if (still >= beta || depth <= -3) return still;
    alpha = Math.max(alpha, still);
  }
  let steps = rules.gen(cells, side);
  if (depth <= 0) steps = steps.filter(s => cells[s.to] !== '.');
  const gain = (s: Step) => (cells[s.to] === '.' ? 0 : 10 * rules.worth(cells[s.to], s.to) - rules.worth(cells[s.from], s.from) / 100);
  steps.sort((a, b) => gain(b) - gain(a));
  let best = depth <= 0 ? still : -KING * 2;
  for (const step of steps) {
    if (cells[step.to].toUpperCase() === 'K') return KING + depth;
    const score = -negamax(rules, rules.apply(cells, step), other(side), depth - 1, -beta, -alpha);
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

/** `steps` are the legal moves. A little chance keeps two matches from being the same. */
export function think(rules: Rules, cells: Cells, side: Side, steps: Step[], depth = 3): Step {
  let best = steps[0], top = -Infinity;
  for (const step of steps) {
    const score = -negamax(rules, rules.apply(cells, step), other(side), depth - 1, -KING * 2, -(top - 12)) + Math.random() * 10;
    if (score > top) { top = score; best = step; }
  }
  return best;
}
