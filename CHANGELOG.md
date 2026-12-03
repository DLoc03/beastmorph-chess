# CHANGELOG — Beastmorph

Ghi thay đổi theo phiên bản. Phiên bản hiện tại nằm ở file `VERSION`.

## 0.1.0-dev — Đang phát triển

### GĐ2: Năng lượng + biến hình (chế độ Beastmorph)

- Engine mở rộng theo GDD §4, mọi số đọc từ `config/rules.json`:
  - `GameState` thêm `energy` mỗi phe (tối đa 9), `exhausted` (id các quân đang kiệt
    sức) và `energyGainedThisTurn`; vẫn bất biến và serialize JSON được. Chế độ
    'classic' không tích năng lượng và không có nước biến hình.
  - Cộng ⚡: đi thường +1; ăn quân +ceil(cấp quân bị ăn/2); mất 1 quân thường được đền
    +1 ngay trong lượt đối thủ; trần +3 cho phần cộng trong lượt của người đang đi
    (khoản đền ở lượt đối thủ không tính vào trần lượt mình). Nước biến hình không
    cộng ⚡; dùng biến hình thì ⚡ về 0 dù còn dư.
  - Action mới `{ type: 'transform', from, to, form }` với 5 hình dạng ở 2 mốc ⚡6/⚡9:
    Mã cờ vua (nhảy L, không bị cản), Mã cờ tướng (bị cản chân mã bởi quân hoặc núi),
    Tượng (trượt chéo), Xe (trượt ngang/dọc), Pháo (đi như Xe; ăn phải nhảy qua đúng
    1 ngòi là quân bất kỳ). Ràng buộc §4.2: ăn bỏ qua cấp nhưng chỉ quân thường (bá chủ
    miễn nhiễm — kiểm tra theo loại quân, nối GĐ3), không vào hang nào kể cả hang địch,
    quân trượt/Mã không qua hay dừng trên sông/núi (sông đóng băng tính như đất),
    riêng Chuột biến hình được dừng trên nước. Sau nước biến hình quân trở lại hình cũ.
  - Kiệt sức: quân vừa biến hình bị loại khỏi mọi action ở lượt kế tiếp của chủ nó
    (vẫn bị ăn bình thường), hết lượt đó thì tự hết kiệt sức.
- UI/HUD (phong cách hologram UI_SPEC §5–§6, khối CSS mới — không sửa khối port):
  - Thanh ⚡ hai phe (Đỏ trên, Xanh dưới) ở góc dưới trái: 9 vạch, vạch mốc 6/9 viền
    vàng kim, số hiện tại; cập nhật sau mỗi nước; chế độ Cổ điển ẩn hẳn panel.
  - Hộp thoại Ván mới bật chọn "Beastmorph (năng lượng + biến hình)" (linh khí + bá chủ
    ghi chú đến ở GĐ3). Luồng biến hình: chọn quân → nút **Biến hình** → menu 5 hình
    (hình chưa đủ mốc bị mờ kèm "cần ⚡N") → ô đích vàng kim → quân trượt tới đích,
    chớp vàng kim quanh token + nhãn tên hình ("Mã", "Xe"…) hiện tạm; quân trở lại
    hình cũ ngay. Bấm lại nút Biến hình hoặc đổi lựa chọn quân để hủy.
  - Quân kiệt sức có huy hiệu "z" vàng kim ở góc token và linh thú mờ đi; chọn quân
    kiệt sức không hiện ô đi, nút Biến hình bị khóa kèm tooltip lý do.
  - Nhật ký ghi nước biến hình riêng, ví dụ "Xanh · Hổ biến hình Mã (4,7) → (5,5)"
    (ăn quân thì thêm "ăn <loài>"); Hoàn tác khôi phục cả ⚡ và kiệt sức.
  - Sửa nhỏ: nhật ký hết bị trùng số thứ tự (trước đây hiện "1. 1. …").
  - Thêm móc dev/test `?bmstate=<base64 JSON GameState>` + `game.loadState()` để dựng
    thế cờ kiểm chứng; không ảnh hưởng ván thường.
- Test: `tests/transform.test.ts` 28 test engine (từng hình dạng, từng ràng buộc,
  năng lượng + trần +3, kiệt sức, classic không transform, bất biến/serialize) và
  `tests/game-transform.test.ts` 4 test nối UI (mở ván Beastmorph, luồng biến hình
  trọn vẹn, hoàn tác, quân kiệt sức). Tổng 73/73 pass, build pass.

### GĐ1: Engine Cờ Thú cổ điển + chơi 2 người cùng máy

