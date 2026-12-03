# TASK — Lộ trình phát triển Beastmorph v0.1

Theo kế hoạch trong `PROMPT_MUSE.md`. Mỗi giai đoạn làm xong phải **dừng, báo cáo và chờ
chủ dự án duyệt** rồi mới sang giai đoạn tiếp theo.

## GĐ0: Khởi tạo + bàn cờ tĩnh — ✅ HOÀN THÀNH

- [x] Khởi tạo Vite + TypeScript (strict) + Vitest, cấu trúc thư mục, các file bắt buộc
      (`CLAUDE.md`, `README.md`, `CHANGELOG.md`, `VERSION`, `TASK.md`).
- [x] Copy assets vào `public/assets/` (đã có sẵn trong gói bàn giao, giữ nguyên tên file).
- [x] Copy nguyên văn `spectral-piece.css` / `spectral-piece.js` vào `public/reference/`.
- [x] Port bàn cờ từ reference: lưới 9×11 theo `board.map` trong rules.json, màu theo nửa
      bàn, địa hình + nhãn, sông nước dập dềnh, hàm `setRiverFrozen()` bật/tắt đóng băng
      từng nhánh, quân xếp theo `startPosition_CONFIRM`.
- [x] Nút Linh thú hiện/ẩn, Quét sáng, Phát sáng thú; rê chuột làm mờ (.peek);
      bấm quân thì nâng lên + tô sáng ô kề (chưa có luật đi).
- [x] Test Vitest cho rules.json + render bàn; `npm run build` và `npm test` đều pass.
- [x] Chụp ảnh so sánh reference ↔ bản port ở 1366×768 và 1920×1080.
- [x] **Bổ sung theo yêu cầu chủ dự án sau duyệt GĐ0:** drawer thông tin quân trượt từ
      cạnh phải khi bấm vào một quân — quân thường có ảnh linh thú, cấp, mô tả loài,
      danh sách ăn được (kèm luật đặc biệt Chuột/Voi, bẫy, nước) và 5 hình dạng biến hình;
      bá chủ có chỉ số, kỹ năng đặc biệt (§6.5) và vòng khắc chế. Số liệu đọc từ
      rules.json, phần chữ ở `src/ui/pieceInfo.ts`; test riêng ở `tests/drawer.test.ts`.
- [ ] Push lên GitHub (agent cha phụ trách).

## GĐ1: Engine Cờ Thú cổ điển + chơi 2 người cùng máy — ✅ HOÀN THÀNH

- [x] Viết `src/engine/` theo GDD §2, 3, 7, 8, 10: `state.ts`, `rules.ts`, `moves.ts`,
      `apply.ts`, `win.ts` (+ `legends.ts` khung trống cho GĐ3, `index.ts`).
      API: `createInitialState()`, `legalActions(state)`, `applyAction(state, action)`,
      `getWinner(state)`; state immutable, serialize JSON được; action union hiện có
      `{ type: 'move', from, to }`, sẵn sàng thêm transform/summon/sacrifice/skill.
- [x] Luật: đi 1 ô ngang/dọc, ăn quân cấp ≤ mình (bẫy địch → cấp 0), Chuột ăn Voi /
      Voi không ăn Chuột, Chuột bơi + quy tắc ăn nước/bờ hai chiều, Sư tử/Hổ nhảy sông
      (bị Chuột chặn, cả dọc và ngang), núi chặn, cấm vào hang mình, vào hang địch thắng;
      thắng/thua đủ §8 (vào hang, hết quân, hết nước đi, hết 100 lượt mỗi bên tính điểm).
      State có sẵn `frozen` theo nhánh sông (mặc định không đóng băng) để GĐ3 nối Ma mút.
- [x] Chế độ "Cổ điển": engine nhận mode 'classic' | 'beastmorph'; ở GĐ1 cả hai cùng
      chạy luật cổ điển (năng lượng/biến hình/bá chủ thêm ở GĐ2–GĐ3). Hộp thoại Ván mới
      bật sẵn Cổ điển + 2 người cùng máy; mục Người vs Máy (GĐ4) và Beastmorph đầy đủ
      (GĐ2–GĐ3) hiển thị mờ.
