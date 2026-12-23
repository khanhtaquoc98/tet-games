'use client';

import { useState } from 'react';
import { best, bestFive, change, CHIPS, handName } from '@/lib/engine/poker';
import { choices, isSeen, poker, send, stack, total, type Gambler } from '@/lib/games/poker';
import { openDialog, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import { Amount, Card, Chip, n } from './cards';
import css from './poker.module.css';

/** A pile per chip value, the biggest first. */
function Piles({ amount }: { amount: number }) {
  return (
    <span className={css.piles} aria-hidden>
      {change(amount).reverse().map(([value, count]) => (
        <span key={value} style={{ '--n': Math.min(count, 9) } as React.CSSProperties}>
          {Array.from({ length: Math.min(count, 9) }, (_, i) => <Chip key={i} value={value} level={i} plain={i < Math.min(count, 9) - 1} />)}
        </span>
      ))}
    </span>
  );
}

function Seat({ player, place, mine, five }: { player: Gambler; place: number; mine: boolean; five?: number[] }) {
  const { isHost } = useApp();
  const { data } = poker;
  const turn = data.turnId === player.id;
  const dealt = player.cards.length > 0 && data.phase !== 'idle';
  const over = data.phase === 'show';
  const seen = isSeen(player);
  const net = over ? player.net ?? 0 : 0;
  const playing = data.status === 'playing';
  const note = player.away ? 'Mất kết nối'
    : dealt && (seen || mine) && (over || !player.folded) && data.board.length ? handName(best([...player.cards, ...data.board]))
      : over ? (dealt && player.folded ? 'Đã bỏ' : '')
        : dealt ? player.last || (player.chips ? '' : 'All-in') : playing ? 'Chờ ván sau' : '';
  return (
    <li className={css.seat} data-place={place} data-mine={mine || undefined} data-turn={turn || undefined} data-out={(dealt && player.folded && !seen) || undefined} data-won={net > 0 || undefined}>
      <button type="button" className={css.box} disabled={!isHost || mine} onClick={() => openDialog('person', player.id)}>
        <i className={css.face} aria-hidden>{[...player.name][0]?.toUpperCase()}</i>
        <b>{player.name}</b>
        <span className={css.total}><Amount value={data.hands ? player.chips : stack()} /></span>
        <small>{net > 0 && <><Score value={net} delta /> </>}{note}</small>
        {turn && data.endsAt > 0 && <Clock key={data.endsAt} endsAt={data.endsAt} mine={mine} />}
      </button>
      {data.dealer === player.seat && data.hands > 0 && <i className={css.dealer} title="Người chia">D</i>}
      <div className={css.front}>
        {dealt && !mine && (!player.folded || seen) && (
          <span className={css.hole} data-seen={seen || undefined}><Card card={seen ? player.cards[0] : undefined} five={five} /><Card card={seen ? player.cards[1] : undefined} five={five} /></span>
        )}
        {player.bet > 0 && playing && <em className={css.bet}><Amount value={player.bet} /></em>}
      </div>
    </li>
  );
}

const ICONS = {
  // Two cards crossed out
  fold: <><rect x="3" y="5" width="9" height="13" rx="1.5" transform="rotate(-10 7.5 11.5)" /><path d="M14 5.5l5 .9a1.5 1.5 0 0 1 1.2 1.7l-1.4 8.4a1.5 1.5 0 0 1-1.7 1.2l-2.6-.4M3 21L21 3" /></>,
  // One chip put in to match
  call: <><circle cx="12" cy="8" r="5.5" /><path d="M12 5.5v5M9.5 8h5M4 17h16M4 21h16" /></>,
  // More on top
  raise: <path d="M12 20V5M5.5 11.5L12 5l6.5 6.5" />,
  // Nothing to pay: a tick
  check: <path d="M4 12.5l5.5 5.5L20 6.5" />
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[name]}</svg>
);

