# Pixel Brawl - Online Multiplayer

Platform shooter 2D nhiều người chơi qua mạng (chuyển thể từ bản 1 máy/3
người chơi chung bàn phím sang multiplayer online thật sự bằng
Node.js + Socket.IO). Server là nơi mô phỏng vật lý/luật chơi (authoritative),
mọi trình duyệt kết nối vào chỉ gửi input và nhận trạng thái để vẽ lại.

## Chạy thử ở máy local

```bash
npm install
npm start
```

Mở `http://localhost:3000` ở nhiều tab/trình duyệt khác nhau (hoặc nhiều máy
trong cùng mạng, dùng địa chỉ IP máy chủ) để chơi cùng nhau.

## Điều khiển

- Di chuyển: `A` / `D` (hoặc phím mũi tên)
- Nhảy: `W` (nhảy đôi khi ở trên không)
- Bắn (tự động ngắm địch gần nhất): giữ `S`
- Kỹ năng: nhấn nhanh `F` để dùng, giữ `F` 2 giây để nạp đạn
- `Enter`: bắt đầu trận / vòng tiếp theo · `Esc`: về sảnh chờ

Ở sảnh chờ, `A`/`D` chọn map, `F` đổi kỹ năng của bạn - mọi người chơi đều
thấy và có thể bắt đầu trận chung.

## Triển khai lên Render.com

Repo này có sẵn `render.yaml` (Render Blueprint):

1. Đăng nhập [render.com](https://render.com), chọn **New > Blueprint**.
2. Chọn repo GitHub này, Render sẽ tự đọc `render.yaml` và tạo một Web
   Service Node.js (free plan) chạy `node server.js`.
3. Sau khi deploy xong, mở URL Render cấp cho bạn (dạng
   `https://pixel-brawl-xxxx.onrender.com`) - đó là link chia sẻ cho bạn bè
   vào chơi chung.

Hoặc tạo thủ công: **New > Web Service**, chọn repo, Build command
`npm install`, Start command `node server.js`.

## Kiến trúc

- `shared/game.js` - hằng số, súng, map, vật lý thuần (không phụ thuộc DOM),
  dùng chung cho cả server lẫn client.
- `server.js` - vòng lặp mô phỏng cố định (30 lần/giây), quản lý phòng chờ,
  nhận input từng người chơi, phát trạng thái qua Socket.IO.
- `public/client.js` - vẽ canvas (texture nền, nhân vật, đạn, hiệu ứng), gửi
  input, nội suy vị trí giữa 2 lần nhận state để chuyển động mượt.
