# KẾ HOẠCH v0.5 — Đợt cân bằng + quân biến hình mới + hiệu ứng (CHƯA LÀM — chờ Nguyen duyệt)

Nguồn: phản hồi chơi thật của Nguyen ngày 2026-12-05 (sau v0.4.2). Nguyên tắc xuyên suốt:
máy chủ/engine dùng chung nên luật + giá + danh sách quân áp cho cả hai chế độ; các mục
hiển thị theo người chơi chỉ áp ở online; chế độ Người vs Máy không đổi hành vi ngoài
cân bằng chung. Mọi con số nằm ở `config/rules.json`.

## A. Vá lỗi

### A1. Quân trượt vô hạn KHÔNG được vào bẫy địch (lỗ hổng rush hang)
- Hiện trạng: hình biến hình không vào được hang địch (`transform.canEnterEnemyDen=false`)
  nhưng vẫn đáp được vào **ô bẫy** ngay trước hang. Kịch bản lỗ hổng: Xe trượt thẳng vào
  bẫy trước hang địch khi quanh hang không có thú canh → hết kiệt sức, quân hoàn nguyên
  thành thú ngay tại cửa hang → bước thẳng vào hang thắng.
- Đề xuất: với các hình **di chuyển trượt không giới hạn** (Xe, Tượng vua, Pháo khi đi
  không ăn — và mọi hình trượt bổ sung sau này), **bẫy của ĐỐI PHƯƠNG là vật cản tuyệt
  đối**: không đáp vào, không trượt băng qua (đường trượt dừng trước ô bẫy). Bẫy phe mình
  không ảnh hưởng. Quân thường/thần thú không đổi. Bot dùng chung legalActions nên tự
  tuân thủ ở cả hai chế độ.
- Cần chốt: (i) chỉ bẫy địch hay mọi bẫy — đề xuất: chỉ bẫy địch; (ii) cấm đáp hay cấm cả
  băng qua — đề xuất: cấm cả hai (mới bịt trọn làn rush).

### A2. Ma Mút băng (phe Đỏ) chọn nhánh sông bị ngược trái/phải
- Hiện trạng: kỹ năng đóng băng chọn "1 nhánh sông L hoặc R"; ở góc nhìn đã lật của ghế
  Đỏ online, chọn sông trái thì sông phải bị đóng băng — ánh xạ trái/phải theo màn hình
  chưa dịch theo phía góc nhìn.
- Đề xuất: mọi lựa chọn theo hướng/nhánh trong UI kỹ năng được hiểu theo **màn hình của
  người chọn** rồi dịch sang nhánh/tọa độ tuyệt đối theo viewSide trước khi gửi. Kiểm tra
  cùng lớp lỗi ở: Thương Long (chọn nhánh đặt/dâng nước), Rồng (chọn hướng phun lửa nếu
  UI dùng nút hướng), và mọi UI trái/phải khác. Thêm test cho cả hai ghế.

## B. Cân bằng

### B1. Rồng (25🔮 — đắt nhất) chưa xứng giá; T-Rex 20🔮 lại hiệu quả hơn
Số hiện tại: Rồng bay thẳng 3 ô; lửa 1 lần: vây 8 ô HOẶC đường thẳng 4 ô ngang/dọc; ô cháy
2 lượt. T-Rex trượt 2 ô 8 hướng + ăn chuỗi không giới hạn trong tầm 1 ô sau mỗi lần ăn.
Các gói tăng sức mạnh (chọn 1 hoặc kết hợp):
- **Gói A — Phun xa, mọi hướng:** đường thẳng dài 4 → 5 ô và phun được cả 4 hướng chéo
  (tổng 8 hướng). Ít đất trốn hơn hẳn, giữ nguyên 1 lần dùng.
- **Gói B — Phun hai lần:** giữ nguyên hình dạng, số lần phun 1 → 2.
- **Gói C — Vây rộng:** chế độ vây quanh mở thành bán kính 2 (24 ô quanh Rồng).
- **Gói D — Hạ giá:** 25 → 22🔮, sức mạnh giữ nguyên.
- Đề xuất của Loc Jr.: **A + B-lite** (8 hướng, dài 5, vẫn 1 lần) — hoặc A+B nếu muốn
  Rồng thật sự áp đảo xứng danh đắt nhất. Cần Nguyen chốt gói.