- [x] Test Vitest: 25 test engine (`tests/engine.test.ts`) cho từng luật + thế cờ biên,
      4 test nối UI (`tests/game.test.ts`); tổng 41/41 pass (gồm 12 test GĐ0/drawer).
- [x] Nối UI (`src/ui/game.ts` + hooks trong board.ts): bấm quân phe tới lượt hiện ô đi
      được từ engine (.cell.move), bấm ô đích thì quân trượt ~220ms, ăn quân có hiệu ứng
      tan hạt theo màu phe; chỉ báo lượt, nhật ký nước đi thu gọn được, Ván mới (hộp thoại
      chọn chế độ), Hoàn tác lùi 1 nước; băng rôn kết thúc ván + lý do thắng; drawer giữ
      nguyên (bấm quân không thuộc lượt chỉ mở drawer). Sông trên bàn đồng bộ từ
      state.frozen (cổ điển = cả hai nhánh là nước).
- [ ] Push lên GitHub (agent cha phụ trách).

## GĐ2: Năng lượng + biến hình — ⬜ Chưa làm

- Engine năng lượng (tối đa 9, dùng thì về 0, trần +3/lượt) và 5 hình dạng biến hình
  ở mốc 6/9 theo GDD §4, mọi số đọc từ rules.json; test đầy đủ từng hình dạng + ràng buộc.
- UI/HUD theo UI_SPEC §5: thanh ⚡ 2 phe có vạch mốc 6/9, nút Biến hình + menu hình dạng,
  ô đi biến hình màu vàng kim, biểu tượng kiệt sức, hiệu ứng chớp vàng khi biến hình.

## GĐ3: Linh khí + 6 bá chủ + hiệu ứng triệu hồi/âm thanh — ⬜ Chưa làm

- Engine linh khí (tối đa 30) + triệu hồi + khắc chế + kỹ năng 6 bá chủ theo GDD §5, 6, 7;
  test bắt buộc theo GDD §10.
- UI: thanh 🔮 và thanh bá chủ riêng (6 ô, đủ trạng thái), chọn ô xuất hiện, nút kỹ năng /
  hiến tế / đổi năng lượng, token bá chủ lớn, ô cháy, sông đóng băng/tan theo state.
- Port nguyên module hiệu ứng triệu hồi + âm thanh từ reference (va chạm 1360ms,
  căn đỉnh tiếng gầm theo bảng ROAR), vị trí lấy từ ô engine trả về.

## GĐ4: Bot Người vs Máy 3 mức — ⬜ Chưa làm

- `src/bot/`: alpha-beta có sắp xếp nước, giới hạn `maxThinkMs`, chạy trong Web Worker;
  độ sâu/ngẫu nhiên theo `bot.levels` trong rules.json.
- Bot dùng được mọi loại hành động (đi, biến hình, triệu hồi, hiến tế, đổi năng lượng,
  kỹ năng) và biết gọi bá chủ khắc chế.
- Menu Ván mới (Người vs Máy Dễ/Vừa/Khó, 2 người cùng máy), "Máy đang nghĩ…",
  hoàn tác lùi 1 cặp nước.
- Script `npm run selfplay`: bot Khó đấu bot Dễ 50 ván, báo cáo tỉ lệ thắng để cân bằng.

## GĐ5: Hoàn thiện + phát hành v0.1.0 — ⬜ Chưa làm

- Băng rôn thắng/thua, nút ván mới, nút âm thanh, `prefers-reduced-motion`,
  kiểm tra hiệu năng 60fps, tải trước ảnh.
- GitHub Actions: test + build mỗi push, deploy GitHub Pages (cấu hình base đúng tên repo).
- Cập nhật README (ảnh chụp, luật tóm tắt, link chơi thử), CHANGELOG, `VERSION = 0.1.0`,
  tạo tag `v0.1.0` (nếu không tạo được thì báo chủ dự án tạo tay).
