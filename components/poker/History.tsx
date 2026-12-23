'use client';

import { useEffect, useState } from 'react';
import { poker } from '@/lib/games/poker';
import { useApp } from '@/lib/store';
import { Amount, Card } from './cards';
import css from './cards.module.css';

function ago(at: number, now: number) {
  const minutes = Math.floor(Math.max(0, now - at) / 60000);
  return !minutes ? 'Vừa xong' : minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ`;
}

/** Past hands, newest first. */
export default function History() {
  useApp();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const { history } = poker.data;
  if (!history.length) return <p>Chưa có ván nào xong. Ván đã chơi sẽ hiện ở đây.</p>;
  return (
    <ol className={css.history}>
      {[...history].reverse().map(h => (
        <li key={h.id}>
          <b>{h.winner}{h.five.length > 0 && `, ${h.hand.toLowerCase()}`}</b><Amount value={h.pot} />
          {h.five.length ? <span className={css.five}>{h.five.map(c => <Card key={c} card={c} />)}</span> : <small>{h.hand || (h.winner === 'Chia đều' ? 'Không ai thắng' : 'Mọi người bỏ bài')}</small>}
          <time>{ago(h.at, now)}</time>
        </li>
      ))}
    </ol>
  );
}
