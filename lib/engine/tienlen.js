/**
 * Chặt Heo - Tiến Lên Miền Nam Core Game Engine
 * Standard Vietnamese Southern Rules (TLMN)
 */

export const SUITS = [
  { id: 0, name: 'Bích', symbol: '♠', color: 'black', short: 'S' },
  { id: 1, name: 'Chuồn', symbol: '♣', color: 'black', short: 'C' },
  { id: 2, name: 'Rô', symbol: '♦', color: 'red', short: 'D' },
  { id: 3, name: 'Cơ', symbol: '♥', color: 'red', short: 'H' }
];

export const RANK_NAMES = {
  3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2'
};

export const COMBO_TYPES = {
  INVALID: 'INVALID',
  SINGLE: 'SINGLE',                      // Rác
  PAIR: 'PAIR',                          // Đôi
  TRIPLE: 'TRIPLE',                      // Sám cô
  STRAIGHT: 'STRAIGHT',                  // Sảnh (>= 3 lá liên tiếp, không có 2)
  THREE_PAIRS_SEQ: 'THREE_PAIRS_SEQ',    // 3 đôi thông
  FOUR_OF_KIND: 'FOUR_OF_KIND',          // Tứ quý
  FOUR_PAIRS_SEQ: 'FOUR_PAIRS_SEQ'       // 4 đôi thông
};

export class Card {
  constructor(rank, suit) {
    this.rank = rank; // 3 to 15 (14=A, 15=2)
    this.suit = suit; // 0=Bích, 1=Chuồn, 2=Rô, 3=Cơ
    this.id = `${rank}-${suit}`;
    this.name = `${RANK_NAMES[rank]} ${SUITS[suit].name}`;
    this.symbol = SUITS[suit].symbol;
    this.color = SUITS[suit].color;
    this.displayRank = RANK_NAMES[rank];
  }

  // 0..51.png asset ID: 0=Xì Cơ, 1=Heo Cơ, 2=3 Cơ, ..., 51=K Bích
  get imageId() {
    const suitOffsets = { 3: 0, 2: 13, 1: 26, 0: 39 };
    let rankOffset;
    if (this.rank === 14) rankOffset = 0; // Ace
    else if (this.rank === 15) rankOffset = 1; // 2
    else rankOffset = this.rank - 1; // 3 -> 2, ..., 13 -> 12
    return suitOffsets[this.suit] + rankOffset;
  }

  // Value for absolute comparison (rank first, then suit)
  get value() {
    return this.rank * 10 + this.suit;
  }

  isTwo() {
    return this.rank === 15;
  }

  isRedTwo() {
    return this.rank === 15 && (this.suit === 2 || this.suit === 3);
  }

  isBlackTwo() {
    return this.rank === 15 && (this.suit === 0 || this.suit === 1);
  }
}

// Create a full 52-card standard deck
export function createDeck() {
  const deck = [];
  for (let rank = 3; rank <= 15; rank++) {
    for (let suit = 0; suit < 4; suit++) {
      deck.push(new Card(rank, suit));
    }
  }
  return deck;
}

