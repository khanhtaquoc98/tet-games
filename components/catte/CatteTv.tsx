'use client';

import { catte } from '@/lib/games/catte';
import { useApp } from '@/lib/store';
import { TableTv } from '../tv/TableTv';
import { Round } from './Round';

/** Everyone's played cards. Hands stay on the phones. */
export default function CatteTv({ onLeave }: { onLeave: () => void }) {
  const { status } = useApp();
  const { players, phase } = catte.data;
  const playing = status === 'playing';
  const short = players.length < 2;
  return (
    <TableTv
      table={catte} busy={playing} onLeave={onLeave}
      help="Mỗi người cầm bài trên điện thoại của mình. Bàn chung ở màn hình này."
      main={playing ? undefined : { label: phase === 'show' ? 'Chia ván mới' : 'Chia bài', run: () => catte.act({ t: 'start' }), disabled: short }}
      status={playing ? 'Ăn một vòng trong 4 vòng đầu mới được đi tiếp.' : short ? 'Cần ít nhất 2 người chơi.' : 'Đủ người rồi, chia bài được.'}
    >
      <Round big />
    </TableTv>
  );
}