### B2. Giá Mã: 8 → 10⚡ (Nguyen chốt)
### B3. Bỏ Kim Tướng (Shogi) khỏi danh sách biến hình (Nguyen chốt theo thống kê ván thật)
- Xử lý kỹ thuật: gỡ khỏi danh sách được chọn; luật di chuyển của Kim vẫn giữ trong engine
  để ván đang dở (quân đang ở dạng Kim) không vỡ — quân đó hết kiệt sức là hoàn nguyên
  bình thường và không biến lại thành Kim được nữa.

## C. Quân biến hình mới

### C1. Vua (cờ vua) — 7⚡ (Nguyen chốt giá)
Đi 1 ô đủ 8 hướng (cả ăn). Mạnh vì không hướng chết; vẫn chịu các giới hạn chung của biến
hình (không ăn thần thú, không vào hang địch, rào sông như thường).

### C2. Tượng (cờ tướng) — đề xuất 8⚡ (Nguyen cho khoảng 8–10)
Đi đúng 2 ô chéo, bị chặn nếu ô giữa có quân (điểm tượng), **không qua sông** — chỉ hoạt
động ở nửa bàn phe mình. Thiên phòng thủ giữ nhà. Đề xuất 8⚡ vì bị giới hạn nửa bàn +
bị chặn điểm; cần Nguyen chốt 8/9/10.

### C3. Sĩ (cờ tướng) — ĐANG CÂN NHẮC
Đi 1 ô chéo. Bản gốc bị nhốt trong cung 3×3 — bàn này không có cung cho quân biến hình,
nếu bỏ giới hạn cung thì Sĩ = quân chéo 1 ô thuần (yếu, nguy cơ lặp lại vết Kim). Điểm
cộng duy nhất: lấp ô trống giá 4⚡ (từ v0.3 không còn hình nào dưới 5⚡). Hai phương án:
thêm ở 4⚡ không giới hạn cung, hoặc bỏ qua. Cần Nguyen chốt.

### C4. Nghiên cứu thêm từ các bộ cờ khác (giá đề xuất để Nguyen xem xét)
| Quân | Bộ cờ | Cách đi | Giá đề xuất | Ghi chú |
|---|---|---|---|---|
| Ngân Tướng | Shogi | 1 ô: thẳng tiến + 4 ô chéo (trừ 2 ô chéo lùi vẫn đi được; không đi ngang, không lùi thẳng) | 6⚡ | Sửa đúng điểm yếu của Kim (lùi chéo được) — thay thế tự nhiên cho Kim |
| Alfil (Voi cổ) | Shatranj | NHẢY đúng 2 ô chéo, nhảy qua ô giữa (không bị chặn điểm như Tượng tướng) | 5⚡ | Khác Tượng tướng ở chỗ nhảy; vẫn phải tuân rào sông (ô đích cùng môi trường) |
| Hương Xa | Shogi | Trượt thẳng TIẾN không giới hạn; không lùi, không ngang | 6⚡ | Là quân trượt → chịu luật cấm vào bẫy địch ở A1 |
| Tốt Berolina | Cờ biến thể | Đi 1 ô chéo tiến (không ăn), ăn 1 ô thẳng tiến — ngược Tốt vua | 5⚡ | Gia vị lạ, rẻ |
| Lạc Đà (Camel) | Cờ cổ tích | Nhảy (1,3) như Mã kéo dài một cạnh | 10⚡ | Nhảy xa, rất cơ động trên bàn 9×11; khó đọc cho người mới |

Đã loại từ trước, không đề xuất lại: Hậu (Nguyen đã bỏ ở đợt v0.2 vì trùng Tượng+Xe).
Đề xuất của Loc Jr. nếu chỉ chọn thêm 1–2: **Ngân Tướng 6⚡** (thay Kim) và **Alfil 5⚡**
(phân biệt rõ với Tượng tướng nhờ nhảy qua điểm).

## D. Hiển thị theo người chơi (chỉ online)
- Bảng thông tin thần thú: chỉ hiện thần thú **của mình**. Dải gợi ý biến hình: chỉ tính
  cho **phe của mình**. Offline giữ nguyên (màn hình chung cần cả hai; vs Máy gợi ý vốn
  theo người chơi).

## E. Hiệu ứng
### E1. Ping đếm ngược thần thú sắp hết hạn
Badge đếm ngược trên bảng thần thú **rung/pulse cường độ vừa** khi thần thú còn ≤ 2 lượt
(mạnh hơn ở lượt cuối). Tôn trọng reduced-motion. Cần chốt ngưỡng: ≤2 lượt (đề xuất) hay
chỉ lượt cuối.

