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
  catte: ['Có tùng chưa?', 'Úp nữa hả?', 'Chết tùng rồi!', 'Ăn chưng nè!'],
  baucua: ['Đặt lẹ đi!', 'Bầu ơi!', 'Trúng rồi!', 'Trượt hết rồi!'],
  cangua: ['Đổ lẹ đi!', 'Đá nè!', 'Sáu đi sáu!', 'Hay quá!'],
  oanquan: ['Ăn quan nè!', 'Rải lẹ đi!', 'Hết quan rồi!', 'Hay quá!'],
  caro: ['Chặn nè!', 'Đánh lẹ đi!', 'Thua chắc!', 'Hay quá!'],
  cotuong: ['Chiếu tướng!', 'Đi lẹ đi!', 'Nước hay!', 'Hòa không?'],
  covua: ['Chiếu!', 'Đi lẹ đi!', 'Nước hay!', 'Hòa không?']
};

const EMOJI = ['😂', '🤣', '😆', '😎', '😍', '🥰', '😜', '🤔', '😏', '🙄', '😱', '😭', '😤', '😡', '🥶', '😴', '👍', '👎', '👏', '🙏', '💪', '🤝', '🎉', '🔥', '💯', '💔', '🍀', '🧧', '💰', '🏆', '🐷', '🐔'];
/** Only pictures: shown larger. */
const isEmoji = (text: string) => /^(\p{Extended_Pictographic}|\u200d|\ufe0f|\s){1,12}$/u.test(text);
/** Everyone keeps one colour; gold is me. */
const hueOf = (name: string) => [...name].reduce((sum, c) => (sum * 31 + c.codePointAt(0)!) % 5, 7);

/** `corner`: the one that is always there on wide screens. Enter opens it for typing, Escape goes back to the game. */
export function ChatPanel({ corner }: { corner?: boolean }) {
  const { chat, room, tour, user } = useApp();
  const list = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [picking, setPicking] = useState(false);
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
  useEffect(() => {
    if (!corner) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.isComposing || document.activeElement !== document.body || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [corner]);
  useEffect(() => {
    if (!picking) return;
    const close = (e: PointerEvent) => { if (!panel.current?.contains(e.target as Node)) setPicking(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [picking]);
  const insert = (emoji: string) => {
    const el = input.current!;
    if (el.value.length + emoji.length > 200) return;
    const at = el.selectionStart ?? el.value.length;
    el.setRangeText(emoji, at, el.selectionEnd ?? at, 'end');
    if (corner) el.focus(); // on a phone this would bring up the keyboard
  };
  return (
    <div className={css.panel} ref={panel} onKeyDown={e => {
      if (e.key !== 'Escape' || !(picking || corner)) return;
      e.preventDefault();
      if (picking) setPicking(false);
      else input.current?.blur();
    }}>
      <ul className={css.list} ref={list} onScroll={e => {
        const el = e.currentTarget;
        if (el.clientHeight) following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      }}>
        {!chat.length && <li data-system>Chưa có tin nhắn. Chào cả bàn một câu đi!</li>}
        {chat.map(m => (
          <li key={m.id} data-system={m.system || undefined} data-emoji={(!m.system && isEmoji(m.text)) || undefined}>
            {!m.system && <b data-hue={m.sender === user?.name ? 'me' : hueOf(m.sender)}>{m.sender}: </b>}<span>{m.text}</span>
          </li>
        ))}
      </ul>
      <form
        className={css.form}
        onSubmit={e => {
          e.preventDefault();
          const text = input.current!.value;
          e.currentTarget.reset();
          setPicking(false);
          if (text.trim()) sendChat(text);
          else if (corner) input.current!.blur();
        }}
      >
        {picking && (
          <div className={css.picker}>
            <div className={css.shouts}>
              {SHOUTS[game].map(s => <button key={s} type="button" onClick={() => { sendChat(s); setPicking(false); }}>{s}</button>)}
            </div>
            <div className={css.emoji}>
              {EMOJI.map(e => <button key={e} type="button" aria-label={`Chèn ${e}`} onClick={() => insert(e)}>{e}</button>)}
            </div>
          </div>
        )}
        <input ref={input} name="text" aria-label="Tin nhắn" placeholder={corner ? 'Nhấn Enter để chat' : tour ? 'Nhắn cả tour' : 'Nhắn cả phòng'} maxLength={200} autoComplete="off" enterKeyHint="send" />
        <button type="button" aria-label="Emoji và câu nói nhanh" aria-expanded={picking} onClick={() => setPicking(!picking)}>
          <svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M8 14.5c1 1.7 2.400 2.5 4 2.5s3-.8 4-2.5M9 9.5v.01M15 9.5v.01" /></svg>
        </button>
        <button aria-label="Gửi"><svg viewBox="0 0 24 24" aria-hidden><path d="M4 12L20 4.5l-5 15.5-3.5-6.5zM11.5 13.5L20 4.5" /></svg></button>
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
  return <>{docked && <aside className={css.dock} aria-label="Chat trong phòng"><ChatPanel corner /></aside>}<Pop /></>;
}
