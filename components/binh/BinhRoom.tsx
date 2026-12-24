'use client';

import { memo, useEffect } from 'react';
import { cardName, evaluate, HANDS, imageOf, isFoul, kindOf, ROWS, splitRows } from '@/lib/engine/binh';
import { binh, hand, handIn, suggestLayout, swapBackRows, tapCard, type Arranger } from '@/lib/games/binh';
import { openDialog, untilStart, useApp } from '@/lib/store';
import { Person } from '../board/People';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import css from './binh.module.css';

const Card = memo(function Card({ card, plain }: { card: number; plain?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="play-card" src={`/cards/${imageOf(card)}.webp`} width={127} height={177} alt={plain ? '' : cardName(card)} draggable={false} />;
});

const nameOf = (row: number[]) => HANDS[kindOf(evaluate(row))];
const START = [0, 3, 8];

function MyHand() {
  const me = binh.me()!;
  const { endsAt } = binh.data;
  // Hand in what is on screen when the time is up
  useEffect(() => {
    if (!endsAt || me.done) return;
    const timer = setTimeout(handIn, Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(timer);
  }, [endsAt, me.done]);

  if (me.instant) return <p className={css.notice}>Bạn tới trắng: {me.instant}! Chờ mọi người xếp xong.</p>;
  const foul = isFoul(hand.cards);
  return (
    <section className={css.mine} aria-label="Bài của bạn">
      {splitRows(hand.cards).map((row, r) => (
        <div key={r} className={css.row}>
          <p><b>{ROWS[r]}</b> {nameOf(row)}</p>
          <div>
            {row.map((card, i) => (
              <button
                key={card} type="button" disabled={me.done} aria-pressed={hand.picked === START[r] + i} aria-label={`${cardName(card)}, ${ROWS[r].toLowerCase()}`}
                onClick={() => tapCard(START[r] + i)}
              >
                <Card card={card} plain />
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className={css.hint} data-bad={(foul && !me.done) || undefined} role="status">
        {me.done ? 'Đã xếp xong. Chờ mọi người.' : foul ? 'Đang bị lủng: chi sau phải mạnh hơn chi trước' : hand.picked === null ? 'Bấm hai lá để đổi chỗ' : 'Bấm lá muốn đổi'}
      </p>
      <div className={css.actions}>
        {me.done
          ? <button type="button" className="btn" onClick={() => binh.act({ t: 'edit' })}>Xếp lại</button>
          : <>
            <button type="button" className="btn" onClick={suggestLayout}>Gợi ý</button>
            <button type="button" className="btn" onClick={swapBackRows}>Đổi chi giữa, cuối</button>
            <button type="button" className="btn btn-main" onClick={handIn}>Xong</button>
          </>}
      </div>
    </section>
  );
}

function Shown({ player, shown, ended }: { player: Arranger; shown: number; ended: boolean }) {
  const rows = splitRows(player.cards);
  const special = player.instant ? `Tới trắng: ${player.instant}` : player.foul ? 'Binh lủng' : '';
  return (
    <li className={css.shown} data-foul={player.foul || undefined}>
      <div className={css.who}><b>{player.name}</b>{ended ? <Score value={player.net} delta /> : null}</div>
      {rows.map((row, r) => {
        const open = shown > r || !!player.instant;
        return (
          <div key={r} className={css.line} data-now={(!ended && shown === r + 1) || undefined}>
            <span className={css.cards}>{row.map((card, i) => open ? <span key={i}><Card card={card} /></span> : <span key={i} className={css.back} />)}</span>
            <small>{open && !player.instant && <>{nameOf(row)} <Score value={player.rows[r]} delta /></>}</small>
          </div>
        );
      })}
      <p>{special}</p>
    </li>
  );
}

export default function BinhRoom({ onLeave }: { onLeave: () => void }) {
  const { room, isBoss: isHost, status, viewer } = useApp();
  const { phase, players, shown, endsAt } = binh.data;
  const me = binh.me();
  const playing = status === 'playing';
  const dealt = phase === 'show' && players.some(p => p.cards.length);
  return (
    <main className={css.room}>
      <RoomBar
        detail={`${room!.bet} điểm mỗi chi`} onLeave={onLeave}
        items={[isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') }]}
      />
      <div className={css.body}>
        {phase !== 'show' && (
          <section className="people" aria-label="Người chơi">
            {players.map(p => <Person key={p.id} player={p} on={playing && p.done} note={playing ? (p.done ? 'Đã xếp xong' : 'Đang xếp') : p.isHost ? 'Chủ phòng' : undefined} />)}
            {playing && endsAt > 0 && <Clock key={endsAt} endsAt={endsAt} mine={!!me && !me.done} />}
          </section>
        )}
        {phase === 'arrange' && (me?.cards.length ? <MyHand /> : <p className={css.notice}>{viewer || room!.tour ? 'Bạn đang xem bàn này. Mọi người đang xếp bài.' : 'Ván đang chơi. Hết ván bạn sẽ được vào nếu còn chỗ.'}</p>)}
        {dealt && (
          <>
            <h2 className={css.title} role="status">{status === 'finished' ? 'Kết quả, tính theo chi' : shown ? `So ${ROWS[shown - 1].toLowerCase()}` : 'Mọi người đã xếp xong'}</h2>
            <ul className={css.table}>{players.filter(p => p.cards.length).map(p => <Shown key={p.id} player={p} shown={shown} ended={status === 'finished'} />)}</ul>
          </>
        )}
        {!playing && (
          <section className={css.start}>
            {isHost
              ? <>
                <button type="button" className="btn btn-main btn-big" disabled={players.length < 2} onClick={() => binh.act({ t: 'start' })}>{players.length < 2 ? 'Cần ít nhất 2 người' : dealt ? 'Chia ván mới' : 'Chia bài'}</button>
                {room!.allowBots && binh.hasFreeSeat() && <button type="button" className="btn btn-big" onClick={() => binh.addBot()}>Thêm bot</button>}
              </>
              : <p>{untilStart('Chờ chủ phòng chia bài.')}</p>}
          </section>
        )}
      </div>
    </main>
  );
}
