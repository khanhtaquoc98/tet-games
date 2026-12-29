'use client';

import dynamic from 'next/dynamic';
import { diceText, GATE, type Move } from '@/lib/engine/cangua';
import { cangua, myMoves, type Rider } from '@/lib/games/cangua';
import { openDialog, untilStart, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import { Horse } from './Horse';
import { describe, Dice, Field } from './parts';
import css from './cangua.module.css';

const CaNguaTv = dynamic(() => import('./CaNguaTv'));

export default function CaNguaRoom({ onLeave }: { onLeave: () => void }) {
  useApp();
  return cangua.tv ? <CaNguaTv onLeave={onLeave} /> : <Table onLeave={onLeave} />;
}

const whereIs = (progress: number) =>
  progress < 0 ? 'chưa ra quân' : progress > GATE ? `bậc ${progress - GATE} trong chuồng` : progress === GATE ? 'tới cửa chuồng' : `còn ${GATE - progress} ô tới cửa`;

/** The board is on the TV: my horses in words, with the numbers they carry there. */
function Mine({ me }: { me: Rider }) {
  return (
    <div className={css.mine} data-color={me.color}>
      <p><b>{me.name}</b><Score value={me.roomScore} /></p>
      <ul>
        {me.horses.map((progress, i) => <li key={i}><Horse /><span><b>Ngựa {i + 1}</b> {whereIs(progress)}</span></li>)}
      </ul>
    </div>
  );
}

function Table({ onLeave }: { onLeave: () => void }) {
  const { room, isBoss: isHost, status, viewer } = useApp();
  const { data } = cangua;
  const { players, phase, turnId, dice, rolls, note, endsAt } = data;
  const me = cangua.me();
  const playing = status === 'playing';
  const turn = cangua.find(turnId);
  const mine = playing && !!me && turnId === me.id;
  const remote = cangua.isRemote();
  const moves = myMoves();
  const pick = (move: Move) => cangua.act({ t: 'move', horse: move.horse });

  const message = !playing
    ? (players.length < 2 ? 'Cần ít nhất 2 người.' : isHost ? 'Đủ người rồi, bắt đầu được.' : untilStart('Chờ chủ phòng bắt đầu.'))
    : note || (!mine ? `Tới lượt ${turn?.name ?? ''}` : phase === 'roll' ? 'Tới lượt bạn, đổ xúc xắc đi' : phase === 'move' ? `Đổ được ${diceText(dice)}, chọn ngựa để đi` : `Đổ được ${diceText(dice)}`);

  return (
    <main className={css.room}>
      <RoomBar
        detail={`${room!.bet} điểm mỗi ván`} onLeave={onLeave}
        items={[
          isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') },
          !playing && !room!.tvId && !viewer && !room!.tour && { label: 'Dùng máy này làm màn hình TV', run: () => cangua.toggleTv() }
        ]}
      />
      <div className={css.body} data-remote={remote || undefined}>
        {remote ? <Mine me={me!} /> : <Field onPick={pick} />}

        <section className={css.panel}>
          <div className={css.roll}>
            <Dice values={dice} rolls={rolls} />
            <p role="status">{message}</p>
            {playing && endsAt > 0 && <Clock key={endsAt} endsAt={endsAt} mine={mine} />}
          </div>
          <div className={css.actions}>
            {!playing && isHost && <button type="button" className="btn btn-main btn-big" disabled={players.length < 2} onClick={() => cangua.act({ t: 'start' })}>Bắt đầu</button>}
            {!playing && isHost && room!.allowBots && cangua.hasFreeSeat() && <button type="button" className="btn btn-big" onClick={() => cangua.addBot()}>Thêm bot</button>}
            {mine && phase !== 'move' && <button type="button" className="btn btn-main btn-big" disabled={phase !== 'roll'} onClick={() => cangua.act({ t: 'roll' })}>Đổ xúc xắc</button>}
            {moves.map(move => (
              <button key={move.horse} type="button" className="btn btn-main" onClick={() => pick(move)}>{remote && `Ngựa ${move.horse + 1}: `}{describe(move, me!.horses[move.horse])}</button>
            ))}
            {playing && !me && <p>{viewer || room!.tour ? 'Bạn đang xem bàn này.' : 'Ván đang chơi. Hết ván bạn sẽ được vào nếu còn chỗ.'}</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
