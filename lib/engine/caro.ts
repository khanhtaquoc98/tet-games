import { other, type Side } from './search';

export const SIZE = 15;
/** 'X' is side 0. */
export interface CaroBoard {
  cells: string;
  last: number;
  line: number[];
  /** Five with an enemy on both ends does not win. */
  strict: boolean;
}

const MARK = 'XO';
const WAYS = [[0, 1], [1, 0], [1, 1], [1, -1]];
const cellAt = (cells: string, r: number, c: number) => (r < 0 || c < 0 || r >= SIZE || c >= SIZE ? '#' : cells[r * SIZE + c]);

export const newCaro = (strict: boolean): CaroBoard => ({ cells: '.'.repeat(SIZE * SIZE), last: -1, line: [], strict });

function winLine(cells: string, at: number, strict: boolean): number[] {
  const mark = cells[at];
  const row = Math.floor(at / SIZE), col = at % SIZE;
  for (const [dr, dc] of WAYS) {
    let a = 0, b = 0;
    while (cellAt(cells, row - (a + 1) * dr, col - (a + 1) * dc) === mark) a++;
    while (cellAt(cells, row + (b + 1) * dr, col + (b + 1) * dc) === mark) b++;
    if (a + b + 1 < 5) continue;
    const enemy = mark === 'X' ? 'O' : 'X';
    const closed = cellAt(cells, row - (a + 1) * dr, col - (a + 1) * dc) === enemy && cellAt(cells, row + (b + 1) * dr, col + (b + 1) * dc) === enemy;
    if (strict && closed) continue;
    return Array.from({ length: a + b + 1 }, (_, i) => at + (i - a) * (dr * SIZE + dc));
  }
  return [];
}

export function playCaro(board: CaroBoard, side: Side, at: number): CaroBoard | null {
  if (!Number.isInteger(at) || board.cells[at] !== '.' || board.line.length) return null;
  const cells = board.cells.slice(0, at) + MARK[side] + board.cells.slice(at + 1);
  return { ...board, cells, last: at, line: winLine(cells, at, board.strict) };
}

export function caroOver(board: CaroBoard): { winner: Side | null; how: string } | null {
  if (board.line.length) return { winner: board.cells[board.last] === 'X' ? 0 : 1, how: `${board.line.length} quân liền nhau` };
  return board.cells.includes('.') ? null : { winner: null, how: 'Kín bàn' };
}

/** How good a line gets when `mark` plays here: stones in a row, one gap allowed, and how many ends are open. */
function shape(cells: string, row: number, col: number, dr: number, dc: number, mark: string) {
  let count = 1, open = 0, gaps = 0;
  for (const s of [-1, 1]) {
    let gap = false;
    for (let i = 1; i < 6; i++) {
      const there = cellAt(cells, row + s * i * dr, col + s * i * dc);
      if (there === mark) { count++; if (gap) gaps++; continue; }
      if (there === '.') {
        if (!gap && gaps === 0 && cellAt(cells, row + s * (i + 1) * dr, col + s * (i + 1) * dc) === mark) { gap = true; continue; }
        open++;
      }
      break;
    }
  }
  const solid = gaps === 0;
  if (count >= 5) return solid ? 100000 : 9000;
  if (open === 0) return 0;
  if (count === 4) return open === 2 && solid ? 12000 : 2600;
  if (count === 3) return open === 2 ? (solid ? 1300 : 1000) : 160;
  if (count === 2) return open === 2 ? 110 : 20;
  return open === 2 ? 8 : 2;
}

export function thinkCaro(board: CaroBoard, side: Side): number {
  const { cells, strict } = board;
  if (!/[XO]/.test(cells)) return (SIZE * SIZE - 1) / 2;
  let best = -1, top = -1;
  for (let at = 0; at < cells.length; at++) {
    if (cells[at] !== '.') continue;
    const row = Math.floor(at / SIZE), col = at % SIZE;
    let near = false;
    for (let r = -2; r <= 2 && !near; r++) for (let c = -2; c <= 2; c++) if ('XO'.includes(cellAt(cells, row + r, col + c))) { near = true; break; }
    if (!near) continue;
    let score = Math.random() * 4 - Math.max(Math.abs(row - 7), Math.abs(col - 7));
    for (const who of [side, other(side)]) {
      const mark = MARK[who];
      let sum = 0, threats = 0;
      for (const [dr, dc] of WAYS) {
        let value = shape(cells, row, col, dr, dc, mark);
        if (value >= 100000 && strict && !winLine(cells.slice(0, at) + mark + cells.slice(at + 1), at, true).length) value = 0;
        if (value >= 1000) threats++;
        sum += value;
      }
      if (threats > 1) sum += 6000; // two threats at once cannot both be stopped
      score += who === side ? sum * 1.15 : sum;
    }
    if (score > top) { top = score; best = at; }
  }
  return best >= 0 ? best : cells.indexOf('.');
}
