'use client';

import dynamic from 'next/dynamic';
import { inviteUrl } from '@/lib/app';
import { openDialog, useApp } from '@/lib/store';
import type { Player } from '@/lib/types';
import { CodeCells, Trouble } from '../ui';
import { toggleFullscreen, useSpaceKey, useWakeLock } from './screen';
import css from './table.module.css';

const Qr = dynamic(() => import('../Qr'));

interface Table {
  data: { players: Player[] };
  toggleTv(): void;
  addBot(): void;
  hasFreeSeat(): boolean;
}

/** The shared screen of a table game. The code stays in view, so people can join at any time. */
export function TableTv({ table, busy, help, main, second, status, people, children, onLeave }: {
  table: Table;
  /** A match is running. */
  busy: boolean;
  help: string;
  /** The button Space presses too. */
  main?: { label: string; run: () => void; disabled?: boolean };
  second?: { label: string; run: () => void } | false;
  status: React.ReactNode;
  people?: React.ReactNode;
  children: React.ReactNode;
  onLeave: () => void;
}) {
  const { room, isHost } = useApp();
  useWakeLock();
  useSpaceKey(() => { if (main && !main.disabled) main.run(); });
  return (
    <main className={css.tv} data-tv>
      <div className={css.table}>{children}</div>
      <aside className={css.side}>
        <div className={css.invite}>
          <Qr url={inviteUrl()} />
          <div>
            <CodeCells code={room!.id} size={28} />
            <p>{table.data.players.length ? 'Quét mã để vào chơi' : help}</p>
          </div>
        </div>
        <div className={css.status} role="status">{status}</div>
        {people}
      </aside>
      <footer className={css.foot}>
        <span>{room!.name}</span>
        {main && <button type="button" className="btn btn-main" disabled={main.disabled} onClick={main.run}>{main.label}</button>}
        {second && <button type="button" className="btn" onClick={second.run}>{second.label}</button>}
        {isHost && room!.allowBots && !busy && table.hasFreeSeat() && <button type="button" className="btn" onClick={() => table.addBot()}>Thêm bot</button>}
        <button type="button" className="btn" onClick={toggleFullscreen}>Toàn màn hình</button>
        {!busy && isHost && <button type="button" className="btn" onClick={() => openDialog('settings')}>Cài đặt</button>}
        {!busy && <button type="button" className="btn" onClick={() => table.toggleTv()}>Tắt chế độ TV</button>}
        <button type="button" className="btn" onClick={onLeave}>Rời phòng</button>
      </footer>
      <div className={css.trouble}><Trouble /></div>
    </main>
  );
}
