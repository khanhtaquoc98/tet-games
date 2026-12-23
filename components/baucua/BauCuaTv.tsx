'use client';

import { FACES } from '@/lib/engine/baucua';
import { baucua, totalOf } from '@/lib/games/baucua';
import { useApp } from '@/lib/store';
import { Person } from '../board/People';
import { Clock } from '../Clock';
import { TableTv } from '../tv/TableTv';
import { Score } from '../ui';
import { Bowl, Face } from './parts';
import css from './tv.module.css';

/** The bowl and everybody's chips. Each phone only places its own. */
export default function BauCuaTv({ onLeave }: { onLeave: () => void }) {
  useApp();
  const { phase, players, dice, endsAt, bankerId } = baucua.data;
  const banker = baucua.find(bankerId);
  const betting = phase === 'bet';
  const short = players.length < 2;
  return (
    <TableTv
      table={baucua} busy={betting} onLeave={onLeave}
      help="Mỗi người đặt trên điện thoại của mình. Bát và bàn ở màn hình này."
      main={betting
        ? { label: 'Mở bát', run: () => baucua.act({ t: 'open' }) }
        : { label: phase === 'idle' ? 'Lắc' : 'Lắc ván mới', run: () => baucua.act({ t: 'start' }), disabled: short }}
      status={short ? 'Cần ít nhất 2 người: một nhà cái, một người đặt.'
        : betting ? <>Đặt đi, sắp mở bát!{endsAt > 0 && <Clock key={endsAt} endsAt={endsAt} mine />}</>
        : phase === 'result' ? `Ra ${dice!.map(d => FACES[d].name.toLowerCase()).join(', ')}`
        : `${banker?.name} làm cái, chờ lắc`}
      people={
        <section className="people" aria-label="Người chơi">
          {players.map(p => (
            <Person
              key={p.id} player={p} on={p === banker}
              note={p === banker ? 'Nhà cái' : betting ? (totalOf(p.bets) ? `Đặt ${totalOf(p.bets)}` : 'Chưa đặt') : undefined}
            />
          ))}
        </section>
      }
    >
      <div className={css.scene}>
        <div className={css.top}>
          <Bowl />
          {phase === 'result' && (
            <ul className={css.nets} aria-label="Kết quả ván này">
              {players.filter(p => p.net).map(p => <li key={p.id}><b>{p.name}</b> <Score value={p.net!} delta /></li>)}
              {players.every(p => !p.net) && <li>Ván này không ai ăn thua</li>}
            </ul>
          )}
        </div>
        <ul className={css.board}>
          {FACES.map((face, i) => {
            const hits = dice?.filter(d => d === i).length ?? 0;
            const bets = players.filter(p => p.bets[i] > 0);
            return (
              <li key={face.id} data-hit={hits || undefined} data-miss={(dice && !hits) || undefined}>
                <Face face={i} />
                <b>{face.name}{hits > 1 && ` ×${hits}`}</b>
                <span>{bets.map(p => <small key={p.id}>{p.name} <strong>{p.bets[i]}</strong></small>)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </TableTv>
  );
}
