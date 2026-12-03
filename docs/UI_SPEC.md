# ANCIENT REALMS — Đặc tả giao diện (UI_SPEC) v0.1

> **Nguyên tắc số 1: giao diện phải giống bản đã duyệt `reference/index.html`.**
>
> Không thiết kế lại, không đổi màu, font, góc nghiêng, kích thước hay hiệu ứng.
>
> Cách làm đúng: **port nguyên văn** CSS, cấu trúc DOM và module hiệu ứng triệu hồi từ file tham chiếu sang dự án, rồi nối với engine. Phần nào tài liệu này chưa nói thì làm theo file tham chiếu.

Xem file tham chiếu: chạy `python3 -m http.server` ở thư mục gốc gói rồi mở `http://localhost:8000/reference/index.html`. Phải mở qua http vì cần tải âm thanh.

## 1. Bàn cờ hologram (bất biến, lấy từ reference)

- Font **Chakra Petch** (500/600/700).
- Nền trang: `radial-gradient(#0c1a26 → #060b11 → #020406)`.
- Phối cảnh:
  - `#persp`: `perspective:1500px`.
  - `#tilt.board-tilt`: `rotateX(34deg)`, `preserve-3d`.
  - `#board`: grid 9×11.
- Kích thước ô: `--cell: clamp(30px, min((100vh-230px)/9.2, (100vw-32px)/9.6), 64px)`.
- Màu (biến CSS):
  - Lưới phe Xanh `--h: 95,227,255` (cyan `#5fe3ff`).
  - Nửa phe Đỏ `.cell.red{--h:255,50,66}`, đỏ thật.
  - Hàng giữa `.cell.midrow{--h:196,210,228}`, trung tính.
  - Token phe mình `--me: 59,170,255`, phe địch `--op: 255,42,58`.
- Bàn trong suốt, chỉ có nét sáng. Viền có 4 góc sáng, độ dày bàn làm bằng `::before`/`::after` translateZ.
- Hiệu ứng nền: vệt quét `.scan` chạy dọc bàn.

## 2. Quân cờ

- **Token:** khối 3D gồm các vòng sáng xếp chồng.
  - `.tok` được nâng lên bằng `translateZ(--th)` với `--th = cell × 0.26`.
  - Thân gồm 10 lớp `.ly`, chân có `.foot` phát sáng.
  - Quân đang chọn (`.sel`) nâng cao thêm.
- **Mặt token chỉ hiện TÊN LOÀI** (Voi, Sư tử…). **Không hiện cấp.**
- **Linh thú** hologram đứng trên token:
  - Ảnh billboard `rotateX(-34deg)`, gốc ở đáy.
  - Phe Xanh dùng ảnh `back` (quay lưng, nhìn về phía địch). Phe Đỏ dùng ảnh `front`.
  - Kích thước `--s`: quân thường **1.45** ô, **Chuột 1.05** ô.
  - Hoạt ảnh lơ lửng dùng `spectral-piece.css` (file của chủ dự án, **không sửa**). Hàm `createPiece()` lấy từ `spectral-piece.js`.
- **Nút "Linh thú hiện/ẩn"** (`#board.glow`): bật thì linh thú hòa trộn `screen` kèm chùm chiếu, giữ đúng như reference.
- **Bá chủ:**
  - Token `.tok.legend` lớn hơn (90% ô) và có thêm vòng vàng kim.
  - Cỡ ảnh: Rồng 3.4, Phượng 2.4, T-Rex 2.3, Rùa 2.0, Thương long 2.2, Ma mút 2.2 (xem `LEG` trong reference).
  - Ảnh nằm ở `assets/legends/`.
- **Chống che khuất:**
  - Rê chuột vào một ô thì linh thú và địa hình đang che ô đó mờ xuống (`.peek`, opacity .15).
  - Ô có quân đứng thì địa hình mờ (`.cell.occ .ter{opacity:.14}`).

## 3. Địa hình

- Ảnh billboard nằm trong `assets/terrain/<loại>_<m|o|n>.png`:
  - `m` dùng cho nửa Xanh, `o` cho nửa Đỏ, `n` cho hàng giữa.
  - Các loại: `nui`, `rung`, `hang`, `te-dan`, `bay`.
- **Sông:**
  - Texture `song_*` với lớp nước dập dềnh (`.water` lên xuống `wbob`, các lớp `.wl` trôi `drift/drift2`).
  - Khi bị đóng băng thì đổi sang `song-bang_*`, thêm hiệu ứng `icesh` và lớp `.frost`.
  - Đóng/tan băng phải đổi **trực tiếp theo trạng thái engine** (`frozen.L/R`), không cố định như biến `FROZEN` trong reference.
- **Nhãn tên địa hình** ghi trên mặt bàn (HANG, BẪY, TẾ ĐÀN, RỪNG, NÚI). Sông có một nhãn rộng "SÔNG" hoặc "SÔNG BĂNG" ở giữa mỗi nhánh.
- Thêm mới (chưa có trong reference, giữ cùng phong cách hologram):
  - **Ô đang cháy** (lửa Rồng): phủ cam–đỏ nhấp nháy, nét viền sáng, hiện số lượt còn cháy.
  - **Ô nước dâng** (Thương long): dùng lại texture và hoạt ảnh nước.

