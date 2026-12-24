import { FACES } from '@/lib/engine/baucua';
import { baucua } from '@/lib/games/baucua';
import css from './baucua.module.css';

/* eslint-disable @next/next/no-img-element */
/** `hot`: the picture alone, for the small dice; otherwise with its ring of flowers. */
export const Face = ({ face, hot }: { face: number; hot?: boolean }) => <img src={`/baucua/${FACES[face].id}${hot ? '-hot' : ''}.webp`} width={hot ? 200 : 480} height={hot ? 200 : 480} alt={FACES[face].name} draggable={false} />;

export function Bowl() {
  const { phase, dice, round } = baucua.data;
  return (
    <div className={css.plate} role="img" aria-label={dice ? `Ra ${dice.map(d => FACES[d].name).join(', ')}` : 'Bát đang úp'}>
      {dice && <div className={css.dice}>{dice.map((d, i) => <span key={i}><Face face={d} hot /></span>)}</div>}
      <svg key={`${round}-${phase}`} className={css.bowl} data-phase={phase} viewBox="0 0 200 120" aria-hidden>
        <path d="M10 112C10 50 45 12 100 12s90 38 90 100z" fill="#f4f1e6" stroke="#1d1a17" strokeWidth="4" />
        <path d="M16 96c56 10 112 10 168 0" fill="none" stroke="#1f6fb5" strokeWidth="5" />
        <path d="M64 58c10-14 24-14 36 0 12-14 26-14 36 0-10 12-24 12-36 0-12 12-26 12-36 0z" fill="none" stroke="#1f6fb5" strokeWidth="4" />
        <rect x="76" y="3" width="48" height="12" rx="4" fill="#f4f1e6" stroke="#1d1a17" strokeWidth="4" />
      </svg>
    </div>
  );
}
