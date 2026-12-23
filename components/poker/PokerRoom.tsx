'use client';

import { useState } from 'react';
import { cardName, imageOf, rankOf, suitOf } from '@/lib/engine/binh';
import { best, change, CHIPS, handName } from '@/lib/engine/poker';
import { choices, poker, send, stack, total, type Gambler } from '@/lib/games/poker';
import { openDialog, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import css from './poker.module.css';

const n = (value: number) => value.toLocaleString('vi-VN');

/** Colours follow the chips of a real set. */
function Chip({ value, plain }: { value: number; plain?: boolean }) {
  return <i className={css.chip} data-v={value} aria-hidden>{!plain && <span>{value < 1000 ? value : `${value / 1000}K`}</span>}</i>;
}

/** A pile per chip value, the biggest first. */
function Piles({ amount, spread }: { amount: number; spread?: boolean }) {
  return (
    <span className={css.piles} role="img" aria-label={`${n(amount)} chip`}>
      {change(amount, spread).reverse().map(([value, count]) => (
        <span key={value} style={{ '--n': Math.min(count, 9) } as React.CSSProperties}>
          {Array.from({ length: Math.min(count, 9) }, (_, i) => <Chip key={i} value={value} plain={i < Math.min(count, 9) - 1} />)}
        </span>
      ))}
    </span>
  );
}

const biggest = (amount: number) => change(amount).at(-1)?.[0] ?? CHIPS[0];
const profit = (value: number) => (value > 0 ? `Lời ${n(value)}` : value < 0 ? `Lỗ ${n(-value)}` : '');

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
        <span>{n(data.hands ? player.chips : stack())}{data.phase === 'show' && !!player.net && <> <Score value={player.net} delta /></>}</span>
        <small>{note || profit(player.roomScore)}</small>
      </button>
      {data.dealer === player.seat && data.hands > 0 && <i className={css.dealer} title="Người chia">D</i>}
      {turn && data.endsAt > 0 && <Clock key={data.endsAt} endsAt={data.endsAt} mine={mine} />}
      {player.bet > 0 && data.status === 'playing' && <em className={css.bet}><Chip value={biggest(player.bet)} plain />{n(player.bet)}</em>}
    </li>
  );
}

const ICONS = {
  // Two cards crossed out
  fold: <><rect x="3" y="5" width="9" height="13" rx="1.5" transform="rotate(-10 7.5 11.5)" /><path d="M14 5.5l5 .9a1.5 1.5 0 0 1 1.2 1.7l-1.4 8.4a1.5 1.5 0 0 1-1.7 1.2l-2.6-.4M3 21L21 3" /></>,
  // One chip put in to match
  call: <><circle cx="12" cy="8" r="5.5" /><path d="M12 5.5v5M9.5 8h5M4 17h16M4 21h16" /></>,
  // Nothing to pay: a tick
  check: <path d="M4 12.5l5.5 5.5L20 6.5" />,
  raise: <path d="M12 20V5M5.5 11.5L12 5l6.5 6.5" />,
  // Everything goes up
  allin: <path d="M5.5 11L12 4.5l6.5 6.5M5.5 17L12 10.5l6.5 6.5M4 21h16" />
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[name]}</svg>
);

function Actions() {
  const can = choices();
  const { data } = poker;
  const [picked, setPicked] = useState<{ at: string; to: number } | null>(null);
  if (!can) return null;
  const at = `${data.hands} ${data.board.length} ${data.high}`;
  const to = Math.min(can.most, Math.max(can.least, picked?.at === at ? picked.to : can.least));
  const pick = (value: number) => setPicked({ at, to: Math.min(can.most, Math.max(can.least, Math.round(value / CHIPS[0]) * CHIPS[0])) });
  const pot = total(data) + can.call;
  return (
    <div className={css.actions}>
      {can.canRaise && can.most > can.least && (
        <div className={css.sizes}>
          <button type="button" onClick={() => pick(can.least)}>Ít nhất</button>
          <button type="button" onClick={() => pick(data.high + pot / 2)}>½ hũ</button>
          <button type="button" onClick={() => pick(data.high + pot)}>Cả hũ</button>
          <button type="button" onClick={() => pick(can.most)}>Tất tay</button>
          <p>
            {CHIPS.filter(v => can.least + v <= can.most).slice(-5).map(v => (
              <button key={v} type="button" aria-label={`Tố thêm ${n(v)}`} onClick={() => pick(to + v)}><Chip value={v} /></button>
            ))}
          </p>
        </div>
      )}
      <button type="button" className="btn btn-red" onClick={() => send('fold')}><Icon name="fold" />Bỏ bài</button>
      <button type="button" className="btn" onClick={() => send('call')}><Icon name={can.call ? 'call' : 'check'} />{can.call ? `Theo ${n(can.call)}` : 'Xem'}</button>
      {can.canRaise && <button type="button" className="btn btn-main" onClick={() => send('raise', to)}><Icon name={to === can.most ? 'allin' : 'raise'} />{to === can.most ? 'Tất tay' : `Tố ${n(to)}`}</button>}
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
        detail={`mù ${room!.bet}/${room!.bet * 2}`} onLeave={onLeave}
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
                <p className={css.pot}><Piles amount={total(data)} /><span>Hũ <b>{n(total(data))}</b></span></p>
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
            <div className={css.purse}>
              <Piles spread amount={data.hands ? me.chips : stack()} />
              <p>{hasCards && !me.folded && data.board.length > 0 ? `Bạn có ${handName(best([...me.cards, ...data.board])).toLowerCase()}` : ''}</p>
            </div>
            <Actions />
          </section>
        )}
      </div>
    </main>
  );
}
