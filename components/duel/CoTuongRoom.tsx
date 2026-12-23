'use client';

import { useEffect, useState } from 'react';
import { inCheck, legalMoves } from '@/lib/engine/cotuong';
import { cotuong } from '@/lib/games/cotuong';
import { useApp } from '@/lib/store';
import { DuelRoom } from './DuelRoom';
import { useSteps } from './useSteps';
import css from './cotuong.module.css';

const HAN: Record<string, string> = { K: '帥', A: '仕', E: '相', H: '傌', R: '俥', C: '炮', P: '兵', k: '將', a: '士', e: '象', h: '馬', r: '車', c: '砲', p: '卒' };
const VIET: Record<string, string> = { K: 'Tướng', A: 'Sĩ', E: 'Tượng', H: 'Mã', R: 'Xe', C: 'Pháo', P: 'Tốt' };
const STORE = 'cotuong_chu_viet';

function Lines() {
  const down = Array.from({ length: 9 }, (_, c) => (c === 0 || c === 8 ? `M${c} 0V9` : `M${c} 0V4M${c} 5V9`)).join('');
  const across = Array.from({ length: 10 }, (_, r) => `M0 ${r}H8`).join('');
  const palaces = 'M3 0L5 2M5 0L3 2M3 7L5 9M5 7L3 9';
  const corners = [[1, 2], [7, 2], [1, 7], [7, 7], ...[0, 2, 4, 6, 8].flatMap(c => [[c, 3], [c, 6]])]
    .flatMap(([c, r]) => [-1, 1].filter(s => c + s >= 0 && c + s <= 8).flatMap(s => [-1, 1].map(v => `M${c + s * .1} ${r + v * .28}V${r + v * .1}H${c + s * .28}`))).join('');
  return (
    <svg className={css.lines} viewBox="-.5 -.5 9 10" aria-hidden fill="none" stroke="currentColor">
      <path d={down + across + palaces} strokeWidth=".03" />
      <path d={corners} strokeWidth=".025" />
      <path d="M-.12 -.12H8.120V9.120H-.12z" strokeWidth=".06" />
    </svg>
  );
}

export default function CoTuongRoom({ onLeave }: { onLeave: () => void }) {
  const { status } = useApp();
  const { data } = cotuong.table;
  const { board } = data;
  const mine = cotuong.myTurn();
  const { from, targets, tap } = useSteps(mine ? legalMoves(board) : [], data.moves, cotuong.play);
  const [viet, setViet] = useState(false);
  useEffect(() => { setViet(localStorage.getItem(STORE) === '1'); }, []);
  const flipped = cotuong.table.me()?.side === 1;
  const check = status === 'playing' && inCheck(board);

  return (
    <DuelRoom
      duel={cotuong} onLeave={onLeave} ratio={.9}
      alarm={check ? (mine ? 'Tướng đang bị chiếu!' : 'Chiếu tướng!') : undefined} hint={from >= 0 ? 'Chọn chỗ để đi' : undefined}
      controls={(
        <button
          type="button" className="btn" aria-pressed={viet}
          onClick={() => { setViet(!viet); localStorage.setItem(STORE, viet ? '0' : '1'); }}
        >
          {viet ? 'Hiện chữ Hán' : 'Hiện chữ Việt'}
        </button>
      )}
    >
      <div className={css.board}>
        <Lines />
        <b className={css.river} aria-hidden><span>楚河</span><span>漢界</span></b>
        <div className={css.grid}>
          {Array.from({ length: 90 }, (_, i) => {
            const at = flipped ? 89 - i : i;
            const piece = board.cells[at];
            const kind = piece.toUpperCase();
            const place = `hàng ${Math.floor(at / 9) + 1} cột ${(at % 9) + 1}`;
            return (
              <button
                key={at} type="button" disabled={!mine} onClick={() => tap(at)}
                aria-label={piece === '.' ? place : `${VIET[kind]} ${piece < 'a' ? 'đỏ' : 'đen'}, ${place}`}
                data-last={at === board.last?.from || at === board.last?.to || undefined}
                data-to={targets.some(t => t.to === at) || undefined}
              >
                {piece !== '.' && (
                  <span data-red={piece < 'a' || undefined} data-from={at === from || undefined} data-check={(check && piece === (board.turn ? 'k' : 'K')) || undefined} data-viet={viet || undefined}>
                    {viet ? VIET[kind] : HAN[piece]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </DuelRoom>
  );
}
