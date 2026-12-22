'use client';

import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { inviteUrl } from '@/lib/app';
import { setVoice, table, toggleTv } from '@/lib/games/loto';
import { openDialog, useApp } from '@/lib/store';
import { CodeCells, Score, Trouble } from '../ui';
import { HostControls } from './LotoRoom';
import { Board, Recent } from './parts';
import css from './tv.module.css';

const Qr = dynamic(() => import('../Qr'));

const toggleFullscreen = () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
};

/** A sleeping TV can neither hear new players nor call numbers. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const hold = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (gone) void lock.release();
      } catch {} // unsupported, or low battery
    };
    void hold();
    document.addEventListener('visibilitychange', hold); // the browser drops the lock when hidden
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}

/** The room's shared screen: calls the numbers and says who is one number away. */
export default function TvScreen({ onLeave }: { onLeave: () => void }) {
  const { room, isHost, status } = useApp();
  useWakeLock();
  const playing = status === 'playing';
  const last = table.drawn.at(-1);
  return (
    <main className={css.tv}>
      <div className={css.stage}>
        {playing ? (
          <>
            <span key={last} className={`cell ${css.big}`} aria-live="assertive"><span>{last ?? '?'}</span></span>
            <div className={css.recent}><Recent count={6} /></div>
          </>
        ) : (
          <div className={css.invite}>
            <Qr url={inviteUrl()} />
            <CodeCells code={room!.id} size={44} />
          </div>
        )}
      </div>

      <div className={css.info}>
        {playing ? <Board /> : (
          <div>
            <h1>Quét mã để vào chơi</h1>
            <p>Mỗi người xem và chọn vé trên điện thoại của mình. Số được gọi ở màn hình này.</p>
          </div>
        )}
      </div>

      <ul className={css.players} aria-label="Người chơi">
        {table.players.map(p => (
          <li key={p.id} data-waiting={p.waitingNumbers.length > 0 || undefined}>
            <b>{p.name}</b>
            {p.waitingNumbers.length > 0 ? <strong>Cân {p.waitingNumbers.length} số</strong> : <Score value={p.roomScore} />}
          </li>
        ))}
        {!table.players.length && <li>Chưa có ai vào phòng</li>}
      </ul>

      <footer className={css.foot}>
        <span>{playing ? `${room!.id}, đã gọi ${table.drawn.length} trên 90 số` : room!.name}</span>
        <HostControls />
        <button type="button" className="btn" onClick={() => setVoice(!table.voice)}>{table.voice ? 'Tắt đọc số' : 'Bật đọc số'}</button>
        <button type="button" className="btn" onClick={toggleFullscreen}>Toàn màn hình</button>
        {!playing && isHost && <button type="button" className="btn" onClick={() => openDialog('settings')}>Cài đặt</button>}
        {!playing && <button type="button" className="btn" onClick={toggleTv}>Tắt chế độ TV</button>}
        <button type="button" className="btn" onClick={onLeave}>Rời phòng</button>
      </footer>

      <div className={css.trouble}><Trouble /></div>
      {table.alert && <div key={table.alert.id} className={css.alert} role="alert"><p>{table.alert.text}</p></div>}
    </main>
  );
}
