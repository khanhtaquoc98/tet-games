import { hash, other, sideOf, think, type Cells, type Rules, type Side, type Step } from './search';

/** Cell 0 is a8, 63 is h1. White (side 0) plays up the board. */
export interface ChessBoard {
  cells: string;
  turn: Side;
  castle: string;
  /** Cell a pawn has just jumped over, or -1. */
  ep: number;
  quiet: number;
  seen: number[];
  last: Step | null;
}

const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const LINE = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const JUMP = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const VALUE: Record<string, number> = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

function gen(cells: Cells, side: Side, ep = -1): Step[] {
  const out: Step[] = [];
  for (let from = 0; from < 64; from++) {
    if (sideOf(cells[from]) !== side) continue;
    const kind = cells[from].toUpperCase();
    const row = from >> 3, col = from & 7;
    if (kind === 'P') {
      const dir = side ? 1 : -1;
      const add = (to: number) => {
        if (to >> 3 === (side ? 7 : 0)) for (const promo of 'QRBN') out.push({ from, to, promo });
        else out.push({ from, to });
      };
      const ahead = from + dir * 8;
      if (cells[ahead] === '.') {
        add(ahead);
        if (row === (side ? 1 : 6) && cells[ahead + dir * 8] === '.') out.push({ from, to: ahead + dir * 8 });
      }
      for (const d of [-1, 1]) {
        if (col + d < 0 || col + d > 7) continue;
        const to = ahead + d;
        if (sideOf(cells[to]) === other(side) || to === ep) add(to);
      }
      continue;
    }
    const far = kind === 'B' || kind === 'R' || kind === 'Q';
    const ways = kind === 'N' ? JUMP : kind === 'B' ? DIAG : kind === 'R' ? LINE : [...DIAG, ...LINE];
    for (const [dr, dc] of ways) {
      for (let r = row + dr, c = col + dc; r >= 0 && r < 8 && c >= 0 && c < 8; r += dr, c += dc) {
        const to = r * 8 + c;
        if (sideOf(cells[to]) !== side) out.push({ from, to });
        if (!far || cells[to] !== '.') break;
      }
    }
  }
  return out;
}

function apply(cells: Cells, { from, to, promo }: Step): Cells {
  const next = cells.slice();
  const piece = cells[from];
  const pawn = piece === 'P' || piece === 'p';
  if (pawn && (from & 7) !== (to & 7) && cells[to] === '.') next[(from & 56) + (to & 7)] = '.';
  if ((piece === 'K' || piece === 'k') && Math.abs(from - to) === 2) {
    const rook = to > from ? from + 3 : from - 4;
    next[(from + to) / 2] = next[rook];
    next[rook] = '.';
  }
  next[to] = promo ? (piece === 'P' ? promo : promo.toLowerCase()) : piece;
  next[from] = '.';
  return next;
}

const isHit = (cells: Cells, at: number, by: Side) => {
  // A pawn only takes sideways where something stands
  const probe = cells[at] === '.' ? Object.assign(cells.slice(), { [at]: by ? 'P' : 'p' }) : cells;
  return gen(probe, by).some(s => s.to === at);
};
const inCheckCells = (cells: Cells, side: Side) => isHit(cells, cells.indexOf(side ? 'k' : 'K'), other(side));
export const inCheck = (board: ChessBoard) => inCheckCells([...board.cells], board.turn);

export function legalMoves(board: ChessBoard): Step[] {
  const cells = [...board.cells];
  const side = board.turn;
  const out = gen(cells, side, board.ep).filter(s => !inCheckCells(apply(cells, s), side));
  const home = side ? 4 : 60;
  const may = (letter: string) => board.castle.includes(side ? letter.toLowerCase() : letter);
  if ((may('K') || may('Q')) && !inCheckCells(cells, side)) {
    const free = (...at: number[]) => at.every(i => cells[i] === '.');
    const safe = (...at: number[]) => at.every(i => !isHit(cells, i, other(side)));
    if (may('K') && free(home + 1, home + 2) && safe(home + 1, home + 2)) out.push({ from: home, to: home + 2 });
    if (may('Q') && free(home - 1, home - 2, home - 3) && safe(home - 1, home - 2)) out.push({ from: home, to: home - 2 });
  }
  return out;
}