/** Pick how much with the slider or a shortcut, then press the raise button. */
function Actions() {
  const can = choices();
  const { data } = poker;
  const at = `${data.hands} ${data.board.length} ${data.high}`;
  const [picked, setPicked] = useState({ at: '', to: 0 });
  const [draft, setDraft] = useState<string | null>(null);
  if (!can) return null;
  const { least, most } = can;
  const fit = (value: number) => Math.min(most, Math.max(least, Math.round(value / CHIPS[0]) * CHIPS[0]));
  const to = picked.at === at ? fit(picked.to) : least;
  const pick = (value: number) => { setDraft(null); setPicked({ at, to: value }); };
  const pot = total(data) + can.call;
  const levels: [string, number][] = [['Thấp nhất', least], ['½ hũ', fit(data.high + pot / 2)], ['Hũ', fit(data.high + pot)], ['2x hũ', fit(data.high + pot * 2)], ['All-in', most]];
  const active = to === most ? 4 : levels.findIndex(([, value]) => value === to);
  return (
    <div className={css.actions}>
      {can.canRaise && (
        <>
          <input
            type="range" className={css.slider} aria-label="Mức tố" aria-valuetext={n(to)} min={least} max={most} step={CHIPS[0]} value={to} disabled={least === most}
            style={{ '--p': `${least === most ? 100 : (to - least) / (most - least) * 100}%` } as React.CSSProperties}
            onChange={e => pick(Number(e.target.value))}
          />
          <div className={css.levels}>
            {levels.map(([label, value], i) => <button key={label} type="button" aria-pressed={active === i} onClick={() => pick(value)}>{label}</button>)}
            <input
              className={css.amount} aria-label="Nhập mức tố" inputMode="numeric" value={draft ?? n(to)}
              onFocus={() => setDraft(String(to))}
              onChange={e => setDraft(e.target.value.replace(/\D/g, ''))}
              onBlur={() => (draft ? pick(Number(draft)) : setDraft(null))}
              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            />
          </div>
        </>
      )}
      <button type="button" className={css.fold} onClick={() => send('fold')}><Icon name="fold" />Bỏ bài</button>
      <button type="button" className={css.call} onClick={() => send('call')}><Icon name={can.call ? 'call' : 'check'} />{can.call ? `Theo ${n(can.call)}` : 'Xem'}</button>
      {can.canRaise && <button type="button" className={css.raise} onClick={() => send('raise', to)}><Icon name="raise" />{to === most ? `All-in ${n(most)}` : `Tố lên ${n(to)}`}</button>}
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
  const turn = poker.find(data.turnId);
  const hasCards = !!me?.cards.length && data.phase !== 'idle';
  const over = data.phase === 'show';
  const winner = over ? data.players.filter(p => p.cards.length && (p.net ?? 0) > 0).sort((a, b) => b.net! - a.net!)[0] : undefined;
  // The winning five stand out once the winner's cards are on the table
  const five = winner && isSeen(winner) && data.board.length > 2 ? bestFive([...winner.cards, ...data.board]) : undefined;
  const canShow = over && hasCards && !isSeen(me!);
  const canAdd = isHost && room!.allowBots && poker.hasFreeSeat();
  const text = over ? data.note
    : turn ? (turn === me ? 'Tới lượt bạn' : `Tới lượt ${turn.name}`)
      : playing ? (data.open ? 'Hết người tố, lật bài' : 'Chia bài tiếp') : '';
  return (
    <main className={css.room}>
      <RoomBar
        detail={`mù ${room!.bet}/${room!.bet * 2}`} onLeave={onLeave}
        items={[
          isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') },
          canAdd && { label: 'Thêm bot', run: () => poker.addBot() }
        ]}
      />
      <div className={css.body}>
        <div className={css.table} data-seats={seats} data-over={over || undefined}>
          <ol className={css.seats}>
            {data.players.map(p => <Seat key={p.id} player={p} place={Math.round((p.seat - base + seats) % seats * 8 / seats)} mine={p === me} five={p === winner ? five : undefined} />)}
          </ol>
          <section className={css.middle} aria-live="polite">
            <div className={css.pot}>
              {data.phase !== 'idle' && <p>Hũ <b>{n(total(data))}</b><Piles amount={total(data)} /></p>}
              {winner && winner !== me && isSeen(winner) && (
                <div className={css.winner}><Card card={winner.cards[0]} five={five} /><Card card={winner.cards[1]} five={five} /></div>
              )}
            </div>
            <div className={css.board}>{[0, 1, 2, 3, 4].map(i => data.board[i] === undefined ? <span key={i} className={css.slot} /> : <Card key={i} card={data.board[i]} five={five} />)}</div>
            <p className={css.text} role="status">{text}</p>
            {me && hasCards && (
              <div className={css.hand} data-out={(me.folded && !me.shown) || undefined} aria-label="Bài của bạn" role="group">
                <Card card={me.cards[0]} five={winner === me ? five : undefined} /><Card card={me.cards[1]} five={winner === me ? five : undefined} />
              </div>
            )}
          </section>
        </div>
        <section className={css.controls} aria-label="Nút của bạn">
          {playing ? <Actions key={data.turnId} /> : (
            <div className={css.start}>
              {canShow && <button type="button" className="btn btn-big" onClick={() => poker.act({ t: 'show' })}>Khoe bài</button>}
              {isHost ? (
                <>
                  <button type="button" className="btn btn-main btn-big" disabled={data.players.length < 2} onClick={() => poker.act({ t: 'start' })}>{data.players.length < 2 ? 'Cần ít nhất 2 người' : data.hands ? 'Chia ván mới' : 'Chia bài'}</button>
                  {canAdd && <button type="button" className="btn btn-big" onClick={() => poker.addBot()}>Thêm bot</button>}
                </>
              ) : <p>Chờ chủ phòng chia bài.</p>}
            </div>
          )}
        </section>
      </div>
      <button type="button" className={css.leave} onClick={onLeave}>Rời bàn</button>
    </main>
  );
}
