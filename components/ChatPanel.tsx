'use client';

import { useEffect, useRef, useState } from 'react';
import { sendChat } from '@/lib/app';
import { openDialog, useApp } from '@/lib/store';
import css from './chat.module.css';

const SHOUTS = {
  tour: ['Vô lẹ đi!', 'Ai dám đấu?', 'Hên quá trời!', 'Hay quá!'],
  loto: ['Đang cân nè!', 'Gọi lẹ đi!', 'Trời ơi hụt rồi!', 'Chúc mừng nha!'],
  tienlen: ['Chặt nè!', 'Đánh lẹ đi!', 'Thối heo rồi!', 'Hay quá!'],
  poker: ['All-in luôn!', 'Dám theo không?', 'Bịp hả?', 'Hay quá!'],
  binh: ['Xếp lẹ đi!', 'Lủng rồi!', 'Bắt sập nè!', 'Hay quá!'],
  baucua: ['Đặt lẹ đi!', 'Bầu ơi!', 'Trúng rồi!', 'Trượt hết rồi!'],
  cangua: ['Đổ lẹ đi!', 'Đá nè!', 'Sáu đi sáu!', 'Hay quá!'],
  oanquan: ['Ăn quan nè!', 'Rải lẹ đi!', 'Hết quan rồi!', 'Hay quá!'],
  caro: ['Chặn nè!', 'Đánh lẹ đi!', 'Thua chắc!', 'Hay quá!'],
  cotuong: ['Chiếu tướng!', 'Đi lẹ đi!', 'Nước hay!', 'Hòa không?'],
  covua: ['Chiếu!', 'Đi lẹ đi!', 'Nước hay!', 'Hòa không?']
};

export function ChatPanel() {
  const { chat, room, tour, user } = useApp();
  const list = useRef<HTMLUListElement>(null);
  const game = room?.gameType ?? (tour ? 'tour' : 'loto');
  const following = useRef(true); // false while reading older messages
  const last = chat.at(-1);
  // Scrolls the list only, never the page behind it
  const toEnd = () => list.current?.scrollTo({ top: list.current.scrollHeight });
  useEffect(() => {
    if (last && !last.system && last.sender === user?.name) following.current = true;
    if (following.current) toEnd();
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // The list has no height until its dialog or corner is on screen, and loses some to the keyboard
  useEffect(() => {
    const watch = new ResizeObserver(() => { if (following.current) toEnd(); });
    watch.observe(list.current!);
    return () => watch.disconnect();
  }, []);
  return (
    <div className={css.panel}>
      <ul className={css.list} ref={list} onScroll={e => {
        const el = e.currentTarget;
        if (el.clientHeight) following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      }}>
        {!chat.length && <li data-system>Chưa có tin nhắn. Chào cả bàn một câu đi!</li>}
        {chat.map(m => <li key={m.id} data-system={m.system || undefined}>{!m.system && <b>{m.sender}: </b>}{m.text}</li>)}
      </ul>
      <div className={css.shouts}>
        {SHOUTS[game].map(s => <button key={s} type="button" className={`btn ${css.shout}`} onClick={() => sendChat(s)}>{s}</button>)}
      </div>
      <form
        className={css.form}
        onSubmit={e => {
          e.preventDefault();
          sendChat(String(new FormData(e.currentTarget).get('text')));
          e.currentTarget.reset();
        }}
      >
        <input className="input" name="text" aria-label="Tin nhắn" placeholder={tour ? 'Nhắn cả tour' : 'Nhắn cả phòng'} maxLength={200} autoComplete="off" />
        <button className="btn btn-main">Gửi</button>
      </form>
    </div>
  );
}

/** Shows the newest message from someone else for a few seconds. */
function Pop() {
  const { chat, user, dialog } = useApp();
  const last = chat.findLast(m => !m.system);
  const [seen, setSeen] = useState(last?.id);
  useEffect(() => {
    const timer = setTimeout(() => setSeen(last?.id), 5000);
    return () => clearTimeout(timer);
  }, [last?.id]);
  if (!last || last.id === seen || last.sender === user?.name || dialog?.name === 'chat') return null;
  return <button key={last.id} type="button" className={css.pop} onClick={() => openDialog('chat')}><b>{last.sender}: </b>{last.text}</button>;
}

export function ChatCorner() {
  const { docked } = useApp();
  return <>{docked && <aside className={css.dock}><section className={css.card} aria-label="Chat trong phòng"><h2>Chat</h2><ChatPanel /></section></aside>}<Pop /></>;
}
