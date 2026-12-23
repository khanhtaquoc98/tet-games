'use client';

import { useSyncExternalStore } from 'react';
import type { GameStatus, MatchResult, Room, RoomSummary, User } from './types';

export type DialogName = 'create' | 'settings' | 'invite' | 'profile' | 'rules' | 'scores' | 'chat' | 'results' | 'seat' | 'person';
export type Phase = 'idle' | 'joining' | 'joined' | 'notfound' | 'offline' | 'silent' | 'full';

/**
 * One mutable state for the whole app. Change it, then call `commit()` once.
 * Components read it with `useApp()`; heavy lists pass primitives down to memoised cells.
 */
export const state = {
  ready: false, // the saved username has been looked up
  user: null as User | null,
  rooms: [] as RoomSummary[],
  phase: 'idle' as Phase,
  room: null as Room | null,
  isHost: false,
  /** What is wrong with the connection to the room, if anything. */
  trouble: null as 'offline' | 'silent' | null,
  status: 'waiting' as GameStatus,
  chat: [] as { id: number; sender: string; text: string; system: boolean }[],
  unread: 0,
  /** The chat panel is wanted in the corner. It shows where the screen is wide enough. */
  docked: true,
  results: null as MatchResult[] | null,
  resultsAreHistory: false,
  dialog: null as { name: DialogName; arg?: number | string } | null,
  toast: null as { id: number; text: string } | null,
  muted: false
};

let version = 0;
const subscribers = new Set<() => void>();

export function commit() {
  version++;
  subscribers.forEach(fn => fn());
}

function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => { subscribers.delete(fn); };
}

export function useApp() {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return state;
}

let counter = 0;
let toastTimer: ReturnType<typeof setTimeout>;

export function toast(text: string) {
  state.toast = { id: ++counter, text };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { state.toast = null; commit(); }, 3400);
  commit();
}

export const isWide = () => matchMedia('(min-width: 1180px) and (min-height: 560px)').matches;

/** Chat lives in the corner of wide screens, and in a dialog on the others. */
export function toggleChat() {
  if (!isWide()) return openDialog('chat');
  state.docked = !state.docked;
  state.unread = 0;
  commit();
}

export function openDialog(name: DialogName, arg?: number | string) {
  if (name === 'chat') state.unread = 0;
  state.dialog = { name, arg };
  commit();
}

export function closeDialog() {
  state.dialog = null;
  commit();
}

export function addChat(sender: string, text: string, system = true) {
  state.chat = [...state.chat.slice(-99), { id: ++counter, sender, text, system }];
  if (!system && state.dialog?.name !== 'chat' && !(state.docked && isWide())) state.unread++;
}
