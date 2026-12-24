'use client';

import { useEffect, useState } from 'react';
import { sound } from '@/lib/engine/audio.js';
import { best, change, handName } from '@/lib/engine/poker';
import { choices, inTour, isOut, isSeen, poker, send, showRanking, stack, total, type Gambler } from '@/lib/games/poker';
import { openDialog, untilStart, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { RoomBar, Score, Sheet } from '../ui';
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

/** The amber edge runs out with the time to act. */
function Ring({ endsAt, mine }: { endsAt: number; mine: boolean }) {
  const { room } = useApp();
  // Fixed when the turn begins: a later change would make the animation jump
  const [time] = useState(() => ({ all: room!.turnTime * 1000, left: endsAt - Date.now() }));
  useEffect(() => {
    if (!mine || !endsAt) return;
    const ticks = [5, 4, 3, 2, 1].map(s => time.left - s * 1000).filter(ms => ms > 0).map(ms => setTimeout(() => sound.playTick(), ms));
    return () => ticks.forEach(clearTimeout);
  }, [mine, endsAt > 0, time]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <i className={css.ring} aria-hidden
      style={endsAt ? { animationDuration: `${time.all}ms`, animationDelay: `${Math.min(0, time.left - time.all)}ms` } : { animation: 'none' }} />
  );
}

const handOf = (p: Gambler) => (poker.data.board.length ? handName(best([...p.cards, ...poker.data.board])) : '');

function Seat({ player, place, mine, hidden }: { player: Gambler; place: number; mine: boolean; hidden: boolean }) {
  const { isBoss: isHost } = useApp();
  const { data } = poker;
  const turn = data.turnId === player.id;
  const dealt = player.cards.length > 0 && data.phase !== 'idle';
  const over = data.phase === 'show';
  const seen = isSeen(player);
  const net = over ? player.net ?? 0 : 0;
  const playing = data.status === 'playing';
  const out = isOut(player);
  const hand = dealt && (seen || (mine && !hidden)) && (over || !player.folded) ? handOf(player) : '';
  const note = player.away ? 'Mất kết nối'
    : out && !dealt ? 'Hết chip'
    : over ? (dealt && player.folded && !seen ? 'Đã bỏ' : '')
      : hand ? hand
        : dealt ? player.last || (player.chips ? '' : 'All-in') : playing ? 'Chờ ván sau' : '';
  return (
    <li className={css.seat} data-place={place} data-mine={mine || undefined} data-turn={turn || undefined} data-out={(dealt && player.folded && !seen) || out || undefined} data-won={net > 0 || undefined}>
      <button type="button" className={css.box} disabled={!isHost || mine} onClick={() => openDialog('person', player.id)}>
        <i className={css.face} aria-hidden>{[...player.name][0]?.toUpperCase()}</i>
        <b>{player.name}</b>
        <span className={css.total}><Amount value={data.hands ? player.chips : stack()} /></span>
        <small>{net > 0 && <><Score value={net} delta /> </>}{note}</small>
        {turn && <Ring key={player.id + data.high + data.board.length} endsAt={data.endsAt} mine={mine} />}
      </button>
      {data.dealer === player.seat && data.hands > 0 && <i className={css.dealer} title="Người chia">D</i>}
      <div className={css.front}>
        {dealt && !mine && (!player.folded || seen) && (
          <span className={css.hole} data-seen={seen || undefined}><Card card={seen ? player.cards[0] : undefined} /><Card card={seen ? player.cards[1] : undefined} /></span>
        )}
        {over && !mine && hand && <strong className={css.made}>{hand}</strong>}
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
  show: <><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  hide: <><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" /><path d="M4 3l16 18" /></>,
  // Nothing to pay: a tick
  check: <path d="M4 12.5l5.5 5.5L20 6.5" />
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[name]}</svg>
);

function Ask({ title, text, yes, onYes, onClose }: { title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p>{text}</p>
      <div className={css.ask}>
        <button type="button" className="btn btn-big" onClick={onClose}>Quay lại</button>
        <button type="button" className="btn btn-main btn-big" onClick={() => { onClose(); onYes(); }}>{yes}</button>
      </div>
    </Sheet>
  );
}

/** x1 is the smallest raise allowed, x2 and x3 are two and three times that on top of the bet to match. One tap raises. */
function Actions() {
  const can = choices();
  const { data } = poker;
  const tour = !!useApp().room!.tour;
  const at = `${data.hands} ${data.board.length} ${data.high}`;
  const [sure, setSure] = useState(''); // the bet being answered, so the question goes away when that changes
  if (!can) return null;
  const chips = poker.me()!.chips;
  const callsAll = can.call === chips;
  return (
    <div className={css.actions}>
      {can.canRaise && (
        <div className={css.raises}>
          {[1, 2, 3].map(times => {
            const to = data.high + data.minRaise * times;
            return (
              <button key={times} type="button" disabled={to >= can.most} aria-label={`Tố x${times}, lên ${n(to)}`} onClick={() => send('raise', to)}>
                <span>Tố x{times}</span><small>{n(to)}</small>
              </button>
            );
          })}
          <button type="button" className={css.allin} onClick={() => setSure(at)}>
            <span>All-in</span><small>{n(can.most)}</small>
          </button>
        </div>
      )}
      <button type="button" className={css.fold} onClick={() => send('fold')}><Icon name="fold" />Bỏ bài</button>
      <button type="button" className={css.call} onClick={() => (callsAll ? setSure(at) : send('call'))}><Icon name={can.call ? 'call' : 'check'} />{can.call ? `Theo ${n(can.call)}` : 'Xem'}</button>
      {sure === at && (
        <Ask title="All-in?" text={`Bạn đặt hết ${n(chips)} chip. Nếu hết sạch chip, bạn ngồi xem tới hết ${tour ? 'game này' : 'tour'}.`} yes={`All-in ${n(chips)}`}
          onYes={() => (callsAll ? send('call') : send('raise', can.most))} onClose={() => setSure('')} />
      )}
    </div>
  );
}

function EndTour() {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-big" onClick={() => setAsking(true)}>Kết thúc tour</button>
      {asking && <Ask title="Kết thúc tour?" text="Cả bàn dừng lại và xếp hạng theo số chip đang có." yes="Kết thúc" onYes={() => poker.act({ t: 'end' })} onClose={() => setAsking(false)} />}
    </>
  );
}

