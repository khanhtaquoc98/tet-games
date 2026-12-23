import { calculateThuiPenalty } from './tienlen.js';

/** `dem_la`: ends at the first empty hand, losers pay per card. Otherwise people play on for second, third and last. */
export const COUNT_CARDS = 'dem_la';
/** When counting cards, a heo or a bomb is worth this many times its usual points. */
const CARDS_PER_POINT = 5;
const FROZEN_CARDS = 26;

export interface Finisher { cardCount: number; cards: unknown[]; frozen: boolean }
export interface Line { rankName: string; metricText: string; delta: number; details: string[] }

/** What one chopped or leftover heo point costs. */
export const penaltyStake = (mode: string, bet: number) => (mode === COUNT_CARDS ? bet * CARDS_PER_POINT : bet);

/** Points of one match. `order` runs from first to last; the first one collects what the others lose. */
export function score(mode: string, bet: number, order: Finisher[], instantReason = ''): Line[] {
  const counting = mode === COUNT_CARDS;
  const total = order.length;
  const losers = order.slice(1).map((p, i): Line => {
    if (instantReason) {
      return { rankName: 'Thua', metricText: 'Bị tới trắng', delta: -(counting ? FROZEN_CARDS : total === 2 ? 1 : 2) * bet, details: [] };
    }
    const left = p.cardCount ? `Còn ${p.cardCount} lá` : 'Hết bài';
    const thui = calculateThuiPenalty(p.cards as never, penaltyStake(mode, bet)) as { penalty: number; details: string[] };
    let rankName: string;
    let points: number;
    if (counting) {
      [rankName, points] = p.frozen ? ['Cóng', -FROZEN_CARDS] : ['Thua', -p.cardCount];
    } else if (p.frozen) [rankName, points] = ['Cóng', total === 2 ? -2 : -4];
    else if (i === 0) [rankName, points] = ['Nhì', total === 4 ? 1 : -1];
    else [rankName, points] = i === total - 2 ? ['Bét', -2] : ['Ba', -1];
    return {
      rankName,
      metricText: counting && p.frozen ? `${left}, tính ${FROZEN_CARDS} lá` : left,
      delta: points * bet - thui.penalty,
      details: thui.details
    };
  });
  return [{
    rankName: instantReason ? 'Tới trắng' : 'Nhất',
    metricText: instantReason || 'Hết bài',
    delta: -losers.reduce((sum, l) => sum + l.delta, 0) || 0,
    details: []
  }, ...losers];
}
