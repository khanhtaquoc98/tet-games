import type { GameType } from '../types';

/** `pair`: two against two seats. `four`: tables of up to four. `all`: everyone at one table while it has room. */
export type Shape = 'pair' | 'four' | 'all';

const SHAPES: Record<GameType, [Shape, number]> = {
  loto: ['all', 16], poker: ['all', 8], baucua: ['all', 12], catte: ['all', 6],
  tienlen: ['four', 4], binh: ['four', 4], cangua: ['four', 4],
  oanquan: ['pair', 2], caro: ['pair', 2], cotuong: ['pair', 2], covua: ['pair', 2]
};
export const shapeOf = (type: GameType) => SHAPES[type][0];
/** Chips or points carry on from round to round, so there is one ranking after the last one. */
export const isRankedOnce = (type: GameType) => type === 'poker' || type === 'baucua';

export interface TourGame {
  type: GameType;
  rounds: number;
  /** Seconds per turn, or between two lô tô numbers. */
  time: number;
  /** `pair`: win, draw, lose. Otherwise first, second, third, last (or everyone else). */
  points: number[];
  /** `all` only: one point for each person beaten, instead of `points`. */
  byCount: boolean;
  mode?: string;
  stack?: number;
  horses?: number;
  dice?: number;
}

const ROUNDS: Partial<Record<GameType, number>> = { poker: 3, tienlen: 2, catte: 3, baucua: 5 };
const TIMES: Record<GameType, number[]> = {
  loto: [6, 3, 4, 10], tienlen: [20, 15, 30, 45], binh: [60, 45, 90, 120], catte: [20, 15, 30, 45], poker: [30, 15, 60], baucua: [20, 15, 30, 60],
  cangua: [15, 20, 30], oanquan: [30, 60, 120], caro: [30, 60, 120], cotuong: [60, 120, 300], covua: [60, 120, 300]
};
export const timesOf = (type: GameType) => [...TIMES[type]].sort((a, b) => a - b);

export const newGame = (type: GameType, mode?: string): TourGame => ({
  type, mode,
  rounds: ROUNDS[type] ?? 1,
  time: TIMES[type][0],
  points: shapeOf(type) === 'pair' ? [1, 0, 0] : [3, 2, 1, 0],
  byCount: shapeOf(type) === 'all',
  ...(type === 'poker' && { stack: 1000 })
});

export function shuffle<T>(list: T[], random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Seats everyone at random. When one person is left over they win without playing; `had` avoids the same one twice. */
export function drawTables(ids: string[], type: GameType, had: string[] = [], random = Math.random) {
  const [shape, size] = SHAPES[type];
  const people = shuffle(ids, random);
  if (shape === 'all') {
    // Too many for one table: as even as possible
    const count = Math.max(1, Math.ceil(people.length / size));
    const tables: string[][] = Array.from({ length: count }, () => []);
    people.forEach((id, i) => tables[i % count].push(id));
    return { tables, lucky: null };
  }
  let lucky: string | null = null;
  if (people.length % size === 1) {
    const times = (id: string) => had.filter(h => h === id).length;
    const least = Math.min(...people.map(times));
    lucky = people.find(id => times(id) === least)!;
    people.splice(people.indexOf(lucky), 1);
  }
  const tables: string[][] = [];
  while (people.length) tables.push(people.splice(0, size));
  return { tables, lucky };
}

/** `places`: best first, people on the same place together. Anyone of the table who is missing comes last. */
export function scoreTable(game: TourGame, ids: string[], places: string[][]): Record<string, number> {
  const listed = places.filter(group => group.length);
  const missing = ids.filter(id => !listed.flat().includes(id));
  const groups = missing.length ? [...listed, missing] : listed;
  const points: Record<string, number> = {};
  let ahead = 0;
  groups.forEach(group => {
    const behind = ids.length - ahead - group.length;
    for (const id of group) {
      if (!ids.includes(id)) continue;
      const isLast = behind <= 0 && ahead > 0;
      if (shapeOf(game.type) === 'pair') points[id] = group.length > 1 ? game.points[1] : game.points[ahead ? 2 : 0];
      // Lô tô only knows who was first
      else if (game.type === 'loto') points[id] = ahead ? (game.byCount ? 0 : game.points[3]) : game.byCount ? ids.length - 1 : game.points[0];
      else if (game.byCount) points[id] = Math.max(0, behind);
      else points[id] = isLast && shapeOf(game.type) === 'four' ? game.points[3] : game.points[Math.min(ahead, 3)];
    }
    ahead += group.length;
  });
  return points;
}

/** What the person who was left over gets for the whole game. */
export const luckyPoints = (game: TourGame) => game.points[0] * game.rounds;

export interface Ranked { id: string; score: number }
/** 1, 2, 2, 4: the same score shares a place. */
export function ranking<T extends Ranked>(people: T[]): (T & { rank: number })[] {
  const sorted = [...people].sort((a, b) => b.score - a.score);
  return sorted.map(p => ({ ...p, rank: 1 + sorted.findIndex(o => o.score === p.score) }));
}

/** Groups people by a value, highest first. */
export function groupBy<T extends { id: string }>(people: T[], value: (p: T) => number): string[][] {
  const values = [...new Set(people.map(value))].sort((a, b) => b - a);
  return values.map(v => people.filter(p => value(p) === v).map(p => p.id));
}

export function pointsText(game: TourGame) {
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const [a, b, c, d] = game.points;
  if (shapeOf(game.type) === 'pair') return `thắng ${sign(a)}, hòa ${sign(b)}, thua ${sign(c)}`;
  if (game.type === 'loto') return game.byCount ? 'người kinh được số người trừ 1' : `người kinh ${sign(a)}, còn lại ${sign(d)}`;
  if (game.byCount) return 'thắng mỗi người được +1, cao nhất là số người trừ 1';
  return `nhất ${sign(a)}, nhì ${sign(b)}, ba ${sign(c)}, ${shapeOf(game.type) === 'four' ? 'bét' : 'còn lại'} ${sign(d)}`;
}
