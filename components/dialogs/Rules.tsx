'use client';

import { useApp } from '@/lib/store';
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
      {room?.gameType !== 'tienlen' && <><h3>Lô tô</h3><List items={LOTO} /></>}
      {room?.gameType !== 'loto' && <><h3>Tiến lên miền Nam</h3><List items={TIENLEN} /></>}
    </Sheet>
  );
}
