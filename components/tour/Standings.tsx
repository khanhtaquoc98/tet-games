'use client';

import { useApp } from '@/lib/store';
import { standings } from '@/lib/tour';
import { Score, Sheet } from '../ui';
import css from './tour.module.css';

/** `moves`: with what this game brought and who climbed. */
export function Ranking({ moves }: { moves?: boolean }) {
  const { user } = useApp();
  return (
    <ol className={css.ranking}>
      {standings().map((p, i) => {
        const climbed = moves && p.before ? p.before - p.rank : 0;
        return (
          <li key={p.id} data-me={p.id === user?.id || undefined} data-gone={p.gone || undefined} data-first={p.rank === 1 || undefined} style={{ '--i': i } as React.CSSProperties}>
            <span className="cell"><span>{p.rank}</span></span>
            <b>{p.name}</b>
            {p.gone ? <small>Đã rời</small> : moves && <small>{climbed ? <span aria-label={climbed > 0 ? `lên ${climbed} hạng` : `xuống ${-climbed} hạng`}>{climbed > 0 ? '▲' : '▼'}{Math.abs(climbed)}</span> : null} <Score value={p.gained} delta /></small>}
            <strong>{p.score.toLocaleString('vi-VN')}</strong>
          </li>
        );
      })}
    </ol>
  );
}

export default function Standings() {
  const { tour } = useApp();
  if (!tour) return null;
  return <Sheet title="Điểm của tour"><Ranking moves /></Sheet>;
}
