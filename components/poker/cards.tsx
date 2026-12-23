import { cardName, rankOf, suitOf } from '@/lib/engine/binh';
import { CHIPS } from '@/lib/engine/poker';
import css from './cards.module.css';

export const n = (value: number) => value.toLocaleString('vi-VN');

/** Colours follow the chips of a real set. */
export function Chip({ value, plain, level = 0 }: { value: number; plain?: boolean; level?: number }) {
  return <i className={css.chip} style={{ '--i': level } as React.CSSProperties} data-v={value} aria-hidden>{!plain && <span>{value < 1000 ? value : `${value / 1000}K`}</span>}</i>;
}

/** How many chips, then a chip. */
export const Amount = ({ value }: { value: number }) => <span className={css.amount}>{n(value)}<Chip value={CHIPS[0]} plain /></span>;

/** Drawn rather than pictured, so the corner stays readable at any size. As wide as `--w`. */
export function Card({ card, five }: { card?: number; five?: number[] }) {
  if (card === undefined) return <span className={css.back} />;
  const rank = rankOf(card);
  return (
    <span className={css.card} data-red={suitOf(card) > 1 || undefined} data-use={five?.length ? (five.includes(card) ? 'yes' : 'no') : undefined} role="img" aria-label={cardName(card)}>
      <b>{{ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[rank] ?? rank}</b><i>{'♠♣♦♥'[suitOf(card)]}{'\uFE0E'}</i>
    </span>
  );
}
