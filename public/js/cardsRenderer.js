/**
 * Authentic Western Playing Card Image Renderer
 * Uses 0..51.png card images (0: Xì cơ, 1: Heo cơ, 2: 3 cơ, ..., 51: K bích)
 */

export function getCardImageId(rank, suit) {
  // suit: 0=Bích (39..51), 1=Chuồn (26..38), 2=Rô (13..25), 3=Cơ (0..12)
  const suitOffsets = { 3: 0, 2: 13, 1: 26, 0: 39 };
  let rankOffset;
  if (rank === 14) rankOffset = 0; // Ace (Xì)
  else if (rank === 15) rankOffset = 1; // 2 (Heo)
  else rankOffset = rank - 1; // 3 -> 2, 4 -> 3, ..., 13 (K) -> 12
  return suitOffsets[suit] + rankOffset;
}

export function renderCardHTML(card) {
  const imageId = card.imageId !== undefined ? card.imageId : getCardImageId(card.rank, card.suit);
  const imgSrc = `./assets/cards/${imageId}.png`;

  return `
    <img src="${imgSrc}" class="card-img" alt="${card.name}" draggable="false" />
  `;
}

