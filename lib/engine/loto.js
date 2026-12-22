/**
 * Lô Tô Việt Nam - Ticket Dataset & Game Engine
 * Maps all 16 authentic Tân Tân Lô Tô sheets from /loto/*.webp (9 rows x 9 cols, 45 numbers each)
 */

export const LOTO_SHEETS = [
  {
    id: 'do-1',
    name: 'Tờ Đỏ 1 (#47-48)',
    color: 'do',
    colorLabel: 'Đỏ Thẫm',
    hex: '#ef4444',
    image: '/loto/do-1.webp',
    thumb: '/loto/do-1-nho.webp',
    grid: [
      [0, 19, 0, 32, 0, 58, 64, 0, 84],
      [0, 13, 20, 0, 48, 55, 0, 77, 0],
      [2, 0, 21, 0, 46, 0, 0, 75, 82],
      [6, 18, 0, 39, 0, 0, 62, 70, 0],
      [0, 0, 25, 0, 41, 59, 0, 74, 83],
      [0, 17, 0, 38, 44, 0, 60, 0, 86],
      [8, 0, 22, 0, 47, 0, 66, 72, 0],
      [9, 12, 0, 37, 42, 0, 0, 0, 88],
      [0, 15, 0, 36, 0, 51, 68, 0, 90]
    ]
  },
  {
    id: 'do-2',
    name: 'Tờ Đỏ 2 (#44-45)',
    color: 'do',
    colorLabel: 'Đỏ Tươi',
    hex: '#dc2626',
    image: '/loto/do-2.webp',
    thumb: '/loto/do-2-nho.webp',
    grid: [
      [5, 0, 29, 30, 0, 56, 0, 0, 80],
      [0, 10, 0, 35, 0, 54, 63, 0, 81],
      [4, 0, 26, 0, 45, 0, 61, 79, 0],
      [3, 14, 0, 0, 43, 50, 0, 71, 0],
      [7, 0, 23, 31, 0, 52, 0, 73, 0],
      [0, 11, 28, 0, 49, 0, 69, 0, 89],
      [0, 0, 24, 34, 0, 53, 67, 0, 85],
      [0, 0, 27, 0, 40, 57, 0, 76, 87],
      [1, 16, 0, 33, 0, 0, 65, 78, 0]
    ]
  },
  {
    id: 'vang-1',
    name: 'Tờ Vàng 1 (#11-12)',
    color: 'vang',
    colorLabel: 'Vàng Kim',
    hex: '#eab308',
    image: '/loto/vang-1.webp',
    thumb: '/loto/vang-1-nho.webp',
    grid: [
      [0, 19, 0, 35, 49, 0, 0, 71, 85],
      [8, 14, 0, 0, 47, 54, 0, 74, 0],
      [6, 0, 25, 36, 0, 0, 62, 0, 84],
      [0, 15, 22, 0, 0, 58, 0, 70, 89],
      [0, 12, 0, 31, 43, 0, 68, 0, 90],
      [1, 0, 0, 0, 42, 0, 65, 72, 87],
      [5, 0, 21, 38, 0, 52, 0, 76, 0],
      [0, 13, 0, 33, 0, 57, 67, 0, 82],
      [0, 11, 26, 0, 44, 0, 69, 79, 0]
    ]
  },
  {
    id: 'vang-2',
    name: 'Tờ Vàng 2 (#8-9)',
    color: 'vang',
    colorLabel: 'Vàng Nghệ',
    hex: '#ca8a04',
    image: '/loto/vang-2.webp',
    thumb: '/loto/vang-2-nho.webp',
    grid: [
      [7, 16, 0, 32, 0, 0, 66, 73, 0],
      [0, 18, 29, 0, 46, 55, 0, 0, 88],
      [2, 0, 23, 34, 0, 50, 0, 75, 0],
      [4, 0, 0, 30, 40, 0, 61, 78, 0],
      [0, 10, 27, 0, 41, 56, 0, 0, 86],
      [0, 0, 20, 39, 0, 59, 60, 0, 83],
      [9, 0, 24, 0, 0, 51, 64, 0, 81],
      [3, 0, 28, 0, 48, 53, 0, 0, 80],
      [0, 17, 0, 37, 45, 0, 63, 77, 0]
    ]
  },
  {
    id: 'cam-1',
    name: 'Tờ Cam 1 (#2-3)',
    color: 'cam',
    colorLabel: 'Cam Đậm',
    hex: '#f97316',
    image: '/loto/cam-1.webp',
    thumb: '/loto/cam-1-nho.webp',
    grid: [
      [3, 15, 0, 32, 0, 0, 60, 71, 0],
      [0, 10, 20, 0, 43, 54, 0, 0, 85],
      [2, 0, 26, 35, 0, 59, 0, 76, 0],
      [6, 0, 0, 39, 49, 0, 68, 73, 0],
      [0, 13, 29, 0, 48, 50, 0, 0, 88],
      [0, 0, 22, 30, 0, 53, 65, 0, 82],
      [1, 0, 25, 0, 0, 58, 69, 0, 90],
      [7, 0, 21, 0, 41, 56, 0, 0, 87],
      [0, 11, 0, 37, 44, 0, 61, 70, 0]
    ]
  },
  {
    id: 'cam-2',
    name: 'Tờ Cam 2 (#5-6)',
    color: 'cam',
    colorLabel: 'Cam Sáng',
    hex: '#ea580c',
    image: '/loto/cam-2.webp',
    thumb: '/loto/cam-2-nho.webp',
    grid: [
      [0, 12, 0, 34, 40, 0, 0, 75, 89],
      [8, 16, 0, 0, 42, 55, 0, 77, 0],
      [5, 0, 24, 33, 0, 0, 67, 0, 83],
      [0, 14, 27, 0, 0, 51, 0, 78, 84],
      [0, 18, 0, 38, 46, 0, 63, 0, 81],
      [9, 0, 0, 0, 47, 0, 66, 79, 86],
      [4, 0, 28, 31, 0, 57, 0, 72, 0],
      [0, 17, 0, 36, 0, 52, 64, 0, 80],
      [0, 19, 23, 0, 45, 0, 62, 74, 0]
    ]
  },
  {
    id: 'hong-1',
    name: 'Tờ Hồng 1 (#23-24)',
    color: 'hong',
    colorLabel: 'Hồng Phấn',
    hex: '#ec4899',
    image: '/loto/hong-1.webp',
    thumb: '/loto/hong-1-nho.webp',
    grid: [
      [0, 18, 22, 0, 0, 55, 0, 76, 87],
      [0, 12, 0, 38, 40, 0, 66, 0, 82],
      [1, 0, 27, 0, 42, 0, 0, 73, 85],
      [0, 10, 0, 34, 0, 56, 63, 0, 80],
      [6, 0, 0, 35, 43, 0, 64, 71, 0],
      [0, 13, 21, 0, 0, 54, 0, 74, 90],
      [7, 0, 24, 32, 0, 53, 67, 0, 0],
      [2, 0, 0, 36, 47, 0, 65, 72, 0],
      [0, 11, 23, 0, 45, 51, 0, 0, 81]
    ]
  },
  {
    id: 'hong-2',
    name: 'Tờ Hồng 2 (#20-21)',
    color: 'hong',
    colorLabel: 'Hồng Đào',
    hex: '#db2777',
    image: '/loto/hong-2.webp',
    thumb: '/loto/hong-2-nho.webp',
    grid: [
      [0, 19, 28, 0, 46, 0, 68, 75, 0],
      [5, 0, 26, 39, 0, 58, 0, 78, 0],
      [0, 14, 0, 37, 0, 50, 69, 0, 84],
      [3, 0, 25, 0, 0, 57, 60, 0, 86],
      [0, 16, 0, 31, 49, 0, 0, 77, 89],
      [8, 17, 0, 0, 48, 59, 0, 79, 0],
      [0, 15, 20, 0, 44, 52, 0, 70, 0],
      [4, 0, 0, 33, 41, 0, 61, 0, 83],
      [9, 0, 29, 30, 0, 0, 62, 0, 88]
    ]
  },
  {
    id: 'tim-1',
    name: 'Tờ Tím 1 (#17-18)',
    color: 'tim',
    colorLabel: 'Tím Huế',
    hex: '#a855f7',
    image: '/loto/tim-1.webp',
    thumb: '/loto/tim-1-nho.webp',
    grid: [
      [0, 14, 28, 0, 0, 50, 0, 75, 90],
      [0, 19, 0, 31, 49, 0, 68, 0, 81],
      [5, 0, 20, 0, 47, 0, 0, 77, 84],
      [0, 12, 0, 38, 0, 55, 69, 0, 89],
      [1, 0, 0, 36, 41, 0, 66, 71, 0],
      [0, 18, 26, 0, 0, 57, 0, 70, 88],
      [8, 0, 25, 33, 0, 52, 62, 0, 0],
      [9, 0, 0, 35, 46, 0, 60, 73, 0],
      [0, 10, 27, 0, 48, 59, 0, 0, 86]
    ]
  },
  {
    id: 'tim-2',
    name: 'Tờ Tím 2 (#14-15)',
    color: 'tim',
    colorLabel: 'Tím Môn',
    hex: '#9333ea',
    image: '/loto/tim-2.webp',
    thumb: '/loto/tim-2-nho.webp',
    grid: [
      [0, 15, 24, 0, 44, 0, 64, 79, 0],
      [4, 0, 29, 30, 0, 51, 0, 76, 0],
      [0, 17, 0, 32, 0, 53, 63, 0, 80],
      [7, 0, 23, 0, 0, 56, 61, 0, 85],
      [0, 11, 0, 34, 42, 0, 0, 72, 87],
      [3, 13, 0, 0, 45, 54, 0, 74, 0],
      [0, 16, 21, 0, 43, 58, 0, 78, 0],
      [6, 0, 0, 37, 40, 0, 65, 0, 82],
      [2, 0, 22, 39, 0, 0, 67, 0, 83]
    ]
  },
  {
    id: 'xanhduong-1',
    name: 'Tờ Xanh Dương 1 (#26-27)',
    color: 'xanhduong',
    colorLabel: 'Xanh Biển',
    hex: '#0284c7',
    image: '/loto/xanhduong-1.webp',
    thumb: '/loto/xanhduong-1-nho.webp',
    grid: [
      [0, 13, 22, 0, 41, 0, 61, 0, 86],
      [3, 0, 24, 34, 0, 52, 0, 71, 0],
      [1, 0, 0, 35, 0, 56, 64, 0, 83],
      [7, 0, 23, 36, 0, 53, 0, 75, 0],
      [5, 0, 0, 0, 48, 59, 0, 72, 84],
      [0, 14, 28, 0, 42, 0, 60, 0, 87],
      [0, 0, 26, 0, 47, 50, 0, 79, 89],
      [4, 10, 0, 30, 49, 0, 66, 0, 0],
      [0, 15, 25, 0, 0, 51, 0, 76, 81]
    ]
  },
  {
    id: 'xanhduong-2',
    name: 'Tờ Xanh Dương 2 (#29-30)',
    color: 'xanhduong',
    colorLabel: 'Xanh Lam',
    hex: '#0369a1',
    image: '/loto/xanhduong-2.webp',
    thumb: '/loto/xanhduong-2-nho.webp',
    grid: [
      [9, 16, 0, 0, 46, 0, 65, 0, 80],
      [0, 11, 0, 32, 45, 0, 68, 78, 0],
      [8, 0, 21, 33, 0, 57, 0, 73, 0],
      [6, 0, 20, 0, 43, 0, 63, 77, 0],
      [0, 12, 0, 31, 0, 54, 62, 0, 85],
      [0, 19, 0, 39, 40, 0, 0, 70, 82],
      [0, 18, 29, 0, 0, 58, 0, 74, 90],
      [0, 17, 0, 38, 44, 0, 69, 0, 88],
      [2, 0, 27, 37, 0, 55, 67, 0, 0]
    ]
  },
  {
    id: 'xanhla-1',
    name: 'Tờ Xanh Lá 1 (#35-36)',
    color: 'xanhla',
    colorLabel: 'Xanh Lá',
    hex: '#16a34a',
    image: '/loto/xanhla-1.webp',
    thumb: '/loto/xanhla-1-nho.webp',
    grid: [
      [6, 18, 0, 0, 47, 0, 69, 0, 86],
      [0, 13, 0, 31, 44, 0, 61, 70, 0],
      [7, 0, 24, 34, 0, 56, 0, 71, 0],
      [5, 0, 23, 0, 41, 0, 65, 74, 0],
      [0, 10, 0, 37, 0, 53, 60, 0, 89],
      [0, 17, 0, 38, 42, 0, 0, 75, 84],
      [0, 15, 25, 0, 0, 51, 0, 77, 85],
      [0, 12, 0, 36, 43, 0, 64, 0, 82],
      [3, 0, 26, 39, 0, 58, 66, 0, 0]
    ]
  },
  {
    id: 'xanhla-2',
    name: 'Tờ Xanh Lá 2 (#32-33)',
    color: 'xanhla',
    colorLabel: 'Xanh Lục',
    hex: '#15803d',
    image: '/loto/xanhla-2.webp',
    thumb: '/loto/xanhla-2-nho.webp',
    grid: [
      [0, 16, 28, 0, 45, 0, 68, 0, 87],
      [4, 0, 29, 35, 0, 55, 0, 73, 0],
      [9, 0, 0, 30, 0, 54, 62, 0, 88],
      [1, 0, 21, 33, 0, 52, 0, 76, 0],
      [8, 0, 0, 0, 40, 50, 0, 79, 81],
      [0, 11, 20, 0, 46, 0, 63, 0, 83],
      [0, 0, 27, 0, 49, 59, 0, 72, 80],
      [2, 19, 0, 32, 48, 0, 67, 0, 0],
      [0, 14, 22, 0, 0, 57, 0, 78, 90]
    ]
  },
  {
    id: 'xanhma-1',
    name: 'Tờ Xanh Mạ 1 (#41-42)',
    color: 'xanhma',
    colorLabel: 'Xanh Mạ',
    hex: '#65a30d',
    image: '/loto/xanhma-1.webp',
    thumb: '/loto/xanhma-1-nho.webp',
    grid: [
      [0, 11, 0, 35, 0, 59, 68, 0, 80],
      [0, 17, 24, 0, 42, 57, 0, 76, 0],
      [1, 0, 27, 0, 48, 0, 0, 79, 81],
      [7, 16, 0, 31, 0, 0, 65, 77, 0],
      [0, 0, 23, 0, 44, 50, 0, 71, 85],
      [0, 14, 0, 37, 49, 0, 63, 0, 88],
      [3, 0, 20, 0, 46, 0, 67, 73, 0],
      [8, 12, 0, 34, 45, 0, 0, 0, 87],
      [0, 19, 0, 39, 0, 55, 60, 0, 89]
    ]
  },
  {
    id: 'xanhma-2',
    name: 'Tờ Xanh Mạ 2 (#38-39)',
    color: 'xanhma',
    colorLabel: 'Xanh Chuối',
    hex: '#84cc16',
    image: '/loto/xanhma-2.webp',
    thumb: '/loto/xanhma-2-nho.webp',
    grid: [
      [9, 0, 25, 38, 0, 53, 0, 0, 86],
      [0, 15, 0, 36, 0, 51, 64, 0, 90],
      [2, 0, 28, 0, 47, 0, 66, 78, 0],
      [5, 10, 0, 0, 41, 56, 0, 72, 0],
      [4, 0, 22, 33, 0, 54, 0, 74, 0],
      [0, 13, 26, 0, 40, 0, 61, 0, 82],
      [0, 0, 29, 30, 0, 58, 62, 0, 83],
      [0, 0, 21, 0, 43, 52, 0, 75, 84],
      [6, 18, 0, 32, 0, 0, 69, 70, 0]
    ]
  }
];