## 4. Hiệu ứng triệu hồi (port nguyên module từ reference)

- Trình tự:
  - Tụ lực (vignette, rune, cột sáng `.sbeam`, vòng `.srise`, hạt dữ liệu) trong ~1100ms.
  - Rơi từ trên cao xuống.
  - Va chạm lúc **1360ms**: chớp sáng, rung mạnh, dư chấn, bàn lún, 3 vòng sóng, các ô nảy theo khoảng cách, sóng lưới `pulsewave`.
  - Quét hiện hình (scan-in) kèm nhiễu.
  - Băng rôn glitch "TRIỆU HỒI BÁ CHỦ / tên / hệ · uy lực".
- Vị trí hiệu ứng lấy từ ô engine trả về. Không dùng `ALTAR` cố định như trong reference.
- **Âm thanh:**
  - Dùng `assets/sounds/<slug>.mp3`.
  - Căn đỉnh tiếng gầm vào lúc va chạm theo bảng `ROAR` trong reference: `pk` là giây đỉnh tiếng, `g` là âm lượng.
  - Tải trước bằng Web Audio khi vào ván.
- Có nút bỏ qua hiệu ứng. Hỗ trợ `prefers-reduced-motion`.
- Màu hiệu ứng theo phe: Xanh cyan, Đỏ đỏ (như reference khi chọn phe).

## 5. HUD (mới, cùng phong cách hologram: khung viền cyan/đỏ mảnh, nền `rgba(4,14,22,.75)`, Chakra Petch)

- **Thanh mỗi phe** (Đỏ ở cạnh trên, Xanh ở cạnh dưới hoặc hai bên):
  - ⚡ **Năng lượng** 0–9, có vạch mốc ở 6 và 9.
  - 🔮 **Linh khí** 0–30.
- **Thanh bá chủ riêng** (bắt buộc tách khỏi thanh năng lượng): 6 ô, mỗi ô có ảnh thu nhỏ, tên, giá và hệ. Mỗi ô ở một trong các trạng thái:
  - Khả dụng (sáng).
  - Thiếu linh khí (mờ, hiện số còn thiếu).
  - Đã dùng (gạch).
  - Đang trên bàn (viền vàng, hiện lượt tồn tại còn lại và số lần ăn còn lại).
  - Bấm vào ô khả dụng thì các ô xuất hiện hợp lệ sáng lên để chọn.
- **Biến hình:**
  - Chọn quân rồi bấm nút "Biến hình", hiện menu các hình đủ năng lượng.
  - Ô đi được của nước biến hình tô **màu vàng kim**, khác màu ô đi thường.
  - Quân kiệt sức có biểu tượng mờ hoặc z.
- **Kỹ năng bá chủ:** chọn bá chủ thì hiện các nút kỹ năng kèm số lần còn dùng.
- **Hiến tế:** nút hiện khi chọn quân mình đang đứng trên tế đàn mình.
- **Đổi năng lượng → linh khí:** nút "⚡2 → 🔮1".
- **Thanh điều khiển dưới** (giữ kiểu `#ui` của reference): Ván mới, Hoàn tác, Âm thanh, Linh thú hiện/ẩn, Bỏ qua hiệu ứng.
- **Menu ván mới:**
  - Chế độ: Người vs Máy, hoặc 2 người cùng máy.
  - Mức máy: Dễ, Vừa, Khó.
  - Tùy chọn dev: Cổ điển.
- **Chỉ báo lượt:** "Lượt của bạn" hoặc "Máy đang nghĩ…". **Nhật ký nước đi** thu gọn được.
- Kết thúc ván: băng rôn kiểu glitch "CHIẾN THẮNG" hoặc "THẤT BẠI" kèm lý do, có nút "Ván mới".

## 6. Hoạt ảnh nước đi

- Quân trượt sang ô mới trong khoảng 220ms.
- Ăn quân: quân bị ăn tan thành hạt theo màu phe.
- Biến hình: chớp vàng kim quanh quân, nhãn hình dạng hiện tạm trên token.
- Kỹ năng:
  - Lửa: các ô bắt lửa lần lượt.
  - Băng: lan đóng băng từ mép sông.
  - Đẩy (T-Rex): giật mạnh.
  - Gầm (T-Rex): sóng tròn.
- Mọi hoạt ảnh đều có thể tắt khi `prefers-reduced-motion`.

## 7. Kiểm tra nghiệm thu giao diện

- Mở song song `reference/index.html` và bản build, cùng kích thước cửa sổ. Lưới, màu, góc nghiêng, cỡ quân, nhãn và hiệu ứng triệu hồi phải trùng khớp.
- Gửi kèm ảnh chụp so sánh ở 2 cỡ màn hình: 1366×768 và 1920×1080.
