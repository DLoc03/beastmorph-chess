# Bộ giao việc ANCIENT REALMS cho Muse AI

## Trong gói có gì

| Thư mục / file | Nội dung |
|---|---|
| `PROMPT_MUSE.md` | Prompt gốc (gửi 1 lần) và prompt cho từng giai đoạn GĐ1→GĐ5 |
| `docs/GDD.md` | Luật chơi đầy đủ. Luật anh đã duyệt ghi [CHỐT], chi tiết còn để ngỏ ghi [MẶC ĐỊNH] |
| `docs/UI_SPEC.md` | Đặc tả giao diện, bắt buộc port nguyên văn từ bản đã duyệt |
| `docs/ASSETS.md` | Quy tắc đặt tên ảnh, bảng căn âm thanh |
| `config/rules.json` | Toàn bộ con số cân bằng. Sau này cân bằng chỉ cần sửa file này |
| `reference/` | Bản bàn cờ hologram đã duyệt, gồm hiệu ứng triệu hồi và âm thanh. Đây là chuẩn hình ảnh |
| `assets/` | 32 ảnh thú, 24 ảnh bá chủ, 21 ảnh địa hình, 6 âm thanh |
| `tools/unify_assets.py` | Script chuẩn hóa nét và màu khi có ảnh mới |

## Xem bản tham chiếu trên máy

1. Giải nén zip.
2. Mở terminal tại thư mục `ancient-realms-handoff`.
3. Chạy `python3 -m http.server 8000`.
4. Mở trình duyệt vào `http://localhost:8000/reference/index.html`.

Phải chạy qua http như trên thì âm thanh mới tải được. Mở file trực tiếp bằng cách bấm đúp thì không có âm thanh.

## Giao cho Muse

1. Mở `PROMPT_MUSE.md`, thay `<TAI_KHOAN_GITHUB>` bằng tài khoản GitHub sẽ chứa repo.
2. Gửi **PROMPT GỐC** kèm file zip. Muse chỉ làm GĐ0, sau đó dừng lại báo cáo.
3. Nghiệm thu GĐ0: mở bản của Muse song song với `reference/index.html`. Hai bản phải giống nhau.
4. Đạt thì gửi prompt GĐ1, và tiếp tục lần lượt đến GĐ5.

## Các điểm [MẶC ĐỊNH] anh nên chốt trước khi giao

Muse sẽ làm theo giá trị mặc định bên dưới. Muốn đổi thì sửa `config/rules.json` (các khóa có đuôi `_CONFIRM`), hoặc báo mình sửa.

1. **Nguồn linh khí thay suối:** suối đã bỏ khỏi bàn. Mặc định mỗi lượt được +1 linh khí.
2. **Thế khai cuộc:** dùng bố cục Cờ Thú chuẩn đặt vào giữa bàn 9×11. Voi và Chuột khởi đầu trong ô rừng.
3. **Tượng (mốc 6):** mặc định là Tượng cờ vua, đi chéo không giới hạn. Phương án khác là Tượng cờ tướng (đi chéo 2 ô), yếu hơn.
4. **Kỹ năng chi tiết 6 bá chủ** (GDD §6.5): vùng lửa Rồng, cách T-Rex lao/đẩy, chỗ xuất hiện của Rùa và Thương long, băng tan thì quân trên băng bị loại…
5. **Đấu bá chủ:** bên tấn công có Uy lực thấp hơn thì tự biến mất. Hạ bá chủ không tính vào "ăn tối đa".
6. **Giới hạn ván:** 100 lượt mỗi bên. Hết lượt thì tính tổng cấp quân còn lại.
7. **Rừng ẩn quân:** tắt ở v0.1, để dành cho bản online.
