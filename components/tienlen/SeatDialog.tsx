'use client';

import { addBot, moveSeat } from '@/lib/games/tienlen';
import { closeDialog, useApp } from '@/lib/store';
import { Sheet } from '../ui';

export default function SeatDialog() {
  const { dialog, room, isHost } = useApp();
  const index = dialog?.arg as number;
  return (
    <Sheet title="Ghế trống">
      <div className="row">
        <button type="button" className="btn" onClick={() => { closeDialog(); moveSeat(index); }}>Chuyển sang ghế này</button>
        {isHost && room?.allowBots && <button type="button" className="btn btn-main" onClick={() => { closeDialog(); addBot(index); }}>Thêm bot vào đây</button>}
      </div>
    </Sheet>
  );
}