### E2. Hiệu ứng biến mất của thần thú (dùng chung mọi thần thú)
Khi thần thú hết hạn hoặc bị tiêu diệt: hiệu ứng tan biến thống nhất (~0,6 giây: mờ dần +
thu nhỏ + ánh sáng hologram tan) tại ô cuối, thay vì biến mất đột ngột. Tôn trọng
reduced-motion.

### E3. Hiệu ứng + hình dạng khi biến hình
Hai phần:
1. **Hiệu ứng biến hình ngắn** ngay lúc biến (~0,5–0,8 giây: chớp sáng + vòng năng lượng)
   để đối thủ nhận ra có biến hình vừa xảy ra, kèm thông báo sẵn có.
2. **Hình dạng quân đích THẬT:** quân đã biến hình hiển thị đúng hình quân đích (biến
   thành Xe thì hiện hình Xe hologram) trong **suốt thời gian biến hình — kể cả khi kiệt
   sức** — hết kiệt sức mới trở lại hình thú gốc. Cần thiết kế bộ hình hologram cho từng
   hình biến hình (phong cách khớp hình thú hiện tại) → có vòng gửi duyệt thiết kế như
   các bộ quân trước. Đây là hạng mục tốn thời gian nhất của đợt.

## F. Chia đợt phát hành (đề xuất)
- **v0.5.0:** A1, A2, B1 (theo gói được chốt), B2, B3, C1, C2 (+C3/C4 nếu chốt), D, E1, E2.
  Sau khi cân bằng xong chạy selfplay kiểm tra như đợt v0.3.
- **v0.5.1:** E3 (chờ duyệt thiết kế hình các quân biến hình).

## G. Các điểm cần Nguyen chốt
1. A1: chỉ bẫy địch + cấm cả băng qua? (đề xuất: đúng cả hai)
2. B1: gói tăng sức mạnh Rồng — A / B / C / D / kết hợp?
3. C2: giá Tượng tướng — 8 / 9 / 10? (đề xuất 8)
4. C3: Sĩ — thêm 4⚡ không cung / bỏ qua? (đề xuất: thêm 4⚡)
5. C4: chọn thêm quân nào từ bảng nghiên cứu? (đề xuất: Ngân 6⚡ + Alfil 5⚡)
6. E1: ngưỡng ping — còn ≤2 lượt / chỉ lượt cuối? (đề xuất ≤2)
7. E3: duyệt cách làm 2 phần (hiệu ứng ngắn + hình quân đích thật, có vòng duyệt thiết kế)?

## H. QUYẾT ĐỊNH CỦA NGUYEN (2026-12-05)
1. A1: THEO ĐỀ XUẤT — chỉ bẫy địch, cấm đáp + cấm trượt qua, áp cho hình trượt vô hạn.
2. B1: Gói **A + B** — Rồng phun 8 hướng, đường thẳng dài 5 ô, VÀ 2 lần phun.
3. C2: Tượng tướng **8⚡** (theo đề xuất).
4. C3: Sĩ — THÊM, giá **5⚡** (ngang Tốt vua/Tốt tướng): đi/ăn 1 ô chéo mọi hướng (gồm
   chéo lùi — điểm hơn Tốt), chỉ trong **nửa bàn phe mình** như Tượng tướng.
5. C4: Ngân Tướng — BỎ (không nổi bật hơn Tốt/Vua). Hương Xa — THÊM, giá **11⚡**
   (Nguyen nâng từ đề xuất 6 vì là trượt vô hạn). Alfil — TẠM THÊM ở giá đề xuất 5⚡,
   CHƯA thiết kế hình (Nguyen chưa rõ cách đi, sẽ xem xét sau). Berolina/Camel: không thêm.
6. E1: DUYỆT — ping khi còn ≤2 lượt.
7. E3: DUYỆT cách làm 2 phần; Nguyen yêu cầu GỬI BẢN THIẾT KẾ các quân biến hình
   song song trong lúc triển khai để anh duyệt (trừ Alfil chưa thiết kế).
Phạm vi "nửa bàn phe mình" (Tượng tướng + Sĩ): 5 hàng nhà (Xanh 6–10, Đỏ 0–4), không gồm
hàng giữa 5 — cách hiểu của Loc Jr., Nguyen có thể sửa khi duyệt.
Chia đợt giữ nguyên: v0.5.0 = A1, A2, B1, B2, B3, C1, C2, C3, C4 (Hương + Alfil),
D, E1, E2. v0.5.1 = E3 (chờ duyệt thiết kế).
