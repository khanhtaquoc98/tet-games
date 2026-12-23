'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { joinRoom, leaveRoom } from '@/lib/app';
import { typeOfCode } from '@/lib/catalog';
import { useApp } from '@/lib/store';
import type { GameType } from '@/lib/types';
import { ChatCorner } from './ChatPanel';
import { Gate } from './Gate';
import css from './chat.module.css';
import { CodeCells } from './ui';

type Screen = React.ComponentType<{ onLeave: () => void }>;
const load: Record<GameType, () => Promise<{ default: Screen }>> = {
  loto: () => import('./loto/LotoRoom'),
  tienlen: () => import('./tienlen/CardTable'),
  binh: () => import('./binh/BinhRoom'),
  poker: () => import('./poker/PokerRoom'),
  baucua: () => import('./baucua/BauCuaRoom'),
  cangua: () => import('./cangua/CaNguaRoom'),
  oanquan: () => import('./duel/OAnQuanRoom'),
  caro: () => import('./duel/CaroRoom'),
  cotuong: () => import('./duel/CoTuongRoom'),
  covua: () => import('./duel/CoVuaRoom')
};
const screens: Record<GameType, Screen> = {
  loto: dynamic(load.loto),
  tienlen: dynamic(load.tienlen),
  binh: dynamic(load.binh),
  poker: dynamic(load.poker),
  baucua: dynamic(load.baucua),
  cangua: dynamic(load.cangua),
  oanquan: dynamic(load.oanquan),
  caro: dynamic(load.caro),
  cotuong: dynamic(load.cotuong),
  covua: dynamic(load.covua)
};

const failures = {
  offline: ['Không kết nối được máy chủ', 'Kiểm tra mạng rồi thử lại. Nếu vẫn không được, máy chủ của trò chơi đang tạm dừng.'],
  notfound: ['Không tìm thấy phòng này', 'Mã có thể sai, hoặc chủ phòng đã đóng bàn. Hỏi chủ phòng mã mới rồi thử lại.'],
  full: ['Phòng đã đủ người', 'Chờ có người rời bàn rồi thử lại, hoặc nhờ chủ phòng tăng số người tối đa.'],
  silent: ['Chủ phòng chưa trả lời', 'Mở lại màn hình TV hoặc máy của chủ phòng, đừng để máy ngủ, rồi thử lại.']
};

export function RoomGate({ code }: { code: string }) {
  const { ready, user, phase, room, docked } = useApp();
  const router = useRouter();
  const inside = useRef(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const signedIn = !!user;

  const join = useCallback(() => {
    // The screen downloads while the room is being found
    void load[typeOfCode(code)]();
    void joinRoom(code, new URLSearchParams(window.location.search).get('tv') === '1');
  }, [code]);

  useEffect(() => {
    if (!ready || !signedIn) return;
    clearTimeout(leaveTimer.current);
    join();
    // Deferred: React mounts effects twice in development, and that must not leave the room
    return () => { leaveTimer.current = setTimeout(leaveRoom, 0); };
  }, [ready, signedIn, join]);

  // Joined once and now out again: the host closed the room or removed me
  useEffect(() => {
    if (phase === 'joined') inside.current = true;
    else if (phase === 'idle' && inside.current) router.replace('/');
  }, [phase, router]);

  if (ready && !user) return <Gate code={code} />;
  if (phase === 'joined' && room?.id === code) {
    const leave = () => router.push('/');
    const Room = screens[room.gameType] ?? screens.tienlen;
    return (
      <div className={css.shell} data-room={room.gameType} data-docked={docked || undefined}>
        <Room onLeave={leave} />
        <ChatCorner />
      </div>
    );
  }
  if (phase === 'offline' || phase === 'notfound' || phase === 'silent' || phase === 'full') {
    const [title, help] = failures[phase];
    return (
      <main className="center">
        <CodeCells code={code} size={34} />
        <h1>{title}</h1>
        <p style={{ maxWidth: '42ch' }}>{help}</p>
        <div className="row">
          <button type="button" className="btn btn-main" onClick={join}>Thử lại</button>
          <Link className="btn" href="/">Về sảnh</Link>
        </div>
      </main>
    );
  }
  return (
    <main className="center" aria-busy="true">
      <CodeCells code={code} size={34} />
      <p>Đang vào phòng</p>
    </main>
  );
}
