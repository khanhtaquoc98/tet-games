'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GAME_TYPES, GAMES, stakeText } from '@/lib/catalog';
import { FACES } from '@/lib/engine/baucua';
import { realtime } from '@/lib/realtime';
import { openDialog, useApp } from '@/lib/store';
import type { GameType } from '@/lib/types';
import { Gate } from './Gate';
import { Horse } from './cangua/Horse';
import { CaroMark } from './duel/CaroMark';
import { ChessPiece } from './duel/ChessPiece';
import { Pebbles } from './duel/Pebbles';
import css from './home.module.css';

const TICKET = [[0, 19, 0, 32, 0, 58], [6, 0, 25, 0, 41, 0], [0, 12, 0, 37, 0, 90]];
const FAN = [51, 0, 1, 40];
const ROWS = [[51, 38, 25], [0, 12, 11, 10, 9], [13, 26, 39, 1, 14]];
const HOLDEM = [[13, 25, 24, 23, 6], [0, 12]];
const CATTE = [[48, 50, -1, 51], [-1, 39, -1]];
const CARO = '.OX..OXO.XOX..X.O...';
const CHESS = 'rqkb........PQKN';
const FILTERS: [GameType | 'all', string][] = [['all', 'Tất cả'], ...GAME_TYPES.map((t): [GameType, string] => [t, GAMES[t].name])];
const STATUS = { waiting: 'Đang chờ', playing: 'Đang chơi', finished: 'Vừa xong ván' };

/* eslint-disable @next/next/no-img-element */
function Picture({ type }: { type: GameType }) {
  if (type === 'loto') return (
    <span className={css.ticket} aria-hidden>
      {TICKET.flat().map((n, i) => n ? <span key={i} className="cell"><span>{n}</span></span> : <i key={i} />)}
    </span>
  );
  if (type === 'tienlen') return (
    <span className={css.fan} aria-hidden>
      {FAN.map(id => <img key={id} src={`/cards/${id}.webp`} width={127} height={177} alt="" />)}
    </span>
  );
  if (type === 'binh' || type === 'poker') return (
    <span className={css.rows} aria-hidden>
      {(type === 'binh' ? ROWS : HOLDEM).map((row, i) => <span key={i}>{row.map(id => <img key={id} src={`/cards/${id}.webp`} width={127} height={177} alt="" />)}</span>)}
    </span>
  );
  if (type === 'catte') return (
    <span className={css.rows} data-big aria-hidden>
      {CATTE.map((row, i) => <span key={i}>{row.map((id, j) => id < 0 ? <i key={j} /> : <img key={j} src={`/cards/${id}.webp`} width={127} height={177} alt="" />)}</span>)}
    </span>
  );
  if (type === 'baucua') return (
    <span className={css.faces} aria-hidden>
      {FACES.map(f => <img key={f.id} src={`/baucua/${f.id}-hot.webp`} width={200} height={200} alt="" />)}
    </span>
  );
  if (type === 'oanquan') return (
    <span className={css.court} aria-hidden>
      {[5, 5, 1, 0, 6, 5].map((n, i) => <i key={i}><Pebbles count={n} big={i === 2} /></i>)}
    </span>
  );
  if (type === 'caro') return (
    <span className={css.notebook} aria-hidden>{[...CARO].map((m, i) => <i key={i}>{m !== '.' && <CaroMark mark={m} />}</i>)}</span>
  );
  if (type === 'cotuong') return <span className={css.generals} aria-hidden><i>將</i><i>帥</i></span>;
  if (type === 'covua') return (
    <span className={css.chess} aria-hidden>
      {[...CHESS].map((p, i) => <i key={i} data-dark={((i >> 2) + i) % 2 || undefined} data-white={p < 'a' || undefined}>{p !== '.' && <ChessPiece piece={p} />}</i>)}
    </span>
  );
  return (
    <span className={css.stables} aria-hidden>
      {[0, 1, 3, 2].map(color => <span key={color} data-color={color}><Horse /></span>)}
    </span>
  );
}

export function Home() {
  const { ready, user, rooms } = useApp();
  const router = useRouter();
  const [filter, setFilter] = useState<GameType | 'all'>('all');
  if (!ready) return <main className="center" aria-busy="true" />;
  if (!user) return <Gate />;

  const shown = rooms.filter(r => !r.isPrivate && r.gameType in GAMES && (filter === 'all' || (r.tour ? r.tour.games.includes(filter) : r.gameType === filter)));
  return (
    <main className={css.home}>
      <header className={css.top}>
        <button type="button" className={css.me} onClick={() => openDialog('profile')} aria-label={`Đổi tên, đang là ${user.name}`}>
          {user.name} <u>Đổi tên</u>
        </button>
        <button type="button" className="btn" onClick={() => openDialog('rules')}>Luật chơi</button>
      </header>

      <h1>Hôm nay chơi gì?</h1>
      <button type="button" className={css.tour} onClick={() => openDialog('tour')}>
        <span className={css.steps} aria-hidden>{[2, 1, 3].map(n => <i key={n} data-step={n} className="cell"><span>{n}</span></i>)}</span>
        <span><b>Tour nhiều game</b><small>Chọn các game và số ván, tự bắt cặp, cộng điểm tới khi có người thắng cả tour.</small></span>
      </button>
      <div className={css.games}>
        {GAME_TYPES.map(type => (
          <button key={type} type="button" className={css.game} data-game={type} onClick={() => openDialog('create', type)}>
            <Picture type={type} />
            <b>{GAMES[type].name}</b>
            <span>{GAMES[type].blurb}</span>
          </button>
        ))}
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
            <li key={r.id} className={css.line}>
              <button type="button" className={`paper ${css.room}`} onClick={() => router.push(`/room/${r.id}`)}>
                <i className={r.tour ? css.isTour : css[r.gameType]} aria-hidden>{r.tour ? r.tour.games.length : GAMES[r.gameType].mark}</i>
                <span>
                  <b>{r.name}</b>
                  <small>{r.tour ? `Tour ${r.tour.games.map(t => GAMES[t].name.toLowerCase()).join(', ')}` : `${GAMES[r.gameType].name} của ${r.hostName}, ${stakeText(r)}`}</small>
                </span>
                <span className={css.count}><b>{r.playerCount}/{r.maxPlayers}</b><small>{STATUS[r.status] ?? STATUS.waiting}</small></span>
              </button>
              <button type="button" className="btn" aria-label={`Vào xem ${r.name}`} onClick={() => router.push(`/room/${r.id}?xem=1`)}>Xem</button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
