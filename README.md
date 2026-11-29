# Pixel Brawl Online

Bản online của Pixel Brawl: gameplay giữ y nguyên bản gốc (cùng vật lý 120 Hz,
súng, map, kỹ năng, HUD), mỗi người chơi trên một máy, vào chung phòng bằng mã.

## Chạy ở máy local

```bash
npm install
npm start
```

Mở `http://localhost:3000`, bấm **Tạo phòng**, gửi mã 4 ký tự (hoặc link
`?room=MÃ`) cho bạn bè.

## Luật phòng

- Người tạo phòng là **chủ phòng**: chỉ chủ phòng được chọn map, bắt đầu trận,
  sang vòng tiếp (`Enter`) và về phòng chờ (`Esc`).
- Cần **ít nhất 2 người** mới bắt đầu được.
- Chủ phòng thoát → quyền chủ phòng tự chuyển cho người vào sớm nhất.
- Rớt mạng / lỡ reload trang: vào lại trong 15 giây là lấy lại đúng nhân vật
  (kể cả giữa trận).
- Ai vào giữa trận sẽ xem, và được vào từ vòng sau.

## Điều khiển

- Di chuyển `A`/`D` · Nhảy `W` (nhảy đôi) · Giữ `S` để bắn (tự ngắm)
- Chạm `F` dùng kỹ năng · Giữ `F` 2 giây để nạp đạn
- `Enter`/`Space` bắt đầu / vòng tiếp · `Esc` về phòng chờ
- Phím của P2 (mũi tên + `;`) và P3 (`IJKL` + `Shift`) bản gốc cũng dùng được.

Ở phòng chờ: `A`/`D` hoặc bấm vào thẻ để chọn map, `Q`/`E` đổi màu, `Z`/`X`
đổi phụ kiện, `F` đổi kỹ năng (hoặc bấm các mũi tên bằng chuột).

## Chống lag

- **Dự đoán phía client**: nhân vật của bạn (chạy, nhảy, ngắm, giật súng, nạp
  đạn) được tính ngay trên máy bạn bằng đúng code của server, nên bấm phím là
  chạy, không phải chờ server.
- **Server chạy đúng từng phím một bước**: mỗi input là đúng một bước mô phỏng,
  server không tự đoán hay bỏ bước khi mạng chập chờn, nên vị trí trên server
  luôn khớp với máy bạn (không bị kéo giật lại).
- **Nội suy**: người chơi khác được vẽ trễ ~100 ms giữa 2 snapshot nên chuyển
  động mượt dù mạng chập chờn.
- **Gói tin gọn**: input 1 byte / bước, snapshot dạng mảng ~30 lần/giây
  (khoảng 20-25 KB/s mỗi người khi 4 người đánh nhau), chỉ dùng WebSocket.
- **Server gần người chơi**: `render.yaml` đặt region `singapore` (gần Việt Nam
  nhất trong các region của Render). Ping VN → Singapore ~30-60 ms, còn VN →
  Oregon ~180-250 ms.

## Deploy lên Render.com

1. [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint**
   → chọn repo này. Render đọc `render.yaml` (Node, free plan, Singapore).
2. Hoặc **New → Web Service** thủ công: Region **Singapore**, Build
   `npm install`, Start `node server.js`, Instance **Free**.

Lưu ý: region không đổi được sau khi tạo service, nên muốn chuyển sang
Singapore thì phải tạo service mới. Gói free sẽ ngủ sau ~15 phút không ai vào
(lần mở đầu mất ~30-50 s) và chỉ có 0.1 CPU; gói Starter không bị ngủ.

## Cấu trúc

- `shared/game.js` – luật chơi + vật lý (port từ bản gốc), dùng cho cả server
  và dự đoán phía client.
- `server.js` – phòng chơi, vòng lặp 120 Hz, hàng đợi input, phát snapshot.
- `public/client.js` – vẽ (code gốc), phòng chờ, dự đoán / nội suy.
