'use client';

import { useEffect, useRef, useState } from 'react';
import { tourHooks } from '@/lib/app';
import { GAMES } from '@/lib/catalog';
import { closeDialog, openDialog, state, toggleChat, useApp, type DialogName } from '@/lib/store';

export function Sheet({ title, onClose = closeDialog, className = '', children }: { title: string; onClose?: () => void; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`sheet ${className}`}
      aria-label={title}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === ref.current) onClose(); }}
    >
      <div className="sheet-head">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.4" /></svg>
        </button>
      </div>
      <div className="sheet-body">{children}</div>
    </dialog>
  );
}

/** A room code set like numbers on a lô tô ticket. */
export function CodeCells({ code, size = 26 }: { code: string; size?: number }) {
  return (
    <span className="cells" style={{ '--cell': `${size}px` } as React.CSSProperties} role="img" aria-label={`Mã phòng ${code}`}>
      {[...code].map((char, i) => char === '-'
        ? <span key={i} className="gap" />
        : <span key={i} className="cell"><span>{char}</span></span>)}
    </span>
  );
}

export function Score({ value, delta = false }: { value: number; delta?: boolean }) {
  const text = `${value > 0 ? '+' : ''}${value.toLocaleString('vi-VN')}`;
  return <span className={`score ${value > 0 ? 'plus' : value < 0 ? 'minus' : ''}`}>{text}{delta ? '' : ' điểm'}</span>;
}

export function NameField({ name }: { name?: string }) {
  return (
    <label className="field">
      <span>Tên của bạn</span>
      <input className="input" name="username" defaultValue={name} minLength={2} maxLength={18} required autoComplete="nickname" placeholder="Ví dụ: Bé Na" />
    </label>
  );
}

/** Whole seconds left, in a line of text. */
export function Left({ until }: { until: number }) {
  const left = () => Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    setSeconds(left());
    const timer = setInterval(() => setSeconds(left()), 250);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until]);
  return <>{seconds}</>;
}

/** At a table of a tour: which round this is, and where in the tour. */
function TourTitle() {
  const { tour, room, startsAt, viewer } = useApp();
  const table = tour?.tables.find(t => t.id === room!.id);
  if (!tour || !table) return <b>{room!.name}</b>;
  const game = tour.games[tour.at];
  const round = Math.min(table.rounds + 1, game.rounds);
  return (
    <>
      <b>{table.done ? 'Xong bàn này' : <>Ván {round}/{game.rounds}{startsAt > 0 && <> sau <Left until={startsAt} /> giây</>}</>}</b>
      <small>{viewer && 'Đang xem, '}{GAMES[game.type].name}, game {tour.at + 1}/{tour.games.length}{tour.tables.length > 1 && `, bàn ${tour.tables.indexOf(table) + 1}`}</small>
    </>
  );
}

type Item = { label: string; run: () => void } | false | null | undefined;

/** Says when this device and the room cannot hear each other. */
export function Trouble() {
  const { trouble } = useApp();
  if (!trouble) return null;
  return (
    <p className="trouble" role="status">
      {trouble === 'offline' ? 'Mất kết nối, đang nối lại' : 'Chủ phòng chưa trả lời. Chờ chút, nếu lâu quá người khác sẽ lên thay.'}
    </p>
  );
}

export function RoomBar({ detail, onLeave, items, children }: {
  detail: string; onLeave: () => void; items: Item[]; children?: React.ReactNode;
}) {
  const { room, unread, viewer, tour, user, status } = useApp();
  const isTour = !!room!.tour;
  const runsTour = isTour && !!tour && tour.hostId === user?.id;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  const leave = () => {
    // A tour asks by itself
    if (status === 'playing' && !viewer && !isTour && !confirm('Đang chơi dở ván. Rời bàn luôn?')) return;
    onLeave();
  };
  const dialogItem = (label: string, name: DialogName): Item => ({ label, run: () => openDialog(name) });
  const all = [
    ...items,
    state.isBoss && state.room?.gameType !== 'poker' && dialogItem('Chỉnh điểm', 'scores'),
    state.results && { label: 'Kết quả ván trước', run: () => { state.resultsAreHistory = true; openDialog('results'); } },
    dialogItem('Đổi tên', 'profile'),
    dialogItem('Luật chơi', 'rules'),
    runsTour && { label: 'Dừng bàn này', run: () => { if (confirm('Dừng bàn này và giữ điểm đang có?')) tourHooks.stopTable(room!.id); } },
    runsTour && { label: 'Kết thúc tour', run: () => { if (confirm('Kết thúc tour ngay bây giờ và trao giải theo điểm đang có?')) tourHooks.end(); } },
  ].filter(Boolean) as Exclude<Item, false | null | undefined>[];

  return (
    <>
    <header className="bar">
      <button type="button" className="bar-title" onClick={() => openDialog(isTour ? 'standings' : 'invite')}>
        {isTour ? <TourTitle /> : <><b>{room!.name}</b><small>{viewer && 'Đang xem, '}{room!.id}, {detail}</small></>}
      </button>
      {children}
      {isTour
        ? viewer
          ? <button type="button" className="btn btn-main" onClick={onLeave}>Thôi xem</button>
          : <button type="button" className="btn btn-main" onClick={() => openDialog('standings')}>Điểm</button>
        : viewer
          ? <button type="button" className="btn btn-main" onClick={() => window.location.assign(`/room/${room!.id}`)}>Vào chơi</button>
          : <button type="button" className="btn btn-main" onClick={() => openDialog('invite')}>Mời</button>}
      <button type="button" className="btn" style={{ position: 'relative' }} aria-label="Chat" onClick={toggleChat}>
        <svg className="bar-icon" viewBox="0 0 24 24" aria-hidden><path d="M4 4.5h16v11.5h-9.5L6 20v-4H4z" /></svg><span className="bar-word">Chat</span>{unread > 0 && <i className="dot"><span className="sr">{unread} tin mới</span></i>}
      </button>
      {!(isTour && viewer) && (
        <button type="button" className="btn bar-leave" aria-label={isTour ? 'Rời tour' : 'Rời bàn'} onClick={leave}>
          <svg className="bar-icon" viewBox="0 0 24 24" aria-hidden><path d="M13 4H5v16h8M10 12h10.5M16.5 7.5L21 12l-4.5 4.5" /></svg><span className="bar-word">{isTour ? 'Rời tour' : 'Rời bàn'}</span>
        </button>
      )}
      <div className="menu" ref={ref}>
        <button type="button" className="icon-btn" aria-label="Mở menu phòng" aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden><path d="M3 5.5h16M3 11h16M3 16.5h16" stroke="currentColor" strokeWidth="2.4" /></svg>
        </button>
        {open && (
          <div>
            {all.map(item => (
              <button key={item.label} type="button" onClick={() => { setOpen(false); item.run(); }}>{item.label}</button>
            ))}
          </div>
        )}
      </div>
    </header>
    <Trouble />
    </>
  );
}
