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

## Chế độ chơi (chủ phòng chọn ở thanh dưới phòng chờ)

| Chế độ | Luật |
|---|---|
| **Đấu đơn** | mỗi vòng người sống sót cuối cùng thắng; ai đạt 3 / 5 / 7 ★ trước là vô địch |
| **Đấu đội** | Đỏ vs Xanh (2v2, 3v3, 4v4...), không bắn trúng đồng đội, đội còn người sống thắng vòng; đội nào đạt N vòng trước vô địch. Bấm nhãn ĐỎ/XANH ở danh sách người chơi để đổi đội |
| **Deathmatch** | 1 trận tính giờ (2 / 3 / 5 phút), chết hồi sinh sau 2 giây (miễn sát thương 1.5 s), nhiều K.O. nhất khi hết giờ thắng |
| **Vua ngọn đồi** | tính giờ, có hồi sinh. Một vùng ĐỒI phát sáng trên map, mỗi 25 s đổi chỗ. Đứng **một mình** trong đồi để ghi 1 điểm/giây (có người khác vào là "tranh chấp", không ai ghi). Nhiều điểm nhất khi hết giờ thắng |
| **Cướp cờ** | Đỏ vs Xanh, 5 phút, hồi sinh sau 3 s ở phía nhà mình. Chạm cờ địch để cướp (người cầm cờ chạy chậm 15%), mang về chạm cờ nhà mình (cờ nhà phải đang ở nhà) để ghi 1 điểm. Người cầm bị hạ thì cờ rơi, đội chủ chạm để trả cờ về, 15 s không ai nhặt cũng tự về. Đủ 3 / 5 / 7 cờ hoặc hết giờ nhiều cờ hơn thì thắng |
| **Zombie** | đầu vòng 1 người ngẫu nhiên thành zombie (thức dậy sau 3 s, nhanh hơn 10%, chịu sát thương ít hơn 20%, không có súng). Zombie chạm người là người đó thành zombie; zombie bị hạ thì 3 s sau sống lại. Người còn sống sau 90 s thì mỗi người sống sót +1 ★; cắn hết thì zombie đầu tiên và người cắn cuối cùng +1 ★. Ai đạt N ★ trước vô địch. Khiên (Shield) của người chặn được zombie |

**Sự kiện bản đồ** (chủ phòng bật/tắt ở phòng chờ, mặc định bật): sau 30 s
rồi cứ 40-55 s một lần sẽ có ngẫu nhiên:
- **Mưa thiên thạch** – 7 giây thiên thạch rơi, vòng đỏ báo trước chỗ rơi 1.1 s, nổ 24 sát thương.
- **Mất điện** – 12 giây cả map tối om, chỉ thấy quanh mình (chớp súng và vụ nổ vẫn loé sáng).
- **Thả hàng tiếp tế** – thùng vàng rơi dù xuống chứa súng **Thunder** (tia sét xuyên người, 34 sát thương), chỉ có từ thùng này.

Hết trận có **màn hình vô địch** kèm thống kê từng người: K.O., số lần chết,
sát thương gây ra, độ chính xác, súng dùng nhiều nhất.

## Vật phẩm trên map

Cứ ~9 giây rơi xuống một vật phẩm (tối đa 2 cùng lúc): **hộp máu** (+40 HP),
**giáp** (chặn 50 sát thương, thanh xanh dưới thanh máu), **tăng tốc** (+35%
tốc độ chạy trong 8 s).

## Súng mới

- **Frost Ray** – tia băng bắn nhanh, trúng là bị làm chậm 45% trong 1.2 s.
- **Boomerang** – bay xuyên người, quay đầu về tay bạn (bắt lại được thì hồi
  đạn), trúng cả lượt đi lẫn lượt về.

## Map

