/** Written with a ballpoint: blue X, red O. */
export function CaroMark({ mark }: { mark: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden fill="none" strokeWidth="2.6" strokeLinecap="round" stroke={mark === 'X' ? '#1b3fae' : '#c92a22'}>
      {mark === 'X' ? <path d="M4 4.500C8 8 12 12 16.500 16M16 3.500C12 8 8 12 3.500 16.500" /> : <path d="M11 3.500C6 3 3 7 3.500 11c.5 4 4 6 7.500 5.500 4-.6 6-4 5.500-7.500C16 5.500 13 3.300 9.500 4" />}
    </svg>
  );
}
