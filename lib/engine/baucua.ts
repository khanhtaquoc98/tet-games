export const FACES = [
  { id: 'nai', name: 'Nai' }, { id: 'bau', name: 'Bầu' }, { id: 'ga', name: 'Gà' },
  { id: 'ca', name: 'Cá' }, { id: 'cua', name: 'Cua' }, { id: 'tom', name: 'Tôm' }
] as const;

export const rollDice = () => [0, 0, 0].map(() => Math.floor(Math.random() * 6));

/** A face that shows k times pays the stake k times; one that does not show loses it. */
export const payout = (bets: number[], dice: number[]) =>
  bets.reduce((sum, bet, face) => sum + bet * (dice.filter(d => d === face).length || -1), 0);
