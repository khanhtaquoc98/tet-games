'use client';

import { inCheck, legalMoves } from '@/lib/engine/covua';
import { covua } from '@/lib/games/covua';
import { useApp } from '@/lib/store';
import { ChessPiece } from './ChessPiece';
import { DuelRoom } from './DuelRoom';
import { useSteps } from './useSteps';
import css from './covua.module.css';

const NAMES: Record<string, string> = { P: 'Tốt', N: 'Mã', B: 'Tượng', R: 'Xe', Q: 'Hậu', K: 'Vua' };

export default function CoVuaRoom({ onLeave }: { onLeave: () => void }) {
  const { status } = useApp();
  const { data } = covua.table;
  const { board } = data;
  const mine = covua.myTurn();
  const { from, targets, tap, promotions, choose } = useSteps(mine ? legalMoves(board) : [], data.moves, covua.play);
  const flipped = covua.table.me()?.side === 1;
  const check = status === 'playing' && inCheck(board);
  const king = board.turn ? 'k' : 'K';

  return (
    <DuelRoom duel={covua} onLeave={onLeave} ratio={1} alarm={check ? (mine ? 'Vua đang bị chiếu!' : 'Chiếu!') : undefined} hint={from >= 0 ? 'Chọn ô để đi' : undefined}>
      <div className={css.board}>
        {Array.from({ length: 64 }, (_, i) => {
          const at = flipped ? 63 - i : i;
          const piece = board.cells[at];
          const row = at >> 3, col = at & 7;
          const name = `${'abcdefgh'[col]}${8 - row}`;
          return (
            <button
              key={at} type="button" disabled={!mine} onClick={() => tap(at)}
              aria-label={piece === '.' ? name : `${NAMES[piece.toUpperCase()]} ${piece < 'a' ? 'trắng' : 'đen'}, ${name}`}
              data-dark={(row + col) % 2 || undefined} data-from={at === from || undefined}
              data-last={at === board.last?.from || at === board.last?.to || undefined}
              data-check={(check && piece === king) || undefined}
              data-to={targets.some(t => t.to === at) ? (piece === '.' ? 'free' : 'take') : undefined}
            >
              {i % 8 === 0 && <small>{8 - row}</small>}
              {i > 55 && <small className={css.file}>{'abcdefgh'[col]}</small>}
              {piece !== '.' && <span data-white={piece < 'a' || undefined}><ChessPiece piece={piece} /></span>}
            </button>
          );
        })}
        {promotions.length > 0 && (
          <div className={css.promote} role="group" aria-label="Phong cấp">
            <b>Phong tốt thành</b>
            {promotions.map(step => (
              <button key={step.promo} type="button" aria-label={NAMES[step.promo!]} onClick={() => choose(step)}>
                <span data-white={!board.turn || undefined}><ChessPiece piece={step.promo!} /></span>
              </button>
            ))}
          </div>
        )}
      </div>
    </DuelRoom>
  );
}