- Thêm `src/engine/` thuần TypeScript (không DOM, không ngẫu nhiên ngầm), mọi số liệu
  đọc từ `config/rules.json`:
  - `state.ts`: `GameState` immutable + serialize JSON được (quân, lượt, `frozen` theo
    nhánh sông, bộ đếm lượt mỗi phe, kết quả ván); `createInitialState(mode)` với
    mode 'classic' | 'beastmorph' (GĐ1 cả hai cùng chạy luật cổ điển).
  - `moves.ts`: đi 1 ô ngang/dọc; ăn quân cấp ≤ mình với cấp hiệu lực (đứng trên bẫy
    địch → 0); Chuột ăn Voi / Voi không ăn Chuột theo loài; Chuột bơi và luật ăn
    nước/bờ hai chiều; Sư tử/Hổ nhảy sông bị Chuột chặn; núi chặn; cấm vào hang mình.
  - `apply.ts`: `applyAction` kiểm tra hợp lệ (ném Error nếu sai) và trả state mới;
    `win.ts`: `getWinner` theo §8 — vào hang địch, hết quân, hết nước đi, và hết
    100 lượt mỗi bên thì so tổng cấp (hòa khi bằng nhau).
  - `legends.ts`: khung trống ghi rõ phạm vi GĐ3.
- Nối engine vào UI qua `src/ui/game.ts` và cơ chế hooks của `board.ts`
  (`setGameHooks`, `syncPieces`, `animateMove`):
  - Bấm quân của phe tới lượt → hiện ô đi được thật từ engine; bấm ô đích hoặc quân
    địch trên ô đích → quân trượt ~220ms; ăn quân có hiệu ứng tan hạt theo màu phe
    (tắt khi `prefers-reduced-motion`). Bấm quân không thuộc lượt chỉ mở drawer.
  - Chỉ báo lượt (chấm màu + "Lượt của Xanh/Đỏ"), nhật ký nước đi thu gọn được,
    nút Ván mới mở hộp thoại chọn chế độ (2 người cùng máy; Người vs Máy ghi GĐ4;
    Cổ điển bật mặc định, Beastmorph đầy đủ ghi GĐ2–GĐ3), Hoàn tác lùi 1 nước.
  - Kết thúc ván hiện băng rôn hologram đơn giản (thắng/hòa + lý do) kèm nút Ván mới;
    bản glitch đầy đủ để GĐ5.
  - Thanh điều khiển thêm nút Âm thanh (giữ trạng thái bật/tắt; âm thanh thuộc GĐ3).
  - Sông trên bàn đồng bộ theo `state.frozen` của engine: ván cổ điển cả hai nhánh
    là nước (bản tĩnh GĐ0 ngoài ván đấu vẫn giữ nhánh trái đóng băng như reference).
- Test: `tests/engine.test.ts` 25 test cho từng luật + thế cờ biên (nhảy sông bị chặn
  cả dọc/ngang, bẫy hai chiều, stalemate hết nước đi, giới hạn lượt, bất biến +
  serialize); `tests/game.test.ts` 4 test nối UI. Tổng 41/41 pass, build pass.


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

### Bổ sung sau duyệt GĐ0: Drawer thông tin quân

- Theo yêu cầu của chủ dự án: bấm vào một quân thì ngoài việc nâng quân + tô ô kề,
  còn mở **drawer thông tin trượt từ cạnh phải** (phong cách HUD UI_SPEC §5: viền mảnh
  theo màu phe, nền `rgba(4,14,22,.75)`, Chakra Petch; tôn trọng `prefers-reduced-motion`).
  Bấm lại quân đó, bấm ra ngoài bàn hoặc nút × thì đóng; đổi quân thì cập nhật nội dung.
- Quân thường: ảnh linh thú đúng phe, tên, cấp, phe; mục **Mô tả** loài thật;
  mục **Ăn được** dạng chip theo luật §3 (gồm luật đặc biệt Chuột ăn Voi, Voi không ăn
  Chuột, ghi chú bẫy và luật nước/nhảy sông khi liên quan); mục **Biến hình** với
  5 hình dạng + mốc ⚡ đọc từ rules.json và ghi chú ràng buộc §4.2.
- Bá chủ: ảnh, hệ, Uy lực, giá 🔮, lượt tồn tại, ăn tối đa (từ rules.json);
  mục **Kỹ năng đặc biệt** tóm tắt §6.5 và mục **Khắc chế** theo vòng hệ.
- File mới: `src/ui/drawer.ts` (component), `src/ui/pieceInfo.ts` (phần chữ mô tả);
  style `.drawer` thêm ở cuối `src/ui/board.css`; test mới `tests/drawer.test.ts`
  (tổng 12/12 test pass).