// Traditional Vietnamese Lô Tô Folk Chants / Call-outs
const LOTO_CHANTS = {
  1: 'Số 1 - Nhất trụ kình thiên!',
  2: 'Số 2 - Nhị gia hòa hợp!',
  3: 'Số 3 - Tam tài tụ hội!',
  5: 'Số 5 - Ngũ phúc lâm môn!',
  6: 'Số 6 - Lộc phát quanh năm!',
  8: 'Số 8 - Phát tài phát lộc!',
  9: 'Số 9 - Cửu ngũ chí tôn!',
  10: 'Mười tròn trĩnh - Con số 10!',
  22: 'Hai mươi hai - Song thiên nga!',
  33: 'Ba mươi ba - Tiền tài đầy nhà!',
  39: 'Ba mươi chín - Thần tài nhỏ!',
  68: 'Sáu mươi tám - Lộc phát đại cát!',
  79: 'Bảy mươi chín - Thần tài lớn!',
  86: 'Tám mươi sáu - Phát lộc đầy kho!',
  88: 'Tám mươi tám - Song phát đại gia!',
  90: 'Chín mươi chẵn - Đỉnh cao phú quý!'
};

export function getLotoChant(num) {
  if (LOTO_CHANTS[num]) return LOTO_CHANTS[num];
  if (num < 10) return `Con số mấy đây... Số ${num} cờ ra!`;
  const tens = Math.floor(num / 10);
  const ones = num % 10;
  if (ones === 0) return `Chẵn chục ${tens} mươi - Con số ${num}!`;
  return `Cờ ra con mấy... Con số ${num}!`;
}

