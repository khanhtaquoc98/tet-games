'use client';

import { roomPlayers, setScore } from '@/lib/app';
import { useApp } from '@/lib/store';
import { Score, Sheet } from '../ui';

export default function Scores() {
  useApp();
  return (
    <Sheet title="Chỉnh điểm">
      <ul style={{ display: 'grid', gap: 18 }}>
        {roomPlayers().map(p => (
          <li key={p.id} style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><b>{p.name}</b><Score value={p.roomScore} /></div>
            <div className="row" style={{ gap: 6 }}>
              {[-5, -1, 1, 5].map(d => (
                <button key={d} type="button" className="btn" style={{ padding: 8 }} aria-label={`${d > 0 ? 'Cộng' : 'Trừ'} ${Math.abs(d)} điểm cho ${p.name}`} onClick={() => setScore(p.id, p.roomScore + d)}>
                  {d > 0 ? `+${d}` : `−${-d}`}
                </button>
              ))}
              <button type="button" className="btn" style={{ padding: 8 }} onClick={() => setScore(p.id, 0)}>Về 0</button>
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
