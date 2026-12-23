'use client';

import { useEffect, useState } from 'react';
import { countHome, GATE, laneCells, placeOf, TRACK_CELLS, YARDS, type Move } from '@/lib/engine/cangua';
import { cangua, COLORS, myMoves, type Rider } from '@/lib/games/cangua';
import { openDialog, useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { RoomBar, Score } from '../ui';
import { Horse } from './Horse';
import css from './cangua.module.css';

const at = ([row, col]: [number, number]) => ({ gridArea: `${row + 1} / ${col + 1}` });
const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** Walks cell by cell to where the game says it is; a kicked horse goes straight back. */
function Piece({ color, horse, progress, onPick }: { color: number; horse: number; progress: number; onPick?: () => void }) {
  const [shown, setShown] = useState(progress);
  useEffect(() => {
    if (shown === progress) return;
    const isWalk = shown >= 0 && progress > shown;
    // A horse that was kicked waits until the other one has arrived
    const timer = setTimeout(() => setShown(isWalk ? shown + 1 : progress), isWalk ? 110 : progress < 0 ? 500 : 0);
    return () => clearTimeout(timer);
  }, [shown, progress]);
  const [row, col] = placeOf(color, horse, shown);
  return (
    <button
      type="button" className={css.horse} data-color={color} disabled={!onPick} onClick={onPick}
      style={{ transform: `translate(${col * 100}%, ${row * 100}%)` }}
      aria-label={`Ngựa ${horse + 1} màu ${COLORS[color].toLowerCase()}`}
    >
      <Horse />
    </button>
  );
}

function Die({ value, rolls }: { value: number; rolls: number }) {
  return (
    <span key={rolls} className={css.die} data-rolled={rolls > 0 || undefined} role="img" aria-label={`Xúc xắc ${value}`}>
      {Array.from({ length: 9 }, (_, i) => <i key={i} data-on={PIPS[value].includes(i) || undefined} data-red={value === 1 || value === 4 || undefined} />)}
    </span>
  );
}

function Yard({ color, player }: { color: number; player?: Rider }) {
  const { isHost, user } = useApp();
  const { turnId, status } = cangua.data;
  const [row, col] = YARDS[color];
  return (
    <button
      type="button" className={css.yard} data-color={color} data-turn={(!!player && turnId === player.id) || undefined} data-empty={!player || undefined}
      style={{ gridArea: `${row + 1} / ${col + 1} / span 6 / span 6` }}
      disabled={!player || !isHost || player.id === user?.id} onClick={() => openDialog('person', player!.id)}
    >
      {player ? (
        <span>
          <b>{player.name}</b>
          <small><Score value={player.roomScore} />{status === 'playing' && `, ${countHome(player.horses)}/${player.horses.length} về`}</small>
        </span>
      ) : <span>Trống</span>}
    </button>
  );
}

function describe(move: Move, from: number) {
  if (move.kicks) return `Đá ngựa ${cangua.data.players.find(p => p.color === move.kicks!.color)?.name}`;
  if (from === -1) return 'Ra quân';
  if (move.to > GATE) return `Lên bậc ${move.to - GATE}`;
  if (move.to === GATE) return 'Tới cửa chuồng';
  return `Đi ${move.to - from}, còn ${GATE - move.to} ô`;
}

export default function CaNguaRoom({ onLeave }: { onLeave: () => void }) {
  const { room, isHost, status } = useApp();
  const { data } = cangua;
  const { players, phase, turnId, die, rolls, note, endsAt } = data;
  const me = cangua.me();
  const playing = status === 'playing';
  const turn = cangua.find(turnId);
  const mine = playing && !!me && turnId === me.id;
  const moves = myMoves();
  const pick = (move: Move) => cangua.act({ t: 'move', horse: move.horse });

  const message = !playing
    ? (players.length < 2 ? 'Cần ít nhất 2 người.' : isHost ? 'Đủ người rồi, bắt đầu được.' : 'Chờ chủ phòng bắt đầu.')
    : note || (!mine ? `Tới lượt ${turn?.name ?? ''}` : phase === 'roll' ? 'Tới lượt bạn, đổ xúc xắc đi' : phase === 'move' ? `Đổ được ${die}, chọn ngựa để đi` : `Đổ được ${die}`);

  return (
    <main className={css.room}>
      <RoomBar
        detail={`${room!.bet} điểm mỗi ván`} onLeave={onLeave}
        items={[isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') }]}
      />
      <div className={css.body}>
        <div className={css.board}>
          <div className={css.grid}>
            {[0, 1, 2, 3].map(color => <Yard key={color} color={color} player={players.find(p => p.color === color)} />)}
            {TRACK_CELLS.map((cell, i) => <i key={i} className={css.cell} style={at(cell)} data-color={i % 14 === 0 ? i / 14 : i % 14 === 13 ? (Math.floor(i / 14) + 1) % 4 : undefined} data-start={i % 14 === 0 || undefined} />)}
            {[0, 1, 2, 3].map(color => laneCells(color).map((cell, i) => <i key={`${color}-${i}`} className={`${css.cell} ${css.lane}`} style={at(cell)} data-color={color}>{i + 1}</i>))}
            <i className={css.goal} style={at([7, 7])} />
          </div>
          {players.map(p => p.horses.map((progress, horse) => {
            const move = p === me ? moves.find(m => m.horse === horse) : undefined;
            return <Piece key={`${p.color}-${horse}`} color={p.color} horse={horse} progress={progress} onPick={move && (() => pick(move))} />;
          }))}
        </div>

        <section className={css.panel}>
          <div className={css.roll}>
            <Die value={die} rolls={rolls} />
            <p role="status">{message}</p>
            {playing && endsAt > 0 && <Clock key={endsAt} endsAt={endsAt} mine={mine} />}
          </div>
          <div className={css.actions}>
            {!playing && isHost && <button type="button" className="btn btn-main btn-big" disabled={players.length < 2} onClick={() => cangua.act({ t: 'start' })}>Bắt đầu</button>}
            {!playing && isHost && room!.allowBots && cangua.hasFreeSeat() && <button type="button" className="btn btn-big" onClick={() => cangua.addBot()}>Thêm bot</button>}
            {mine && phase !== 'move' && <button type="button" className="btn btn-main btn-big" disabled={phase !== 'roll'} onClick={() => cangua.act({ t: 'roll' })}>Đổ xúc xắc</button>}
            {moves.map(move => (
              <button key={move.horse} type="button" className="btn btn-main" onClick={() => pick(move)}>{describe(move, me!.horses[move.horse])}</button>
            ))}
            {playing && !me && <p>Ván đang chơi. Hết ván bạn sẽ được vào nếu còn chỗ.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
