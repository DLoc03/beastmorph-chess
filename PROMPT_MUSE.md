# Prompt giao việc cho Muse AI — ANCIENT REALMS v0.1

Cách dùng: gửi **PROMPT GỐC** kèm file zip. Muse làm xong mỗi giai đoạn sẽ dừng lại báo cáo. Anh nghiệm thu đạt rồi mới gửi prompt giai đoạn tiếp theo.

Trước khi gửi, thay `<TAI_KHOAN_GITHUB>` bằng tài khoản GitHub sẽ chứa repo.

---

## PROMPT GỐC (gửi 1 lần, kèm file zip)

```
Bạn là lập trình viên chính của dự án game cờ chiến thuật ANCIENT REALMS (tên tạm). Đây là Cờ Thú mở rộng với năng lượng/biến hình, linh khí/triệu hồi 6 bá chủ và bàn cờ hologram 3D nghiêng.

TÀI LIỆU ĐÍNH KÈM (file zip ancient-realms-handoff):
- docs/GDD.md: luật chơi. Mục ghi [CHỐT] là luật đã duyệt, cấm thay đổi. Mục ghi [MẶC ĐỊNH] thì làm đúng như mô tả.
- docs/UI_SPEC.md: đặc tả giao diện.
- docs/ASSETS.md: danh mục và quy tắc đặt tên ảnh, âm thanh.
- config/rules.json: mọi con số cân bằng. Engine phải đọc từ file này, không code cứng số.
- reference/index.html + spectral-piece.css + spectral-piece.js: BẢN GIAO DIỆN ĐÃ DUYỆT. Đây là chuẩn hình ảnh tuyệt đối.
- assets/: 32 ảnh thú, 24 ảnh bá chủ, 21 ảnh địa hình, 6 âm thanh. Dùng nguyên file.

RÀNG BUỘC CỨNG:
1. Giao diện phải giống reference/index.html: màu, font Chakra Petch, góc nghiêng 34°, quân khối vòng sáng, mặt quân chỉ ghi TÊN LOÀI (không ghi cấp), linh thú hologram, địa hình, nước dập dềnh, sông băng, hiệu ứng triệu hồi và âm thanh. Hãy PORT NGUYÊN VĂN CSS, DOM và module hiệu ứng từ file tham chiếu. Không thiết kế lại, không "cải tiến" phong cách. Phần HUD mới phải cùng phong cách hologram.
2. Không sửa spectral-piece.css và spectral-piece.js (file spec của chủ dự án). Không sửa, nén hay đổi màu ảnh trong assets/.
3. Không tự đổi luật [CHỐT]. Chỗ nào tài liệu mâu thuẫn hoặc thiếu thì GHI VÀO BÁO CÁO để hỏi, không tự quyết.
4. Phạm vi v0.1: chơi trên trình duyệt, Người vs Máy (Dễ/Vừa/Khó) và 2 người cùng máy. KHÔNG làm chơi online, không backend, không đăng nhập.
5. Làm theo giai đoạn. Xong mỗi giai đoạn thì DỪNG, báo cáo và chờ duyệt. Không tự làm sang giai đoạn sau.
6. Mọi báo cáo, giải thích, comment trong code và commit message đều viết bằng TIẾNG VIỆT.

CÔNG NGHỆ:
- Vite + TypeScript (strict), DOM thuần (không React/Vue) để port reference dễ và đúng.
- Vitest cho unit test.
- Engine luật ở src/engine/: thuần TS, không DOM, state immutable, serialize JSON được (sau này đưa lên server).
- Bot ở src/bot/: alpha-beta, chạy trong Web Worker.
- Assets đặt ở public/assets/, giữ nguyên tên file.
- Repo GitHub public: <TAI_KHOAN_GITHUB>/ancient-realms. Deploy GitHub Pages bằng GitHub Actions.

FILE BẮT BUỘC Ở GỐC REPO:
- CLAUDE.md: hướng dẫn cho AI agent, gồm tóm tắt dự án, cấu trúc thư mục, ràng buộc cứng ở trên, lệnh chạy/test. Đọc file này đầu mỗi phiên làm việc.
- README.md: giới thiệu, ảnh chụp, cách chạy local (npm install, npm run dev), cách test, link GitHub Pages.
- CHANGELOG.md: ghi theo phiên bản.
- VERSION: một dòng, ví dụ 0.1.0-dev.
- TASK.md: danh sách việc theo giai đoạn, đánh dấu tiến độ.
- Copy docs/ và config/rules.json vào repo.

CÁC GIAI ĐOẠN:
- GĐ0: Khởi tạo repo + bàn cờ tĩnh giống reference.
- GĐ1: Engine Cờ Thú cổ điển + test + chơi 2 người cùng máy.
- GĐ2: Năng lượng + biến hình + HUD.
- GĐ3: Linh khí + 6 bá chủ + khắc chế + hiệu ứng triệu hồi/âm thanh.
- GĐ4: Bot Người vs Máy 3 mức.
- GĐ5: Hoàn thiện, deploy GitHub Pages, phát hành v0.1.0.

MẪU BÁO CÁO CUỐI MỖI GIAI ĐOẠN:
1. Đã làm gì (ngắn gọn).
2. Cách tôi kiểm tra: lệnh chạy, thao tác bấm.
3. Kết quả test (số test pass/fail).
4. Ảnh chụp màn hình, nếu là phần giao diện.
5. Điểm chưa rõ cần hỏi / sai lệch so với tài liệu.
6. Commit/push: link commit trên GitHub.

BẮT ĐẦU: đọc hết tài liệu, sau đó chỉ làm GĐ0 dưới đây.

GĐ0 — KHỞI TẠO + BÀN CỜ TĨNH
- Tạo repo, cấu trúc thư mục, các file bắt buộc, Vite + TS + Vitest, copy assets vào public/assets.
- Port bàn cờ từ reference: lưới 9x11 theo board.map trong rules.json, màu theo nửa bàn, địa hình + nhãn, sông có nước dập dềnh (để sẵn hàm bật/tắt đóng băng từng nhánh), quân xếp theo startPosition_CONFIRM, nút Linh thú hiện/ẩn, rê chuột làm mờ thứ che khuất, bấm quân thì nâng lên (chưa cần luật đi).
- Mở song song reference/index.html và bản của bạn ở 1366x768 và 1920x1080, chụp ảnh so sánh.
- Push lên GitHub, rồi dừng và báo cáo.
```

