'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { cardName } from '@/lib/engine/binh';
import { beats, holder, LAST } from '@/lib/engine/catte';
import { catte, type Cat } from '@/lib/games/catte';
import { openDialog, untilStart, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { Card } from '../poker/cards';
import felt from '../poker/poker.module.css';
import { RoomBar, Score } from '../ui';
import { headline, needs, Round } from './Round';
import css from './catte.module.css';

const CatteTv = dynamic(() => import('./CatteTv'));

export default function CatteRoom({ onLeave }: { onLeave: () => void }) {
  useApp();
  return catte.tv ? <CatteTv onLeave={onLeave} /> : <Table onLeave={onLeave} />;
}

const ICONS = {
  // A card laid face down
  down: <><rect x="6" y="3" width="12" height="13" rx="2" /><path d="M9 6l6 7M15 6l-6 7M12 18v4M9.5 20l2.5 2.5 2.5-2.5" /></>,
  // A card thrown on top
  play: <><rect x="6" y="9" width="12" height="13" rx="2" /><path d="M12 7V1.5M9 4.5l3-3 3 3" /></>
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[name]}</svg>
);

/** The card chosen from my hand and what may be done with it. */
function useHand(me: Cat | null) {
  const [picked, setPicked] = useState<number | null>(null);
  const { phase, turnId, plays, trick } = catte.data;
  const duo = !!me && !me.out && phase !== 'idle' && trick === LAST - 1 && me.cards.length === 2;
  // Of the last two one is always in front
  const card = picked !== null && me?.cards.includes(picked) ? picked : duo ? me.cards[0] : null;
  const high = holder(plays)?.card;
  return {
    card, setPicked, high, duo,
    mine: !!me && phase === 'play' && turnId === me.id,
    wins: (c: number) => high === undefined || beats(c, high)
  };
}
type HandState = ReturnType<typeof useHand>;

function Hand({ me, hand: { card, setPicked, mine, wins } }: { me: Cat; hand: HandState }) {
  const dim = mine && me.cards.some(wins);
  return (
    <ul className={css.hand} data-out={me.out || undefined} aria-label="Bài của bạn">
      {me.cards.map(c => (
        <li key={c}>
          <button type="button" aria-label={cardName(c)} aria-pressed={card === c} data-weak={(dim && !wins(c)) || undefined} disabled={me.out} onClick={() => setPicked(card === c ? null : c)}>
            <Card card={c} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The last two cards, one over the other: the front one goes now, the other is kept for the showdown. */
function Duo({ me, hand: { card, setPicked, mine, wins } }: { me: Cat; hand: HandState }) {
  const back = me.cards.find(c => c !== card)!;
  return (
    <div className={css.duo}>
      <div className={css.pair}>
        {me.cards.map(c => (
          <button key={c} type="button" data-front={c === card || undefined} disabled={me.out} onClick={() => setPicked(back)}
            aria-label={c === card ? `${cardName(c)} đang nằm trước, chạm để đổi` : `Đưa ${cardName(c)} ra trước`}><Card card={c} /></button>
        ))}
      </div>
      <button type="button" className={css.swap} disabled={me.out} onClick={() => setPicked(back)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 9.5h14M14.5 5.5l4 4-4 4M20 16H6M9.5 12.5L6 16l3.5 3.5" /></svg>
        Đổi lá
      </button>
      <button type="button" className={css.show} disabled={!mine} onClick={() => { catte.act({ t: 'play', card, down: !wins(card!) }); setPicked(null); }}>So bài</button>
    </div>
  );
}

function Actions({ me, hand: { card, setPicked, high, mine, wins, duo } }: { me: Cat; hand: HandState }) {
  const send = (down: boolean) => {
    catte.act({ t: 'play', card, down });
    setPicked(null);
  };
  const hint = me.out ? 'Bạn chết tùng, chờ hết ván'
    : duo ? `${wins(card!) || !mine ? 'Ra' : 'Úp'} ${cardName(card!)} trước, chưng ${cardName(me.cards.find(c => c !== card)!)}`
    : !mine ? ''
    : card === null ? (high === undefined ? 'Chọn một lá để ra' : me.cards.some(wins) ? 'Chọn lá để đánh, hoặc úp' : 'Không có lá lớn hơn, chọn lá để úp')
    : wins(card) ? cardName(card) : `${cardName(card)} chỉ úp được`;
  return (
    <>
      <p className={css.hint} role="status">{hint}</p>
      <div className={`${felt.actions} ${css.actions}`} hidden={catte.data.trick >= LAST - 1}>
        <button type="button" className={felt.fold} disabled={!mine || card === null || high === undefined} onClick={() => send(true)}><Icon name="down" />Úp</button>
        <button type="button" className={felt.call} disabled={!mine || card === null || !wins(card)} onClick={() => send(false)}><Icon name="play" />Đánh</button>
      </div>
    </>
  );
}

/** The table is on the TV: here only how I stand and what has to be beaten. */
function Status({ me }: { me: Cat }) {
  const { phase, turnId, endsAt, trick } = catte.data;
  const mine = turnId === me.id;
  return (
    <div className={css.status} data-turn={mine || undefined}>
      <p><b>{me.name}</b><Score value={me.roomScore} />{me.won > 0 && <span>Ăn {me.won} vòng</span>}</p>
      {phase !== 'idle' && <small>Vòng {trick} trên 6</small>}
      <strong>{headline() || 'Nhìn bàn chung trên TV'}</strong>
      <span>{needs()}</span>
      {mine && endsAt > 0 && <Clock key={endsAt} endsAt={endsAt} mine />}
    </div>
  );
}

function Table({ onLeave }: { onLeave: () => void }) {
  const { room, isBoss: isHost, status, viewer } = useApp();
  const { players, phase, order } = catte.data;
  const me = catte.me();
  const hand = useHand(me);
  const playing = status === 'playing';
  const remote = catte.isRemote();
  const short = players.length < 2;
  const dealt = playing && !!me && order.includes(me.id);
  const cards = dealt && (hand.duo ? <Duo me={me} hand={hand} /> : <Hand me={me} hand={hand} />);
  return (
    <main className={felt.room}>
      <RoomBar
        detail={`${room!.bet} điểm mỗi ván`} onLeave={onLeave}
        items={[
          isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') },
          !playing && !room!.tvId && !viewer && !room!.tour && { label: 'Dùng máy này làm màn hình TV', run: () => catte.toggleTv() }
        ]}
      />
      <div className={felt.body}>
        {remote
          ? <div className={css.remote}><Status me={me!} />{cards}</div>
          : <Round>{cards}</Round>}
        <section className={`${felt.controls} ${css.controls}`} aria-label="Nút của bạn">
          {dealt ? <Actions me={me!} hand={hand} />
            : playing ? <p className={felt.watching}>{viewer || room!.tour ? 'Bạn đang xem bàn này.' : 'Ván đang chơi. Hết ván bạn sẽ được vào nếu còn chỗ.'}</p>
            : (
              <div className={felt.start}>
                {isHost ? (
                  <>
                    <button type="button" className="btn btn-main btn-big" disabled={short} onClick={() => catte.act({ t: 'start' })}>{short ? 'Cần ít nhất 2 người' : phase === 'show' ? 'Chia ván mới' : 'Chia bài'}</button>
                    {room!.allowBots && catte.hasFreeSeat() && <button type="button" className="btn btn-big" onClick={() => catte.addBot()}>Thêm bot</button>}
                  </>
                ) : <p>{untilStart('Chờ chủ phòng chia bài.')}</p>}
              </div>
            )}
        </section>
      </div>
    </main>
  );
}
