# Mystic Arsenal (Forge 1.20.1)

9 vũ khí huyền thoại có chiêu riêng. Phiên bản 1.2.0.

| Vũ khí | Cách dùng | Công thức |
|---|---|---|
| **Kiếm Bóng Ma** | Mỗi nhát chém để lại bóng ma của bạn; 1.5 giây sau bóng ma chém lại mục tiêu và quái quanh nó (tối đa 6 bóng). | Kiếm kim cương ở giữa, 2 ngọc ender hai bên, 2 màng phantom trên dưới |
| **Búa Trọng Lực** | Giữ chuột phải để tụ lực, thả ra để đập đất hất tung quái. Tụ lực trên không thì lơ lửng, thả ra để lao xuống: càng cao càng mạnh, không mất máu khi rơi. | Hàng trên: khối sắt, obsidian khóc, khối sắt; 2 que blaze ở giữa bên dưới |
| **Cung Thời Gian** | Mũi tên dừng giữa trời (tối đa 10). Shift + chuột phải: mọi mũi tên lao về chỗ bạn nhắm, sát thương x2.5, xuyên 3 quái. | Đồng hồ ở trên, vàng – cung – vàng ở giữa, mảnh thạch anh tím ở dưới |
| **Lưỡi Hái Linh Hồn** | Giết quái để thu linh hồn (tối đa 20). Chuột phải: thả linh hồn đi săn quái gần nhất (10 sát thương mỗi linh hồn). | Hàng trên: sắt, sắt, nước mắt ghast; giữa: cát linh hồn, xương; dưới: xương |
| **Giáo Sấm Sét** | Ném để gọi sét, sét lan sang 5 quái (10 khi mưa). Giáo tự bay về tay. | Cột thu lôi góc trên phải, khối đồng ở giữa, que blaze góc dưới trái |
| **Kiếm Huyết Nguyền** | Hút 40% sát thương thành máu, giết quái hồi thêm 2 tim. Lời nguyền: cầm 30 giây không đánh trúng ai thì kiếm hút máu bạn (không làm chết). | Kiếm sắt ở giữa, 2 mắt nhện lên men hai bên, 2 khối đá đỏ trên dưới |
| **Kiếm Hư Không** | Chuột phải: mở hố đen ở chỗ bạn nhắm, hút quái trong 9 block vào tâm, sau 3.5 giây sụp đổ và nổ (hồi chiêu 10 giây). | Kiếm netherite ở giữa, 2 mắt ender hai bên, 2 obsidian khóc trên dưới |
| **Quyền Trượng Sao Băng** | Chuột phải: gọi 12 thiên thạch rơi xuống chỗ bạn nhắm, nổ và đốt cháy quái, không phá khối (hồi chiêu 8 giây). | Ngôi sao Nether góc trên phải, khối vàng ở giữa, que blaze góc dưới trái |
| **Long Nha Đao** | Chém trúng đốt cháy mục tiêu. Chuột phải: lướt lửa về phía trước, chém xuyên mọi quái trên đường (20 sát thương). | Hơi thở rồng góc trên phải, thỏi netherite ở giữa, que blaze góc dưới trái |

## Cài đặt
1. Cài Forge 1.20.1 (bản 47.x).
2. Chép `mysticarsenal-1.2.0.jar` vào thư mục `.minecraft/mods`. Xoá bản cũ `huyenbinh-*.jar` nếu có.

Lưu ý: bản 1.2.0 đổi tên mod từ Huyền Binh sang Mystic Arsenal, nên vũ khí của bản cũ trong thế giới đã có sẽ biến mất. Lấy lại bằng chế tạo hoặc tab sáng tạo "Mystic Arsenal".

## Build lại từ mã nguồn
Cần JDK 17 (và JDK 8, 25 cho bộ công cụ Forge). Chạy `./gradlew build`; file nằm ở `build/libs/mysticarsenal-1.2.0.jar`.
Texture được sinh bằng `python3 tools/gen_textures.py`.
