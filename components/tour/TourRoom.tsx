'use client';

import { useEffect } from 'react';
import { inviteUrl } from '@/lib/app';
import { GAMES } from '@/lib/catalog';
import { sound } from '@/lib/engine/audio.js';
import { luckyPoints, pointsText, shapeOf } from '@/lib/engine/tour';
import { openDialog, toggleChat, useApp } from '@/lib/store';
import {
  act, addBot, canStart, endTour, gameNow, goOn, isTourHost, me, nameOf, newTour, players, standings, startTour, stopTable, watchTable,
  type TourTable
} from '@/lib/tour';
import Qr from '../Qr';
import { CodeCells, Left, Score } from '../ui';
import { Ranking } from './Standings';
import css from './tour.module.css';

export function TourRoom({ onLeave }: { onLeave: () => void }) {
  const { tour, phase, unread } = useApp();
  if (!tour) return null;
  const Body = { lobby: Lobby, draw: Draw, play: Play, standings: Between, podium: Podium }[tour.phase];
  return (
    <main className={css.room}>
      <header className="bar">
        <button type="button" className="bar-title" onClick={() => openDialog('invite')}>
          <b>{tour.name}</b>
          <small>{tour.code}, {players().length} người chơi</small>
        </button>
        <button type="button" className="btn btn-main" onClick={() => openDialog('invite')}>Mời</button>
        <button type="button" className="btn" style={{ position: 'relative' }} onClick={toggleChat} aria-label="Chat">Chat{unread > 0 && <i className="dot"><span className="sr">{unread} tin mới</span></i>}</button>
        <button type="button" className="btn" onClick={onLeave}>Rời</button>
      </header>
      <Programme />
      {phase === 'joining' && <p className="trouble" role="status">Đang vào bàn</p>}
      <Body />
    </main>
  );
}

function Programme() {
  const { tour } = useApp();
  const { games, at, phase } = tour!;
  if (phase === 'podium') return null;
  return (
    <ol className={css.strip} aria-label="Chương trình">
      {games.map((g, i) => {
        const isDone = phase !== 'lobby' && (i < at || (i === at && phase === 'standings'));
        const isNow = phase !== 'lobby' && i === at && !isDone;
        return <li key={i} data-done={isDone || undefined} data-now={isNow || undefined}><b>{GAMES[g.type].name}</b><small>{isDone ? 'Đã xong' : `${g.rounds} ván`}</small></li>;
      })}
    </ol>
  );
}

function Lobby() {
  const { tour, user } = useApp();
  const { people, hostId, games, max } = tour!;
  const isHost = isTourHost();
  const mine = me();
  const playing = players();
  const viewers = people.filter(p => p.viewer);
  const chip = (p: typeof people[number]) => (
    <li key={p.id}>
      <button type="button" className="person" disabled={!isHost || p.id === user?.id} onClick={() => openDialog('member', p.id)}>
        <b>{p.name}</b><small>{p.away ? 'Mất kết nối' : p.id === hostId ? 'Chủ tour' : p.isBot ? 'Bot' : p.id === user?.id ? 'Bạn' : 'Đã vào'}</small>
      </button>
    </li>
  );
  return (
    <div className={css.lobby}>
      <section className={css.invite}>
        <div className={css.qr}><Qr url={inviteUrl()} /></div>
        <CodeCells code={tour!.code} size={30} />
        <p>Quét mã để vào chơi</p>
      </section>
      <section className={css.crowd}>
        <h1>{playing.length} người chơi</h1>
        <ul>{playing.map(chip)}</ul>
        {viewers.length > 0 && <><h2>Người xem</h2><ul>{viewers.map(chip)}</ul></>}
        <div className={css.buttons}>
          {isHost && <button type="button" className="btn btn-main btn-big" disabled={!canStart()} onClick={startTour}>{canStart() ? 'Bắt đầu tour' : 'Cần ít nhất 2 người'}</button>}
          {isHost && playing.length < max && <button type="button" className="btn btn-big" onClick={addBot}>Thêm bot</button>}
          {isHost && <button type="button" className="btn btn-big" onClick={() => openDialog('tour')}>Sửa chương trình</button>}
          {mine && (!mine.viewer || playing.length < max) && <button type="button" className="btn btn-big" onClick={() => act({ t: 'role', viewer: !mine.viewer })}>{mine.viewer ? 'Vào chơi' : 'Tôi chỉ xem'}</button>}
        </div>
        {!isHost && <p>Chờ {nameOf(hostId)} bắt đầu.</p>}
        <ul className={css.terms}>
          {games.map((g, i) => <li key={i}><b>{GAMES[g.type].name}, {g.rounds} ván</b> {pointsText(g)}</li>)}
        </ul>
      </section>
    </div>
  );
}