// Shuffle deck using Fisher-Yates
export function shuffleDeck(deck) {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Sort cards: by rank first, then by suit
export function sortCards(cards, bySuit = false) {
  return [...cards].sort((a, b) => {
    if (bySuit) {
      if (a.suit !== b.suit) return a.suit - b.suit;
      return a.rank - b.rank;
    }
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.suit - b.suit;
  });
}

/**
 * Identify the combination type of selected cards
 * @param {Card[]} rawCards
 * @returns {{ type: string, highestCard: Card, length: number, name: string, isValid: boolean }}
 */
export function identifyCombination(rawCards) {
  if (!rawCards || rawCards.length === 0) {
    return { type: COMBO_TYPES.INVALID, isValid: false, name: 'Chưa chọn bài' };
  }

  const cards = sortCards(rawCards);
  const n = cards.length;
  const highestCard = cards[n - 1];

  // 1 card: Single (Rác)
  if (n === 1) {
    const isHeo = cards[0].isTwo();
    return {
      type: COMBO_TYPES.SINGLE,
      highestCard,
      length: 1,
      name: isHeo ? (cards[0].isRedTwo() ? 'Heo Đỏ' : 'Heo Đen') : `Rác ${cards[0].name}`,
      isValid: true
    };
  }

  // 2 cards: Pair (Đôi)
  if (n === 2) {
    if (cards[0].rank === cards[1].rank) {
      const isHeo = cards[0].isTwo();
      return {
        type: COMBO_TYPES.PAIR,
        highestCard,
        length: 2,
        name: isHeo ? 'Đôi Heo' : `Đôi ${cards[0].displayRank}`,
        isValid: true
      };
    }
    return { type: COMBO_TYPES.INVALID, isValid: false, name: 'Không hợp lệ' };
  }

  // 3 cards: Triple (Sám cô) or Straight (Sảnh 3)
  if (n === 3) {
    if (cards[0].rank === cards[1].rank && cards[1].rank === cards[2].rank) {
      return {
        type: COMBO_TYPES.TRIPLE,
        highestCard,
        length: 3,
        name: `Sám cô ${cards[0].displayRank}`,
        isValid: true
      };
    }
    // Check straight 3
    if (isStraight(cards)) {
      return {
        type: COMBO_TYPES.STRAIGHT,
        highestCard,
        length: 3,
        name: `Sảnh 3 (${cards[0].displayRank} đến ${highestCard.displayRank})`,
        isValid: true
      };
    }
    return { type: COMBO_TYPES.INVALID, isValid: false, name: 'Không hợp lệ' };
  }

  // 4 cards: Four of a Kind (Tứ quý) or Straight (Sảnh 4)
  if (n === 4) {
    if (cards[0].rank === cards[1].rank && cards[1].rank === cards[2].rank && cards[2].rank === cards[3].rank) {
      return {
        type: COMBO_TYPES.FOUR_OF_KIND,
        highestCard,
        length: 4,
        name: `Tứ quý ${cards[0].displayRank}`,
        isValid: true
      };
    }
    if (isStraight(cards)) {
      return {
        type: COMBO_TYPES.STRAIGHT,
        highestCard,
        length: 4,
        name: `Sảnh 4 (${cards[0].displayRank} đến ${highestCard.displayRank})`,
        isValid: true
      };
    }
    return { type: COMBO_TYPES.INVALID, isValid: false, name: 'Không hợp lệ' };
  }

  // 6 cards: 3 Consecutive Pairs (3 đôi thông) or Straight (Sảnh 6)
  if (n === 6) {
    if (isConsecutivePairs(cards, 3)) {
      return {
        type: COMBO_TYPES.THREE_PAIRS_SEQ,
        highestCard,
        length: 6,
        name: `3 đôi thông (${cards[0].displayRank} đến ${highestCard.displayRank})`,
        isValid: true
      };
    }
    if (isStraight(cards)) {
      return {
        type: COMBO_TYPES.STRAIGHT,
        highestCard,
        length: 6,
        name: `Sảnh 6 (${cards[0].displayRank} đến ${highestCard.displayRank})`,
        isValid: true
      };
    }
    return { type: COMBO_TYPES.INVALID, isValid: false, name: 'Không hợp lệ' };
  }

  // 8 cards: 4 Consecutive Pairs (4 đôi thông) or Straight (Sảnh 8)
  if (n === 8) {
    if (isConsecutivePairs(cards, 4)) {
      return {
        type: COMBO_TYPES.FOUR_PAIRS_SEQ,
        highestCard,
        length: 8,
        name: `4 đôi thông (${cards[0].displayRank} đến ${highestCard.displayRank})`,
        isValid: true
      };
    }
    if (isStraight(cards)) {
      return {
        type: COMBO_TYPES.STRAIGHT,
        highestCard,
        length: 8,
        name: `Sảnh 8 (${cards[0].displayRank} đến ${highestCard.displayRank})`,
        isValid: true
      };
    }
    return { type: COMBO_TYPES.INVALID, isValid: false, name: 'Không hợp lệ' };
  }

  // Any other length >= 5: check straight
  if (isStraight(cards)) {
    return {
      type: COMBO_TYPES.STRAIGHT,
      highestCard,
      length: n,
      name: `Sảnh ${n} (${cards[0].displayRank} đến ${highestCard.displayRank})`,
      isValid: true
    };
  }

  return { type: COMBO_TYPES.INVALID, isValid: false, name: 'Không hợp lệ' };
}

// Check if cards form a continuous straight (no 2 allowed in TLMN straight)
export function isStraight(cards) {
  if (cards.length < 3) return false;
  for (let i = 0; i < cards.length; i++) {
    if (cards[i].rank === 15) return false; // 2 cannot be in straight
    if (i > 0 && cards[i].rank !== cards[i - 1].rank + 1) {
      return false;
    }
  }
  return true;
}

// Check if cards form k consecutive pairs (no 2 allowed)
export function isConsecutivePairs(cards, count) {
  if (cards.length !== count * 2) return false;
  for (let i = 0; i < count; i++) {
    const c1 = cards[i * 2];
    const c2 = cards[i * 2 + 1];
    if (c1.rank !== c2.rank) return false;
    if (c1.rank === 15) return false; // Heo cannot be in doi thong
    if (i > 0) {
      const prevC = cards[(i - 1) * 2];
      if (c1.rank !== prevC.rank + 1) return false;
    }
  }
  return true;
}

/**
 * Check if playedCombo beats targetCombo
 * @param {object} playedCombo - Result of identifyCombination
 * @param {object|null} targetCombo - Currently active trick on table
 * @returns {{ canBeat: boolean, isChop: boolean, reason: string }}
 */
export function canBeat(playedCombo, targetCombo) {
  if (!playedCombo.isValid) {
    return { canBeat: false, isChop: false, reason: 'Bài đã chọn không hợp lệ' };
  }

  // If table is empty, player can lead any valid combo
  if (!targetCombo) {
    return { canBeat: true, isChop: false, reason: 'Hợp lệ để ra đầu lượt' };
  }

  // 1. Same Type & Same Length (Standard beat)
  if (playedCombo.type === targetCombo.type && playedCombo.length === targetCombo.length) {
    if (playedCombo.highestCard.value > targetCombo.highestCard.value) {
      return { canBeat: true, isChop: false, reason: 'Đè bài cùng loại lớn hơn' };
    }
    return { canBeat: false, isChop: false, reason: 'Bài nhỏ hơn bài trên bàn' };
  }

  // 2. Chặt Heo & Hàng (Special Chops)

  // Target is Single 2 (Heo)
  if (targetCombo.type === COMBO_TYPES.SINGLE && targetCombo.highestCard.isTwo()) {
    if (playedCombo.type === COMBO_TYPES.THREE_PAIRS_SEQ) {
      return { canBeat: true, isChop: true, reason: '3 đôi thông chặt Heo!' };
    }
    if (playedCombo.type === COMBO_TYPES.FOUR_OF_KIND) {
      return { canBeat: true, isChop: true, reason: 'Tứ quý chặt Heo!' };
    }
    if (playedCombo.type === COMBO_TYPES.FOUR_PAIRS_SEQ) {
      return { canBeat: true, isChop: true, reason: '4 đôi thông chặt Heo!' };
    }
  }

  // Target is Pair of 2s (Đôi Heo)
  if (targetCombo.type === COMBO_TYPES.PAIR && targetCombo.highestCard.isTwo()) {
    if (playedCombo.type === COMBO_TYPES.FOUR_OF_KIND) {
      return { canBeat: true, isChop: true, reason: 'Tứ quý chặt Đôi Heo!' };
    }
    if (playedCombo.type === COMBO_TYPES.FOUR_PAIRS_SEQ) {
      return { canBeat: true, isChop: true, reason: '4 đôi thông chặt Đôi Heo!' };
    }
  }

  // Target is 3 Consecutive Pairs (3 đôi thông)
  if (targetCombo.type === COMBO_TYPES.THREE_PAIRS_SEQ) {
    if (playedCombo.type === COMBO_TYPES.FOUR_OF_KIND) {
      return { canBeat: true, isChop: true, reason: 'Tứ quý chặt 3 đôi thông!' };
    }
    if (playedCombo.type === COMBO_TYPES.FOUR_PAIRS_SEQ) {
      return { canBeat: true, isChop: true, reason: '4 đôi thông chặt 3 đôi thông!' };
    }
  }

  // Target is Four of a Kind (Tứ quý)
  if (targetCombo.type === COMBO_TYPES.FOUR_OF_KIND) {
    if (playedCombo.type === COMBO_TYPES.FOUR_PAIRS_SEQ) {
      return { canBeat: true, isChop: true, reason: '4 đôi thông chặt Tứ quý!' };
    }
  }

  return { canBeat: false, isChop: false, reason: 'Không cùng kiểu bài hoặc không thể chặt' };
}

/**
 * Check if cards qualify for Instant Win (Tới Trắng)
 * @param {Card[]} rawCards (13 cards)
 * @returns {{ isInstantWin: boolean, reason: string }}
 */
export function checkInstantWin(rawCards) {
  if (rawCards.length !== 13) return { isInstantWin: false, reason: '' };
  const cards = sortCards(rawCards);

  // 1. Four 2s (Tứ quý 2)
  const twos = cards.filter(c => c.isTwo());
  if (twos.length === 4) {
    return { isInstantWin: true, reason: 'Tới Trắng: Tứ Quý 2 (Bốn con Heo)' };
  }

  // 2. Dragon Straight (Sảnh Rồng 3 to A or 3 to 2)
  const ranks = [...new Set(cards.map(c => c.rank))];
  if (ranks.length === 12 && ranks[0] === 3 && ranks[11] === 14) {
    return { isInstantWin: true, reason: 'Tới Trắng: Sảnh Rồng 3 đến A' };
  }
  if (ranks.length === 13) {
    return { isInstantWin: true, reason: 'Tới Trắng: Đại Sảnh Rồng 3 đến 2' };
  }

  // 3. 6 Pairs (Lục đôi)
  const rankCount = {};
  cards.forEach(c => rankCount[c.rank] = (rankCount[c.rank] || 0) + 1);
  let pairCount = 0;
  for (const r in rankCount) {
    pairCount += Math.floor(rankCount[r] / 2);
  }
  if (pairCount >= 6) {
    return { isInstantWin: true, reason: 'Tới Trắng: 6 Đôi bất kỳ' };
  }

  // 4. Same Color (Đồng màu: 13 lá toàn đỏ hoặc toàn đen)
  const redCount = cards.filter(c => c.color === 'red').length;
  if (redCount === 13 || redCount === 0) {
    return { isInstantWin: true, reason: 'Tới Trắng: Đồng màu 13 lá' };
  }

  return { isInstantWin: false, reason: '' };
}

/**
 * Calculate penalty points/coins for holding 2 or bombs at game end (Thúi Heo / Hàng)
 * @param {Card[]} remainingCards
 * @param {number} bet
 * @returns {{ penalty: number, details: string[] }}
 */
export function calculateThuiPenalty(remainingCards, bet) {
  let penalty = 0;
  const details = [];
  if (!remainingCards || remainingCards.length === 0) return { penalty: 0, details: [] };

  const rankCount = {};
  remainingCards.forEach(c => {
    rankCount[c.rank] = (rankCount[c.rank] || 0) + 1;
  });

  // 1. Thối Heo: Heo đen: -1 x Bet, Heo đỏ: -2 x Bet
  remainingCards.forEach(c => {
    if (c.isTwo()) {
      if (c.isRedTwo()) {
        const p = bet * 2;
        penalty += p;
        details.push(`Thối Heo đỏ (${c.name}) (-${p.toLocaleString()} điểm)`);
      } else {
        const p = bet * 1;
        penalty += p;
        details.push(`Thối Heo đen (${c.name}) (-${p.toLocaleString()} điểm)`);
      }
    }
  });

  // 2. Thối Tứ quý (rank 3..14): -4 x Bet
  for (let r = 3; r <= 14; r++) {
    if (rankCount[r] === 4) {
      const p = bet * 4;
      penalty += p;
      details.push(`Thối Tứ quý ${RANK_NAMES[r]} (-${p.toLocaleString()} điểm)`);
    }
  }

  // 3. Thối 4 đôi thông (-5 x Bet) hoặc 3 đôi thông (-3 x Bet)
  const pairRanks = [];
  for (let r = 3; r <= 14; r++) {
    if ((rankCount[r] || 0) >= 2) {
      pairRanks.push(r);
    }
  }

  let hasFourPairs = false;
  for (let i = 0; i <= pairRanks.length - 4; i++) {
    if (
      pairRanks[i+1] === pairRanks[i] + 1 &&
      pairRanks[i+2] === pairRanks[i] + 2 &&
      pairRanks[i+3] === pairRanks[i] + 3
    ) {
      hasFourPairs = true;
      break;
    }
  }

  let hasThreePairs = false;
  if (!hasFourPairs) {
    for (let i = 0; i <= pairRanks.length - 3; i++) {
      if (
        pairRanks[i+1] === pairRanks[i] + 1 &&
        pairRanks[i+2] === pairRanks[i] + 2
      ) {
        hasThreePairs = true;
        break;
      }
    }
  }

  if (hasFourPairs) {
    const p = bet * 5;
    penalty += p;
    details.push(`Thối tứ đôi thông (-${p.toLocaleString()} điểm)`);
  } else if (hasThreePairs) {
    const p = bet * 3;
    penalty += p;
    details.push(`Thối ba đôi thông (-${p.toLocaleString()} điểm)`);
  }

  return { penalty, details };
}

/**
 * Calculate amount won/lost during a live chop at table
 * @param {object|null} targetCombo - The trick being chopped
 * @param {number} bet
 * @returns {number}
 */
export function getChopAmount(targetCombo, bet) {
  if (!targetCombo) return bet;
  if (targetCombo.type === COMBO_TYPES.SINGLE && targetCombo.cards && targetCombo.cards[0]?.isTwo()) {
    return targetCombo.cards[0].isRedTwo() ? bet * 2 : bet * 1;
  }
  if (targetCombo.type === COMBO_TYPES.PAIR && targetCombo.cards && targetCombo.cards[0]?.isTwo()) {
    let reds = targetCombo.cards.filter(c => c.isRedTwo()).length;
    let blacks = targetCombo.cards.length - reds;
    return (blacks * 1 + reds * 2) * bet;
  }
  if (targetCombo.type === COMBO_TYPES.THREE_PAIRS_SEQ) {
    return bet * 3;
  }
  if (targetCombo.type === COMBO_TYPES.FOUR_OF_KIND) {
    return bet * 4;
  }
  if (targetCombo.type === COMBO_TYPES.FOUR_PAIRS_SEQ) {
    return bet * 5;
  }
  return bet;
}

/**
 * Auto-hint: Finds valid card combinations in hand that can beat targetCombo
 * @param {Card[]} hand
 * @param {object|null} targetCombo
 * @returns {Card[]|null} - Best suggested cards or null
 */
export function findSuggestedPlay(hand, targetCombo) {
  const sorted = sortCards(hand);
  if (sorted.length === 0) return null;

  // If leading a new trick, play the lowest single or lowest pair/straight
  if (!targetCombo) {
    // Return lowest non-heo card
    const nonTwos = sorted.filter(c => !c.isTwo());
    return nonTwos.length > 0 ? [nonTwos[0]] : [sorted[0]];
  }

  // 1. Target is SINGLE
  if (targetCombo.type === COMBO_TYPES.SINGLE) {
    // Find smallest single that beats it
    for (const c of sorted) {
      if (c.value > targetCombo.highestCard.value) {
        return [c];
      }
    }
    // If target is Heo, try 3 đôi thông or tứ quý
    if (targetCombo.highestCard.isTwo()) {
      const bomb = findSmallestBomb(sorted);
      if (bomb) return bomb;
    }
  }

  // 2. Target is PAIR
  if (targetCombo.type === COMBO_TYPES.PAIR) {
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i].rank === sorted[i + 1].rank) {
        const combo = identifyCombination([sorted[i], sorted[i + 1]]);
        if (canBeat(combo, targetCombo).canBeat) {
          return [sorted[i], sorted[i + 1]];
        }
      }
    }
    // If pair of 2s, check tứ quý
    if (targetCombo.highestCard.isTwo()) {
      const tuQuy = findFourOfAKind(sorted);
      if (tuQuy) return tuQuy;
    }
  }

  // 3. Target is TRIPLE
  if (targetCombo.type === COMBO_TYPES.TRIPLE) {
    for (let i = 0; i < sorted.length - 2; i++) {
      if (sorted[i].rank === sorted[i + 1].rank && sorted[i + 1].rank === sorted[i + 2].rank) {
        const combo = identifyCombination([sorted[i], sorted[i + 1], sorted[i + 2]]);
        if (canBeat(combo, targetCombo).canBeat) {
          return [sorted[i], sorted[i + 1], sorted[i + 2]];
        }
      }
    }
  }

  // 4. Target is STRAIGHT
  if (targetCombo.type === COMBO_TYPES.STRAIGHT) {
    const len = targetCombo.length;
    const straight = findStraightBeating(sorted, len, targetCombo.highestCard);
    if (straight) return straight;
  }

  // 5. Target is BOMB (3 đôi thông, tứ quý)
  if (targetCombo.type === COMBO_TYPES.THREE_PAIRS_SEQ) {
    const higher3Seq = findHigher3PairsSeq(sorted, targetCombo.highestCard);
    if (higher3Seq) return higher3Seq;
    const tuQuy = findFourOfAKind(sorted);
    if (tuQuy) return tuQuy;
  }

  return null;
}

