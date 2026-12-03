# Danh mục assets

Tất cả là PNG nền trong suốt, đã chuẩn hóa nét và độ sáng theo mẫu Hổ. **Không** chỉnh màu, resize hay nén lại các file này. Trong repo, đặt chúng ở `public/assets/` và giữ nguyên tên.

## animals/ (32 file)
Quy tắc tên: `<slug>_<front|back>_<m|o>.png`

- `m` là phe Xanh, dùng ảnh `back`.
- `o` là phe Đỏ, dùng ảnh `front`.
- File `back_o` và `front_m` vẫn được giữ để dự phòng, ví dụ khi sau này cần xoay bàn.

Danh sách slug: `voi`, `su-tu`, `ho`, `bao`, `cho`, `soi`, `meo`, `chuot`.

## legends/ (24 file)
Quy tắc tên: `<slug>_<front|back>_<m|o>.png`. Quy tắc chọn ảnh giống `animals/`.

Danh sách slug: `rong`, `phuong-hoang`, `t-rex`, `rua-co-dai`, `thuong-long`, `ma-mut-bang`.

> **Hướng nhìn:** `spectral-piece.css` lật ngang ảnh phe Đỏ bằng `.fig.o img { scaleX(-1) }`. Quy tắc này áp dụng cho cả thú thường lẫn bá chủ, vì token bá chủ trong reference cũng dùng class `fig o`. Hướng hiển thị trong reference là hướng đã duyệt, kể cả Thương long phe Đỏ. Giữ nguyên cơ chế này, **không lật thêm trong code hay trong file ảnh.**

## terrain/ (21 file)
Quy tắc tên: `<loại>_<m|o|n>.png`

- `m` dùng cho nửa Xanh, `o` cho nửa Đỏ, `n` cho hàng giữa.
- Các loại: `nui`, `rung`, `hang`, `te-dan`, `bay`, `song` (texture nước), `song-bang` (texture băng).

## sounds/ (6 file)
Quy tắc tên: `<slug bá chủ>.mp3`.

Bảng căn thời gian (giây đến đỉnh tiếng `pk`, hệ số âm lượng `g`):

| slug | pk | g |
|---|---|---|
| rong | 1.71 | 1.3 |
| phuong-hoang | 0.07 | 1.0 |
| t-rex | 2.56 | 0.85 |
| rua-co-dai | 1.65 | 0.9 |
| thuong-long | 1.49 | 3.0 |
| ma-mut-bang | 1.24 | 0.7 |

Tiếng bắt đầu sau `max(0, 1360 − pk·1000)` ms tính từ lúc bấm triệu hồi, để đỉnh tiếng trùng khoảnh khắc va chạm.

## Thêm asset mới
Dùng `tools/unify_assets.py` (Python, Pillow, numpy). Script có các chế độ `sheet`, `dark`, `rgba` và `terrain`, và tô màu theo dải m (cyan), o (đỏ thật 255,42,58) và n (trung tính). Nhờ vậy ảnh mới có nét và độ sáng đồng bộ với bộ hiện tại.
