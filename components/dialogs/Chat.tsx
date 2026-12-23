'use client';

import { useEffect, useRef } from 'react';
import { sendChat } from '@/lib/app';
import { useApp } from '@/lib/store';
import { Sheet } from '../ui';

const SHOUTS = {
  loto: ['Đang cân nè!', 'Gọi lẹ đi!', 'Trời ơi hụt rồi!', 'Chúc mừng nha!'],
  tienlen: ['Chặt nè!', 'Đánh lẹ đi!', 'Thối heo rồi!', 'Hay quá!'],
  poker: ['Tất tay luôn!', 'Dám theo không?', 'Bịp hả?', 'Hay quá!'],
  binh: ['Xếp lẹ đi!', 'Lủng rồi!', 'Bắt sập nè!', 'Hay quá!'],
  baucua: ['Mở bát đi!', 'Bầu ơi!', 'Trúng rồi!', 'Cái ăn hết!'],
  cangua: ['Đổ lẹ đi!', 'Đá nè!', 'Sáu đi sáu!', 'Hay quá!'],
  oanquan: ['Ăn quan nè!', 'Rải lẹ đi!', 'Hết quan rồi!', 'Hay quá!'],
  caro: ['Chặn nè!', 'Đánh lẹ đi!', 'Thua chắc!', 'Hay quá!'],
  cotuong: ['Chiếu tướng!', 'Đi lẹ đi!', 'Nước hay!', 'Hòa không?'],
  covua: ['Chiếu!', 'Đi lẹ đi!', 'Nước hay!', 'Hòa không?']
};

export default function Chat() {
  const { chat, room } = useApp();
  const end = useRef<HTMLLIElement>(null);
  // Braces matter: newer Chrome returns a Promise here, which React would take for a cleanup function
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat.length]);
  return (
    <Sheet title="Chat trong phòng">
      <ul style={{ height: '42dvh', overflowY: 'auto', display: 'grid', alignContent: 'start', gap: 8 }}>
        {chat.map(m => (
          <li key={m.id} style={m.system ? { color: 'var(--ink-soft)' } : undefined}>{!m.system && <b>{m.sender}: </b>}{m.text}</li>
        ))}
        <li ref={end} />
      </ul>
      <div className="row" style={{ gap: 6 }}>
        {SHOUTS[room?.gameType ?? 'loto'].map(s => <button key={s} type="button" className="btn" style={{ padding: '6px 12px' }} onClick={() => sendChat(s)}>{s}</button>)}
      </div>
      <form
        style={{ display: 'flex', gap: 8 }}
        onSubmit={e => {
          e.preventDefault();
          sendChat(String(new FormData(e.currentTarget).get('text')));
          e.currentTarget.reset();
        }}
      >
        <input className="input" name="text" aria-label="Tin nhắn" placeholder="Nhắn cả phòng" maxLength={200} autoComplete="off" />
        <button className="btn btn-main">Gửi</button>
      </form>
    </Sheet>
  );
}
