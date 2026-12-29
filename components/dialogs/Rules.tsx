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
  ['Tới trắng', 'Sảnh rồng, 6 đôi, tứ quý 2 hoặc 13 lá cùng màu thì thắng ngay. Kiểu đếm lá: mỗi người thua 26 lá.'],
  ['Kiểu nhất nhì ba bét', 'Có người về nhất thì những người còn lại đánh tiếp tới khi còn một người. 2 người: +1, −1. 3 người: +3, −1, −2. 4 người: +2, +1, −1, −2. Nhân với điểm mỗi ván.'],
  ['Kiểu đếm lá', 'Có người hết bài là hết ván. Mỗi lá còn trên tay thua 1 lá điểm, người thắng ăn hết.'],
  ['Cóng', 'Có người về nhất mà bạn chưa đánh lá nào là cóng, phải nghỉ luôn. Nhất nhì ba bét: −4, bàn 2 người −2. Đếm lá: tính 26 lá.'],
  ['Thối và chặt', 'Heo đen 1, heo đỏ 2, 3 đôi thông 3, tứ quý 4, 4 đôi thông 5. Kiểu đếm lá thì nhân 5: heo đen 5 lá, heo đỏ 10 lá. Điểm thối về người nhất.']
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
const CATTE = [
  ['Chia bài', 'Mỗi người 6 lá, đánh 6 vòng. A lớn nhất, 2 nhỏ nhất. Người thắng ván trước ra bài trước, ván đầu thì máy chọn.'],
  ['Mỗi vòng', 'Người đầu ra một lá. Tới lượt, bạn đánh lá cùng chất lớn hơn lá đang lớn nhất, hoặc úp một lá bất kỳ. Có bài lớn hơn vẫn được úp. Lá lớn nhất ăn vòng đó và ra bài trước ở vòng sau.'],
  ['Tùng', 'Ăn được ít nhất một vòng trong 4 vòng đầu là có tùng, được đi tiếp. Không ăn vòng nào là chết tùng, nghỉ luôn. Cả bàn chết tùng thì người còn lại thắng ngay.'],
  ['So bài', 'Còn 2 lá thì chạm để đổi lá nào nằm trước, rồi bấm So bài. Lá trước ra ở vòng 5, không lớn hơn được thì máy úp. Lá sau để dành làm lá chưng.'],
  ['Chưng', 'Người ăn vòng 5 lật lá cuối trước, mọi người lật theo. Lá lớn nhất cùng chất với lá đó thắng cả ván.'],
  ['Tới trắng', 'Chia xong mà có tứ quý, 6 lá đồng chất, hoặc 6 lá không lá nào quá 6 thì thắng ngay. Nhiều người cùng có thì xếp theo thứ tự đó.'],
  ['Điểm', 'Mỗi người thua trả người thắng điểm một ván. Chết tùng hoặc bị tới trắng thì trả gấp đôi. Chủ phòng đổi được mức phạt chết tùng trong Cài đặt phòng.']
];
const POKER = [
  ['Chia bài', 'Mỗi người 2 lá riêng. Giữa bàn lật 3 lá, rồi 1 lá, rồi 1 lá nữa. Ghép 5 lá mạnh nhất trong 7 lá.'],
  ['Mù', 'Hai người ngồi sau người chia (D) đặt trước mù nhỏ và mù lớn. Chỗ chia chuyển một người sau mỗi ván.'],
  ['Tới lượt', 'Bỏ bài, theo cho bằng mức cao nhất, hoặc tố thêm. Chưa ai đặt thì được xem miễn phí. Tố x1 là mức tố nhỏ nhất, x2 và x3 gấp đôi, gấp ba mức đó. All-in là đặt hết chip, app hỏi lại trước khi đặt.'],
  ['All-in', 'Hết chip vẫn ở lại tới cuối, nhưng chỉ ăn phần hũ mà mình đã góp đủ.'],
  ['Thứ tự', 'Mậu thầu, đôi, thú, sám, sảnh, thùng, cù lũ, tứ quý, thùng phá sảnh. A lớn nhất, và làm lá 1 trong sảnh A 2 3 4 5. Bằng nhau thì chia hũ.'],
  ['Chip', 'Mọi người được phát số chip như nhau, chọn lúc mở bàn. Chip nhỏ nhất là 5, nên mọi mức đặt đều chẵn 5. Hết ván, chip lẻ tự đổi sang chip lớn.'],
  ['Khoe bài', 'Bài đã bỏ không ai thấy. Hết ván, ai muốn thì bấm Khoe bài để cả bàn xem.'],
  ['Tour', 'Tour kéo dài nhiều ván, tới khi một người ăn hết chip, chỉ còn bot có chip, hoặc chủ phòng bấm Kết thúc tour giữa hai ván. Xếp hạng theo số chip còn lại, rồi tới ai trụ lâu hơn. Tour mới phát lại chip cho mọi người.'],
  ['Ván mới', 'Hết ván, ván sau tự chia sau 120 giây, hoặc theo thời gian chọn trong cài đặt phòng. Chủ phòng bấm Chia ván tiếp để chia ngay.'],
  ['Hết chip', 'Ngồi xem tới hết tour, không được phát thêm. Rời bàn rồi vào lại trong tour vẫn giữ số chip cũ. Còn ít chip hơn mù thì đặt hết số còn lại.']
];
const BAUCUA = [
  ['Đặt', 'Máy lắc xong, mọi người đặt điểm vào nai, bầu, gà, cá, cua, tôm. Đặt nhiều ô cũng được.'],
  ['Mở bát', 'Có 3 hột. Ô của bạn ra 1 hột thì ăn 1 lần, 2 hột ăn 2 lần, 3 hột ăn 3 lần. Không ra thì mất điểm đã đặt.'],
  ['Máy làm cái', 'Ai cũng được đặt. Hết giờ máy tự mở bát, cộng trừ điểm rồi tự lắc ván mới. Chủ phòng có thể mở bát sớm hoặc tạm dừng.']
];
const CANGUA = [
  ['Ra quân', 'Đổ được 1 hoặc 6 thì đưa một ngựa ra. Đổ 1 hoặc 6 còn được đổ thêm lần nữa.'],
  ['Chơi 2 hột', 'Đổ đôi hoặc 1-6 mới ra quân và được đổ thêm. Ngựa đi tổng hai hột, tổng không đi được thì đi theo một hột. Chọn số hột và số ngựa trong Cài đặt phòng.'],
  ['Đi', 'Đi đúng số vừa đổ, không được nhảy qua ngựa khác, kể cả ngựa của mình.'],
  ['Đá', 'Dừng đúng ô có ngựa người khác thì đá nó về chuồng.'],
  ['Lên chuồng', 'Phải tới đúng ô cửa chuồng. Từ đó đổ mấy thì lên bậc mấy, rồi lên từng bậc: ở bậc 3 phải đổ 4.'],
  ['Thắng', 'Ai xếp đủ ngựa vào các bậc trong cùng trước thì thắng. 4 ngựa là bậc 6, 5, 4, 3. Mỗi người thua trả điểm một ván.']
];
const OANQUAN = [
  ['Rải quân', 'Chọn một ô dân bên mình, rải từng viên qua trái hoặc phải. Rải hết mà ô kế còn dân thì bốc lên rải tiếp. Gặp ô quan thì dừng.'],
  ['Ăn', 'Rải hết mà ô kế trống thì ăn ô liền sau đó. Sau nữa lại một ô trống rồi một ô có quân thì ăn tiếp. Hai ô trống liền nhau là mất lượt.'],
  ['Quan non', 'Viên quan lớn bằng 10 dân. Ô quan mới có dưới 5 viên dân gọi là quan non, chưa được ăn. Chủ phòng tắt luật này được trong Cài đặt phòng.'],
  ['Hết dân', 'Tới lượt mà 5 ô bên mình trống thì bỏ ra 5 dân đã ăn, rải mỗi ô một viên. Chưa có thì mượn, tính số âm.'],
  ['Thắng', 'Hai ô quan bị ăn sạch thì hết ván, dân còn bên nào về bên đó. Ai nhiều hơn thì thắng.']
];
const CARO = [
  ['Đánh', 'X đi trước. Mỗi lượt đánh một ô trống. Trên điện thoại bấm lần đầu để ngắm, bấm lần nữa để đánh.'],
  ['Thắng', '5 quân liền nhau theo hàng ngang, dọc hoặc chéo.'],
  ['Chặn hai đầu', '5 quân bị đối thủ chặn cả hai đầu thì không tính, trừ khi phòng chọn luật khác. Mép bàn không tính là chặn.']
];
const COTUONG = [
  ['Đi trước', 'Đỏ đi trước. Hết ván thì đổi bên.'],
  ['Cách đi', 'Xe đi thẳng. Pháo đi thẳng, ăn phải có một quân làm ngòi. Mã đi chữ nhật, bị cản chân thì không đi được. Tượng đi chéo 2 ô, không qua sông. Sĩ và tướng ở trong cung. Tốt qua sông mới được đi ngang.'],
  ['Lộ mặt tướng', 'Hai tướng không được nhìn thẳng mặt nhau.'],
  ['Thắng', 'Đối thủ bị chiếu bí hoặc hết nước đi. Đầu hàng, hết giờ hoặc rời bàn là thua.'],
  ['Lặp lại', 'Chiếu mãi tới khi lặp lại thế cờ 3 lần thì bên chiếu thua. Lặp lại mà không chiếu thì hòa. 60 nước không ăn quân cũng hòa.']
];
const COVUA = [
  ['Đi trước', 'Trắng đi trước. Hết ván thì đổi bên.'],
  ['Nước đặc biệt', 'Có nhập thành (bấm vua đi 2 ô), bắt tốt qua đường và phong cấp.'],
  ['Thắng', 'Chiếu hết vua. Đầu hàng, hết giờ hoặc rời bàn là thua.'],
  ['Hòa', 'Hết nước đi mà không bị chiếu, lặp lại thế cờ 3 lần, 50 nước không ăn quân và không đi tốt, không đủ quân chiếu hết, hoặc hai bên đồng ý.']
];
const TOUR = [
  ['Chương trình', 'Chủ tour chọn các game, số ván và cách tính điểm của từng game.'],
  ['Bắt cặp', 'Trước mỗi game, máy xếp người ngẫu nhiên: game 2 người thành từng cặp, game 4 người thành từng bàn. Lẻ một người thì người đó may mắn được thắng luôn cả game.'],
  ['Điểm', 'Game 2 người: thắng +1. Game 4 người: nhất +3, nhì +2, ba +1, bét 0, tính theo từng ván. Cát-tê cũng tính từng ván, hơn bao nhiêu người thì +bấy nhiêu. Poker và bầu cua xếp hạng một lần sau ván cuối, thắng được bao nhiêu người thì +bấy nhiêu. Chủ tour đổi được các số này.'],
  ['Xem ké', 'Đánh xong sớm, được miễn hoặc vào sau thì bấm Xem để coi bàn khác đang chơi. Người xem không thấy bài úp.'],
  ['Rời giữa chừng', 'Mất kết nối quá 40 giây hoặc rời tour thì đối thủ được tính thắng. Quay lại vẫn giữ điểm cũ, chơi tiếp từ game sau.']
];
const RULES: Record<GameType, string[][]> = { loto: LOTO, tienlen: TIENLEN, binh: BINH, catte: CATTE, poker: POKER, baucua: BAUCUA, cangua: CANGUA, oanquan: OANQUAN, caro: CARO, cotuong: COTUONG, covua: COVUA };

function List({ items }: { items: string[][] }) {
  return (
    <dl style={{ display: 'grid', gap: 12 }}>
      {items.map(([term, text]) => <div key={term}><dt style={{ fontWeight: 700 }}>{term}</dt><dd>{text}</dd></div>)}
    </dl>
  );
}

export default function Rules() {
  const { room, tour } = useApp();
  return (
    <Sheet title="Luật chơi">
      {(!room || room.tour) && <details name="rules" open={!!tour && !room}><summary>Tour nhiều game</summary><List items={TOUR} /></details>}
      {room ? <List items={RULES[room.gameType]} /> : GAME_TYPES.map(type => (
        <details key={type} name="rules">
          <summary>{GAMES[type].name}</summary>
          <List items={RULES[type]} />
        </details>
      ))}
    </Sheet>
  );
}