export function getSheetById(sheetId) {
  return SHEET_BY_ID.get(sheetId) || LOTO_SHEETS[0];
}

const SHEET_BY_ID = new Map(LOTO_SHEETS.map(s => [s.id, s]));

// number (1..90) -> every { sheetId, rowIndex } that contains it (about 8 rows across the 16 sheets)
const ROWS_BY_NUMBER = Array.from({ length: 91 }, () => []);
LOTO_SHEETS.forEach(sheet => {
  sheet.grid.forEach((row, rowIndex) => {
    row.forEach(n => { if (n > 0) ROWS_BY_NUMBER[n].push({ sheetId: sheet.id, rowIndex }); });
  });
});

/**
 * Incremental progress of all 16 sheets. Each drawn number only touches the rows containing it,
 * so nobody's ticket is ever rescanned. The result depends only on the drawn numbers: every client
 * holding the same draws gets the same "Đợi" (one number away from Kinh) list for the whole room.
 */
export class LotoTracker {
  constructor() {
    this.drawn = new Set();
    this.rows = new Map(); // sheetId -> [{ numbers, hits, missingSum }]
    this.reset();
  }

  reset() {
    this.drawn.clear();
    LOTO_SHEETS.forEach(sheet => {
      this.rows.set(sheet.id, sheet.grid.map(row => {
        const numbers = row.filter(n => n > 0);
        return { numbers, hits: 0, missingSum: numbers.reduce((a, b) => a + b, 0) };
      }));
    });
  }

