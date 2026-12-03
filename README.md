# Cờ Thú Biến Hình — Beastmorph

Game cờ thú mở rộng của Nguyễn Đức Đại Lộc (DLoc03): bàn cờ 9×11, quân thú phong cách **hologram** (token tròn hiện số cấp + hình thú phát sáng trong suốt dựng đứng phía trên), cộng thêm các cơ chế mới so với cờ thú gốc:

- **Triệu hồi thần thú** tại Tế Đàn (bộ 6 thần thú huyền thoại).
- **Tích thanh năng lượng** để tuỳ chọn **biến hình** quân cờ thành quân của các bộ cờ khác.

Tên game chốt ngày 2026-12-03. Repo này là nơi bàn giao toàn bộ tài sản thiết kế hình ảnh của game.

## Cấu trúc repo

| Đường dẫn | Nội dung |
|---|---|
| `docs/CLAUDE_DESIGN_SPEC.md` | Spec thiết kế chuẩn mẫu (quy tắc cứng, bảng màu hex, kích thước, quy ước file, checklist nghiệm thu) — **đọc file này trước khi làm tiếp** |
| `docs/ASSET_PROMPT_TEMPLATE.md` | Mẫu prompt sinh ảnh hologram cho quân/địa hình mới |
| `assets/animals/` | Quân thú + thần thú: bản final trong suốt `<slug>_<front\|back>_<m\|o>.png` (m = cyan phe mình, o = đỏ phe địch), bản raw đã chốt `<slug>_<front\|back>_raw.png`, bản kiểm tra `kiem_tra_*.png` |
| `assets/terrain/` | Địa hình hologram (trung tính, không chia phe): bản final, bản raw đã chốt, bản kiểm tra |
| `demo-full-board.html` | Demo bàn cờ đầy đủ 16 quân hai phe (mở trực tiếp bằng trình duyệt) |
| `demo-spectral-tiger.html` | Demo bàn cờ bản triệu hồi Rồng với quân Hổ mẫu |
| `spectral-piece.css` / `spectral-piece.js` | Code mẫu dựng quân: `createPiece('ho','m'/'o')` |

## Quy tắc thiết kế đã chốt (tóm tắt — chi tiết trong spec)

- Phong cách **HOLOGRAM wireframe**: nét viền cyan `#5fe3ff` dày đậm phát sáng, thân rỗng trong suốt, scan lines ngang mờ; phe địch dùng cùng hình đổi màu đỏ (lật ngang khi lên bàn).
- Pipeline tách nền chuẩn Hổ: giữ rgb đã giãn MaxFilter(5), **alpha = 0.8 × m^1.5** (m = max kênh ảnh premultiplied đã giãn) — không dùng công thức bão hoà cũ, thân quân phải nhìn xuyên được.
- Mọi bản gửi duyệt luôn kèm bản ghép nền xám `#bfc5cc` + nền tối + caro + cỡ nhỏ.
- Cấp quân: Voi 8, Sư tử 7, Hổ 6, Báo 5, Chó 4, Sói 3, Mèo 2, Chuột 1.
- Mọi thiết kế phải **trọn vẹn trong khung**, không cắt cánh/ngà/đuôi.

## Trạng thái bàn giao (2026-12-03)

**Đã duyệt xong:**
- 8 loài thú thường × 4 file = 32 file final (Hổ, Voi, Sư tử, Báo, Chó, Sói, Mèo, Chuột).
- Địa hình: Rừng, Núi, Suối (mặt nước dập dềnh), Bẫy (bẫy kẹp chân thú), Hang (mỏm đất có hang), Tế Đàn.
- Thần thú: Rồng (rồng phương Tây đang bay, PA1), T-rex (gầm há miệng, PA2), Rùa Cổ Đại (mai góc cạnh như giáp khắc, PA1) — đủ bộ 4 file + bản kiểm tra 4 ô.

**Đã chốt, chủ dự án tự xử lý bản raw (không build bộ 4 ô):**
- Phượng Hoàng: bản bay PA2 (finals từ bản này đã build, chưa duyệt chính thức).
- Thương Long: PA2 (vân vảy sườn, đuôi vây lưỡi liềm) + 1 bức bổ sung góc đối thủ — file `thuong-long_goc-doi-thu_raw.png`.

**Đang chờ chủ dự án chốt:**
- Ma Mút Băng: chọn PA1 (ngà vòng cung, sát thực tế) hay PA2 (ngà xoắn ốc) — raw cả hai phương án nằm trong `assets/animals/` (`ma-mut-bang-pa1_*`, `ma-mut-bang-pa2_*`). Yêu cầu: sát thực tế, phân biệt rõ với Voi (tai nhỏ, lông dài, ngà cong lớn).
- Sông đóng băng (`assets/terrain/song-bang.png`, 2 ô ngang × 3 ô dọc, thẳng đứng, PA2 có phối cảnh hình thang): đã tách nền xong, chờ duyệt.

**Không đưa lên repo:** các phương án raw không được chọn và file metadata sinh ảnh (khoảng 240 MB) — vẫn lưu tại máy làm việc, cần thì bổ sung sau.