// Helper: Find 4 of a kind in hand
function findFourOfAKind(cards) {
  for (let i = 0; i < cards.length - 3; i++) {
    if (cards[i].rank === cards[i + 1].rank &&
        cards[i + 1].rank === cards[i + 2].rank &&
        cards[i + 2].rank === cards[i + 3].rank) {
      return [cards[i], cards[i + 1], cards[i + 2], cards[i + 3]];
    }
  }
  return null;
}

// Helper: Find 3 consecutive pairs
function find3PairsSeq(cards) {
  // Collect all pairs
  const pairsByRank = {};
  for (let i = 0; i < cards.length - 1; i++) {
    if (cards[i].rank === cards[i + 1].rank && cards[i].rank !== 15) {
      pairsByRank[cards[i].rank] = [cards[i], cards[i + 1]];
    }
  }
  const ranks = Object.keys(pairsByRank).map(Number).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length - 2; i++) {
    if (ranks[i + 1] === ranks[i] + 1 && ranks[i + 2] === ranks[i] + 2) {
      return [
        ...pairsByRank[ranks[i]],
        ...pairsByRank[ranks[i + 1]],
        ...pairsByRank[ranks[i + 2]]
      ];
    }
  }
  return null;
}

// Helper: Find higher 3 consecutive pairs
function findHigher3PairsSeq(cards, targetHighestCard) {
  const seq = find3PairsSeq(cards);
  if (seq) {
    const combo = identifyCombination(seq);
    if (combo.highestCard.value > targetHighestCard.value) return seq;
  }
  return null;
}