export default function PokerRoom({ onLeave }: { onLeave: () => void }) {
  const { room, isBoss: isHost, status, viewer } = useApp();
  const { data } = poker;
  const me = poker.me();
  const playing = status === 'playing';
  const seats = room!.maxPlayers;
  const base = me?.seat ?? 0;
  const turn = poker.find(data.turnId);
  const hasCards = !!me?.cards.length && data.phase !== 'idle';
  const over = data.phase === 'show';
  const canShow = over && hasCards && !isSeen(me!);
  const canAdd = isHost && room!.allowBots && poker.hasFreeSeat();
  const touring = inTour(data);
  const [covered, setCovered] = useState(false);
  // Once the table may look at my cards there is nothing left to hide
  const hidden = covered && !(me && isSeen(me));
  const watching = !!me && isOut(me);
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
            {data.players.map(p => <Seat key={p.id} player={p} place={Math.round((p.seat - base + seats) % seats * 8 / seats)} mine={p === me} hidden={hidden} />)}
          </ol>
          <section className={css.middle} aria-live="polite">
            <div className={css.pot}>
              {data.phase !== 'idle' && <p>Hũ <b>{n(total(data))}</b><Piles amount={total(data)} /></p>}
            </div>
            <div className={css.board}>{[0, 1, 2, 3, 4].map(i => data.board[i] === undefined ? <span key={i} className={css.slot} /> : <Card key={i} card={data.board[i]} />)}</div>
            <p className={css.text} role="status">{text}</p>
            {me && hasCards && (
              <div className={css.own} data-won={(over && (me.net ?? 0) > 0) || undefined}>
                <div className={css.hand} data-out={(me.folded && !me.shown) || undefined} aria-label="Bài của bạn" role="group">
                  <Card card={hidden ? undefined : me.cards[0]} /><Card card={hidden ? undefined : me.cards[1]} />
                </div>
                {over && !hidden && (!me.folded || me.shown) && handOf(me) && <strong className={css.made}>{handOf(me)}</strong>}
              </div>
            )}
            {me && hasCards && !isSeen(me) && (
              <button type="button" className={css.cover} aria-label={covered ? 'Hiện bài của bạn' : 'Ẩn bài của bạn'} onClick={() => setCovered(!covered)}>
                <Icon name={covered ? 'show' : 'hide'} />{covered ? 'Hiện' : 'Ẩn'}
              </button>
            )}
          </section>
        </div>
        <section className={css.controls} aria-label="Nút của bạn">
          {watching && <p className={css.watching}>Bạn đã hết chip, ngồi xem tới khi hết {room!.tour ? 'game này' : 'tour'}.</p>}
          {playing ? <Actions key={data.turnId} /> : (
            <div className={css.start}>
              {touring && data.endsAt > 0 && <p className={css.next}>Tự chia ván mới sau <Clock endsAt={data.endsAt} mine={false} /> giây</p>}
              {canShow && <button type="button" className="btn btn-big" onClick={() => poker.act({ t: 'show' })}>Khoe bài</button>}
              {isHost ? (
                <>
                  <button type="button" className="btn btn-main btn-big" disabled={data.players.length < 2} onClick={() => poker.act({ t: 'start' })}>{data.players.length < 2 ? 'Cần ít nhất 2 người' : touring ? 'Chia ván tiếp' : data.ended ? 'Mở tour mới' : 'Chia bài'}</button>
                  {touring && <EndTour />}
                  {canAdd && !touring && <button type="button" className="btn btn-big" onClick={() => poker.addBot()}>Thêm bot</button>}
                </>
              ) : !(touring && data.endsAt) && <p>{data.ended && !room!.tour ? 'Hết tour. Chờ chủ phòng mở tour mới.' : untilStart('Chờ chủ phòng chia bài.')}</p>}
              {data.ended && !room!.tour && <button type="button" className="btn btn-big" onClick={showRanking}>Xếp hạng</button>}
            </div>
          )}
        </section>
      </div>
      <button type="button" className={css.leave} onClick={onLeave}>{viewer ? 'Thôi xem' : room!.tour ? 'Rời tour' : 'Rời bàn'}</button>
    </main>
  );
}