10 map: Classic, Towers, Sky Islands, Factory (bản gốc), **Frostbite**,
**Lava Core** (rơi mất 25 HP), **Desert Temple**, **Neon Arena**, và 2 map có cơ chế:
**Skyway** (bệ nhảy + 3 sàn di động) và **Portal Lab** (bệ nhảy + 2 cặp cổng
dịch chuyển). Bệ nhảy bắn bạn lên cao, sàn di động chở bạn theo, bước vào
cổng là ra ở cổng cùng màu.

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
đi nhặt hòm súng, nhảy lên chỗ cao, tránh mép vực, né khi bị bắn, chỉ bóp cò khi
nhìn thấy đối thủ (không bắn vào tường, bị tường che thì tìm đường vòng) và dùng kỹ
năng.

## Lên cấp & mở khoá

Mỗi trận xong được XP: 40 + 12/K.O. + sát thương/25 + 10/vòng thắng + thưởng
chế độ (giữ đồi, cướp cờ, cắn) + 60 nếu vô địch. Cấp hiện cạnh tên ở phòng chờ.
- **Mở khoá theo cấp**: phụ kiện (Mũ chóp Lv2, Sừng quỷ Lv5, Tai thỏ Lv8,
  Mohawk Lv11, Hào quang Lv15, Vương miện Lv18), 4 màu (Lv4/7/10/13), hiệu ứng
  K.O. khi bạn hạ ai đó (Pháo giấy Lv3, Ngôi sao Lv6, Trái tim Lv9, Sấm sét
  Lv12, Đầu lâu Lv16, Thiên hà Lv20) — người khác cũng thấy hiệu ứng của bạn.
- **3 nhiệm vụ mỗi ngày** (VD: hạ 3 người bằng Shotgun, cướp 2 cờ, giữ đồi 60
  giây...), xong được thưởng 100-180 XP.
- Bấm ô **LV · HỒ SƠ · NHIỆM VỤ** ở phòng chờ (hoặc nút ★ ở màn hình vào) để
  xem nhiệm vụ, chọn hiệu ứng K.O. và các mốc mở khoá. Tiến trình lưu trên máy
  (trình duyệt) của bạn.

## Chơi trên điện thoại

Mở link bằng trình duyệt điện thoại, xoay ngang. Trong trận có điều khiển
cảm ứng: **kéo ở nửa trái màn hình** để chạy, nút **BẮN** (giữ), **NHẢY**,
**KỸ NĂNG** (chạm = dùng, giữ 2 s = nạp đạn), 💬 chat nhanh, ⛶ toàn màn hình.
Phòng chờ bấm trực tiếp lên màn hình; chủ phòng có thêm nút "VÀO LUÔN" / "VỀ
PHÒNG CHỜ" ở bảng điểm thay cho phím Enter / Esc.

## Xã hội

- **Viền nhận diện**: nhân vật của bạn có viền xanh lá phát sáng. Ở chế độ
  Đấu đội, cả đội mình viền xanh lá, đội địch viền đỏ (địch đang tàng hình thì
  không hiện viền).
- **Chat nhanh**: trong trận bấm `1` GG! · `2` Haha · `3` Cẩn thận! · `4` Ez
  (thêm `5`-`8`: Xin lỗi, Cứu!, Đẹp!, 😡) — hiện bong bóng trên đầu nhân vật.
- **Phòng công khai**: tick "Hiện trong danh sách phòng công khai" khi tạo
  phòng (hoặc chủ phòng bật/tắt ở phòng chờ). Tab **CÔNG KHAI** liệt kê các
  phòng, bấm để vào.
- **Chơi nhanh**: vào phòng công khai đông nhất còn chỗ, không có thì tạo
  phòng công khai mới.

## Cài đặt (nút ⚙ ở màn hình vào, phòng chờ, và trong trận)

Đổi phím (trái/phải/nhảy/bắn/kỹ năng — chọn phím đang dùng cho việc khác thì
2 phím đổi chỗ cho nhau), âm lượng tổng / nhạc / hiệu ứng, bật/tắt rung màn
hình, bật/tắt thông số mạng. Lưu trên máy (localStorage).

## Âm thanh

Toàn bộ âm thanh được tổng hợp bằng Web Audio (không có file âm thanh): tiếng
riêng cho từng súng, nổ, nhảy, trúng đạn, K.O., nhặt súng, kỹ năng, đếm ngược,
thắng/thua, cùng nhạc chiptune riêng cho từng map. `M` bật/tắt nhạc, `N`
bật/tắt âm thanh (hoặc 2 nút trên thanh trên cùng ở phòng chờ).

