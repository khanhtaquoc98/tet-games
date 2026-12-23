'use client';

import { useEffect, useState } from 'react';
import { SIZE } from '@/lib/engine/caro';
import { caro } from '@/lib/games/caro';
import { useApp } from '@/lib/store';
import { CaroMark } from './CaroMark';
import { DuelRoom } from './DuelRoom';
import css from './caro.module.css';

export default function CaroRoom({ onLeave }: { onLeave: () => void }) {
  useApp();
  const { data } = caro.table;
  const { board } = data;
  const mine = caro.myTurn();
  const mark = caro.table.me()?.side ? 'O' : 'X';
  // Cells are narrower than a finger: on a touch screen the first tap only shows where it lands
  const [aim, setAim] = useState(-1);
  useEffect(() => { setAim(-1); }, [data.moves]);
  const tap = (at: number) => {
    if (at !== aim && matchMedia('(pointer: coarse)').matches) return setAim(at);
    caro.play(at);
    setAim(-1);
  };

  return (
    <DuelRoom duel={caro} onLeave={onLeave} ratio={1} hint={aim >= 0 ? 'Bấm lần nữa để đánh ở đó' : undefined}>
      <div className={css.board}>
        {Array.from({ length: SIZE * SIZE }, (_, at) => {
          const there = board.cells[at];
          return (
            <button
              key={at} type="button" disabled={!mine || there !== '.'} onClick={() => tap(at)}
              aria-label={`Hàng ${Math.floor(at / SIZE) + 1} cột ${(at % SIZE) + 1}${there === '.' ? '' : `, ${there}`}`}
              data-last={at === board.last || undefined} data-win={board.line.includes(at) || undefined} data-aim={at === aim || undefined}
            >
              {there !== '.' ? <CaroMark mark={there} /> : at === aim && <CaroMark mark={mark} />}
            </button>
          );
        })}
      </div>
    </DuelRoom>
  );
}
