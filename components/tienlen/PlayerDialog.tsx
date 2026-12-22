'use client';

import { kickPlayer, transferHost } from '@/lib/app';
import { table } from '@/lib/games/tienlen';
import { closeDialog, openDialog, useApp } from '@/lib/store';
import { Sheet } from '../ui';

export default function PlayerDialog() {
  const { dialog } = useApp();
  const player = table.seats[dialog?.arg as number];
  if (!player) return null;
  return (
    <Sheet title={player.name}>
      <div className="row">
        <button type="button" className="btn" onClick={() => openDialog('scores')}>Chỉnh điểm</button>
        {!player.isBot && <button type="button" className="btn" onClick={() => { closeDialog(); transferHost(player); }}>Giao làm chủ phòng</button>}
        <button type="button" className="btn btn-red" onClick={() => { closeDialog(); kickPlayer(player); }}>Mời ra khỏi bàn</button>
      </div>
    </Sheet>
  );
}