---

## GĐ1 — gửi sau khi duyệt GĐ0

```
GĐ0 đã duyệt. Làm GĐ1 — ENGINE CỜ THÚ CỔ ĐIỂN.

- Viết src/engine theo GDD mục 2, 3, 7, 8 và mục 10 (kiến trúc). Hàm chính: legalActions(state), applyAction(state, action), getWinner(state). State immutable, serialize JSON được.
- Luật: đi 1 ô ngang dọc, ăn quân cấp ≤ mình, Chuột ăn Voi / Voi không ăn Chuột, Chuột bơi, quy tắc ăn giữa nước và bờ, Sư tử/Hổ nhảy sông (bị Chuột chặn), núi chặn, bẫy, hang, thắng thua.
- Viết test Vitest cho từng luật trên, kèm các thế cờ biên (mép bàn, nhảy sông có Chuột ở giữa, quân địch trên bẫy mình…).
- Nối vào UI: bấm quân thì hiện ô đi được (.cell.move như reference), bấm ô thì quân trượt sang, ăn quân có hiệu ứng tan hạt. Chế độ 2 người cùng máy, chỉ báo lượt, nhật ký nước đi, Ván mới, Hoàn tác.
- Thêm tùy chọn chế độ "Cổ điển" (chỉ có luật này).
- Push, rồi dừng và báo cáo theo mẫu.
```

## GĐ2 — Năng lượng + biến hình

```
GĐ1 đã duyệt. Làm GĐ2 — NĂNG LƯỢNG + BIẾN HÌNH (GDD mục 4).

- Engine:
  - Thanh năng lượng tối đa 9; dùng thì về 0.
  - Nguồn năng lượng: đi +1, ăn +ceil(cấp/2), mất quân +1. Trần +3 mỗi lượt của mình.
  - 5 hình dạng ở mốc 6 và 9. Bỏ qua cấp, không ăn được bá chủ, không vào hang địch, quân trượt không qua/dừng trên sông và núi, chân mã cờ tướng, ngòi pháo, kiệt sức 1 lượt.
- Đọc mọi con số từ rules.json.
- Test đầy đủ cho từng hình dạng và từng ràng buộc.
- UI/HUD theo UI_SPEC mục 5:
  - Thanh ⚡ cho 2 phe, có vạch mốc 6 và 9.
  - Nút Biến hình kèm menu hình dạng; ô đi biến hình màu vàng kim.
  - Biểu tượng quân kiệt sức.
  - Hiệu ứng chớp vàng khi biến hình.
- Push, rồi dừng và báo cáo.
```