## Bắt đầu trận: sẵn sàng → bình chọn map

- Mỗi người bấm **SẴN SÀNG** (hoặc `Enter`) ở phòng chờ; bấm lại để huỷ. Bot
  luôn sẵn sàng. Khi **tất cả** người chơi đã sẵn sàng (và có ít nhất 2 người
  tính cả bot) thì đếm ngược 2 giây rồi bắt đầu; ai huỷ, vào hoặc rời phòng
  thì đếm ngược dừng lại; chủ phòng đổi chế độ / số vòng / sự kiện thì đếm lại từ đầu.
- Bắt đầu rồi mới **bình chọn map** (tối đa 15 giây, xong sớm nếu ai cũng đã
  chọn; đổi ý được đến lúc hết giờ). Sau đó vòng quay chọn map theo số phiếu:
  map nhiều phiếu dễ ra hơn (2 phiếu so với 1 phiếu = 67% / 33%), map ít phiếu
  vẫn có thể ra, map **không ai chọn thì không bao giờ ra** (nếu không ai bình
  chọn thì chọn ngẫu nhiên). Ở phòng chờ bấm vào ảnh map chỉ để xem trước.
- Cả trận chơi trên map đã chọn; trận sau lại sẵn sàng và bình chọn lại.

## Luật phòng

- Người tạo phòng là **chủ phòng**: chọn chế độ, số vòng / thời gian, bật tắt
  sự kiện map, thêm bot, sang vòng tiếp (`Enter`) và về phòng chờ (`Esc`).
- Cần **ít nhất 2 người** (tính cả bot) mới bắt đầu được.
- Chủ phòng thoát → quyền chủ phòng tự chuyển cho người vào sớm nhất.
- Rớt mạng / lỡ reload trang: vào lại trong 15 giây là lấy lại đúng nhân vật
  (kể cả giữa trận).
- Ai vào giữa trận sẽ xem, và được vào từ vòng sau. Riêng Deathmatch, Vua ngọn
  đồi và Cướp cờ (chỉ có 1 vòng dài) thì vào chơi luôn sau 1 giây.
- Hết vòng: bảng điểm hiện ít nhất 3 giây, vòng sau tự bắt đầu sau 6 giây
  (chủ phòng bấm `Enter` để vào sớm hơn).

## Điều khiển

- Di chuyển `A`/`D` · Nhảy `W` (nhảy đôi) · Giữ `S` để bắn (tự ngắm)
- Chạm `F` dùng kỹ năng · Giữ `F` 2 giây để nạp đạn
- `1`-`4` chat nhanh
- `Enter` sẵn sàng / huỷ (phòng chờ) · vòng tiếp · `Esc` về phòng chờ (chủ phòng)
- Phím của P2 (mũi tên + `;`) và P3 (`IJKL` + `Shift`) bản gốc cũng dùng được.

Ở phòng chờ: `A`/`D` hoặc bấm vào ảnh để xem trước map, ở màn bình chọn
`←`/`→`/`↑`/`↓` + `Enter` hoặc bấm vào map để bỏ phiếu, `Q`/`E` đổi màu, `Z`/`X`
đổi phụ kiện, `F` đổi kỹ năng (hoặc bấm các mũi tên bằng chuột).

## Chống lag

- **Dự đoán phía client**: nhân vật của bạn (chạy, nhảy, ngắm, giật súng, nạp
  đạn) được tính ngay trên máy bạn bằng đúng code của server, nên bấm phím là
  chạy, không phải chờ server.
- **Nhặt vật phẩm ngay trên máy bạn**: hòm súng, máu, giáp, tốc độ được nhặt
  ngay khi màn hình của bạn thấy nhân vật chạm vào (súng đổi, thanh máu tăng,
  vật phẩm biến mất tức thì, không chờ ping). Yêu cầu nhặt được gửi kèm số
  thứ tự bước input nên server áp dụng đúng ở bước đó; ai nhặt trước thì được,
  nếu người khác đã lấy mất thì máy bạn tự hoàn tác.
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
