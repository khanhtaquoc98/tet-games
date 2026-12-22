/**
 * Calling a number the way a lô tô caller does: a question, a line whose last word rhymes
 * with the number, then the number twice, over a wood block and a drum.
 */

export interface ChantLine { text: string; rate: number; pitch: number }

const OPENERS = ['Cờ ra con mấy, con mấy gì đây?', 'Con số gì đây, cờ ra con mấy?'];

/** By last digit: 1 rhymes with "một", 2 with "hai", ... and 0 with "mươi". */
const RHYMES = [
  ['Gặp nhau chưa nói đã cười tươi', 'Đầu năm ai cũng nở môi cười'],
  ['Mưa xuân lất phất bay qua cột', 'Năm mới gặp nhau toàn chuyện tốt'],
  ['Gió đưa cành trúc lá lai rai', 'Áo mới xuân này ai đợi ai'],
  ['Tết này con cháu về thăm bà', 'Sáng sớm ra vườn nghe tiếng gà'],
  ['Chợ Tết người đông vui rộn rộn', 'Chọn dưa chọn mứt tay bề bộn'],
  ['Trăng treo đầu ngõ sáng đêm rằm', 'Bạn cũ đường xa ghé hỏi thăm'],
  ['Đầu năm lì xì cho con cháu', 'Mâm cơm sum họp bà và cháu'],
  ['Cá lội dưới ao đang búng nhảy', 'Thuyền về bến cũ theo dòng chảy'],
  ['Mây bay che khuất trời u ám', 'Ai kêu một tiếng mà không dám'],
  ['Thương nhau giữ trọn đôi lòng tín', 'Quà quê gói lá buộc cho kín']
];

/** Shorter when numbers come quickly, so a call is never cut off by the next one. */
export function chantFor(number: number, seconds: number): ChantLine[] {
  const call = { text: `Con số ${number}!`, rate: 0.9, pitch: 1.25 };
  // Manual calling (0) has no deadline
  if (seconds > 0 && seconds < 6) return [{ text: `Số ${number}`, rate: 1.05, pitch: 1 }];
  const turn = Math.floor(number / 10);
  const opener = { text: OPENERS[(turn + number) % 2], rate: 1.1, pitch: 1.2 };
  if (seconds > 0 && seconds < 9) return [opener, call];
  const verse = { text: `${RHYMES[number % 10][turn % 2]}.`, rate: 1.05, pitch: 1 };
  return [opener, verse, call, { text: `Số ${number}!`, rate: 1, pitch: 1.1 }];
}
