/**
 * Cờ cá ngựa on 56 cells. A horse's place is its own progress:
 * -1 in the stable, 0 to 55 on the track (55 is the gate), 56 to 61 on steps 1 to 6 of its lane.
 */
export const GATE = 55;
export const TRACK = 56;

export const HORSES: [number, string][] = [[1, '1 ngựa, rất nhanh'], [2, '2 ngựa, ván nhanh'], [3, '3 ngựa'], [4, '4 ngựa, ván dài']];
export const DICE: [number, string][] = [[1, '1 hột'], [2, '2 hột']];

export interface Side { color: number; horses: number[] }
export interface Move { horse: number; to: number; kicks: { color: number; horse: number } | null }

const cellOf = (color: number, progress: number) => (color * 14 + progress) % TRACK;
const isOnTrack = (p: number) => p >= 0 && p <= GATE;

/** Brings a horse out and earns another roll: 1 or 6, and with two dice a pair or 1 and 6 together. */
export const isLucky = ([a, b]: number[]) => (b === undefined ? a === 1 || a === 6 : a === b || a + b === 7 && Math.abs(a - b) === 5);
export const diceText = (dice: number[]) => dice.join(' và ');

/** At most one move per horse. Two dice are walked as their sum; a horse that cannot do that takes the larger one, then the smaller. */
export function legalMoves(sides: Side[], color: number, dice: number[]): Move[] {
  if (dice.length === 1) return movesWith(sides, color, dice[0], isLucky(dice));
  const best = new Map<number, Move>();
  for (const steps of [dice[0] + dice[1], Math.max(...dice), Math.min(...dice)])
    for (const move of movesWith(sides, color, steps, isLucky(dice))) if (!best.has(move.horse)) best.set(move.horse, move);
  return [...best.values()].sort((a, b) => a.horse - b.horse);
}

function movesWith(sides: Side[], color: number, die: number, mayLeave: boolean): Move[] {
  const mine = sides.find(s => s.color === color)!;
  const holder = (progress: number) => {
    const cell = cellOf(color, progress);
    for (const side of sides) {
      const horse = side.horses.findIndex(p => isOnTrack(p) && cellOf(side.color, p) === cell);
      if (horse >= 0) return { color: side.color, horse };
    }
    return null;
  };
  const moves: Move[] = [];
  const seen = new Set<number>(); // horses in the stable are interchangeable
  mine.horses.forEach((from, horse) => {
    if (seen.has(from)) return;
    seen.add(from);
    let to: number;
    if (from === -1) {
      if (!mayLeave) return;
      to = 0;
    } else if (from < GATE) {
      to = from + die;
      if (to > GATE) return;
      for (let p = from + 1; p < to; p++) if (holder(p)) return; // no jumping over anyone
    } else if (from === GATE) {
      to = GATE + die;
      if (die > 6) return;
      for (let p = GATE + 1; p <= to; p++) if (mine.horses.includes(p)) return;
    } else {
      to = from + 1;
      if (to > GATE + 6 || die !== to - GATE || mine.horses.includes(to)) return;
    }
    const there = to <= GATE ? holder(to) : null;
    if (there?.color === color) return;
    moves.push({ horse, to, kicks: there });
  });
  return moves;
}

/** All horses on the innermost steps: 6, 5, 4, 3 with four of them. */
export const isHome = (horses: number[]) => horses.every(p => p > GATE + 6 - horses.length);
export const countHome = (horses: number[]) => horses.filter(p => p > GATE + 6 - horses.length).length;

export function pickMove(moves: Move[], horses: number[]): Move {
  const worth = (m: Move) =>
    (m.kicks ? 1000 : 0) + (m.to > GATE ? 500 + m.to : 0) + (m.to === GATE ? 300 : 0) + (horses[m.horse] === -1 ? 200 : 0) + m.to;
  return moves.reduce((best, m) => (worth(m) > worth(best) ? m : best));
}

/* Geometry: a 15 by 15 cross. One quarter is walked by hand, the others are it turned by 90 degrees. */
type Cell = [row: number, col: number];
const turn = ([r, c]: Cell, times: number): Cell => (times ? turn([c, 14 - r], times - 1) : [r, c]);
const QUARTER: Cell[] = [
  ...Array.from({ length: 7 }, (_, i): Cell => [6, i]),
  ...Array.from({ length: 6 }, (_, i): Cell => [5 - i, 6]),
  [0, 7]
];
export const YARDS: Cell[] = [[0, 0], [0, 9], [9, 9], [9, 0]];
export const TRACK_CELLS: Cell[] = Array.from({ length: TRACK }, (_, i) => turn(QUARTER[i % 14], Math.floor(i / 14)));
export const laneCells = (color: number): Cell[] => Array.from({ length: 6 }, (_, i) => turn([7, i + 1], color));

export function placeOf(color: number, horse: number, progress: number): Cell {
  if (progress < 0) return [YARDS[color][0] + 4, YARDS[color][1] + 1 + horse];
  if (progress > GATE) return laneCells(color)[progress - GATE - 1];
  return TRACK_CELLS[cellOf(color, progress)];
}
