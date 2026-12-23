import { Horse } from '../cangua/Horse';

const BASE = <rect x="9" y="38" width="27" height="5" rx="1.5" />;
const SHAPES: Record<string, React.ReactNode> = {
  P: <><path d="M17 21h11l-2.500 4c.5 5.500 4 8 5.500 13H14c1.500-5 5-7.500 5.500-13z" /><circle cx="22.500" cy="14.500" r="6.500" /></>,
  R: <path d="M10 7h6v4h4V7h5v4h4V7h6v10l-4 4v11l4 6H10l4-6V21l-4-4z" />,
  B: <><path d="M22.500 8c8 6 10 12.500 5 18.500L31 38H14l3.500-11.500c-5-6-3-12.500 5-18.500z" /><circle cx="22.500" cy="6" r="3" /><path d="M22.500 14v8M18.500 18h8" fill="none" /></>,
  Q: <><path d="M7 14l7 11 1.500-15 7 13 7-13L31 25l7-11-4.500 24h-22z" /><circle cx="7" cy="12" r="2.600" /><circle cx="15.500" cy="8" r="2.600" /><circle cx="29.500" cy="8" r="2.600" /><circle cx="38" cy="12" r="2.600" /></>,
  K: <><path d="M20.500 3h4v4h4v4h-4v5c8-4 15 0 13 8-1 5-4.500 7-6 14h-18c-1.500-7-5-9-6-14-2-8 5-12 13-8v-5h-4V7h4z" /><path d="M22.500 17v15" fill="none" /></>
};

/** Drawn, not typed: phones turn some chess characters into emoji. */
export function ChessPiece({ piece }: { piece: string }) {
  const kind = piece.toUpperCase();
  if (kind === 'N') return <Horse />;
  return (
    <svg viewBox="0 0 45 45" aria-hidden fill="currentColor" stroke="#1d1a17" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {SHAPES[kind]}{BASE}
    </svg>
  );
}
