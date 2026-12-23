'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createRoom, saveRoomConfig } from '@/lib/app';
import { GAMES } from '@/lib/catalog';
import { closeDialog, useApp } from '@/lib/store';
import type { GameType, RoomConfig } from '@/lib/types';
import { Sheet } from '../ui';

function Select({ label, name, value, options }: { label: string; name: string; value: number | string; options: [number | string, string][] }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select className="input" name={name} defaultValue={value}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

function Check({ name, checked, label, hint }: { name: string; checked: boolean; label: string; hint?: string }) {
  return (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={checked} />
      <span>{label}{hint && <small>{hint}</small>}</span>
    </label>
  );
}

export default function RoomForm() {
  const { dialog, room, user, status } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const editing = dialog?.name === 'settings' ? room : null;
  const game = editing?.gameType ?? (dialog?.arg as GameType) ?? 'tienlen';
  const isLoto = game === 'loto';
  const info = GAMES[game];
  const title = editing ? 'Cài đặt phòng' : `Mở bàn ${info.name.toLowerCase()}`;

  return (
    <Sheet title={title}>
      <form
        style={{ display: 'grid', gap: 18 }}
        onSubmit={async e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const num = (key: string, fallback: number) => Number(form.get(key) ?? fallback);
          const config: RoomConfig = {
            name: String(form.get('name')).trim() || `Bàn của ${user!.name}`,
            bet: num('bet', 1),
            maxPlayers: num('maxPlayers', editing?.maxPlayers ?? info.defaultSeats),
            turnTime: num('turnTime', 20),
            mode: String(form.get('mode') ?? 'nhat_nhi_ba_bet'),
            drawInterval: num('drawInterval', 10),
            maxSheets: num('maxSheets', 2),
            horses: num('horses', 2),
            allowBots: form.has('allowBots'),
            isPrivate: form.has('isPrivate')
          };
          if (editing) {
            closeDialog();
            return saveRoomConfig(config);
          }
          setBusy(true);
          const id = await createRoom(game, config, form.has('tv'));
          router.push(`/room/${id}${form.has('tv') ? '?tv=1' : ''}`);
        }}
      >
        <label className="field">
          <span>Tên phòng</span>
          <input className="input" name="name" maxLength={32} defaultValue={editing?.name ?? `Bàn của ${user?.name}`} />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Select label={isLoto ? 'Điểm mỗi tờ vé' : `Điểm mỗi ${info.per}`} name="bet" value={editing?.bet ?? 1} options={[1, 2, 5, 10].map(n => [n, `${n} điểm`])} />
          {/* Seats cannot be renumbered once people sit at a card table */}
          {(!editing || isLoto) && info.seats.length > 1 && (
            <Select label="Số người tối đa" name="maxPlayers" value={editing?.maxPlayers ?? info.defaultSeats} options={info.seats.map(n => [n, `${n} người`])} />
          )}
          {isLoto ? (
            <>
              <Select label="Gọi số" name="drawInterval" value={editing?.drawInterval ?? 10} options={[[3, 'Mỗi 3 giây'], [4, 'Mỗi 4 giây'], [6, 'Mỗi 6 giây'], [10, 'Mỗi 10 giây'], [15, 'Mỗi 15 giây'], [0, 'Chủ phòng tự bấm']]} />
              <Select label="Vé mỗi người" name="maxSheets" value={editing?.maxSheets ?? 2} options={[[1, '1 tờ'], [2, 'Tối đa 2 tờ']]} />
            </>
          ) : info.turn && (
            <Select label={info.turn.label} name="turnTime" value={editing?.turnTime ?? info.turn.default} options={info.turn.seconds.map(n => [n, n ? `${n} giây` : 'Không giới hạn'])} />
          )}
          {info.modes && <Select label={info.modes.label} name="mode" value={editing?.mode ?? info.modes.options[0][0]} options={info.modes.options} />}
          {game === 'cangua' && (
            <Select label="Ngựa mỗi người" name="horses" value={editing?.horses ?? 2} options={[[2, '2 ngựa, ván nhanh'], [4, '4 ngựa, ván dài']]} />
          )}
        </div>
        {info.tv && !editing && (
          <Check name="tv" checked={false} label="Máy này là màn hình TV" hint={info.tv} />
        )}
        <Check name="allowBots" checked={editing?.allowBots ?? true} label="Cho thêm bot" />
        <Check name="isPrivate" checked={editing?.isPrivate ?? false} label="Phòng riêng" hint="Không hiện ở sảnh, chỉ vào được bằng mã hoặc QR." />
        <button className="btn btn-main btn-big" disabled={busy || (!!editing && status === 'playing')}>
          {editing ? 'Lưu cài đặt' : busy ? 'Đang mở bàn' : 'Mở bàn'}
        </button>
      </form>
    </Sheet>
  );
}
