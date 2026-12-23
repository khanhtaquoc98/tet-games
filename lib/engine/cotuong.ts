import { hash, other, sideOf, think, type Cells, type Rules, type Side, type Step } from './search';

/** 10 rows of 9. Red (side 0) sits on rows 5 to 9 and moves first. */
export interface XiangqiBoard {
  cells: string;
  turn: Side;
  quiet: number;
  /** Since the last capture; `check` says whether the side to move was in check. */
  seen: { key: number; check: boolean }[];
  last: Step | null;
}

const LINE = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const VALUE: Record<string, number> = { K: 20000, R: 900, C: 450, H: 400, E: 200, A: 200, P: 100 };

function gen(cells: Cells, side: Side): Step[] {
  const out: Step[] = [];
  for (let from = 0; from < 90; from++) {
    if (sideOf(cells[from]) !== side) continue;
    const row = Math.floor(from / 9), col = from % 9;
    const kind = cells[from].toUpperCase();
    const inside = (r: number, c: number) => r >= 0 && r < 10 && c >= 0 && c < 9;
    const home = (r: number) => (side ? r <= 4 : r >= 5);
    const palace = (r: number, c: number) => c >= 3 && c <= 5 && (side ? r >= 0 && r <= 2 : r >= 7 && r <= 9);
    const add = (r: number, c: number) => { if (sideOf(cells[r * 9 + c]) !== side) out.push({ from, to: r * 9 + c }); };

    if (kind === 'R' || kind === 'C') {
      for (const [dr, dc] of LINE) {
        let jumped = false;
        for (let r = row + dr, c = col + dc; inside(r, c); r += dr, c += dc) {
          const there = cells[r * 9 + c];
          if (!jumped) {
            if (there === '.') out.push({ from, to: r * 9 + c });
            else if (kind === 'R') { add(r, c); break; } else jumped = true;
          } else if (there !== '.') { add(r, c); break; }
        }
      }
    } else if (kind === 'H') {
      for (const [dr, dc] of LINE) {
        const legR = row + dr, legC = col + dc;
        if (!inside(legR, legC) || cells[legR * 9 + legC] !== '.') continue;
        for (const turn of [-1, 1]) {
          const r = row + dr * 2 + (dr ? 0 : turn), c = col + dc * 2 + (dc ? 0 : turn);
          if (inside(r, c)) add(r, c);
        }
      }
    } else if (kind === 'E') {
      for (const [dr, dc] of DIAG) {
        const r = row + dr * 2, c = col + dc * 2;
        if (inside(r, c) && home(r) && cells[(row + dr) * 9 + col + dc] === '.') add(r, c);
      }
    } else if (kind === 'A') {
      for (const [dr, dc] of DIAG) if (palace(row + dr, col + dc)) add(row + dr, col + dc);
    } else if (kind === 'K') {
      for (const [dr, dc] of LINE) if (palace(row + dr, col + dc)) add(row + dr, col + dc);
      // The two generals may not face each other: treat it as an attack along the file
      const dir = side ? 1 : -1;
      for (let r = row + dir; r >= 0 && r < 10; r += dir) {
        const there = cells[r * 9 + col];
        if (there === '.') continue;
        if (there.toUpperCase() === 'K') add(r, col);
        break;
      }
    } else {
      const dir = side ? 1 : -1;
      if (inside(row + dir, col)) add(row + dir, col);
      if (!home(row)) for (const d of [-1, 1]) if (inside(row, col + d)) add(row, col + d);
    }
  }
  return out;
}

function apply(cells: Cells, { from, to }: Step): Cells {
  const next = cells.slice();
  next[to] = cells[from];
  next[from] = '.';
  return next;
}

const checked = (cells: Cells, side: Side) => {
  const king = cells.indexOf(side ? 'k' : 'K');
  return gen(cells, other(side)).some(s => s.to === king);
};
export const inCheck = (board: XiangqiBoard) => checked([...board.cells], board.turn);

export function legalMoves(board: XiangqiBoard): Step[] {
  const cells = [...board.cells];
  return gen(cells, board.turn).filter(s => !checked(apply(cells, s), board.turn));
}

export function newXiangqi(): XiangqiBoard {
  const cells = 'rheakaehr' + '.'.repeat(9) + '.c.....c.' + 'p.p.p.p.p' + '.'.repeat(18) + 'P.P.P.P.P' + '.C.....C.' + '.'.repeat(9) + 'RHEAKAEHR';
  return { cells, turn: 0, quiet: 0, seen: [{ key: hash(cells + 0), check: false }], last: null };
}

export function playXiangqi(board: XiangqiBoard, step: Step): XiangqiBoard {
  const before = [...board.cells];
  const quiet = before[step.to] === '.';
  const cells = apply(before, step);
  const turn = other(board.turn);
  const text = cells.join('');
  return {
    cells: text, turn, quiet: quiet ? board.quiet + 1 : 0, last: step,
    seen: [...(quiet ? board.seen : []), { key: hash(text + turn), check: checked(cells, turn) }]
  };
}

export function xiangqiOver(board: XiangqiBoard): { winner: Side | null; how: string } | null {
  if (!legalMoves(board).length) return { winner: other(board.turn), how: inCheck(board) ? 'Chiếu bí' : 'Đối thủ hết nước đi' };
  const end = board.seen.length - 1;
  const same = board.seen.map((s, i) => (s.key === board.seen[end].key ? i : -1)).filter(i => i >= 0);
  if (same.length >= 3) {
    const loop = board.seen.slice(same[0] + 1);
    const always = (parity: number) => loop.every((s, i) => (loop.length - 1 - i) % 2 !== parity || s.check);
    const mover = always(0), waiter = always(1); // who gave check on every move of the loop
    if (mover !== waiter) return { winner: mover ? board.turn : other(board.turn), how: 'Đối thủ chiếu mãi' };
    return { winner: null, how: 'Lặp lại thế cờ 3 lần' };
  }
  if (board.quiet >= 120) return { winner: null, how: '60 nước không ăn quân' };
  if (!/[RHCP]/i.test(board.cells)) return { winner: null, how: 'Hai bên hết quân tấn công' };
  return null;
}

const rules: Rules = {
  gen, apply,
  worth(piece, at) {
    const kind = piece.toUpperCase();
    const row = sideOf(piece) ? 9 - Math.floor(at / 9) : Math.floor(at / 9); // 0 = enemy back row
    const middle = 4 - Math.abs((at % 9) - 4);
    if (kind === 'P') return row >= 5 ? 100 + middle : 190 + middle * 8 - (row === 0 ? 70 : 0);
    if (kind === 'H') return 400 + middle * 5 - (row === 9 ? 20 : 0);
    if (kind === 'R') return 900 + middle * 2 - (row === 9 ? 15 : 0);
    if (kind === 'C') return 450 + middle * 3;
    return VALUE[kind];
  }
};
export const thinkXiangqi = (board: XiangqiBoard) => think(rules, [...board.cells], board.turn, legalMoves(board));
