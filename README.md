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

## Map

8 map: Classic, Towers, Sky Islands, Factory (bản gốc) và 4 map mới:
**Frostbite** (tháp băng, tuyết rơi), **Lava Core** (đảo trên dung nham, rơi
mất 25 HP), **Desert Temple** (kim tự tháp bậc thang), **Neon Arena** (đấu
trường mái thấp kiểu synthwave).

## Kỹ năng (chọn 1 ở phòng chờ)

| Kỹ năng | Tác dụng | Thời gian / hồi |
|---|---|---|
| Shield | vòm chỉ mình bạn vào được, dội đạn | 5s (+2s co lại) / 30s |
| Deflect | phản đạn về người bắn (trừ đạn nổ) | 5s / 40s |
| Strength | +50% sát thương | 20s / 60s |
| Dash | lướt ngang cực nhanh, miễn sát thương khi lướt | 0.2s / 6s |
| Heal | hồi 40 HP trong 4 giây | 4s / 35s |
| Cloak | gần như vô hình, súng địch không tự ngắm được bạn; bắn là lộ | 5s / 35s |
| Jetpack | giữ W để bay | 4s / 30s |

## Bot

Chủ phòng bấm **+ THÊM BOT** ở cột người chơi (tối đa 8 người tính cả bot),
bấm nhãn **DỄ / VỪA / KHÓ** để đổi độ khó, **×** để xoá. Bot chạy trên server
nên ai trong phòng cũng thấy giống nhau; bot được tính vào số người tối thiểu,
nên 1 người + 1 bot là chơi được. Bot giữ khoảng cách hợp với súng đang cầm,
đi nhặt hòm súng, nhảy lên chỗ cao, tránh mép vực, né khi bị bắn và dùng kỹ
năng.

## Âm thanh

Toàn bộ âm thanh được tổng hợp bằng Web Audio (không có file âm thanh): tiếng
riêng cho từng súng, nổ, nhảy, trúng đạn, K.O., nhặt súng, kỹ năng, đếm ngược,
thắng/thua, cùng nhạc chiptune riêng cho từng map. `M` bật/tắt nhạc, `N`
bật/tắt âm thanh (hoặc 2 nút trên thanh trên cùng ở phòng chờ).

## Luật phòng

- Người tạo phòng là **chủ phòng**: chỉ chủ phòng được chọn map, bắt đầu trận,
  sang vòng tiếp (`Enter`) và về phòng chờ (`Esc`).
- Cần **ít nhất 2 người** mới bắt đầu được.
- Chủ phòng thoát → quyền chủ phòng tự chuyển cho người vào sớm nhất.
- Rớt mạng / lỡ reload trang: vào lại trong 15 giây là lấy lại đúng nhân vật
  (kể cả giữa trận).
- Ai vào giữa trận sẽ xem, và được vào từ vòng sau.
- Hết vòng: bảng điểm hiện ít nhất 3 giây, vòng sau tự bắt đầu sau 6 giây
  (chủ phòng bấm `Enter` để vào sớm hơn).

## Điều khiển

- Di chuyển `A`/`D` · Nhảy `W` (nhảy đôi) · Giữ `S` để bắn (tự ngắm)
- Chạm `F` dùng kỹ năng · Giữ `F` 2 giây để nạp đạn
- `Enter` bắt đầu / vòng tiếp · `Esc` về phòng chờ (chủ phòng)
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
- **Vẽ mượt trên mọi màn hình**: nhân vật của bạn được vẽ nội suy giữa các bước
  vật lý 120 Hz, nên màn 144 Hz / 165 Hz không bị khựng.
- **Bộ đệm tự điều chỉnh**: người chơi khác được vẽ trễ 70-260 ms tuỳ độ chập
  chờn đo được; server cũng có bộ đệm phím riêng cho từng người nên ai mạng
  giật thì người khác vẫn thấy họ chạy đều.
- **Chẩn đoán**: bấm `F3` trong trận để xem FPS, ping, loại kết nối, tick/s của
  server, độ chập chờn, bộ đệm. Trang `/stats` cho biết server có bị thiếu CPU
  không (log Render cũng in dòng `[perf]` khi server bị nghẽn).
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
