'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '@/lib/store';
import { joinTour, leaveTour, watchTable } from '@/lib/tour';
import { ChatCorner } from '../ChatPanel';
import { Gate } from '../Gate';
import chat from '../chat.module.css';
import { screens } from '../screens';
import { CodeCells } from '../ui';
import { TourRoom } from './TourRoom';

const FAILURES = {
  offline: ['Không kết nối được máy chủ', 'Kiểm tra mạng rồi thử lại.'],
  notfound: ['Không tìm thấy tour này', 'Mã có thể sai, hoặc chủ tour đã đóng tour. Hỏi chủ tour mã mới rồi thử lại.'],
  silent: ['Chủ tour chưa trả lời', 'Mở lại máy của chủ tour, đừng để máy ngủ, rồi thử lại.']
};

export default function TourGate({ code }: { code: string }) {
  const { ready, user, tour, phase, room, docked, viewer } = useApp();
  const router = useRouter();
  const [failure, setFailure] = useState<keyof typeof FAILURES | null>(null);
  const inside = useRef(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const signedIn = !!user;

  const join = useCallback(async () => {
    setFailure(null);
    const why = await joinTour(code, new URLSearchParams(window.location.search).get('xem') === '1');
    if (why && why !== 'left') setFailure(why);
  }, [code]);

  useEffect(() => {
    if (!ready || !signedIn) return;
    clearTimeout(leaveTimer.current);
    void join();
    return () => { leaveTimer.current = setTimeout(leaveTour, 0); };
  }, [ready, signedIn, join]);

  const isIn = tour?.code === code;
  useEffect(() => {
    if (isIn) inside.current = true;
    else if (inside.current) router.replace('/');
  }, [isIn, router]);

  if (ready && !user) return <Gate code={code} />;
  if (isIn) {
    const Table = phase === 'joined' && room?.tour ? screens[room.gameType] : null;
    const leave = () => {
      if (Table && viewer) return watchTable(null);
      if (tour.phase === 'play' && Table && !confirm('Rời tour? Đối thủ của bạn sẽ được tính thắng.')) return;
      router.push('/');
    };
    return (
      <div className={chat.shell} data-room={Table ? room!.gameType : 'tour'} data-docked={docked || undefined}>
        {Table ? <Table onLeave={leave} /> : <TourRoom onLeave={leave} />}
        <ChatCorner />
      </div>
    );
  }
  if (failure) {
    const [title, help] = FAILURES[failure];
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
      <p>Đang vào tour</p>
    </main>
  );
}
