'use client';

import { cardName, rankOf, suitOf } from '@/lib/engine/binh';
import { holder, LAST, TUNG } from '@/lib/engine/catte';
import { catte, type Cat } from '@/lib/games/catte';
import { openDialog, useApp } from '@/lib/store';
import { Card } from '../poker/cards';
import felt from '../poker/poker.module.css';
import { Ring } from '../poker/Ring';
import { Score } from '../ui';
import css from './round.module.css';

const SUITS = ['bích', 'chuồn', 'rô', 'cơ'];

/** What is going on, in one line. */
export function headline() {
  const { phase, turnId, takerId, note, plays } = catte.data;
  const turn = catte.find(turnId);
  const mine = !!turn && turn === catte.me();
  if (phase === 'show') return note;
  if (phase === 'take') return `${catte.find(takerId)?.name ?? ''} ăn vòng này`;
  if (phase === 'last') return 'So lá chưng';
  if (phase === 'play') return mine ? (plays.length ? 'Tới lượt bạn' : 'Bạn ra bài trước') : `${plays.length ? 'Tới lượt' : 'Chờ'} ${turn?.name ?? ''}${plays.length ? '' : ' ra bài'}`;
  return '';
}

/** What has to be beaten. */
export function needs() {
  const { plays, phase, trick } = catte.data;
  const top = holder(plays);
  if (!top) return '';
  if (phase === 'last') return `Chất ${SUITS[suitOf(plays[0].card)]}, lớn nhất đang là ${cardName(top.card)}`;
  if (phase === 'show' && trick === LAST) return `So chất ${SUITS[suitOf(plays[0].card)]}, khác chất là thua`;
  if (phase !== 'play') return '';
  return rankOf(top.card) === 14 ? `${cardName(top.card)} là lớn nhất rồi` : `Cần lá ${SUITS[suitOf(top.card)]} lớn hơn ${cardName(top.card).split(' ')[0]}`;
}

function Seat({ player, place, mine }: { player: Cat; place: number; mine: boolean }) {
  const { isBoss: isHost, status } = useApp();
  const { plays, turnId, takerId, winnerId, trick, phase, endsAt } = catte.data;
  const play = plays.find(p => p.id === player.id);
  const turn = turnId === player.id && status === 'playing';
  const top = takerId ? takerId === player.id : holder(plays)?.id === player.id;
  const note = player.away ? 'Mất kết nối'
    : player.out ? 'Chết tùng'
    : phase === 'idle' ? (player.isHost ? 'Chủ phòng' : '')
    : player.won ? `Ăn ${player.won} vòng`
    : phase !== 'show' && trick <= TUNG ? 'Chưa tùng' : '';
  return (
    <li className={`${felt.seat} ${css.seat}`} data-place={place} data-mine={mine || undefined} data-turn={turn || undefined}
      data-out={player.out || undefined} data-won={(phase === 'show' && winnerId === player.id) || undefined}>
      <button type="button" className={felt.box} disabled={!isHost || mine} onClick={() => openDialog('person', player.id)}>
        <i className={felt.face} aria-hidden>{[...player.name][0]?.toUpperCase()}</i>
        <b>{player.name}</b>
        <span className={felt.total}><Score value={player.roomScore} /></span>
        <small data-tung={player.won > 0 || undefined}>{note}</small>
        {turn && phase === 'play' && <Ring key={`${trick} ${player.id}`} endsAt={endsAt} mine={mine} />}
      </button>
      {phase !== 'idle' && (
        <div className={`${felt.front} ${css.front}`} data-top={(!!play && top) || undefined} data-lost={(!!play && !top && (phase === 'last' || (phase === 'show' && trick === LAST))) || undefined}>
          {play
            ? <span key={trick} className={css.played} role={play.down ? 'img' : undefined} aria-label={play.down ? 'Lá úp' : undefined}><Card card={play.down ? undefined : play.card} /></span>
            : <span className={felt.slot} data-empty={player.out || undefined} />}
        </div>
      )}
    </li>
  );
}

/** Everyone on the rim, clockwise from me, with the card they played in front of them. `children` is my hand, in the middle. */
export function Round({ big, children }: { big?: boolean; children?: React.ReactNode }) {
  const { players, phase, trick, winnerId } = catte.data;
  const me = catte.me();
  const base = me ? players.indexOf(me) : 0;
  const count = players.length;
  const winner = phase === 'show' ? catte.find(winnerId) : null;
  return (
    <div className={`${felt.table} ${css.table}`} data-seats={count} data-big={big || undefined}>
      <ol className={felt.seats}>
        {players.map((p, i) => <Seat key={p.id} player={p} place={Math.round((i - base + count) % count * 8 / count)} mine={p === me} />)}
      </ol>
      <section className={felt.middle}>
        <div className={css.say} aria-live="polite">
          {phase !== 'idle' && !winner?.white && <small>Vòng {trick} trên {LAST}</small>}
          <b role="status">{headline()}</b>
          <span>{needs()}</span>
        </div>
        <div className={css.own}>{winner?.white ? <span className={css.white}>{winner.cards.map(c => <Card key={c} card={c} />)}</span> : children}</div>
      </section>
    </div>
  );
}
