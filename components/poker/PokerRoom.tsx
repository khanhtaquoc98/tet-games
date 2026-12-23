'use client';

import { useState } from 'react';
import { cardName, imageOf, rankOf, suitOf } from '@/lib/engine/binh';
import { best, handName } from '@/lib/engine/poker';
import { choices, poker, send, total, type Gambler } from '@/lib/games/poker';
import { openDialog, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import css from './poker.module.css';

const n = (value: number) => value.toLocaleString('vi-VN');

function Card({ card }: { card: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/cards/${imageOf(card)}.webp`} width={127} height={177} alt={cardName(card)} draggable={false} />;
}

/** Someone else's card, too small for the picture. */
function Small({ card }: { card?: number }) {
  if (card === undefined) return <span className={css.back} />;
  return <span className={css.small} data-red={suitOf(card) > 1 || undefined} role="img" aria-label={cardName(card)}>{{ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[rankOf(card)] ?? rankOf(card)}{'♠♣♦♥'[suitOf(card)]}{'\uFE0E'}</span>;
}

function Seat({ player, place, mine }: { player: Gambler | null; place: number; mine: boolean }) {
  const { isHost } = useApp();
  const { data } = poker;
  if (!player) return <li className={css.seat} data-place={place} data-empty><span>Trống</span></li>;
  const turn = data.turnId === player.id;
  const dealt = player.cards.length > 0 && data.phase !== 'idle';
  const open = data.open && !player.folded;
  const note = player.away ? 'Mất kết nối' : data.phase === 'show' ? player.hand : dealt ? player.last || (player.chips ? '' : 'Tất tay') : data.status === 'playing' ? 'Chờ ván sau' : '';
  return (
    <li className={css.seat} data-place={place} data-turn={turn || undefined} data-out={(dealt && player.folded) || undefined} data-won={(data.phase === 'show' && (player.net ?? 0) > 0) || undefined}>
      {dealt && !mine && !player.folded && <span className={css.hole}><Small card={open ? player.cards[0] : undefined} /><Small card={open ? player.cards[1] : undefined} /></span>}
      <button type="button" disabled={!isHost || mine} onClick={() => openDialog('person', player.id)}>
        <b>{player.name}</b>
        <span>{n(player.chips)}{data.phase === 'show' && !!player.net && <> <Score value={player.net} delta /></>}</span>
        <small>{note || <Score value={player.roomScore} />}</small>
      </button>
      {data.dealer === player.seat && data.hands > 0 && <i className={css.dealer} title="Người chia">D</i>}
      {turn && data.endsAt > 0 && <Clock key={data.endsAt} endsAt={data.endsAt} mine={mine} />}
      {player.bet > 0 && data.status === 'playing' && <em className={css.bet}>{n(player.bet)}</em>}
    </li>
  );
}

function Actions() {
  const { room } = useApp();
  const can = choices();
  const { data } = poker;
  const [picked, setPicked] = useState<{ at: string; to: number } | null>(null);
  if (!can) return null;
  const at = `${data.hands} ${data.board.length} ${data.high}`;
  const to = Math.min(can.most, Math.max(can.least, picked?.at === at ? picked.to : can.least));
  const pick = (value: number) => setPicked({ at, to: Math.min(can.most, Math.max(can.least, Math.round(value))) });
  const pot = total(data) + can.call;
  return (
    <div className={css.actions}>
      {can.canRaise && can.most > can.least && (
        <div className={css.sizes}>
          <button type="button" onClick={() => pick(data.high + pot / 2)}>½ hũ</button>
          <button type="button" onClick={() => pick(data.high + pot)}>Cả hũ</button>
          <button type="button" onClick={() => pick(can.most)}>Tất tay</button>
          <input type="range" aria-label="Mức tố" min={can.least} max={can.most} step={1} value={to} onChange={e => pick(Math.round(+e.target.value / room!.bet) * room!.bet || can.least)} />
        </div>
      )}
      <button type="button" className="btn btn-big" onClick={() => send('fold')}>Bỏ bài</button>
      <button type="button" className="btn btn-big" onClick={() => send('call')}>{can.call ? `Theo ${n(can.call)}` : 'Xem'}</button>
      {can.canRaise && <button type="button" className="btn btn-main btn-big" onClick={() => send('raise', to)}>{to === can.most ? `Tất tay ${n(to)}` : `Tố ${n(to)}`}</button>}
    </div>
  );
}

export default function PokerRoom({ onLeave }: { onLeave: () => void }) {
  const { room, isHost, status } = useApp();
  const { data } = poker;
  const me = poker.me();
  const playing = status === 'playing';
  const seats = room!.maxPlayers;
  const base = me?.seat ?? 0;
  const around = Array.from({ length: seats }, (_, i) => data.players.find(p => p.seat === (base + i) % seats) ?? null);
  const turn = poker.find(data.turnId);
  const hasCards = !!me?.cards.length && data.phase !== 'idle';
  const text = data.phase === 'show' ? data.note
    : turn ? (turn === me ? 'Tới lượt bạn' : `Tới lượt ${turn.name}`)
      : playing ? (data.open ? 'Hết người tố, lật bài' : 'Chia bài tiếp') : '';
  return (
    <main className={css.room}>
      <RoomBar
        detail={`mù ${room!.bet} và ${room!.bet * 2}`} onLeave={onLeave}
        items={[
          isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') },
          isHost && room!.allowBots && poker.hasFreeSeat() && { label: 'Thêm bot', run: () => poker.addBot() }
        ]}
      />
      <div className={css.body}>
        <div className={css.table} data-seats={seats}>
          <ol className={css.seats}>
            {around.map((p, i) => (i || !me) && <Seat key={i} player={p} place={Math.round(i * 8 / seats)} mine={false} />)}
          </ol>
          <section className={css.middle} aria-live="polite">
            {data.phase !== 'idle' && (
              <>
                <p className={css.pot}>Hũ <b>{n(total(data))}</b></p>
                <div className={css.board}>{[0, 1, 2, 3, 4].map(i => data.board[i] === undefined ? <span key={i} className={css.slot} /> : <Card key={i} card={data.board[i]} />)}</div>
              </>
            )}
            <p className={css.text} role="status">{text}</p>
            {!playing && (isHost
              ? <div className={css.start}>
                <button type="button" className="btn btn-main btn-big" disabled={data.players.length < 2} onClick={() => poker.act({ t: 'start' })}>{data.players.length < 2 ? 'Cần ít nhất 2 người' : data.hands ? 'Chia ván mới' : 'Chia bài'}</button>
                {room!.allowBots && poker.hasFreeSeat() && <button type="button" className="btn" onClick={() => poker.addBot()}>Thêm bot</button>}
              </div>
              : <p>Chờ chủ phòng chia bài.</p>)}
          </section>
        </div>
        {me && (
          <section className={css.mine} aria-label="Bài của bạn">
            <div className={css.hand} data-out={(hasCards && me.folded) || undefined}>
              {hasCards && <><Card card={me.cards[0]} /><Card card={me.cards[1]} /></>}
            </div>
            <ol><Seat player={me} place={0} mine /></ol>
            <p className={css.strength}>{hasCards && !me.folded && data.board.length > 0 ? `Bạn có ${handName(best([...me.cards, ...data.board])).toLowerCase()}` : ''}</p>
            <Actions />
          </section>
        )}
      </div>
    </main>
  );
}
