'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { sendChat } from '@/lib/app';
import { openDialog, useApp } from '@/lib/store';
import css from './chat.module.css';

const PokerHistory = dynamic(() => import('./poker/History'));

const SHOUTS = {
  loto: ['Đang cân nè!', 'Gọi lẹ đi!', 'Trời ơi hụt rồi!', 'Chúc mừng nha!'],
  tienlen: ['Chặt nè!', 'Đánh lẹ đi!', 'Thối heo rồi!', 'Hay quá!'],
  poker: ['All-in luôn!', 'Dám theo không?', 'Bịp hả?', 'Hay quá!'],
  binh: ['Xếp lẹ đi!', 'Lủng rồi!', 'Bắt sập nè!', 'Hay quá!'],
  baucua: ['Mở bát đi!', 'Bầu ơi!', 'Trúng rồi!', 'Cái ăn hết!'],
  cangua: ['Đổ lẹ đi!', 'Đá nè!', 'Sáu đi sáu!', 'Hay quá!'],
  oanquan: ['Ăn quan nè!', 'Rải lẹ đi!', 'Hết quan rồi!', 'Hay quá!'],
  caro: ['Chặn nè!', 'Đánh lẹ đi!', 'Thua chắc!', 'Hay quá!'],
  cotuong: ['Chiếu tướng!', 'Đi lẹ đi!', 'Nước hay!', 'Hòa không?'],
  covua: ['Chiếu!', 'Đi lẹ đi!', 'Nước hay!', 'Hòa không?']
};

export function ChatPanel() {
  const { chat, room } = useApp();
  const list = useRef<HTMLUListElement>(null);
  const [tab, setTab] = useState<'chat' | 'history'>('chat');
  const game = room?.gameType ?? 'loto';
  // Scrolls the list only, never the page behind it
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [chat.length, tab]);
  return (
    <div className={css.panel}>
      <div className={css.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'chat'} onClick={() => setTab('chat')}>Chat</button>
        {game === 'poker' && <button type="button" role="tab" aria-selected={tab === 'history'} onClick={() => setTab('history')}>Lịch sử</button>}
      </div>
      {tab === 'history' ? <div className={css.list}><PokerHistory /></div> : (
        <>
          <ul className={css.list} ref={list}>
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
            <input className="input" name="text" aria-label="Tin nhắn" placeholder="Nhắn cả phòng" maxLength={200} autoComplete="off" />
            <button className="btn btn-main">Gửi</button>
          </form>
        </>
      )}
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
  return <>{docked && <aside className={css.dock} aria-label="Chat trong phòng"><ChatPanel /></aside>}<Pop /></>;
}
