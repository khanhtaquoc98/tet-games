'use client';

import { closeDialog, useApp } from '@/lib/store';
import { Score, Sheet } from '../ui';

export default function Results() {
  const { results, resultsAreHistory, room, isHost } = useApp();
  if (!results?.length) return null;
  const [winner] = results;
  const isLoto = room?.gameType === 'loto';

  const next = async () => {
    closeDialog();
    if (isLoto) (await import('@/lib/games/loto')).backToPicking();
    else {
      const game = await import('@/lib/games/tienlen');
      if (isHost) game.startMatch();
      else game.setReady();
    }
  };

  return (
    <Sheet title={resultsAreHistory ? 'Kết quả ván trước' : `${winner.name} ${isLoto ? 'kinh!' : 'thắng!'}`}>
      <ol style={{ display: 'grid' }}>
        {results.map((r, i) => (
          <li key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '0 14px', padding: '12px 0', borderTop: i ? '1.5px solid var(--paper-edge)' : 0 }}>
            <b>{r.name}</b>
            <span style={{ fontSize: '1.2rem', textAlign: 'right' }}><Score value={r.deltaCoins} delta /></span>
            <span style={{ color: 'var(--ink-soft)', fontSize: '.92rem' }}>{[`${r.rankName}: ${r.metricText}`, ...r.details].join('. ')}</span>
            <span style={{ color: 'var(--ink-soft)', fontSize: '.92rem', textAlign: 'right' }}>Tổng {r.totalRoomScore}</span>
          </li>
        ))}
      </ol>
      {!resultsAreHistory && (
        <button type="button" className="btn btn-main btn-big" onClick={next}>
          {isLoto ? 'Chọn vé ván mới' : isHost ? 'Chơi ván mới' : 'Sẵn sàng ván mới'}
        </button>
      )}
    </Sheet>
  );
}
