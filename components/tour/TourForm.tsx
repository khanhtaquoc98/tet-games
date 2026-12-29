'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GAME_TYPES, GAMES } from '@/lib/catalog';
import { DICE, HORSES } from '@/lib/engine/cangua';
import { STACKS } from '@/lib/engine/poker';
import { newGame, pointsText, shapeOf, timesOf, type TourGame } from '@/lib/engine/tour';
import { closeDialog, useApp } from '@/lib/store';
import { configureTour, createTour, type TourConfig } from '@/lib/tour';
import type { GameType } from '@/lib/types';
import { Select } from '../Select';
import { Sheet } from '../ui';
import css from './tour.module.css';

const FIRST: GameType[] = ['poker', 'tienlen', 'loto', 'baucua'];
const KEY = 'tour_programme_v1';

type Row = TourGame & { key: number };
let keys = 0;
const row = (game: TourGame): Row => ({ ...game, key: ++keys });
const fresh = (type: GameType) => row(newGame(type, GAMES[type].modes?.options[0][0]));

/** The programme of the last tour made on this device. */
function remembered(): Row[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]') as TourGame[];
    if (list.length && list.every(g => g.type in GAMES)) return list.map(row);
  } catch {}
  return FIRST.map(fresh);
}

const LABELS = { pair: ['Thắng', 'Hòa', 'Thua'], four: ['Nhất', 'Nhì', 'Ba', 'Bét'], all: ['Nhất', 'Nhì', 'Ba', 'Còn lại'] };

