# Huyền Binh – Thần Khí (Forge 1.20.1)

Bộ 3 vũ khí có cơ chế riêng:

| Vũ khí | Cách dùng | Công thức |
|---|---|---|
| **Kiếm Bóng Ma** | Mỗi nhát chém để lại bóng ma của bạn; 2 giây sau bóng ma chém lại mục tiêu (tối đa 4 bóng). | Kiếm kim cương ở giữa, 2 ngọc ender hai bên, 2 màng phantom trên dưới |
| **Búa Trọng Lực** | Giữ chuột phải để tụ lực, thả ra để đập đất, hất tung quái xung quanh. Tụ lực trên không thì lơ lửng, thả ra để lao xuống: càng cao càng mạnh, không mất máu khi rơi. | Hàng trên: khối sắt, obsidian khóc, khối sắt; 2 que blaze ở giữa bên dưới |
| **Cung Thời Gian** | Mũi tên bay một đoạn rồi dừng giữa trời (tối đa 6). Shift + chuột phải: mọi mũi tên lao về chỗ bạn đang nhắm, sát thương x1.5. | Đồng hồ ở trên, vàng – cung – vàng ở giữa, mảnh thạch anh tím ở dưới |

## Cài đặt
1. Cài Forge 1.20.1 (bản 47.x).
2. Chép `huyenbinh-1.0.0.jar` vào thư mục `.minecraft/mods`.

## Build lại từ mã nguồn
Cần JDK 17 (và JDK 8, 25 cho bộ công cụ Forge). Chạy `./gradlew build`; file nằm ở `build/libs/huyenbinh-1.0.0.jar`.
Texture được sinh bằng `python3 tools/gen_textures.py`.