const RIGHTS: Record<number, string> = { 0: 'q', 4: 'kq', 7: 'k', 56: 'Q', 60: 'KQ', 63: 'K' };
const key = (b: ChessBoard) => hash(b.cells + b.turn + b.castle + b.ep);

export function fromFen(fen: string): ChessBoard {
  const [rows, turn, castle, ep] = fen.split(' ');
  const board: ChessBoard = {
    cells: rows.replace(/\//g, '').replace(/\d/g, n => '.'.repeat(+n)), turn: turn === 'b' ? 1 : 0,
    castle: castle.replace('-', ''), ep: ep === '-' ? -1 : (8 - +ep[1]) * 8 + ep.charCodeAt(0) - 97, quiet: 0, seen: [], last: null
  };
  board.seen = [key(board)];
  return board;
}
export const newChess = () => fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');

export function playChess(board: ChessBoard, step: Step): ChessBoard {
  const cells = [...board.cells];
  const pawn = cells[step.from].toUpperCase() === 'P';
  const quiet = !pawn && cells[step.to] === '.';
  const lost = (RIGHTS[step.from] ?? '') + (RIGHTS[step.to] ?? '');
  const next: ChessBoard = {
    cells: apply(cells, step).join(''), turn: other(board.turn),
    castle: [...board.castle].filter(c => !lost.includes(c)).join(''),
    ep: -1, quiet: quiet ? board.quiet + 1 : 0, seen: [], last: step
  };
  // Only counts when it can really be taken, otherwise equal positions would look different
  if (pawn && Math.abs(step.from - step.to) === 16) {
    const ep = (step.from + step.to) / 2;
    if (gen([...next.cells], next.turn, ep).some(s => s.to === ep)) next.ep = ep;
  }
  next.seen = [...(quiet ? board.seen : []), key(next)];
  return next;
}

export function chessOver(board: ChessBoard): { winner: Side | null; how: string } | null {
  if (!legalMoves(board).length) return inCheck(board) ? { winner: other(board.turn), how: 'Chiếu hết' } : { winner: null, how: 'Hết nước đi, không bị chiếu' };
  const now = board.seen[board.seen.length - 1];
  if (board.seen.filter(k => k === now).length >= 3) return { winner: null, how: 'Lặp lại thế cờ 3 lần' };
  if (board.quiet >= 100) return { winner: null, how: '50 nước không ăn quân, không đi tốt' };
  const rest = [...board.cells].filter(c => c !== '.' && c.toUpperCase() !== 'K');
  if (!rest.length || (rest.length === 1 && 'NBnb'.includes(rest[0]))) return { winner: null, how: 'Không đủ quân để chiếu hết' };
  return null;
}

const rules: Rules = {
  gen: (cells, side) => gen(cells, side).filter(s => !s.promo || s.promo === 'Q'),
  apply,
  worth(piece, at) {
    const kind = piece.toUpperCase();
    const row = sideOf(piece) ? 7 - (at >> 3) : at >> 3; // 0 = far side
    const centre = 3.5 - Math.max(Math.abs((at >> 3) - 3.5), Math.abs((at & 7) - 3.5));
    if (kind === 'P') return 100 + (6 - row) * 6 + centre * 5;
    if (kind === 'K') return VALUE.K - centre * 12;
    if (kind === 'Q') return VALUE.Q + centre * 2;
    return VALUE[kind] + centre * 9 - (row === 7 && kind !== 'R' ? 12 : 0);
  }
};
export const thinkChess = (board: ChessBoard) => think(rules, [...board.cells], board.turn, legalMoves(board));