export default function TourForm() {
  const { tour, user } = useApp();
  const router = useRouter();
  const [games, setGames] = useState<Row[]>(() => tour ? tour.games.map(row) : remembered());
  const [open, setOpen] = useState(0);
  const [busy, setBusy] = useState(false);

  const change = (key: number, part: Partial<TourGame>) => setGames(list => list.map(g => g.key === key ? { ...g, ...part } : g));
  const move = (i: number, by: number) => setGames(list => {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    return next;
  });

  return (
    <Sheet title={tour ? 'Sửa chương trình tour' : 'Mở tour nhiều game'}>
      <form
        style={{ display: 'grid', gap: 18 }}
        onSubmit={async e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const config: TourConfig = {
            name: String(form.get('name')).trim() || `Tour của ${user!.name}`,
            games: games.map(({ key: _key, ...game }) => game),
            max: Number(form.get('max')),
            gap: Number(form.get('gap')),
            isPrivate: form.has('isPrivate')
          };
          try { localStorage.setItem(KEY, JSON.stringify(config.games)); } catch {}
          if (tour) {
            closeDialog();
            return configureTour(config);
          }
          setBusy(true);
          const code = await createTour(config, form.has('viewer'));
          router.push(`/room/${code}`);
          closeDialog();
        }}
      >
        <label className="field">
          <span>Tên tour</span>
          <input className="input" name="name" maxLength={32} defaultValue={tour?.name ?? `Tour của ${user?.name}`} />
        </label>

        <section>
          <p className="legend">Các game, chơi từ trên xuống</p>
          <ol className={css.programme}>
            {games.map((g, i) => {
              const shape = shapeOf(g.type);
              const info = GAMES[g.type];
              const isOpen = open === g.key;
              return (
                <li key={g.key}>
                  <div className={css.item}>
                    <b>{i + 1}. {info.name}</b>
                    <div className={css.stepper} role="group" aria-label={`Số ván ${info.name}`}>
                      <button type="button" aria-label="Bớt 1 ván" disabled={g.rounds <= 1} onClick={() => change(g.key, { rounds: g.rounds - 1 })}>−</button>
                      <span>{g.rounds} ván</span>
                      <button type="button" aria-label="Thêm 1 ván" disabled={g.rounds >= 20} onClick={() => change(g.key, { rounds: g.rounds + 1 })}>+</button>
                    </div>
                    {g.type === 'poker' && <div className={css.money}><Select wide label="Số tiền phát lúc đầu" name={`stack${g.key}`} value={g.stack!} options={STACKS.map(n => [n, `${n.toLocaleString('vi-VN')}, mù ${(n / 50).toLocaleString('vi-VN')}/${(n / 25).toLocaleString('vi-VN')}`])} onChange={v => change(g.key, { stack: Number(v) })} /></div>}
                    <small>Điểm: {pointsText(g)}.</small>
                    <div className={css.tools}>
                      <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? 0 : g.key)}>{isOpen ? 'Xong' : 'Sửa điểm, luật'}</button>
                      <button type="button" disabled={!i} onClick={() => move(i, -1)}>Lên</button>
                      <button type="button" disabled={i === games.length - 1} onClick={() => move(i, 1)}>Xuống</button>
                      <button type="button" disabled={games.length < 2} onClick={() => setGames(games.filter(x => x !== g))}>Bỏ</button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className={css.details}>
                      {info.modes && g.type !== 'catte' && <Select wide label={info.modes.label} name={`mode${g.key}`} value={g.mode ?? ''} options={info.modes.options} onChange={v => change(g.key, { mode: String(v) })} />}
                      <Select wide label={g.type === 'loto' ? 'Gọi số mỗi' : info.turn!.label} name={`time${g.key}`} value={g.time} options={timesOf(g.type).map(n => [n, `${n} giây`])} onChange={v => change(g.key, { time: Number(v) })} />
                      {g.type === 'cangua' && <Select wide label="Số quân ngựa mỗi người" name={`horses${g.key}`} value={g.horses ?? 2} options={HORSES} onChange={v => change(g.key, { horses: Number(v) })} />}
                      {g.type === 'cangua' && <Select wide label="Số hột xúc xắc" name={`dice${g.key}`} value={g.dice ?? 1} options={DICE} onChange={v => change(g.key, { dice: Number(v) })} />}
                      {shape === 'all' && (
                        <Select wide label="Cách tính điểm" name={`by${g.key}`} value={g.byCount ? 'count' : 'places'}
                          options={[['count', g.type === 'loto' ? 'Theo số người: kinh được số người trừ 1' : 'Theo số người: nhất được số người trừ 1'], ['places', 'Tự đặt điểm']]}
                          onChange={v => change(g.key, { byCount: v === 'count' })} />
                      )}
                      {!(shape === 'all' && g.byCount) && (
                        <div className={css.points}>
                          {LABELS[shape].map((label, n) => (g.type !== 'loto' || n === 0 || n === 3) && (
                            <label key={label} className="field">
                              <span>{g.type === 'loto' && !n ? 'Người kinh' : label}</span>
                              <input
                                className="input" type="number" inputMode="numeric" min={-99} max={99} step={1} required defaultValue={g.points[n]}
                                onChange={e => { const v = e.target.valueAsNumber; if (Number.isInteger(v)) change(g.key, { points: g.points.map((p, x) => x === n ? v : p) }); }}
                              />
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {games.length < 12 && (
            <div className={css.add} role="group" aria-label="Thêm game">
              {GAME_TYPES.map(type => <button key={type} type="button" className="btn" onClick={() => setGames([...games, fresh(type)])}>+ {GAMES[type].name}</button>)}
            </div>
          )}
        </section>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Select label="Số người chơi tối đa" name="max" value={tour?.max ?? 16} options={[4, 8, 12, 16].map(n => [n, `${n} người`])} />
          <Select label="Qua game kế" name="gap" value={tour?.gap ?? 30} options={[[15, 'Sau 15 giây'], [30, 'Sau 30 giây'], [60, 'Sau 60 giây'], [0, 'Chủ tour bấm']]} />
        </div>
        {!tour && (
          <label className="check">
            <input type="checkbox" name="viewer" />
            <span>Máy này chỉ xem<small>Dùng cho TV: hiện mã QR, cặp đấu và bảng điểm, không ngồi chơi.</small></span>
          </label>
        )}
        <label className="check">
          <input type="checkbox" name="isPrivate" defaultChecked={tour?.isPrivate ?? false} />
          <span>Tour riêng<small>Không hiện ở sảnh, chỉ vào được bằng mã hoặc QR.</small></span>
        </label>
        <button className="btn btn-main btn-big" disabled={busy}>{tour ? 'Lưu chương trình' : busy ? 'Đang mở tour' : 'Mở tour'}</button>
      </form>
    </Sheet>
  );
}
