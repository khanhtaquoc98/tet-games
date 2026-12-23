const TONES = ['#e9e4d6', '#c9b79b', '#b7c4c2', '#d8a98c', '#a7a196'];

/** Stones fill a pit from the middle out, each in its own fixed place. */
export function Pebbles({ count, big }: { count: number; big?: boolean }) {
  const shown = Math.min(count, 24);
  const gap = Math.min(17, 38 / Math.sqrt(shown || 1)), size = Math.max(8, gap * .82);
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden>
      {big && <path d="M-22 -6c0-16 12-24 24-22 14 2 22 12 20 26-2 15-14 22-26 20-12-2-18-10-18-24z" fill="#c92a22" stroke="#1d1a17" strokeWidth="2.500" />}
      {Array.from({ length: shown }, (_, i) => {
        const angle = i * 2.4 + 1, far = big ? 33 + (i % 2) * 7 : gap * Math.sqrt(i);
        const x = Math.cos(angle) * far, y = Math.sin(angle) * far;
        return <ellipse key={i} cx={x} cy={y} rx={size} ry={size * .78} transform={`rotate(${(i * 47) % 180} ${x} ${y})`} fill={TONES[i % 5]} stroke="#1d1a17" strokeWidth="1.500" />;
      })}
    </svg>
  );
}
