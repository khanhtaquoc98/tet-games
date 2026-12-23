'use client';

import { useEffect, useState } from 'react';
import { sound } from '@/lib/engine/audio.js';

/** Ticks on its own, so the table does not re-render every second. */
export function Clock({ endsAt, mine }: { endsAt: number; mine: boolean }) {
  const left = () => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(left()), 250);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);
  useEffect(() => { if (mine && seconds > 0 && seconds <= 5) sound.playTick(); }, [mine, seconds]);
  return <em className="clock" data-low={seconds <= 5 || undefined}>{seconds}</em>;
}
