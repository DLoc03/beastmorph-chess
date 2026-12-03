# CHANGELOG — Beastmorph

Ghi thay đổi theo phiên bản. Phiên bản hiện tại nằm ở file `VERSION`.

## 0.1.0-dev — Đang phát triển

### GĐ0: Khởi tạo + bàn cờ tĩnh

- Khởi tạo dự án Vite + TypeScript (strict) + Vitest trong thư mục bàn giao, giữ nguyên
  `docs/`, `config/`, `reference/`, `tools/` và assets ở `public/assets/`.
- Copy nguyên văn `spectral-piece.css` / `spectral-piece.js` sang `public/reference/`
  để app nạp qua đúng đường dẫn `reference/...` như bản tham chiếu.
- Port bàn cờ tĩnh từ `reference/index.html` sang `src/ui/`:
  - Lưới 9×11 theo `board.map` trong `config/rules.json`, màu theo nửa bàn
    (Đỏ trên, hàng 5 trung tính, Xanh dưới), địa hình + nhãn HANG/BẪY/TẾ ĐÀN/RỪNG/NÚI/SÔNG.
  - Sông có nước dập dềnh; hàm `setRiverFrozen(branch, frozen)` đổi texture
    nước ↔ băng theo từng nhánh (trạng thái đầu giống reference: trái băng, phải nước).
  - 16 quân khai cuộc theo `startPosition_CONFIRM`, dựng bằng `createPiece()`,
    mặt token chỉ ghi tên loài.
  - Bấm quân thì nâng lên + tô sáng ô kề (chưa có luật đi); rê chuột làm mờ (.peek);
    các nút Linh thú hiện/ẩn, Quét sáng, Phát sáng thú.
  - Chưa port module triệu hồi/âm thanh (thuộc GĐ3).
- Thêm các file gốc: `CLAUDE.md`, `README.md`, `TASK.md`, `VERSION`, `CHANGELOG.md`.
- Test Vitest: nạp rules.json, kích thước bản đồ, thế khai cuộc, render 99 ô / 16 quân,
  đổi trạng thái đóng băng sông.
