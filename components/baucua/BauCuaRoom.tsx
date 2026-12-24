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
  const canBet = phase === 'bet' && !!me;
  const runs = isHost && !!me; // decides when the machine shakes
  const unit = room!.bet;
  const remote = baucua.isRemote(); // bowl and other people's chips are on the TV

  const next = room!.tour || phase !== 'result' ? '' : data.auto ? ' Máy sắp lắc ván mới.' : isHost ? ' Máy đang tạm dừng.' : ' Chờ chủ phòng cho lắc tiếp.';
  const message = phase === 'bet' && me ? `Chọn thẻ rồi bấm vào ô muốn đặt. Bạn đã đặt ${totalOf(me.bets)}.`
    : !me ? (viewer || room!.tour ? 'Bạn đang xem bàn này.' : 'Bàn đã đủ người, bạn đang xem.')
    : phase === 'result' ? (me.net ? `Bạn ${me.net > 0 ? 'ăn' : 'thua'} ${Math.abs(me.net)} điểm.` : 'Ván này bạn huề.') + next
    : room!.tour ? 'Ván đầu tự bắt đầu, chờ chút.'
    : isHost ? 'Máy làm cái, ai cũng được đặt. Bấm Bắt đầu để máy lắc.' : 'Chờ chủ phòng bắt đầu.';

  return (
    <main className={css.room}>
      <RoomBar
        detail={`${unit} điểm mỗi thẻ nhỏ`} onLeave={onLeave}
        items={[
          isHost && phase !== 'bet' && { label: 'Cài đặt phòng', run: () => openDialog('settings') },
          phase !== 'bet' && !room!.tvId && !viewer && !room!.tour && { label: 'Dùng máy này làm màn hình TV', run: () => baucua.toggleTv() },
          runs && phase === 'bet' && data.auto && { label: 'Dừng sau ván này', run: () => baucua.act({ t: 'pause' }) },
          isHost && room!.allowBots && baucua.hasFreeSeat() && { label: 'Thêm bot', run: () => baucua.addBot() }
        ]}
      />
      <div className={css.body} data-remote={remote || undefined}>
        <section className={css.stage}>
          {!remote && <Bowl />}
          <p className={css.message} role="status">{message}{endsAt > 0 && <Clock key={endsAt} endsAt={endsAt} mine={canBet} />}</p>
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
                  <span className={css.name}><b>{face.name}{hits > 1 && ` ×${hits}`}</b>{!remote && all > mine && <small>Cả bàn {all}</small>}</span>
                  {mine > 0 && <span className={css.chip}>{mine}</span>}
                </button>
              </li>
            );
          })}
        </ul>

        <section className={css.controls}>
          {canBet && (
            <>
              <div role="group" aria-label="Chọn thẻ" className={css.chips}>
                {[1, 2, 5].map(n => (
                  <button key={n} type="button" className={css.chip} data-size={n} aria-pressed={chip === n} aria-label={`Thẻ ${n * unit} điểm`} onClick={() => setChip(n)}>{n * unit}</button>
                ))}
              </div>
              <button type="button" className="btn btn-big" disabled={!totalOf(me!.bets)} onClick={() => baucua.act({ t: 'clear' })}>Rút lại hết</button>
              {runs && <button type="button" className="btn btn-big" onClick={() => baucua.act({ t: 'open' })}>Mở bát luôn</button>}
            </>
          )}
          {runs && phase !== 'bet' && (
            <>
              <button type="button" className="btn btn-main btn-big" onClick={() => baucua.act({ t: 'start' })}>{phase === 'idle' ? 'Bắt đầu' : data.auto ? 'Lắc luôn' : 'Lắc tiếp'}</button>
              {data.auto && <button type="button" className="btn btn-big" onClick={() => baucua.act({ t: 'pause' })}>Tạm dừng</button>}
              {phase === 'idle' && players.length < 2 && room!.allowBots && <button type="button" className="btn btn-big" onClick={() => baucua.addBot()}>Thêm bot</button>}
            </>
          )}
        </section>

        <section className="people" aria-label="Người chơi">
          {(remote ? [me!] : players).map(p => (
            <Person key={p.id} player={p} note={phase === 'idle' ? undefined : p.net === null ? (totalOf(p.bets) ? `Đặt ${totalOf(p.bets)}` : 'Chưa đặt') : undefined} />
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
