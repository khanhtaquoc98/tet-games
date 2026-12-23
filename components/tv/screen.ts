'use client';

import { useEffect, useRef } from 'react';
import { state } from '@/lib/store';

export const toggleFullscreen = () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
};

/** A sleeping TV can neither hear new players nor run the game. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const hold = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (gone) void lock.release();
      } catch {} // unsupported, or low battery
    };
    void hold();
    document.addEventListener('visibilitychange', hold); // the browser drops the lock when hidden
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}

/** The main button without aiming a mouse at the TV. */
export function useSpaceKey(press: () => void) {
  const latest = useRef(press);
  useEffect(() => { latest.current = press; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || state.dialog) return;
      if ((e.target as HTMLElement).closest('button, input, a')) return; // Space already presses it
      e.preventDefault();
      latest.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
