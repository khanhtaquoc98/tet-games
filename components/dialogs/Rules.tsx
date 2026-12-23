'use client';

import { GAME_TYPES, GAMES } from '@/lib/catalog';
import { useApp } from '@/lib/store';
import type { GameType } from '@/lib/types';
import { Sheet } from '../ui';

const LOTO = [
  ['Chọn vé', 'Có 16 tờ, 8 màu, mỗi màu 2 tờ. Mỗi người giữ 1 hoặc 2 tờ, không ai trùng ai.'],
  ['Dò số', 'Số nào được gọi thì bấm vào số đó trên vé, hoặc bật Máy dò giúp.'],
  ['Cân', 'Một hàng ngang đã ra 4 trên 5 số thì bạn đang cân. Cả phòng đều thấy tên người đang cân.'],
  ['Kinh', 'Đủ 5 số trên một hàng thì bấm Kinh! Ai bấm trước thắng.'],
  ['Điểm', 'Mỗi người thua trả điểm theo số tờ vé đang giữ, người kinh nhận hết.']
];
const TIENLEN = [
  ['Thứ tự bài', '3 nhỏ nhất, rồi tới A, lớn nhất là 2 (heo). Cùng số thì bích, chuồn, rô, cơ.'],
  ['Đánh trước', 'Ván đầu, ai giữ 3 bích đánh trước và phải có lá đó. Các ván sau, người thắng ván trước đánh trước.'],
  ['Chặt', '3 đôi thông chặt 1 heo. Tứ quý chặt heo, đôi heo và 3 đôi thông. 4 đôi thông chặt được tất cả.'],
  ['Tới trắng', 'Sảnh rồng, 6 đôi, tứ quý 2 hoặc 13 lá cùng màu thì thắng ngay.'],
  ['Điểm', '2 người: +1, −1. 3 người: +3, −1, −2. 4 người: +2, +1, −1, −2. Nhân với điểm mỗi ván.'],
  ['Phạt', 'Chưa đánh lá nào là cóng, thua gấp đôi. Còn heo hoặc hàng trên tay bị trừ thêm.']
];
const BINH = [
  ['Xếp bài', 'Chia 13 lá thành 3 chi: chi đầu 3 lá, chi giữa 5 lá, chi cuối 5 lá. Chi cuối phải mạnh nhất, chi đầu yếu nhất.'],
  ['Thứ tự', 'Mậu thầu, đôi, thú, sám, sảnh, thùng, cù lũ, tứ quý, thùng phá sảnh. A lớn nhất. A 2 3 4 5 là sảnh nhỏ nhất. Chất không tính.'],
  ['So bài', 'So từng chi với từng người, thắng một chi được 1 chi điểm, bằng nhau thì huề.'],
  ['Chi thưởng', 'Sám chi đầu 3. Chi giữa: cù lũ 2, tứ quý 8, thùng phá sảnh 10. Chi cuối: tứ quý 4, thùng phá sảnh 5.'],
  ['Bắt sập', 'Thắng cả 3 chi của một người thì điểm với người đó nhân đôi.'],
  ['Binh lủng', 'Xếp sai thứ tự mạnh yếu thì thua cả 3 chi, tính như bị bắt sập.'],
  ['Tới trắng', 'Thắng ngay mỗi người: sảnh rồng đồng chất 26, sảnh rồng 13, đồng màu 10, năm đôi một sám 8, sáu đôi, ba thùng hoặc ba sảnh 6.']
];
const BAUCUA = [
  ['Đặt', 'Nhà cái lắc xong, mọi người đặt điểm vào nai, bầu, gà, cá, cua, tôm. Đặt nhiều ô cũng được.'],
  ['Mở bát', 'Có 3 hột. Ô của bạn ra 1 hột thì ăn 1 lần, 2 hột ăn 2 lần, 3 hột ăn 3 lần. Không ra thì mất điểm đã đặt.'],
  ['Nhà cái', 'Nhà cái ăn điểm người thua và trả điểm người thắng. Hết ván có thể nhường cái cho người kế tiếp.']
];
const CANGUA = [
  ['Ra quân', 'Đổ được 1 hoặc 6 thì đưa một ngựa ra. Đổ 1 hoặc 6 còn được đổ thêm lần nữa.'],
  ['Đi', 'Đi đúng số vừa đổ, không được nhảy qua ngựa khác, kể cả ngựa của mình.'],
  ['Đá', 'Dừng đúng ô có ngựa người khác thì đá nó về chuồng.'],
  ['Lên chuồng', 'Phải tới đúng ô cửa chuồng. Từ đó đổ mấy thì lên bậc mấy, rồi lên từng bậc: ở bậc 3 phải đổ 4.'],
  ['Thắng', 'Ai xếp đủ ngựa vào các bậc trong cùng trước thì thắng. 4 ngựa là bậc 6, 5, 4, 3. Mỗi người thua trả điểm một ván.']
];
const RULES: Record<GameType, string[][]> = { loto: LOTO, tienlen: TIENLEN, binh: BINH, baucua: BAUCUA, cangua: CANGUA };

function List({ items }: { items: string[][] }) {
  return (
    <dl style={{ display: 'grid', gap: 12 }}>
      {items.map(([term, text]) => <div key={term}><dt style={{ fontWeight: 700 }}>{term}</dt><dd>{text}</dd></div>)}
    </dl>
  );
}

export default function Rules() {
  const { room } = useApp();
  return (
    <Sheet title="Luật chơi">
      {room ? <List items={RULES[room.gameType]} /> : GAME_TYPES.map(type => (
        <details key={type} name="rules">
          <summary>{GAMES[type].name}</summary>
          <List items={RULES[type]} />
        </details>
      ))}
    </Sheet>
  );
}
