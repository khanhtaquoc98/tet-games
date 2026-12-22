# 🐷 CHẶT HEO - TIẾN LÊN MIỀN NAM REALTIME MULTIPLAYER

Web App đánh bài **Tiến Lên Miền Nam Realtime Multiplayer** chạy trên kiến trúc **Serverless** (Vercel, Netlify, Cloudflare Pages) kết hợp cùng **Supabase Realtime Channels (Broadcast & Presence)**.

---

## 🌟 Tính năng nổi bật

1. **Giao diện bài Tây cổ điển (Authentic Western Playing Cards)**:
   - Các quân bài số từ 3 đến 10 hiển thị đúng vị trí pips (chất bài) theo chuẩn bài Tây Bicycle.
   - Các quân hình **J (Jack), Q (Queen), K (King)** có khung tranh hoàng gia sang trọng.
   - Quân **A (Ace)** có biểu tượng chất to ấn tượng ở trung tâm (đặc biệt là Át Bích ♠).
   - Quân **2 (Heo)** có viền vàng kim, huy hiệu HEO nổi bật đúng chất Tiến Lên Miền Nam.
   - Bàn nỉ xanh sòng bài casino (Green Velvet Felt Table) với hiệu ứng 3D, vòng sáng lượt đi và thời gian đếm ngược.

2. **Hệ thống phòng chơi & Cấu hình đa dạng (Room Configuration)**:
   - **Tạo phòng tự do**: Đặt tên phòng, tuỳ chỉnh điểm mỗi ván (1 đến 10 điểm), thời gian mỗi lượt (15s - 45s), số người (2, 3, 4 người).
   - **Luật chơi**: Hỗ trợ chế độ **Đếm Lá** (phạt thối heo/hàng, cháy túi/cóng x2) hoặc **Nhất Nhì Ba Bét**.
   - **Vào chơi chỉ cần username**: không mật khẩu, máy tự nhớ username và đổi được bất cứ lúc nào.
   - **Mời bạn bè**: Nút **"Mời bạn"** hiện mã QR, link và mã phòng. Quét QR là vào thẳng phòng.
   - **Lô Tô trên TV**: tick "📺 Máy này là màn hình TV" khi tạo phòng, hoặc bấm "📺 Chiếu TV" trong phòng. TV gọi số và báo ai đang cân; điện thoại chỉ hiện vé của mình và tự dò.
   - **Tính điểm theo phòng**: không dùng tiền; rời phòng là mất điểm.
   - **Rời phòng**: Nút **"Rời phòng"** mượt mà, lập tức quay trở lại sảnh chờ.

3. **Chơi Realtime nhiều người (Multiplayer)**:
   - Kết nối qua **Supabase Realtime Channels (WebSocket)** không cần duy trì server Node.js.
   - Hỗ trợ cả chế độ **Multi-tab Broadcast** (mở 2, 3 hoặc 4 tab trên cùng máy để test chơi cùng nhau ngay tức thì).
   - **Bot AI thông minh**: Khi thiếu người hoặc chơi solo, có thể bấm **"Thêm Bot"** để bot tự động tham gia, tự biết ra bài, chặt heo và bỏ lượt.

4. **Luật Tiến Lên Miền Nam chuẩn**:
   - Rác, Đôi, Sám, Sảnh (3 đến A).
   - 3 Đôi Thông chặt 1 Heo, chặt 3 đôi thông nhỏ hơn.
   - Tứ Quý chặt 1 Heo, đôi Heo, 3 đôi thông, tứ quý nhỏ hơn.
   - 4 Đôi Thông chặt 1 Heo, đôi Heo, 3 đôi thông, tứ quý, 4 đôi thông nhỏ hơn (chặt không cần vòng).
   - Tới Trắng: Sảnh rồng, 5 đôi thông, 6 đôi bất kỳ, tứ quý 2, đồng màu 13 lá.
   - Thúi heo / thúi hàng & Cóng (cháy túi) phạt điểm cộng trực tiếp cho người về Nhất.
   - Hiệu ứng âm thanh procedural bằng **Web Audio API** (tiếng lật bài, đập bài, chặt heo, pháo hoa chiến thắng, tích tắc đếm giờ).

---

## ⚡ Cấu hình Supabase Realtime

Dự án đã được cấu hình sẵn với thông tin Supabase:
- `SUPABASE_URL`: `https://ahkimcqphogxiiphyqql.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY`: `sb_publishable_d0z7HuHDQ-RJhThjGcDGGg_nTIJLp1e`

Nếu muốn tạo bảng database lưu trữ lịch sử phòng chơi và người dùng, bạn có thể copy nội dung file [`supabase_schema.sql`](./supabase_schema.sql) dán vào mục **SQL Editor** trong Supabase Dashboard và bấm **Run**.

---

## 🚀 Hướng dẫn Deploy lên Vercel

### Cách 1: Deploy bằng Git (Khuyên dùng nhất trên Vercel)
1. Khởi tạo Git repository trong thư mục `chat-heo`:
   ```bash
   git init
   git add .
   git commit -m "Chặt Heo Tiến Lên Miền Nam Realtime"
   ```
2. Đẩy code lên GitHub:
   ```bash
   git remote add origin https://github.com/your-username/chat-heo.git
   git push -u origin main
   ```
3. Truy cập [vercel.com](https://vercel.com) > **Add New Project** > Chọn repository `chat-heo`.
4. Vercel sẽ tự động nhận diện file `vercel.json` và deploy trang web tĩnh trong vài giây!

### Cách 2: Deploy bằng Vercel CLI
Trong thư mục `chat-heo`, chạy:
```bash
npx vercel --prod
```
Làm theo hướng dẫn trên terminal để liên kết tài khoản Vercel và hoàn tất deploy.

---

## 💻 Chạy thử nghiệm ở Local

Chạy máy chủ tĩnh cục bộ:
```bash
npm start
```
Mở trình duyệt truy cập: `http://localhost:3001`
Bạn có thể mở 2-4 tab trình duyệt cùng lúc để test đánh bài realtime!
