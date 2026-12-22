'use client';

import dynamic from 'next/dynamic';
import { LOTO_SHEETS, getSheetById } from '@/lib/engine/loto.js';
import {
  addBot, backToPicking, drawNext, isPoolEmpty, isTicketOnly, myPlayer, myWins, pickSheet, setAutoMark, setVoice,
  shoutKinh, startMatch, stopMatch, table, togglePause, toggleTv
} from '@/lib/games/loto';
import { openDialog, useApp } from '@/lib/store';
import { RoomBar } from '../ui';
import { Board, Players, Recent, Ticket } from './parts';
import css from './loto.module.css';

const TvScreen = dynamic(() => import('./TvScreen'));

export function HostControls() {
  const { room, isHost, status } = useApp();
  if (!isHost) return null;
  const auto = room!.drawInterval > 0;
  if (status === 'playing') {
    const over = isPoolEmpty();
    return (
      <div className={css.controls}>
        {auto && !over && (
          <button type="button" className="btn btn-main" onClick={togglePause}>{table.paused ? 'Gọi tiếp' : 'Tạm dừng'}</button>
        )}
        {!over && <button type="button" className={`btn ${auto ? '' : 'btn-main'}`} onClick={drawNext}>Gọi số kế tiếp</button>}
        {(!auto || table.paused || over) && <button type="button" className="btn" onClick={stopMatch}>Dừng ván</button>}
      </div>
    );
  }
  return (
    <div className={css.controls}>
      <button type="button" className="btn btn-main" onClick={startMatch}>{status === 'finished' ? 'Bắt đầu ván mới' : 'Bắt đầu'}</button>
      {room!.allowBots && <button type="button" className="btn" onClick={addBot}>Thêm bot</button>}
    </div>
  );
}

export default function LotoRoom({ onLeave }: { onLeave: () => void }) {
  const { room, isHost, status } = useApp();
  if (table.tv) return <TvScreen onLeave={onLeave} />;

  const me = myPlayer();
  const ticketOnly = isTicketOnly();
  const playing = status === 'playing';
  const picking = status === 'waiting';
  return (
    <main className={css.room} data-ticket-only={ticketOnly || undefined}>
      <RoomBar
        detail={`${room!.bet} điểm mỗi tờ`}
        onLeave={onLeave}
        items={[
          isHost && !playing && { label: 'Cài đặt phòng', run: () => openDialog('settings') },
          !playing && !room!.tvId && { label: 'Dùng máy này làm màn hình TV', run: toggleTv }
        ]}
      />
      <div className={css.layout}>
        <div className={css.main}>
          {ticketOnly
            ? !playing && <p className={css.note}>{picking ? 'Chọn vé rồi nhìn lên TV. Vé tự dò khi có số mới.' : 'Hết ván. Vé của bạn vẫn còn bên dưới.'}</p>
            : <Caller />}
          {status === 'finished' && <button type="button" className="btn btn-main" onClick={backToPicking}>Chọn vé ván mới</button>}
          {!picking && <div className={css.tickets}>{me?.sheetIds.map(id => <Ticket key={id} sheetId={id} />)}</div>}
          {picking && <Picker />}
        </div>
        <aside className={css.side}>
          <HostControls />
          {!ticketOnly && (
            <>
              <div className={css.options}>
                <label className="check"><input type="checkbox" checked={table.autoMark} onChange={e => setAutoMark(e.target.checked)} /><span>Tự dò</span></label>
                <label className="check"><input type="checkbox" checked={table.voice} onChange={e => setVoice(e.target.checked)} /><span>Đọc số</span></label>
              </div>
              <Players />
              {!picking && <Board />}
            </>
          )}
        </aside>
      </div>
      {playing && me && <KinhBar />}
    </main>
  );
}

function Caller() {
  const { status } = useApp();
  const last = table.drawn.at(-1);
  if (status === 'waiting') return null;
  return (
    <section className={css.caller} aria-live="polite">
      <span key={last} className={`cell ${css.current}`}><span>{last ?? '?'}</span></span>
      <div>
        <p>{last ? `Đã gọi ${table.drawn.length} trên 90 số` : 'Sắp gọi số đầu tiên'}</p>
        <Recent count={7} />
      </div>
    </section>
  );
}

function KinhBar() {
  useApp();
  const { ready, unmarked } = myWins();
  const waiting = myPlayer()!.waitingNumbers;
  let text = 'Chờ đủ 5 số trên một hàng ngang';
  if (ready.length) text = 'Đủ 5 số trên một hàng! Bấm Kinh ngay';
  else if (unmarked.length) text = `Đủ hàng rồi! Đánh dấu ${unmarked[0].numbers.filter(n => !table.marked.has(n)).join(', ')} để kinh`;
  else if (waiting.length) text = `Bạn đang cân, chờ số ${waiting.join(', ')}`;
  return (
    <div className={css.kinh} data-hot={(waiting.length > 0 || unmarked.length > 0 || ready.length > 0) || undefined}>
      <p role="status">{text}</p>
      <button type="button" className="btn btn-red btn-big" disabled={!ready.length} onClick={shoutKinh}>Kinh!</button>
    </div>
  );
}

function Picker() {
  const { room, user } = useApp();
  const mine = myPlayer()?.sheetIds ?? [];
  const owner = new Map(table.players.flatMap(p => p.sheetIds.map(id => [id, p] as const)));
  return (
    <section aria-labelledby="pick">
      <div className={css.pickHead}>
        <h2 id="pick">Chọn vé của bạn</h2>
        <p>{mine.map(id => getSheetById(id).colorLabel).join(' và ')}, tối đa {room!.maxSheets} tờ</p>
      </div>
      <ul className={css.picker}>
        {LOTO_SHEETS.map(sheet => {
          const holder = owner.get(sheet.id);
          const isMine = holder?.id === user?.id;
          return (
            <li key={sheet.id}>
              <button type="button" aria-pressed={isMine} disabled={!!holder && !isMine} onClick={() => pickSheet(sheet.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sheet.thumb} width={280} height={467} alt="" loading="lazy" decoding="async" />
                <b>{sheet.colorLabel}</b>
                <small>{isMine ? 'Vé của bạn' : holder ? holder.name : 'Còn trống'}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
