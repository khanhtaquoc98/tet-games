'use client';

import type { CSSProperties, ReactNode } from 'react';
import type { Duel, Duelist } from '@/lib/games/duel';
import { openDialog, untilStart, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import css from './duel.module.css';

interface Item { label: string; run: () => void }
interface Props {
  duel: Duel;
  onLeave: () => void;
  /** Width over height, so the board fits any screen without scrolling. */
  ratio: number;
  wide?: boolean;
  children: ReactNode;
  /** Said instead of "Tới lượt bạn". */
  hint?: string;
  alarm?: string;
  tally?: (player: Duelist) => string;
  controls?: ReactNode;
  items?: Item[];
}

export function DuelRoom({ duel, onLeave, ratio, wide, children, hint, alarm, tally, controls, items = [] }: Props) {
  const { room, isBoss: isHost, status, user } = useApp();
  const { data } = duel.table;
  const me = duel.table.me();
  const playing = status === 'playing';
  const mine = duel.myTurn();
  const mySide = me?.side ?? 0;
  const mover = data.players.find(p => p.side === data.turn);
  const asked = data.offer ? duel.table.find(data.offer) : null;

  const plate = (side: number) => {
    const player = data.players.find(p => p.side === side);
    const on = playing && data.phase === 'move' && data.turn === side;
    return (
      <button
        type="button" className={css.plate} data-on={on || undefined} disabled={!player || !isHost || player.id === user?.id}
        onClick={() => openDialog('person', player!.id)}
      >
        <b>{player?.name ?? 'Còn trống'}</b>
        <span>{player?.away ? 'Mất kết nối, đang chờ' : duel.rules.sides[side]}{player && tally ? `, ${tally(player)}` : ''}</span>
        {player && <Score value={player.roomScore} />}
        {on && data.endsAt > 0 && <Clock key={data.endsAt} endsAt={data.endsAt} mine={mine} />}
      </button>
    );
  };

  const message = !playing
    ? [data.note && status === 'finished' ? `${data.note}.` : '', data.players.length < 2 && !room!.tour ? 'Cần thêm 1 người nữa.' : isHost ? 'Bắt đầu được rồi.' : untilStart('Chờ chủ phòng bắt đầu.')].join(' ')
    : data.phase === 'wait' ? 'Đang rải quân'
      : alarm || data.note || (mine ? hint ?? 'Tới lượt bạn' : `Tới lượt ${mover?.name ?? ''}`);

  return (
    <main className={css.room}>
      <RoomBar
        detail={`${room!.bet} điểm mỗi ván`} onLeave={onLeave}
        items={[...items, isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') }]}
      />
      <div className={css.body} data-wide={wide || undefined} style={{ '--ratio': ratio } as CSSProperties}>
        <div className={css.top}>{plate(mySide ? 0 : 1)}</div>
        <div className={css.board}>{children}</div>
        <div className={css.bottom}>{plate(mySide)}</div>
        <section className={css.panel}>
          <p role="status" data-alarm={(playing && !!alarm) || undefined}>{asked && asked !== me ? `${asked.name} xin hòa` : asked ? 'Đã xin hòa, chờ trả lời' : message}</p>
          <div className={css.actions}>
            {!playing && isHost && <button type="button" className="btn btn-main btn-big" disabled={data.players.length < 2} onClick={() => duel.table.act({ t: 'start' })}>Bắt đầu</button>}
            {!playing && isHost && room!.allowBots && duel.table.hasFreeSeat() && <button type="button" className="btn btn-big" onClick={() => duel.table.addBot()}>Thêm bot</button>}
            {playing && asked && me && asked !== me && <>
              <button type="button" className="btn btn-main" onClick={() => duel.table.act({ t: 'accept' })}>Đồng ý hòa</button>
              <button type="button" className="btn" onClick={() => duel.table.act({ t: 'decline' })}>Đánh tiếp</button>
            </>}
            {playing && controls}
            {playing && me && !asked && duel.rules.canDraw && <button type="button" className="btn" onClick={() => duel.table.act({ t: 'offer' })}>Xin hòa</button>}
            {playing && me && <button type="button" className="btn" onClick={() => { if (confirm('Đầu hàng ván này?')) duel.table.act({ t: 'resign' }); }}>Đầu hàng</button>}
            {!me && <p>Bạn đang xem bàn này.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
