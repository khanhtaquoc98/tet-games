'use client';

import { useEffect, useState } from 'react';
import type { Step } from '@/lib/engine/search';

/** Tap a piece, then where it goes. Shared by cờ vua and cờ tướng. */
export function useSteps(moves: Step[], position: number, play: (step: Step) => void) {
  const [from, setFrom] = useState(-1);
  const [promotions, setPromotions] = useState<Step[]>([]);
  useEffect(() => { setFrom(-1); setPromotions([]); }, [position]);
  const targets = moves.filter(m => m.from === from);
  const tap = (cell: number) => {
    const hits = targets.filter(m => m.to === cell);
    if (hits.length === 1) play(hits[0]);
    else if (hits.length > 1) return setPromotions(hits);
    setPromotions([]);
    setFrom(!hits.length && cell !== from && moves.some(m => m.from === cell) ? cell : -1);
  };
  return { from, targets, tap, promotions, choose: (step: Step) => { play(step); setPromotions([]); setFrom(-1); } };
}
