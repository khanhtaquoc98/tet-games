'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { FACES } from '@/lib/engine/baucua';
import { baucua, totalOf } from '@/lib/games/baucua';
import { openDialog, useApp } from '@/lib/store';
import { Person } from '../board/People';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import { Bowl, Face } from './parts';
import css from './baucua.module.css';

const BauCuaTv = dynamic(() => import('./BauCuaTv'));

export default function BauCuaRoom({ onLeave }: { onLeave: () => void }) {
  useApp();
  return baucua.tv ? <BauCuaTv onLeave={onLeave} /> : <Table onLeave={onLeave} />;
}

function Table({ onLeave }: { onLeave: () => void }) {
  const { room, isBoss: isHost, viewer } = useApp();
  const [chip, setChip] = useState(1);
  const { data } = baucua;
  const { phase, players, dice, endsAt } = data;
  const me = baucua.me();
  const banker = baucua.find(data.bankerId);
  const isBanker = !!me && me === banker;
  const canBet = phase === 'bet' && !!me && !isBanker;
  const unit = room!.bet;
  const remote = baucua.isRemote(); // bowl and other people's chips are on the TV
  const someoneBet = players.some(p => totalOf(p.bets) > 0);

  const message = !me ? (viewer || room!.tour ? 'Bạn đang xem bàn này.' : 'Bàn đã đủ người, bạn đang xem.')
    : phase === 'bet' ? (isBanker ? (room!.tour ? 'Ván này bạn làm cái. Hết giờ sẽ tự mở bát.' : 'Chờ mọi người đặt rồi mở bát.') : `Chọn thẻ rồi bấm vào ô muốn đặt. Bạn đã đặt ${totalOf(me.bets)}.`)
    : phase === 'result' ? (me.net ? `Bạn ${me.net > 0 ? 'ăn' : 'thua'} ${Math.abs(me.net)} điểm.` : 'Ván này bạn huề.') + (isBanker || room!.tour ? '' : ` Chờ ${banker?.name} lắc.`)
    : room!.tour ? 'Ván đầu tự bắt đầu, chờ chút.'
    : isBanker ? (players.length < 2 ? 'Bạn là nhà cái. Chờ thêm người vào.' : 'Bạn là nhà cái.') : `Chờ nhà cái ${banker?.name} lắc.`;

  return (
    <main className={css.room}>
      <RoomBar
        detail={`${unit} điểm mỗi thẻ nhỏ`} onLeave={onLeave}
        items={[
          isHost && phase !== 'bet' && { label: 'Cài đặt phòng', run: () => openDialog('settings') },
          phase !== 'bet' && !room!.tvId && !viewer && !room!.tour && { label: 'Dùng máy này làm màn hình TV', run: () => baucua.toggleTv() },
          isHost && room!.allowBots && baucua.hasFreeSeat() && { label: 'Thêm bot', run: () => baucua.addBot() }
        ]}
      />
      <div className={css.body} data-remote={remote || undefined}>
        <section className={css.stage}>
          {!remote && <Bowl />}
          <p className={css.message} role="status">{message}{endsAt > 0 && phase === 'bet' && <Clock key={endsAt} endsAt={endsAt} mine={canBet} />}</p>
        </section>

        <ul className={css.board}>
          {FACES.map((face, i) => {
            const mine = me?.bets[i] ?? 0;
            const all = players.reduce((sum, p) => sum + p.bets[i], 0);
            const hits = dice?.filter(d => d === i).length ?? 0;
            return (
              <li key={face.id}>
                <button
                  type="button" disabled={!canBet} data-hit={hits || undefined} data-miss={dice && !hits ? true : undefined}
                  aria-label={`${face.name}, bạn đặt ${mine}, cả bàn đặt ${all}${hits ? `, ra ${hits} hột` : ''}`}
                  onClick={() => baucua.act({ t: 'bet', face: i, amount: chip * unit })}
                >
                  <Face face={i} />
                  <b>{face.name}{hits > 1 && ` ×${hits}`}</b>
                  {mine > 0 && <span className={css.chip}>{mine}</span>}
                  {!remote && all > mine && <small>Cả bàn {all}</small>}
                </button>
              </li>
            );
          })}
        </ul>

        <section className={css.controls}>
          {room!.tour && !canBet ? null : isBanker ? (
            phase === 'bet'
              ? <button type="button" className="btn btn-main btn-big" onClick={() => baucua.act({ t: 'open' })}>{someoneBet ? 'Mở bát' : 'Mở bát, chưa ai đặt'}</button>
              : <>
                <button type="button" className="btn btn-main btn-big" disabled={players.length < 2} onClick={() => baucua.act({ t: 'start' })}>{phase === 'idle' ? 'Lắc' : 'Lắc ván mới'}</button>
                {players.length > 1
                  ? <button type="button" className="btn btn-big" onClick={() => baucua.act({ t: 'pass' })}>Nhường cái</button>
                  : isHost && room!.allowBots && <button type="button" className="btn btn-big" onClick={() => baucua.addBot()}>Thêm bot</button>}
              </>
          ) : canBet && (
            <>
              <div role="group" aria-label="Chọn thẻ" className={css.chips}>
                {[1, 2, 5].map(n => (
                  <button key={n} type="button" className={css.chip} data-size={n} aria-pressed={chip === n} aria-label={`Thẻ ${n * unit} điểm`} onClick={() => setChip(n)}>{n * unit}</button>
                ))}
              </div>
              <button type="button" className="btn btn-big" disabled={!totalOf(me!.bets)} onClick={() => baucua.act({ t: 'clear' })}>Rút lại hết</button>
            </>
          )}
        </section>

        <section className="people" aria-label="Người chơi">
          {(remote ? [me!] : players).map(p => (
            <Person key={p.id} player={p} on={p === banker} note={p === banker ? 'Nhà cái' : p.net === null ? (totalOf(p.bets) ? `Đặt ${totalOf(p.bets)}` : 'Chưa đặt') : undefined} />
          ))}
        </section>
        {phase === 'result' && !remote && (
          <ul className={css.nets} aria-label="Kết quả ván này">
            {players.filter(p => p.net).map(p => <li key={p.id}>{p.name} <Score value={p.net!} delta /></li>)}
          </ul>
        )}
      </div>
    </main>
  );
}
