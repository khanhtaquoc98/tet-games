/** A knight-like head. Takes the colour of the text around it. */
export function Horse() {
  return (
    <svg viewBox="0 0 40 44" aria-hidden>
      <path d="M8 41h26v-5c-2-2-3-5-3-9 0-11-4-19-13-22L16 1l-3 5C8 9 5 14 3 21c-1 3 1 6 4 6 3 1 6-2 10-2-1 5-7 7-8 13z" fill="currentColor" stroke="#1d1a17" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="14" cy="14" r="2" fill="#1d1a17" />
      <path d="M22 9c4 5 5 11 5 18" fill="none" stroke="#1d1a17" strokeOpacity=".45" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
