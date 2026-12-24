'use client';

import { nextMatch } from '@/lib/app';
import { pointsNow } from '@/lib/tour';
import { closeDialog, useApp } from '@/lib/store';
import type { MatchResult } from '@/lib/types';
import { Score, Sheet } from '../ui';

/** The points of a tour come from places, so the points of the round itself stay out of sight there. */
function TourLine({ line }: { line: MatchResult }) {
  const points = pointsNow()?.[line.id ?? ''];
  return points === undefined ? null : <Score value={points} delta />;
}

export default function Results() {
  const { results, resultsAreHistory, room, viewer, isBoss: isHost } = useApp();
  if (!results?.length) return null;
  const [winner] = results;
  const isLoto = room?.gameType === 'loto';

  const isPoker = room?.gameType === 'poker';
  const isTie = isPoker && results[1]?.rankName === winner.rankName;

  const button = isPoker && isHost ? 'Mở tour mới' : isLoto ? 'Chọn vé ván mới' : isHost ? 'Chơi ván mới' : room?.gameType === 'tienlen' ? 'Sẵn sàng ván mới' : 'Xem lại bàn';

  const next = () => {
    closeDialog();
    nextMatch();
  };

  return (
    <Sheet title={resultsAreHistory ? `Kết quả ${isPoker ? 'tour' : 'ván'} trước` : isTie ? 'Đồng hạng nhất' : isPoker ? `${winner.name} thắng tour!` : winner.rankName === 'Hòa' ? 'Ván hòa' : winner.rankName === 'Không kinh' ? 'Không ai kinh' : `${winner.name} ${isLoto ? 'kinh!' : 'thắng!'}`}>
      <ol style={{ display: 'grid' }}>
        {results.map((r, i) => (
          <li key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '0 14px', padding: '12px 0', borderTop: i ? '1.5px solid var(--paper-edge)' : 0 }}>
            <b>{r.name}</b>
            <span style={{ fontSize: '1.2rem', textAlign: 'right' }}>{room?.tour ? !resultsAreHistory && <TourLine line={r} /> : <Score value={r.deltaCoins} delta />}</span>
            <span style={{ color: 'var(--ink-soft)', fontSize: '.92rem' }}>{[`${r.rankName}: ${r.metricText}`, ...r.details].join('. ')}</span>
            <span style={{ color: 'var(--ink-soft)', fontSize: '.92rem', textAlign: 'right' }}>{room?.tour ? 'điểm tour' : `Tổng ${r.totalRoomScore}`}</span>
          </li>
        ))}
      </ol>
      {!resultsAreHistory && !room?.tour && !viewer && (
        <button type="button" className="btn btn-main btn-big" onClick={next}>
          {button}
        </button>
      )}
    </Sheet>
  );
}
