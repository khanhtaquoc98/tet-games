'use client';

import { useEffect, useState } from 'react';
import { sound } from '@/lib/engine/audio.js';
import { useApp } from '@/lib/store';
import css from './poker.module.css';

/** The amber edge runs out with the time to act. */
export function Ring({ endsAt, mine }: { endsAt: number; mine: boolean }) {
  const { room } = useApp();
  // Fixed when the turn begins: a later change would make the animation jump
  const [time] = useState(() => ({ all: room!.turnTime * 1000, left: endsAt - Date.now() }));
  useEffect(() => {
    if (!mine || !endsAt) return;
    const ticks = [5, 4, 3, 2, 1].map(s => time.left - s * 1000).filter(ms => ms > 0).map(ms => setTimeout(() => sound.playTick(), ms));
    return () => ticks.forEach(clearTimeout);
  }, [mine, endsAt > 0, time]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <i className={css.ring} aria-hidden
      style={endsAt ? { animationDuration: `${time.all}ms`, animationDelay: `${Math.min(0, time.left - time.all)}ms` } : { animation: 'none' }} />
  );
}
