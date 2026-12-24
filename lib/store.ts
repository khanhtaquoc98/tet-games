'use client';

import { useSyncExternalStore } from 'react';
import type { TourState } from './tour';
import type { GameStatus, MatchResult, Room, RoomSummary, User } from './types';

export type DialogName = 'create' | 'settings' | 'invite' | 'profile' | 'rules' | 'scores' | 'chat' | 'results' | 'seat' | 'person' | 'tour' | 'standings' | 'member';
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
  /** Runs the room for people. The host of a tour table only keeps the game going, so it gets no such buttons. */
  get isBoss(): boolean { return this.isHost && !this.room?.tour; },
  /** Looking on without a seat. */
  viewer: false,
  tour: null as TourState | null,
  /** Tour table: when the next round begins, 0 while playing. */
  startsAt: 0,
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

/** Between rounds of a tour nobody has to press start. */
export const untilStart = (text: string) => {
  if (!state.room?.tour) return text;
  return state.tour?.tables.find(t => t.id === state.room!.id)?.done ? 'Bàn này đã xong.' : 'Ván kế tự bắt đầu, chờ chút.';
};
/** Someone who left the tour gets no seat in the next round. */
export const isPresent = (id: string) => !state.tour?.people.find(p => p.id === id)?.gone;
