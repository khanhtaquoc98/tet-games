'use client';

import dynamic from 'next/dynamic';
import type { GameType } from '@/lib/types';

type Screen = React.ComponentType<{ onLeave: () => void }>;
export const load: Record<GameType, () => Promise<{ default: Screen }>> = {
  loto: () => import('./loto/LotoRoom'),
  tienlen: () => import('./tienlen/CardTable'),
  binh: () => import('./binh/BinhRoom'),
  catte: () => import('./catte/CatteRoom'),
  poker: () => import('./poker/PokerRoom'),
  baucua: () => import('./baucua/BauCuaRoom'),
  cangua: () => import('./cangua/CaNguaRoom'),
  oanquan: () => import('./duel/OAnQuanRoom'),
  caro: () => import('./duel/CaroRoom'),
  cotuong: () => import('./duel/CoTuongRoom'),
  covua: () => import('./duel/CoVuaRoom')
};
export const screens: Record<GameType, Screen> = {
  loto: dynamic(load.loto),
  tienlen: dynamic(load.tienlen),
  binh: dynamic(load.binh),
  catte: dynamic(load.catte),
  poker: dynamic(load.poker),
  baucua: dynamic(load.baucua),
  cangua: dynamic(load.cangua),
  oanquan: dynamic(load.oanquan),
  caro: dynamic(load.caro),
  cotuong: dynamic(load.cotuong),
  covua: dynamic(load.covua)
};
