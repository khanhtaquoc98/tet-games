'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { realtime } from '@/lib/realtime';
import { openDialog, useApp } from '@/lib/store';
import type { GameType } from '@/lib/types';
import { Gate } from './Gate';
import css from './home.module.css';

const TICKET = [[0, 19, 0, 32, 0, 58], [6, 0, 25, 0, 41, 0], [0, 12, 0, 37, 0, 90]];
const FAN = [51, 0, 1, 40];
const FILTERS: [GameType | 'all', string][] = [['all', 'Tất cả'], ['loto', 'Lô tô'], ['tienlen', 'Tiến lên']];
const STATUS = { waiting: 'Đang chờ', playing: 'Đang chơi', finished: 'Vừa xong ván' };

export function Home() {
  const { ready, user, rooms } = useApp();
  const router = useRouter();
  const [filter, setFilter] = useState<GameType | 'all'>('all');
  if (!ready) return <main className="center" aria-busy="true" />;
  if (!user) return <Gate />;

  const shown = rooms.filter(r => !r.isPrivate && (filter === 'all' || r.gameType === filter));
  return (
    <main className={css.home}>
      <header className={css.top}>
        <button type="button" className={css.me} onClick={() => openDialog('profile')} aria-label={`Đổi tên, đang là ${user.name}`}>
          {user.name} <u>Đổi tên</u>
        </button>
        <button type="button" className="btn" onClick={() => openDialog('rules')}>Luật chơi</button>
      </header>

      <h1>Hôm nay chơi gì?</h1>
      <div className={css.games}>
        <button type="button" className={css.game} onClick={() => openDialog('create', 'loto')}>
          <span className={css.ticket} aria-hidden>
            {TICKET.flat().map((n, i) => n ? <span key={i} className="cell"><span>{n}</span></span> : <i key={i} />)}
          </span>
          <b>Mở bàn lô tô</b>
          <span>Đến 16 người, có màn hình TV gọi số</span>
        </button>
        <button type="button" className={css.game} onClick={() => openDialog('create', 'tienlen')}>
          <span className={css.fan} aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {FAN.map(id => <img key={id} src={`/cards/${id}.webp`} width={127} height={177} alt="" />)}
          </span>
          <b>Mở bàn tiến lên</b>
          <span>2 đến 4 người, thiếu người thì thêm bot</span>
        </button>
      </div>

      <form
        className={css.join}
        onSubmit={e => {
          e.preventDefault();
          const code = String(new FormData(e.currentTarget).get('code')).trim().toUpperCase();
          if (code) router.push(`/room/${encodeURIComponent(code)}`);
        }}
      >
        <label htmlFor="code">Có mã phòng?</label>
        <input id="code" className="input" name="code" required placeholder="LOTO-1234" autoCapitalize="characters" autoComplete="off" />
        <button className="btn btn-main">Vào phòng</button>
      </form>

      <section className={css.rooms} aria-labelledby="rooms">
        <div className={css.roomsHead}>
          <h2 id="rooms">Bàn đang mở</h2>
          <div role="group" aria-label="Lọc theo trò chơi">
            {FILTERS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
            ))}
          </div>
        </div>
        {shown.length === 0 && (
          <p className={css.empty}>
            Chưa có bàn nào. Mở một bàn ở trên rồi cho mọi người quét mã QR, hoặc{' '}
            <button type="button" onClick={() => realtime.queryRooms()}>tìm lại</button>.
          </p>
        )}
        <ul>
          {shown.map(r => (
            <li key={r.id}>
              <button type="button" className={`paper ${css.room}`} onClick={() => router.push(`/room/${r.id}`)}>
                <i className={r.gameType === 'loto' ? css.red : css.black} aria-hidden>{r.gameType === 'loto' ? '90' : '2♥'}</i>
                <span>
                  <b>{r.name}</b>
                  <small>{r.gameType === 'loto' ? 'Lô tô' : 'Tiến lên'} của {r.hostName}, {r.bet} điểm mỗi {r.gameType === 'loto' ? 'tờ' : 'ván'}</small>
                </span>
                <span className={css.count}><b>{r.playerCount}/{r.maxPlayers}</b><small>{STATUS[r.status] ?? STATUS.waiting}</small></span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