// Helper: Find bomb to chop single Heo
function findSmallestBomb(cards) {
  const seq3 = find3PairsSeq(cards);
  if (seq3) return seq3;
  const tuQuy = findFourOfAKind(cards);
  if (tuQuy) return tuQuy;
  return null;
}

// Helper: Find straight beating target
function findStraightBeating(cards, len, targetHighestCard) {
  // Group unique ranks < 15
  const nonTwos = cards.filter(c => c.rank < 15);
  const byRank = {};
  nonTwos.forEach(c => {
    if (!byRank[c.rank]) byRank[c.rank] = [];
    byRank[c.rank].push(c);
  });
  const ranks = Object.keys(byRank).map(Number).sort((a, b) => a - b);

  for (let i = 0; i <= ranks.length - len; i++) {
    let valid = true;
    for (let j = 0; j < len - 1; j++) {
      if (ranks[i + j + 1] !== ranks[i + j] + 1) {
        valid = false;
        break;
      }
    }
    if (valid) {
      // Build candidate straight using highest card for final rank
      const straightCards = [];
      for (let j = 0; j < len; j++) {
        const r = ranks[i + j];
        // Pick best card in this rank
        straightCards.push(byRank[r][byRank[r].length - 1]);
      }
      const combo = identifyCombination(straightCards);
      if (combo.highestCard.value > targetHighestCard.value) {
        return straightCards;
      }
    }
  }
  return null;
}

