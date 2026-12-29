'use client';

import { diceText } from '@/lib/engine/cangua';
import { cangua } from '@/lib/games/cangua';
import { useApp } from '@/lib/store';
import { Clock } from '../Clock';
import { TableTv } from '../tv/TableTv';
import { Dice, Field } from './parts';
import css from './tv.module.css';

/** The board everyone looks at. Dice are thrown and horses chosen on the phones. */
export default function CaNguaTv({ onLeave }: { onLeave: () => void }) {
  const { status } = useApp();
  const { players, phase, turnId, dice, rolls, note, endsAt } = cangua.data;
  const playing = status === 'playing';
  const turn = cangua.find(turnId);
  const short = players.length < 2;
  return (
    <TableTv
      table={cangua} busy={playing} onLeave={onLeave}
      help="Mỗi người đổ xúc xắc trên điện thoại của mình. Bàn cờ ở màn hình này."
      main={playing ? undefined : { label: status === 'finished' ? 'Bắt đầu ván mới' : 'Bắt đầu', run: () => cangua.act({ t: 'start' }), disabled: short }}
      status={!playing ? (short ? 'Cần ít nhất 2 người chơi.' : 'Đủ người rồi, bắt đầu được.') : (
        <>
          <div className={css.roll}>
            <Dice values={dice} rolls={rolls} />
            {endsAt > 0 && <Clock key={endsAt} endsAt={endsAt} mine={false} />}
          </div>
          <p>{note || (phase === 'roll' ? `${turn?.name} đổ xúc xắc đi` : phase === 'move' ? `${turn?.name} đổ được ${diceText(dice)}, đang chọn ngựa` : `${turn?.name} đổ được ${diceText(dice)}`)}</p>
        </>
      )}
    >
      <div className={css.field}><Field /></div>
    </TableTv>
  );
}
