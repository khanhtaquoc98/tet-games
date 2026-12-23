'use client';

import { kickPlayer, roomPlayers, transferHost } from '@/lib/app';
import { closeDialog, openDialog, useApp } from '@/lib/store';
import { Sheet } from '../ui';

export default function Person() {
  const { dialog, room } = useApp();
  const player = roomPlayers().find(p => p.id === dialog?.arg);
  if (!player) return null;
  return (
    <Sheet title={player.name}>
      <div className="row">
        {room?.gameType !== 'poker' && <button type="button" className="btn" onClick={() => openDialog('scores')}>Chỉnh điểm</button>}
        {!player.isBot && <button type="button" className="btn" onClick={() => { closeDialog(); transferHost(player); }}>Giao làm chủ phòng</button>}
        <button type="button" className="btn btn-red" onClick={() => { closeDialog(); kickPlayer(player); }}>Mời ra khỏi bàn</button>
      </div>
    </Sheet>
  );
}
