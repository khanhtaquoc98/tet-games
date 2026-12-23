'use client';

import { useEffect, useRef, useState } from 'react';
import { GROWN, isQuan, pitsOf, type Frame } from '@/lib/engine/oanquan';
import { sound } from '@/lib/engine/audio.js';
import { beat, lastFrames, oanquan } from '@/lib/games/oanquan';
import { useApp } from '@/lib/store';
import { DuelRoom } from './DuelRoom';
import { Pebbles } from './Pebbles';
import css from './oanquan.module.css';

/** Every device plays the same turn back from the board it started on. */
function useReplay() {
  const { data } = oanquan.table;
  const [frame, setFrame] = useState<Frame | null>(null);
  const seen = useRef(data.moves);
  useEffect(() => {
    if (data.moves === seen.current) return;
    seen.current = data.moves;
    const list = data.moves ? lastFrames(data.board) : [];
    if (!list.length) return setFrame(null);
    let i = 0;
    setFrame(list[0]);
    const timer = setInterval(() => {
      const next = list[++i];
      setFrame(next ?? null);
      if (!next) return clearInterval(timer);
      if (next.kind === 'take') sound.playCoin();
      else if (next.kind === 'drop') sound.playTick();
    }, beat(list.length));
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.moves]);
  return frame;
}

export default function OAnQuanRoom({ onLeave }: { onLeave: () => void }) {
  useApp();
  const { data } = oanquan.table;
  const frame = useReplay();
  const court = frame ?? data.board;
  const mySide = oanquan.table.me()?.side ?? 0;
  const mine = oanquan.myTurn() && !frame;
  const [picked, setPicked] = useState(-1);
  useEffect(() => { setPicked(-1); }, [data.moves]);
  const mineToPick = mine ? pitsOf(mySide).filter(p => court.pits[p]) : [];
  const hasYoung = data.board.young && [5, 11].some((pit, i) => court.big[i] && court.pits[pit] < GROWN);
  const sow = (dir: 1 | -1) => oanquan.play({ pit: picked, dir });

  // My row is always the near one, left to right; the far row runs the other way round
  const near = pitsOf(mySide), far = pitsOf(mySide ? 0 : 1).reverse();
  const cell = (pit: number, area: string) => {
    const count = court.pits[pit];
    const quan = isQuan(pit);
    const big = quan && court.big[pit === 5 ? 0 : 1];
    return (
      <button
        key={pit} type="button" className={css.pit} style={{ gridArea: area }} data-quan={quan ? (pit === (mySide ? 11 : 5) ? 'right' : 'left') : undefined}
        data-at={frame?.at === pit ? frame.kind : undefined} data-picked={(mine && pit === picked) || undefined} data-free={mineToPick.includes(pit) || undefined}
        disabled={!mineToPick.includes(pit)} onClick={() => setPicked(pit === picked ? -1 : pit)}
        aria-label={`${quan ? 'Ô quan' : 'Ô dân'}, ${big ? 'một quan, ' : ''}${count} dân`}
      >
        <Pebbles count={count} big={big} />
        {big && data.board.young && count < GROWN && data.status === 'playing' && <small>Chưa ăn được</small>}
        <b>{big && count ? `10+${count}` : big ? 10 : count}</b>
      </button>
    );
  };

  return (
    <DuelRoom
      duel={oanquan} onLeave={onLeave} ratio={2.3} wide tally={p => `ăn ${court.won[p.side]}`}
      hint={picked < 0 ? `Tới lượt bạn, chọn một ô để rải.${hasYoung ? ` Ô quan phải có đủ ${GROWN} dân mới ăn được.` : ''}` : 'Rải qua bên nào?'}
      controls={mine && picked >= 0 && <>
        <button type="button" className="btn btn-main btn-big" onClick={() => sow(-1)}>← Rải trái</button>
        <button type="button" className="btn btn-main btn-big" onClick={() => sow(1)}>Rải phải →</button>
      </>}
    >
      <div className={css.court}>
        {cell(mySide ? 5 : 11, '1 / 1 / 3 / 2')}
        {far.map((pit, i) => cell(pit, `1 / ${i + 2}`))}
        {near.map((pit, i) => cell(pit, `2 / ${i + 2}`))}
        {cell(mySide ? 11 : 5, '1 / 7 / 3 / 8')}
      </div>
    </DuelRoom>
  );
}
