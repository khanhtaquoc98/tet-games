'use client';

import { memo, type CSSProperties } from 'react';
import { getSheetById } from '@/lib/engine/loto.js';
import { TICKET_BLOCKS } from '@/lib/engine/ticket-blocks';
import { isDrawn, myWins, table, tapNumber } from '@/lib/games/loto';
import { useApp } from '@/lib/store';
import { Score } from '../ui';
import css from './loto.module.css';

type Look = '' | 'marked' | 'won';

// Primitive props only: a called number re-renders the cells that hold it, nothing else
const TicketCell = memo(function TicketCell({ number, look }: { number: number; look: Look }) {
  if (!number) return <i />;
  const label = { '': '', marked: ', đã đánh dấu', won: ', hàng kinh' }[look];
  return (
    <button type="button" data-look={look || undefined} aria-label={`Số ${number}${label}`} onClick={() => tapNumber(number)}>
      {/* Pieces dropped by hand never line up; the angle is fixed per number so it does not jump */}
      {look && <span className={css.piece} data-low={number <= 45 || undefined} style={{ '--tilt': `${(number * 47) % 44 - 22}deg` } as CSSProperties} aria-hidden><b>{number}</b></span>}
    </button>
  );
});

export function Ticket({ sheetId }: { sheetId: string }) {
  useApp();
  const sheet = getSheetById(sheetId);
  const won = new Set(myWins().filter(r => r.sheetId === sheetId).map(r => r.rowIndex));
  const lookOf = (n: number, row: number): Look => {
    if (!n || !table.marked.has(n)) return '';
    return won.has(row) ? 'won' : 'marked';
  };
  return (
    <section className={css.ticket} aria-label={`Tờ ${sheet.colorLabel}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={sheet.image} width={960} height={1600} alt="" draggable={false} />
      {/* Transparent cells over the three printed blocks of the scan */}
      {TICKET_BLOCKS[sheetId].map(([top, height, left, width], block) => (
        <div key={block} className={css.block} style={{ top: `${top}%`, left: `${left}%`, width: `${width}%`, height: `${height}%` }}>
          {sheet.grid.slice(block * 3, block * 3 + 3).map((row: number[], r: number) =>
            row.map((n, c) => <TicketCell key={`${r}-${c}`} number={n} look={lookOf(n, block * 3 + r)} />))}
        </div>
      ))}
    </section>
  );
}

const BoardCell = memo(function BoardCell({ number, state }: { number: number; state?: 'on' | 'last' }) {
  return <li data-on={state}>{number}</li>;
});

export function Board() {
  useApp();
  const last = table.drawn.at(-1);
  return (
    <ol className={css.board} aria-label={`Bảng 90 số, đã gọi ${table.drawn.length}`}>
      {Array.from({ length: 90 }, (_, i) => i + 1).map(n => (
        <BoardCell key={n} number={n} state={n === last ? 'last' : isDrawn(n) ? 'on' : undefined} />
      ))}
    </ol>
  );
}

export function Recent({ count }: { count: number }) {
  useApp();
  const numbers = table.drawn.slice(-1 - count, -1).reverse();
  if (!numbers.length) return null;
  return (
    <ol className={`cells ${css.recent}`} aria-label="Các số vừa gọi">
      {numbers.map(n => <li key={n} className="cell"><span>{n}</span></li>)}
    </ol>
  );
}

export function Players() {
  const { user } = useApp();
  // Whoever is "cân" moves to the top, the closest to winning first
  const players = [...table.players].sort((a, b) => b.waitingNumbers.length - a.waitingNumbers.length);
  return (
    <ul className={css.players}>
      {players.map(p => {
        const waiting = p.waitingNumbers.length;
        return (
          <li key={p.id} data-waiting={waiting > 0 || undefined}>
            <span className={css.who}>
              <b>{p.name}{p.id === user?.id ? ' (bạn)' : ''}</b>
              <small>
                {p.isHost && 'Chủ phòng, '}
                {p.sheetIds.map(id => getSheetById(id).colorLabel).join(' và ')}
              </small>
            </span>
            {waiting > 0 && <strong>Cân {waiting} số</strong>}
            <Score value={p.roomScore} />
          </li>
        );
      })}
    </ul>
  );
}