  /** Returns false when the number had already been drawn. */
  draw(number) {
    if (this.drawn.has(number) || !ROWS_BY_NUMBER[number]) return false;
    this.drawn.add(number);
    ROWS_BY_NUMBER[number].forEach(({ sheetId, rowIndex }) => {
      const row = this.rows.get(sheetId)[rowIndex];
      row.hits++;
      row.missingSum -= number; // with 4/5 hits, what is left is exactly the missing number
    });
    return true;
  }

  /** Sorted, distinct numbers that would complete a row on any of these sheets. */
  waitingNumbers(sheetIds) {
    const nums = new Set();
    (sheetIds || []).forEach(id => {
      (this.rows.get(id) || []).forEach(row => { if (row.hits === 4) nums.add(row.missingSum); });
    });
    return Array.from(nums).sort((a, b) => a - b);
  }

  /** Completed rows (5/5 drawn) on these sheets, in sheet then row order. */
  winningRows(sheetIds) {
    const wins = [];
    (sheetIds || []).forEach(sheetId => {
      (this.rows.get(sheetId) || []).forEach((row, rowIndex) => {
        if (row.hits === 5) wins.push({ sheetId, rowIndex, numbers: row.numbers });
      });
    });
    return wins;
  }
}

/**
 * Create a shuffled pool of numbers 1..90
 */
