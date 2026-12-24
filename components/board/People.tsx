'use client';

import { openDialog, useApp } from '@/lib/store';
import type { Player } from '@/lib/types';
import { Score } from '../ui';

export function Person({ player, note, on }: { player: Player; note?: string; on?: boolean }) {
  const { isBoss: isHost, user } = useApp();
  return (
    <button
      type="button" className="person" data-on={on || undefined}
      disabled={!isHost || player.id === user?.id} onClick={() => openDialog('person', player.id)}
    >
      <b>{player.name}</b>
      <Score value={player.roomScore} />
      {(player.away || note) && <small>{player.away ? 'Mất kết nối' : note}</small>}
    </button>
  );
}
