'use client';

import { useEffect, useState } from 'react';
import { countHome, GATE, laneCells, placeOf, TRACK_CELLS, YARDS, type Move } from '@/lib/engine/cangua';
import { cangua, COLORS, movesNow, type Rider } from '@/lib/games/cangua';
import { openDialog, useApp } from '@/lib/store';
import { Score } from '../ui';
import { Horse } from './Horse';
import css from './cangua.module.css';

const at = ([row, col]: [number, number]) => ({ gridArea: `${row + 1} / ${col + 1}` });
const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** Walks cell by cell to where the game says it is; a kicked horse goes straight back. */
function Piece({ color, horse, progress, can, numbered, onPick }: {
  color: number; horse: number; progress: number; can: boolean; numbered: boolean; onPick?: () => void;
}) {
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
      type="button" className={css.horse} data-color={color} data-can={can || undefined} disabled={!onPick} onClick={onPick}
      style={{ transform: `translate(${col * 100}%, ${row * 100}%)` }}
      aria-label={`Ngựa ${horse + 1} màu ${COLORS[color].toLowerCase()}`}
    >
      <Horse />
      {numbered && <em>{horse + 1}</em>}
    </button>
  );
}

export function Dice({ values, rolls }: { values: number[]; rolls: number }) {
  return <span className={css.dice}>{values.map((value, i) => <Die key={i} value={value} rolls={rolls} />)}</span>;
}

function Die({ value, rolls }: { value: number; rolls: number }) {
  return (
    <span key={rolls} className={css.die} data-rolled={rolls > 0 || undefined} role="img" aria-label={`Xúc xắc ${value}`}>
      {Array.from({ length: 9 }, (_, i) => <i key={i} data-on={PIPS[value].includes(i) || undefined} data-red={value === 1 || value === 4 || undefined} />)}
    </span>
  );
}

function Yard({ color, player }: { color: number; player?: Rider }) {
  const { isBoss: isHost, user } = useApp();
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
          {player.away && <small>Mất kết nối</small>}
          <small><Score value={player.roomScore} />{status === 'playing' && `, ${countHome(player.horses)}/${player.horses.length} về`}</small>
        </span>
      ) : <span>Trống</span>}
    </button>
  );
}

export function describe(move: Move, from: number) {
  if (move.kicks) return `Đá ngựa ${cangua.data.players.find(p => p.color === move.kicks!.color)?.name}`;
  if (from === -1) return 'Ra quân';
  if (move.to > GATE) return `Lên bậc ${move.to - GATE}`;
  if (move.to === GATE) return 'Tới cửa chuồng';
  return `Đi ${move.to - from}, còn ${GATE - move.to} ô`;
}

/** The board. Without `onPick` it is only looked at, and horses carry the numbers phones refer to. */
export function Field({ onPick }: { onPick?: (move: Move) => void }) {
  const { user } = useApp();
  const { players, turnId } = cangua.data;
  const moves = movesNow();
  return (
    <div className={css.board}>
      <div className={css.grid}>
        {[0, 1, 2, 3].map(color => <Yard key={color} color={color} player={players.find(p => p.color === color)} />)}
        {TRACK_CELLS.map((cell, i) => <i key={i} className={css.cell} style={at(cell)} data-color={i % 14 === 0 ? i / 14 : i % 14 === 13 ? (Math.floor(i / 14) + 1) % 4 : undefined} data-start={i % 14 === 0 || undefined} />)}
        {[0, 1, 2, 3].map(color => laneCells(color).map((cell, i) => <i key={`${color}-${i}`} className={`${css.cell} ${css.lane}`} style={at(cell)} data-color={color}>{i + 1}</i>))}
        <i className={css.goal} style={at([7, 7])} />
      </div>
      {players.map(p => p.horses.map((progress, horse) => {
        const move = p.id === turnId ? moves.find(m => m.horse === horse) : undefined;
        return (
        <Piece
          key={`${p.color}-${horse}`} color={p.color} horse={horse} progress={progress} can={!!move} numbered={!onPick}
          onPick={move && onPick && p.id === user?.id ? () => onPick(move) : undefined}
        />
      );
      }))}
    </div>
  );
}
