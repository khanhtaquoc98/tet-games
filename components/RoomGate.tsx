'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { joinRoom, leaveRoom } from '@/lib/app';
import { useApp } from '@/lib/store';
import { Gate } from './Gate';
import { CodeCells } from './ui';

const loadLoto = () => import('./loto/LotoRoom');
const loadCards = () => import('./tienlen/CardTable');
const LotoRoom = dynamic(loadLoto);
const CardTable = dynamic(loadCards);

export function RoomGate({ code }: { code: string }) {
  const { ready, user, phase, room } = useApp();
  const router = useRouter();
  const inside = useRef(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const signedIn = !!user;

  const join = useCallback(() => {
    // The screen downloads while the room is being found
    void (code.startsWith('LOTO') ? loadLoto() : loadCards());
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
    return room.gameType === 'loto' ? <LotoRoom onLeave={leave} /> : <CardTable onLeave={leave} />;
  }
  if (phase === 'offline' || phase === 'notfound') {
    return (
      <main className="center">
        <CodeCells code={code} size={34} />
        <h1>{phase === 'offline' ? 'Không kết nối được máy chủ' : 'Không tìm thấy phòng này'}</h1>
        <p style={{ maxWidth: '42ch' }}>
          {phase === 'offline'
            ? 'Kiểm tra mạng rồi thử lại. Nếu vẫn không được, máy chủ của trò chơi đang tạm dừng.'
            : 'Mã có thể sai, hoặc chủ phòng đã đóng bàn. Hỏi chủ phòng mã mới rồi thử lại.'}
        </p>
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
