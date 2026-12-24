'use client';

import { memo } from 'react';
import {
  addBot, PLACES, isMyTurn, isWatching, mySeat, pass, play, seatCount, seatOrder, selection, setReady, startBlocker,
  startMatch, suggest, table, takeSeat, toggleCard, toggleSort
} from '@/lib/games/tienlen';
import { stakePer } from '@/lib/catalog';
import { openDialog, untilStart, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import css from './table.module.css';

const CardFace = memo(function CardFace({ imageId, name }: { imageId: number; name: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/cards/${imageId}.webp`} width={127} height={177} alt={name} draggable={false} />;
});

const HandCard = memo(function HandCard({ id, imageId, name, selected }: { id: string; imageId: number; name: string; selected: boolean }) {
  return (
    <li>
      <button type="button" aria-pressed={selected} aria-label={name} onClick={() => toggleCard(id)}><CardFace imageId={imageId} name="" /></button>
    </li>
  );
});

function SeatView({ index, place: side }: { index: number; place: string }) {
  const { status, isBoss: isHost, viewer, room } = useApp();
  const seat = table.seats[index];
  const bubble = table.bubbles[index];
  const playing = status === 'playing';
  if (!seat) {
    if ((side === 'bottom' && !isWatching()) || viewer || room!.tour) return null;
    return (
      <button type="button" className={`${css.seat} ${css.empty}`} data-place={side} disabled={playing} onClick={() => (isWatching() ? takeSeat(index) : openDialog('seat', index))}>
        {isWatching() ? 'Ngồi vào đây' : 'Ghế trống'}
      </button>
    );
  }
  const turn = playing && table.turn === index;
  const place = playing ? table.done.indexOf(index) : -1;
  const frozen = playing && table.frozen.has(index);
  const out = place >= 0 ? `Về ${PLACES[place]}` : frozen ? 'Cóng' : '';
  const passed = playing && (!!out || table.passed.has(index));
  const mine = index === table.mySeat;
  const note = out || (seat.away ? 'Mất kết nối' : '') || (playing ? (passed ? 'Bỏ lượt' : mine ? '' : `${seat.cardCount} lá`) : room!.tour ? '' : seat.isHost ? 'Chủ phòng' : seat.isReady ? 'Sẵn sàng' : 'Chưa sẵn sàng');
  return (
    <button
      type="button" className={css.seat} data-place={side} data-turn={turn || undefined} data-passed={passed || undefined}
      disabled={!isHost || mine} onClick={() => openDialog('person', seat.id)}
      aria-label={`${seat.name}, ${seat.roomScore} điểm${note ? `, ${note}` : ''}${turn ? ', đang tới lượt' : ''}`}
    >
      <span className={css.seatText}>
        <b>{seat.name}</b>
        <Score value={seat.roomScore} />
        {note && <small>{note}</small>}
      </span>
      {turn && table.turnEndsAt > 0 && <Clock key={table.turnEndsAt} endsAt={table.turnEndsAt} mine={mine} />}
      {bubble && <span key={bubble.id} className={css.bubble} data-loud={bubble.loud || undefined}>{bubble.text}</span>}
    </button>
  );
}

function Middle() {
  const { status, isBoss: isHost, room, viewer } = useApp();
  if (table.dealing) return <p className={css.dealing}>{table.dealing === 'shuffle' ? 'Đang xáo bài' : 'Đang chia bài'}</p>;
  if (status === 'playing') {
    const { pile, trick } = table;
    if (!pile) return null;
    const who = table.seats[pile.playerIndex]?.name ?? 'Người chơi';
    return (
      <div className={css.pile} data-old={!trick || undefined}>
        <p>{trick ? `${who}: ${pile.name}` : `${table.seats[table.turn]?.name ?? who} ra bài mới`}</p>
        <div>{pile.cards.map((c, i) => (
          <span key={c.id} style={{ rotate: `${(i - (pile.cards.length - 1) / 2) * 5}deg` }}><CardFace imageId={c.imageId} name={c.name} /></span>
        ))}</div>
      </div>
    );
  }
  if (room!.tour) return <p>{untilStart('')}</p>;
  if (viewer) return <p>Bạn đang xem bàn này.</p>;
  if (isWatching()) return <p>Bạn đang xem. Bấm vào ghế trống để chơi.</p>;
  if (!isHost) {
    return mySeat()?.isReady
      ? <p>Đã sẵn sàng. Chờ chủ phòng bắt đầu.</p>
      : <button type="button" className="btn btn-main btn-big" onClick={() => setReady()}>Sẵn sàng</button>;
  }
  const blocker = startBlocker();
  const hasRoom = table.seats.slice(0, seatCount()).some(s => !s);
  return (
    <div className={css.start}>
      <button type="button" className="btn btn-main btn-big" disabled={!!blocker} onClick={startMatch}>{blocker ?? 'Chia bài'}</button>
      {room!.allowBots && hasRoom && <button type="button" className="btn" onClick={() => addBot()}>Thêm bot</button>}
    </div>
  );
}

export default function CardTable({ onLeave }: { onLeave: () => void }) {
  const { room, isBoss: isHost, status } = useApp();
  const playing = status === 'playing';
  const choice = selection();
  const myPlace = table.done.indexOf(table.mySeat);
  const waiting = myPlace >= 0 ? `Bạn về ${PLACES[myPlace]}, chờ hết ván` : table.frozen.has(table.mySeat) ? 'Bạn bị cóng, chờ hết ván' : '';
  return (
    <main className={css.room}>
      <RoomBar
        detail={`${room!.mode === 'dem_la' ? 'Đếm lá' : 'Nhất nhì ba bét'}, ${room!.bet} điểm mỗi ${stakePer('tienlen', room!.mode)}`}
        onLeave={onLeave}
        items={[isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') }]}
      />
      <div className={css.table} data-seats={seatCount()}>
        {seatOrder().map(s => <SeatView key={s.place} {...s} />)}
        <section className={css.middle} aria-live="polite"><Middle /></section>
      </div>
      {playing && !isWatching() && (
        <section className={css.mine} aria-label="Bài của bạn">
          <ul className={css.hand} style={{ '--n': table.hand.length } as React.CSSProperties}>
            {table.hand.map(c => <HandCard key={c.id} id={c.id} imageId={c.imageId} name={c.name} selected={table.selected.has(c.id)} />)}
          </ul>
          <p className={css.hint} role="status">{choice.reason || waiting || (table.hand.length ? `Tới lượt ${table.seats[table.turn]?.name ?? ''}` : '')}</p>
          <div className={css.actions}>
            <button type="button" className="btn" onClick={toggleSort}>{table.sortBySuit ? 'Xếp theo số' : 'Xếp theo chất'}</button>
            <button type="button" className="btn" onClick={suggest} disabled={!isMyTurn()}>Gợi ý</button>
            <button type="button" className="btn" onClick={pass} disabled={!isMyTurn() || !table.trick}>Bỏ lượt</button>
            <button type="button" className="btn btn-main" onClick={play} disabled={!choice.ok}>Đánh</button>
          </div>
        </section>
      )}
    </main>
  );
}
