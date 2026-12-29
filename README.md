# Trò chơi Tết cho cả nhà

Mười một trò chơi chung nhiều máy: Lô Tô Tân Tân, Tiến Lên miền Nam, Binh, Cát-tê, Poker, Bầu Cua, Cờ Cá Ngựa, Ô Ăn Quan, Caro, Cờ Tướng và Cờ Vua. Nhập tên là chơi, mời nhau bằng mã QR.

Viết bằng Next.js (App Router), React và TypeScript. Các máy nói chuyện với nhau qua Supabase Realtime (broadcast và presence), không dùng bảng dữ liệu nào.

## Chạy trên máy

```bash
npm install
npm run dev
```

Mở `http://localhost:3001`. Để điện thoại quét được mã QR, hãy mở bằng địa chỉ IP của máy (ví dụ `http://192.168.1.10:3001`).

## Biến môi trường

Chép `.env.example` thành `.env.local`. App đọc `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; tên cũ `SUPABASE_URL` và `SUPABASE_PUBLISHABLE_KEY` cũng được nhận. Không cần và không nên thêm secret key. Giá trị được ghép vào lúc build, nên đổi xong phải deploy lại.

## Cấu trúc

- `lib/engine/`: luật chơi thuần, không đụng giao diện.
- `lib/games/`: diễn biến ván của từng trò, chỉ tải khi vào phòng trò đó.
- `lib/games/board.ts`: khung cho trò mà máy chủ phòng giữ toàn bộ ván (binh, cát-tê, poker, bầu cua, cá ngựa).
- Chế độ TV (lô tô, cát-tê, bầu cua, cá ngựa): máy mở bàn là bàn chung và hiện QR, không giữ chỗ chơi. Giao diện ở `components/tv/`.
- `lib/games/duel.ts`: khung cho cờ hai người (ô ăn quan, caro, cờ tướng, cờ vua): lượt, đồng hồ, xin hòa, đầu hàng, bot.
- `lib/catalog.ts`: tên, mã phòng và cài đặt của từng trò.
- `lib/app.ts`: tên người chơi, tạo phòng, vào phòng, rời phòng.
- `lib/realtime.ts`: Supabase giữa các máy, BroadcastChannel giữa các tab.
- `components/`: giao diện. Mỗi màn hình và hộp thoại là một gói tải riêng.