/**
 * Smart Bot AI decision maker
 * @param {Card[]} botHand
 * @param {object|null} targetCombo
 * @param {boolean} isFirstTurnOfGame
 * @returns {Card[]|null} - Cards to play or null to pass
 */
export function botDecidePlay(botHand, targetCombo, isFirstTurnOfGame = false) {
  const sorted = sortCards(botHand);
  if (sorted.length === 0) return null;

  // If first turn of the game, must include 3 Bích (3-0)
  if (isFirstTurnOfGame && !targetCombo) {
    const threeSpade = sorted.find(c => c.rank === 3 && c.suit === 0);
    if (threeSpade) {
      // Check if 3 Bích is part of a pair or straight
      const pairs = sorted.filter(c => c.rank === 3);
      if (pairs.length >= 2) return [pairs[0], pairs[1]];
      return [threeSpade];
    }
  }

  const suggestion = findSuggestedPlay(sorted, targetCombo);
  if (!suggestion) return null; // Pass

  // Strategic check: Don't waste Heo on very small cards if bot has lots of cards left
  if (targetCombo && suggestion.length === 1 && suggestion[0].isTwo()) {
    if (targetCombo.highestCard.rank < 10 && sorted.length > 5) {
      // 70% chance to pass rather than waste 2
      if (Math.random() < 0.7) return null;
    }
  }

  return suggestion;
}