export function createLotoPool() {
  const pool = [];
  for (let i = 1; i <= 90; i++) pool.push(i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

/**
 * Inspect a sheet against drawn numbers (and optional player-marked numbers)
 * Returns winning rows (5/5 drawn), waiting rows ("Kinh" / "Chờ" = 4/5 drawn), and missing numbers.
 */
export function checkSheetProgress(sheet, drawnSet, markedSet = null) {
  if (!sheet || !Array.isArray(sheet.grid)) {
    return { winningRows: [], waitingRows: [], matchedCount: 0 };
  }

  const winningRows = [];
  const waitingRows = [];
  let matchedCount = 0;

  sheet.grid.forEach((row, rowIndex) => {
    const rowNums = row.filter(n => n > 0);
    const drawnInRow = [];
    const missingFromDrawn = [];
    let allMarkedToo = true;

    rowNums.forEach(n => {
      const isDrawn = drawnSet.has(n);
      if (isDrawn) {
        drawnInRow.push(n);
        matchedCount++;
        if (markedSet && !markedSet.has(n)) {
          allMarkedToo = false;
        }
      } else {
        missingFromDrawn.push(n);
        allMarkedToo = false;
      }
    });

    if (rowNums.length === 5) {
      if (drawnInRow.length === 5) {
        winningRows.push({
          rowIndex,
          numbers: rowNums,
          allMarkedByPlayer: allMarkedToo
        });
      } else if (drawnInRow.length === 4) {
        waitingRows.push({
          rowIndex,
          waitingNumber: missingFromDrawn[0],
          numbers: rowNums
        });
      }
    }
  });

  return {
    winningRows,
    waitingRows,
    matchedCount
  };
}