/** Names of one table: a pair face to face, or a list. */
function Names({ table }: { table: TourTable }) {
  const { user } = useApp();
  const isPair = shapeOf(gameNow().type) === 'pair';
  const best = Math.max(...Object.values(table.points), 0);
  return (
    <ul className={css.names} data-pair={isPair || undefined}>
      {table.ids.map(id => (
        <li key={id} data-me={id === user?.id || undefined} data-best={(table.done && best > 0 && table.points[id] === best) || undefined}>
          <b>{nameOf(id)}</b>{table.points[id] !== undefined && <Score value={table.points[id]} delta />}
        </li>
      ))}
    </ul>
  );
}

function Lucky({ late }: { late?: number }) {
  const { tour, user } = useApp();
  if (!tour!.lucky) return null;
  return (
    <li className={css.lucky} style={{ '--i': late ?? 0 } as React.CSSProperties}>
      <p>{tour!.lucky === user?.id ? 'Bạn may mắn, khỏi đấu mà vẫn thắng!' : 'Lẻ người, may mắn thắng luôn'}</p>
      <b>{nameOf(tour!.lucky)}</b><Score value={luckyPoints(gameNow())} delta />
    </li>
  );
}

function Draw() {
  const { tour } = useApp();
  const { tables, at, games, endsAt } = tour!;
  const game = gameNow();
  const isPair = shapeOf(game.type) === 'pair';
  return (
    <div className={css.stage}>
      <h1>{isPair ? 'Bắt cặp' : 'Chia bàn'} {GAMES[game.type].name.toLowerCase()}</h1>
      <p>Game {at + 1} trên {games.length}, {game.rounds} ván. Điểm: {pointsText(game)}.</p>
      <ul className={css.tables} data-draw>
        {tables.map((t, i) => (
          <li key={t.id} className={css.table} style={{ '--i': i } as React.CSSProperties}>
            {tables.length > 1 && <p>{isPair ? 'Cặp' : 'Bàn'} {i + 1}</p>}
            <Names table={t} />
          </li>
        ))}
        <Lucky late={tables.length + 1} />
      </ul>
      <div className={css.buttons}>
        <p>Vào bàn sau <Left until={endsAt} /> giây</p>
        {isTourHost() && <button type="button" className="btn btn-main" onClick={goOn}>Vào luôn</button>}
      </div>
    </div>
  );
}

function EndTour() {
  return <button type="button" className="btn" onClick={() => { if (confirm('Kết thúc tour ngay bây giờ và trao giải theo điểm đang có?')) endTour(); }}>Kết thúc tour</button>;
}

/** For everyone without a game right now: what is going on, and a look at any table. */
function Play() {
  const { tour } = useApp();
  const { tables } = tour!;
  const game = gameNow();
  const isHost = isTourHost();
  const mine = me();
  const left = tables.filter(t => !t.done).length;
  return (
    <div className={css.stage}>
      <h1>{GAMES[game.type].name}</h1>
      <p>{left ? `Còn ${left} bàn đang chơi. Bấm Xem để coi ké.` : 'Các bàn đã xong. Sắp có bảng xếp hạng.'}</p>
      <ul className={css.tables}>
        {tables.map((t, i) => (
          <li key={t.id} className={css.table} data-done={t.done || undefined}>
            <p>{shapeOf(game.type) === 'pair' ? 'Cặp' : 'Bàn'} {i + 1}<span>{t.done ? 'Đã xong' : `Ván ${Math.min(t.rounds + 1, game.rounds)}/${game.rounds}`}</span></p>
            <Names table={t} />
            {!t.done && (
              <div className="row">
                <button type="button" className="btn btn-main" onClick={() => watchTable(t.id)}>Xem</button>
                {isHost && <button type="button" className="btn" onClick={() => { if (confirm('Dừng bàn này và giữ điểm đang có?')) stopTable(t.id); }}>Dừng bàn</button>}
              </div>
            )}
          </li>
        ))}
        <Lucky />
      </ul>
      <section className={css.side}><h2>Điểm của tour</h2><Ranking /></section>
      <div className={css.buttons}>
        {mine?.viewer && players().length < tour!.max && <button type="button" className="btn" onClick={() => act({ t: 'role', viewer: false })}>Vào chơi từ game sau</button>}
        {isHost && <EndTour />}
      </div>
    </div>
  );
}

