'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createRoom, saveRoomConfig } from '@/lib/app';
import { GAMES, stakePer } from '@/lib/catalog';
import { DICE, HORSES } from '@/lib/engine/cangua';
import { STACKS } from '@/lib/engine/poker';
import { closeDialog, useApp } from '@/lib/store';
import type { GameType, RoomConfig } from '@/lib/types';
import { Select } from '../Select';
import { Sheet } from '../ui';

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
  const [mode, setMode] = useState(editing?.mode ?? info.modes?.options[0][0] ?? 'nhat_nhi_ba_bet');
  const isPoker = game === 'poker';
  const [stack, setStack] = useState(editing?.stack ?? STACKS[0]);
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
            mode,
            drawInterval: num('drawInterval', 10),
            maxSheets: num('maxSheets', 2),
            ...(game === 'cangua' && { horses: num('horses', 2), dice: num('dice', 1) }),
            ...(isPoker && { stack, nextHand: num('nextHand', 120) }),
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
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', alignItems: 'start', gap: 14 }}>
          {info.modes && <Select wide label={info.modes.label} name="mode" value={mode} options={info.modes.options} onChange={v => setMode(String(v))} />}
          {isPoker ? (
            <>
              <Select label="Số tiền phát lúc đầu" name="stack" value={stack} options={STACKS.map(n => [n, `${n.toLocaleString('vi-VN')} chip`])} onChange={v => setStack(Number(v))} />
              {/* The usual blinds for this many chips, until chosen otherwise */}
              <Select key={stack} label="Mù nhỏ / mù lớn" name="bet" value={editing && editing.stack === stack ? editing.bet : stack / 200} options={STACKS.map(n => [n / 200, `${n / 200} / ${n / 100}`])} />
            </>
          ) : <Select label={isLoto ? 'Điểm mỗi tờ vé' : `Điểm mỗi ${stakePer(game, mode)}`} name="bet" value={editing?.bet ?? 1} options={[1, 2, 5, 10].map(n => [n, `${n} điểm`])} />}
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
          {isPoker && (
            <Select label="Tự chia ván mới" name="nextHand" value={editing?.nextHand ?? 120} options={[[15, 'Sau 15 giây'], [30, 'Sau 30 giây'], [60, 'Sau 60 giây'], [120, 'Sau 120 giây'], [0, 'Chủ phòng tự chia']]} />
          )}
          {game === 'cangua' && (
            <>
              <Select label="Số quân ngựa mỗi người" name="horses" value={editing?.horses ?? 2} options={HORSES} />
              <Select label="Số hột xúc xắc" name="dice" value={editing?.dice ?? 1} options={DICE} />
            </>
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