## GĐ3 — Linh khí + bá chủ

```
GĐ2 đã duyệt. Làm GĐ3 — LINH KHÍ + 6 BÁ CHỦ (GDD mục 5, 6, 7).

- Engine:
  - Linh khí tối đa 30, trừ đúng giá.
  - Nguồn linh khí: ăn quân cấp ≥ 5 +3, hiến tế trên tế đàn mình (+ cấp quân), phản ứng +3 khi đối thủ triệu hồi, đổi 2⚡ → 1🔮, thụ động theo rules.json.
  - Triệu hồi: mỗi người mỗi loài 1 lần, mỗi phe tối đa 1 bá chủ trên bàn.
  - Bá chủ miễn nhiễm hoàn toàn với quân thường.
  - Tồn tại, ăn tối đa, mỗi lần ăn −1 lượt tồn tại, không vào hang, bị trói khi vào bẫy địch.
  - Vòng khắc chế Lửa → Băng → Nước → Đất → Lửa; ngoài vòng thì so Uy lực, bằng nhau thì cả hai cùng biến mất.
  - Kỹ năng từng con theo GDD 6.5.
- Test: bắt buộc có các test trong GDD mục 10, cộng thêm mỗi kỹ năng ít nhất 1 test.
- UI:
  - Thanh 🔮 và THANH BÁ CHỦ RIÊNG (6 ô, các trạng thái theo UI_SPEC 5).
  - Chọn ô xuất hiện; nút kỹ năng, hiến tế, đổi năng lượng.
  - Token bá chủ lớn kèm cỡ ảnh theo bảng LEG.
  - Ô cháy; sông đóng băng/tan theo state; nước dâng.
- HIỆU ỨNG TRIỆU HỒI + ÂM THANH: port nguyên module summon() từ reference (tụ lực, rơi, va chạm 1360ms, rung, sóng lưới, scan-in, băng rôn, bỏ qua, quay chậm nếu muốn giữ cho dev). Âm thanh căn đỉnh theo bảng ROAR. Vị trí lấy từ ô engine trả về.
- Push, rồi dừng và báo cáo.
```

## GĐ4 — Bot

```
GĐ3 đã duyệt. Làm GĐ4 — NGƯỜI VS MÁY (GDD mục 9).

- src/bot: alpha-beta có sắp xếp nước, giới hạn thời gian maxThinkMs, chạy trong Web Worker. Độ sâu và độ ngẫu nhiên lấy theo bot.levels trong rules.json.
- Bot phải dùng được mọi loại hành động: đi, biến hình, triệu hồi, hiến tế, đổi năng lượng, kỹ năng bá chủ. Bot phải biết gọi bá chủ khắc chế bá chủ đối thủ đang có trên bàn.
- Hàm lượng giá: tổng cấp, khoảng cách tới hang địch, an toàn hang mình, năng lượng, linh khí, bá chủ đang có, các loài còn được gọi.
- Menu Ván mới: chọn Người vs Máy (Dễ/Vừa/Khó) hoặc 2 người cùng máy. Hiện "Máy đang nghĩ…". Hoàn tác lùi 1 cặp nước.
- Kiểm tra: cho bot Khó đấu bot Dễ 50 ván (script npm run selfplay), báo tỉ lệ thắng, số lượt trung bình, tần suất biến hình và triệu hồi từng loài. Số liệu này dùng để cân bằng sau.
- Push, rồi dừng và báo cáo.
```

## GĐ5 — Phát hành

```
GĐ4 đã duyệt. Làm GĐ5 — HOÀN THIỆN + PHÁT HÀNH v0.1.0.

- Băng rôn thắng/thua, nút ván mới, nút âm thanh, hỗ trợ prefers-reduced-motion.
- Kiểm tra hiệu năng: giữ 60fps trên laptop phổ thông; ảnh tải trước.
- GitHub Actions: chạy test + build mỗi lần push; deploy GitHub Pages (cấu hình base của Vite đúng tên repo).
- Cập nhật README (ảnh chụp, luật tóm tắt, link chơi thử), CHANGELOG, VERSION = 0.1.0. Tạo tag v0.1.0; nếu không tạo tag được thì báo để tôi tạo tay.
- Báo cáo kèm link GitHub Pages để tôi chơi thử.
```