function Between() {
  const { tour } = useApp();
  const { games, at, endsAt } = tour!;
  const mine = me();
  const next = games[at + 1];
  return (
    <div className={css.stage}>
      <h1>Bảng xếp hạng</h1>
      <p>Sau {GAMES[games[at].type].name.toLowerCase()}, game {at + 1} trên {games.length}</p>
      <Ranking moves />
      <div className={css.buttons}>
        <p>Kế tiếp: {GAMES[next.type].name.toLowerCase()}, {next.rounds} ván{endsAt > 0 && <>, sau <Left until={endsAt} /> giây</>}</p>
        {isTourHost() ? <><button type="button" className="btn btn-main btn-big" onClick={goOn}>Vào game kế</button><EndTour /></> : !endsAt && <p>Chờ chủ tour.</p>}
        {mine?.viewer && players().length < tour!.max && <button type="button" className="btn" onClick={() => act({ t: 'role', viewer: false })}>Vào chơi từ game sau</button>}
      </div>
    </div>
  );
}

/** Third, second, then the winner, like the end of a quiz. */
const REVEAL = [4400, 2400, 700];

function Podium() {
  const { user } = useApp();
  const list = standings();
  const top = list.slice(0, 3);
  useEffect(() => {
    const timers = [
      setTimeout(() => sound.playCard(), REVEAL[2]),
      setTimeout(() => sound.playChop(), REVEAL[1]),
      setTimeout(() => sound.playFanfare(), REVEAL[0])
    ];
    return () => timers.forEach(clearTimeout);
  }, []);
  const champions = list.filter(p => p.rank === 1);
  return (
    <div className={css.podium}>
      <div className={css.confetti} aria-hidden>
        {Array.from({ length: 48 }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${REVEAL[0] + (i * 173) % 2600}ms`, '--t': `${2600 + (i * 211) % 2200}ms`, '--r': `${(i * 97) % 360}deg` } as React.CSSProperties} />)}
      </div>
      <h1 style={{ '--d': `${REVEAL[0]}ms` } as React.CSSProperties}>
        {champions.length > 1 ? `${champions.length > 3 ? `${champions.length} người` : new Intl.ListFormat('vi').format(champions.map(p => p.name))} đồng hạng nhất!` : `${champions[0]?.id === user?.id ? 'Bạn' : champions[0]?.name ?? ''} vô địch!`}
      </h1>
      <ol className={css.steps}>
        {top.map((p, i) => (
          <li key={p.id} data-step={i + 1} data-rank={p.rank} style={{ '--d': `${REVEAL[i]}ms` } as React.CSSProperties}>
            <b>{p.name}</b>
            <div className="cell"><span>{p.rank}</span></div>
            <strong>{p.score.toLocaleString('vi-VN')} điểm</strong>
          </li>
        ))}
      </ol>
      <section className={css.rest} style={{ '--d': `${REVEAL[0] + 1600}ms` } as React.CSSProperties}>
        {list.length > 3 && <Ranking />}
        <div className={css.buttons}>
          {isTourHost() ? <button type="button" className="btn btn-main btn-big" onClick={newTour}>Mở tour mới</button> : <p>Chờ chủ tour mở tour mới, hoặc rời tour.</p>}
        </div>
      </section>
    </div>
  );
}
