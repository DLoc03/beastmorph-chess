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

## GĐ2: Năng lượng + biến hình — ✅ HOÀN THÀNH

- [x] Engine năng lượng + biến hình theo GDD §4 (mọi số đọc từ rules.json):
  - State thêm `energy` mỗi phe (0–9), `exhausted` (danh sách id quân kiệt sức) và
    `energyGainedThisTurn` (phục vụ trần +3); vẫn immutable + serialize JSON; chừa chỗ
    thêm linh khí ở GĐ3 (field riêng + action union mở rộng).
  - Nguồn ⚡: đi thường +1; ăn quân +ceil(cấp quân bị ăn/2); mất 1 quân thường +1 ngay
    trong lượt đối thủ; trần +3 cho phần cộng trong lượt của người đang đi (khoản đền
    +1 ở lượt đối thủ không tính vào trần lượt mình); nước biến hình không cộng ⚡
    (`transformMoveGivesEnergy=false`); dùng biến hình → ⚡ về 0.
  - Action `{ type: 'transform', from, to, form }`; `legalActions` chỉ sinh ở mode
    'beastmorph' khi ⚡ đủ mốc; mode 'classic' không tích ⚡ và không có transform.
  - 5 hình dạng: Mã cờ vua (nhảy L không bị cản), Mã cờ tướng (bị cản chân mã — quân
    hoặc núi), Tượng (trượt chéo), Xe (trượt ngang/dọc), Pháo (đi như Xe, ăn qua đúng
    1 ngòi). Ràng buộc §4.2: bỏ qua cấp khi ăn quân thường, không ăn bá chủ (kiểm tra
    theo `kind` sẵn cho GĐ3), không vào hang nào (kể cả hang địch), không qua/dừng trên
    sông/núi (sông đóng băng = đất), ngoại lệ Chuột đáp/dừng trên nước.
  - Kiệt sức: quân vừa biến hình không đi được ở lượt kế tiếp của chủ nó (cả đi thường
    lẫn biến hình), vẫn bị ăn bình thường; hết lượt đó thì hết kiệt sức.
- [x] Test Vitest: `tests/transform.test.ts` 28 test (từng hình dạng + từng ràng buộc,
  năng lượng/trần/kiệt sức, classic không có transform, bất biến + serialize) và
  `tests/game-transform.test.ts` 4 test nối UI. Tổng 73/73 pass, build pass.
- [x] UI/HUD (khối mới trong `board.css`, không đụng khối port nguyên văn):
  - Thanh ⚡ 2 phe ở góc dưới trái, 9 vạch với mốc vàng kim ở 6/9 + số hiện tại;
    ẩn hẳn ở chế độ Cổ điển; cập nhật theo state sau mỗi nước.
  - Hộp thoại Ván mới: mục "Beastmorph (năng lượng + biến hình)" chọn được (ghi chú
    linh khí + bá chủ ở GĐ3); Cổ điển vẫn mặc định.
  - Luồng biến hình: chọn quân → nút Biến hình sáng khi ⚡ ≥ 6 → menu 5 hình (hình
    chưa đủ mốc mờ + ghi "cần ⚡N") → ô đích tô vàng kim → quân trượt tới đích kèm
    chớp vàng kim + nhãn tên hình hiện tạm trên token; bấm lại nút/menu đóng để hủy.
  - Quân kiệt sức: huy hiệu "z" vàng kim ở góc token + linh thú mờ đi; chọn quân
    kiệt sức không hiện ô đi, nút Biến hình khóa kèm ghi chú lý do ở tooltip.
  - Nhật ký ghi nước biến hình riêng ("… biến hình Mã (c,r) → (c,r)", có ăn thì thêm
    "ăn <loài>"); Hoàn tác khôi phục đúng ⚡ + kiệt sức từ history state.
  - Sửa nhỏ phát hiện khi kiểm chứng: nhật ký bị trùng số thứ tự (số của `<ol>` + số
    trong nội dung) — bỏ đánh số mặc định của danh sách.
  - Công cụ dev/test: nạp state qua `?bmstate=<base64 JSON>` hoặc `game.loadState()`
    để dựng thế cờ chụp ảnh; ván thường không bị ảnh hưởng.
- [ ] Push lên GitHub (agent cha phụ trách).

## GĐ3: Linh khí + 6 bá chủ + hiệu ứng triệu hồi/âm thanh — ✅ HOÀN THÀNH

- [x] Engine linh khí + bá chủ theo GDD §5, §6, §7 (mọi số từ `config/rules.json`):
  - State thêm `spirit` (trần 30), `summonedSpecies`, `lostPieces`, `burning`,
    `floods`, `frozenBy`, `frozenTurns`, `rooted`, `pendingRebirths`; quân có
    `kind: 'legend'` + `lifetimeLeft/capturesUsed/skillsUsed/summonedPly`.
  - Nguồn 🔮: ăn quân thường cấp ≥ 5 (+3, mọi hình thức ăn), hiến tế trên tế đàn
    mình (+cấp quân, tốn 1 lượt), phản ứng đối thủ triệu hồi (+3), đổi 2⚡ → 1🔮
    (action `convert` miễn phí, không vào `legalActions`), thụ động +1 đầu lượt.
  - Bá chủ: miễn nhiễm với quân thường (kể cả biến hình), ăn quân thường bất kể cấp,
    tồn tại trừ cuối lượt chủ + khi ăn, maxCaptures, trói ở bẫy địch, đấu khắc chế
    §6.4 (khắc → thắng; bị khắc → không hợp lệ; so Uy lực; bằng → cùng biến mất;
    yếu hơn tấn công → tự biến mất), triệu hồi 1 lần/loài/người, tối đa 1 bá chủ/phe.
  - Kỹ năng đủ 6 loài §6.5 (phun lửa + ô cháy −2 cấp/cấm vào, hồi sinh + tái sinh,
    lao đẩy/ăn + gầm, hào quang Rùa, đớp + dâng nước, đóng băng sông/quân + tan băng
    loại quân không bơi, Thương long chết khi nhánh bị đóng băng…).
  - Thứ tự lượt §7 cài ở `transition()` trong apply.ts: hết hạn (lửa/trói/đóng băng/
    kiệt sức/tái sinh) ở ranh giới lượt, trừ tồn tại cuối lượt (lượt triệu hồi không trừ).
- [x] Test Vitest: `tests/spirit.test.ts` (11) + `tests/legends.test.ts` (38) +
  `tests/game-legends.test.ts` (6) — tổng 128/128 PASS, `npm run build` PASS.
- [x] UI: thanh 🔮 2 phe cạnh thanh ⚡; THANH BÁ CHỦ riêng 6 ô (khả dụng / thiếu 🔮
  hiện số thiếu / đã dùng / đang trên bàn viền vàng + ⏳ tồn tại + ăn còn); chọn ô
  xuất hiện sáng vàng trên bàn; thanh kỹ năng theo bá chủ đang chọn (kèm chọn đích:
  lao/đớp/dâng nước/đóng băng quân/hồi sinh 2 bước); nút Hiến tế; nút ⚡2 → 🔮1;
  ô cháy (phủ cam–đỏ + số lượt), ô nước dâng (texture nước), sông đóng băng theo
  state; huy hiệu ❄ (đóng băng) / ⛓ (trói) trên token.
- [x] Hiệu ứng triệu hồi: port nguyên module `summon()` của reference vào
  `src/ui/summonfx.ts` (tụ lực ~1100ms, rơi, va chạm 1360ms, rung, pulsewave,
  scan-in, băng rôn glitch, Bỏ qua, Quay chậm) — vị trí từ ô engine, màu theo phe;
  âm thanh: 6 file gầm tải trước bằng Web Audio, căn đỉnh theo bảng ROAR, giữ tiếng
  charge/impact/glitch tổng hợp của reference; nút Âm thanh điều khiển chung.
- [x] Nhật ký: triệu hồi / hiến tế / đổi / kỹ năng / đấu bá chủ; hoàn tác khôi phục
  trọn state (kể cả nhật ký).
- [ ] Push lên GitHub (agent cha phụ trách).

## GĐ4: Bot Người vs Máy 3 mức — ✅ HOÀN THÀNH

- [x] `src/bot/`: negamax + cắt tỉa alpha-beta có sắp xếp nước (nước thắng/ăn quân/
      triệu hồi khắc chế duyệt trước), đào sâu lặp (iterative deepening) dưới giới hạn
      `bot.maxThinkMs` = 1500ms (hết giờ dùng kết quả độ sâu hoàn thành gần nhất);
      độ sâu/ngẫu nhiên theo `bot.levels` trong rules.json (Dễ sâu 1/ngẫu nhiên 0.35,
      Vừa sâu 2/0.1, Khó sâu 3/0). Hàm lượng giá theo GDD §9: chất liệu, áp sát hang
      địch, an toàn hang mình, ⚡, 🔮, bá chủ trên bàn (Uy lực/tồn tại/lượt ăn còn),
      điểm khắc chế giữa hai bá chủ, quyền chọn triệu hồi còn lại; thắng/thua = ±1.000.000.
- [x] Bot dùng được mọi loại hành động (move, transform, summon, sacrifice, skill);
      'convert' (2⚡ → 1🔮) xét ở nút gốc: chỉ xét các mức đổi mở khóa thêm loài
      triệu hồi, trả về kế hoạch { converts, action } cho UI áp dụng lần lượt.
      Bot biết gọi bá chủ KHẮC CHẾ bá chủ địch (điểm lượng giá + điểm "đáp trả ngay"
      ở nút gốc chống hiệu ứng hoãn triệu hồi) — có test hành vi chứng minh.
- [x] Bot chạy trong Web Worker (giao thức { state, level, requestId } →
      { plan, requestId }); hủy kết quả lỗi thời theo requestId/thế hệ khi ván mới/
      hoàn tác; fallback tính trên luồng chính nếu Worker không khả dụng.
- [x] Menu Ván mới: "Người vs Máy" + mức Dễ/Vừa/Khó (người cầm Xanh đi trước, máy
      cầm Đỏ), giữ nguyên "2 người cùng máy"; tới lượt máy khóa thao tác, hiện
      "Máy đang nghĩ…", nước máy đi qua cùng đường animation/hiệu ứng (kể cả triệu
      hồi), đổi ⚡ của máy áp dụng thầm lặng + ghi nhật ký; hoàn tác lùi 1 CẶP nước
      ở chế độ vs Máy (2 người vẫn lùi 1 nước).
- [x] Test bot (tests/bot.test.ts, 12 test) + test UI vs Máy (tests/game-bot.test.ts,
      3 test): nước hợp lệ khai cuộc/giữa ván, thắng ngay, ăn quân miễn phí, biến
      hình ăn Voi, gọi khắc chế, đổi ⚡ rồi gọi khắc chế, giới hạn thời gian.
      Toàn bộ 143/143 test PASS, build PASS.
- [x] Script `npm run selfplay` (vite-node): bot Khó (Đỏ) đấu bot Dễ (Xanh) 50 ván
      Beastmorph, nghĩ 150ms/nước, RNG có seed, chạy 352,9s. Kết quả: Khó thắng
      50/50 (100%), Dễ 0, hòa 0; trung bình 65,5 ply/ván (≈32,8 lượt/phe); biến
      hình 352 nước (7,04/ván); triệu hồi tổng 248 lần (≈4,96/ván): Thương long
      82, Ma mút băng 62, Rùa cổ đại 54, Phượng hoàng 40, T-Rex 7, Rồng 3.

## GĐ5: Hoàn thiện + phát hành v0.1.0 — ✅ HOÀN THÀNH

- [x] Băng rôn thắng/thua glitch như băng rôn triệu hồi (keyframes `glit` +
      scanline + `bnpop`), màu theo phe thắng qua `data-winner`; lý do kết thúc
      từ `WinnerInfo.reason` của engine (engine đã trả sẵn lý do từ GĐ1, không
      đổi API); nút Ván mới trên banner giữ nguyên, không chặn mở ván mới.
- [x] Âm thanh: nút Âm thanh điều khiển toàn bộ âm thanh (gầm + tổng hợp qua
      cổng `soundOn` của summonfx); lưu `localStorage` (`beastmorph.sound`),
      khôi phục khi mở lại trang.
- [x] `prefers-reduced-motion`: triệu hồi đặt quân ngay (summonfx), banner
      thắng tĩnh, ô đi hết nhấp nháy, animation trang trí tắt theo media query.
- [x] Sửa lỗi che token hàng cuối ở 1366×768: bố cục chảy theo luồng dọc
      (`#stage` luồng thường, `#ui` nối tiếp dưới bàn, trang cuộn tự nhiên);
      kiểm chứng Playwright cả 1366×768 (bấm được quân r=10, hit-test trúng
      token) và 1920×1080 (vừa khít, không cuộn); diện mạo bàn giữ nguyên.
- [x] Branding phát hành: header "BEASTMORPH / Cờ Thú Biến Hình" trong
      index.html (không đụng reference/, spectral-piece).
- [x] Vite `base` = `/beastmorph-chess/` cho build production + preview
      (dev/test giữ `/`); kiểm chứng thật dưới base qua `vite preview`: ảnh
      quân hiện, âm thanh tải 200, chunk Worker bot tải 200 + máy đáp nước
      thật, không request lỗi. Build PASS ở cả hai base.
- [x] GitHub Actions: `.github/workflows/ci.yml` (push + PR: Node 20, npm ci,
      test, build) và `.github/workflows/deploy.yml` (push main: test + build +
      configure-pages + upload-pages-artifact `dist` + deploy-pages, quyền
      pages/id-token tối thiểu). YAML đã validate cú pháp.
- [x] Hồ sơ phát hành: `VERSION` = `0.1.0` (+ package.json/package-lock.json),
      CHANGELOG mục [0.1.0] tổng kết GĐ0–GĐ5, README hoàn chỉnh kèm link chơi
      + 3 ảnh `docs/images/` chụp lại với branding mới.
- [x] Test: thêm `tests/game-release.test.ts` (4 test banner/âm thanh); tổng
      147/147 PASS (143 cũ giữ nguyên), `npm run build` PASS.
- [x] Bật GitHub Pages (Source: GitHub Actions) + tạo tag `v0.1.0` — XONG 2026-12-03: cả 5 lượt Actions đều success (CI ×3, Deploy ×2), trang live tại https://dloc03.github.io/beastmorph-chess/, Release v0.1.0 đã xuất bản (tag trỏ đúng head main d2fbec8).

**Toàn bộ 6 giai đoạn GĐ0–GĐ5 đã hoàn thành — Beastmorph v0.1.0 sẵn sàng phát hành.**

## v0.2 — Đợt 1 (ENGINE): thiết kế lại theo chốt chơi thử 2026-12-04 — ✅ HOÀN THÀNH (2026-12-04)

- [x] A1: khóa hồi quy bug thần thú ăn quân ở lượt tồn tại cuối (quân bị ăn ở
      yên trong `lostPieces` — test cho T-Rex ăn đơn, T-Rex ăn chuỗi, Rồng).
- [x] A2: rào cản môi trường nước/đất cho biến hình (cả hai chiều, cả đường
      trượt); ngoại lệ duy nhất: Pháo bay qua sông.
- [x] Biến hình: bỏ Mã cờ tướng; thêm Tốt ⚡4, Kim Tướng ⚡5, Đam ⚡5 (nhảy ăn);
      cập nhật `config/rules.json` + engine + test.
- [x] Bỏ địa hình núi: bản đồ không còn `N`, engine dọn sạch luật núi.
- [x] Thần thú thiết kế lại: bỏ Uy lực/khắc chế/đấu/maxCaptures/trừ tồn tại
      khi ăn; tồn tại mới 8/6/6/5/5/5; Rồng phun lửa diệt 8 ô; Phượng hồi
      sinh kèm triệu hồi + bảo hộ; Thương Long vùng diệt + dâng nước; Ma Mút
      đóng băng diệt quân + aura băng; Rùa đẩy lùi dây chuyền; T-Rex ăn chuỗi.
- [x] Bot: lượng giá theo giá 🔮 + tồn tại; bỏ khắc chế; tổng quát hoá điểm
      cộng triệu hồi ở nút gốc; chạy lại selfplay 50 ván (số liệu trong báo cáo đợt 1).
- [x] Test engine/bot PASS toàn bộ; 3 test UI v0.1 fail vì luật mới (drawer
      Uy lực, thanh bá chủ "ăn còn", Phun lửa ô cháy) — chuyển đợt 2.
- [x] CHANGELOG thêm mục [0.2.0] — Chưa phát hành (đợt 1).
- [x] Đợt 2 (UI) — XONG 2026-12-04: màn hình mở đầu + Cẩm nang (Lucide),
      Montserrat, thanh thần thú ngang (bỏ "ăn còn"), toast lý do, thông báo
      + huy hiệu biến hình, sửa vùng chết + kéo–thả, âm thanh tùy chỉnh
      assets/audio, mobile đầy đủ (bottom sheet), luồng Phượng hồi sinh /
      Thương Long / T-Rex ăn chuỗi; sửa 3 test UI — 178/178 PASS, build PASS;
      VERSION/package → 0.2.0, CHANGELOG [0.2.0] hoàn thiện, README cập nhật.
- [x] Push GitHub + phát hành v0.2.0 — XONG 2026-12-04: commit 1d54714, CI #6 + Deploy #4 success, trang live đã kiểm chứng (màn mở đầu + bố cục mới), Release https://github.com/DLoc03/beastmorph-chess/releases/tag/v0.2.0 (tag trỏ đúng 1d54714).

## v0.2.1 — Bản vá theo phản hồi chơi thử sau v0.2.0 — ✅ HOÀN THÀNH (2026-12-04)

- [x] 1. Bảo hộ Phượng: gắn với chính con Phượng hồi sinh (`guardedById`) —
      còn bảo hộ chừng nào Phượng còn trên bàn; test viết lại theo luật mới.
- [x] 2. Điều tra "Voi ăn Ma Mút": test tổng lực thường × thần thú × nhiều
      thế cờ (gồm bẫy địch) + test tầng UI — engine/UI đều không có lỗ hổng.
- [x] 3. Lửa Rồng 2 chế độ (Vây quanh / Đường thẳng 4 ô, dùng chung 1 lần):
      engine (mode + dir trong SkillAction) + UI chọn chế độ + nhật ký ghi
      chế độ + cẩm nang/drawer/rules.json cập nhật.
- [x] 4. Huy hiệu/nhãn biến hình chỉ hiện thoáng qua ~1,2s cùng thông báo;
      bỏ huy hiệu bền trên token + bỏ dòng "Đang mang hình…" ở drawer.
- [x] 5. Dải gợi ý biến hình (quân → các hình đủ ⚡), bấm để chọn quân + mở
      menu; cột trái desktop / dưới thanh thần thú ở mobile; Cổ điển ẩn.
- [x] 6. Desktop ≥1024px: cột trái ~300px (tác vụ + gợi ý + nhật ký cuộn
      trong cột) | bàn giữa | drawer phải; mobile giữ bố cục v0.2.
- [x] 7. Mobile: sửa bàn bị cắt — công thức `--cell` ≤820px chừa hao phóng
      đại phối cảnh của mép dưới bàn; kiểm chứng Playwright 390×844 +
      360×740 (bàn trọn 4 góc, không cuộn ngang).
- [x] 8. Desktop: ⚡/🔮 + thanh thần thú cùng một hàng dưới thanh trên, ô
      thần thú thu nhỏ (30px); mobile giữ nguyên.
- [x] VERSION/package/lock/rules.json → 0.2.1; CHANGELOG [0.2.1]; README
      cập nhật 2 điểm luật (bảo hộ Phượng, lửa Rồng 2 chế độ).
- [x] Push GitHub + phát hành v0.2.1 — XONG 2026-12-04: commit e1effed, CI #9 + Deploy #6 success, trang live đã kiểm chứng (hàng HUD chung + cột trái), Release https://github.com/DLoc03/beastmorph-chess/releases/tag/v0.2.1 (tag trỏ đúng e1effed).

## v0.2.2 — Sửa thao tác chạm mobile (drawer che bàn) — XONG LOCAL 2026-12-04, CHỜ DUYỆT PUSH

- [x] Mobile ≤820px: tap quân không còn tự mở drawer ở mọi đường (chọn
      quân mình / quân không thuộc lượt / xem tĩnh) — nhận diện bằng
      matchMedia('(max-width: 820px)') thống nhất với CSS.
- [x] Nhấn giữ ~450ms trên quân bất kỳ → mở drawer; hủy khi nhả sớm /
      di chuyển >10px; click theo sau bị nuốt 1 lần; hủy ứng viên kéo.
- [x] Nút "Thông tin" (icon info) trong thanh tác vụ: hiện ở mobile khi
      đang chọn quân → mở drawer của quân đang chọn; đóng xong chơi tiếp.
- [x] Thẻ thần thú: tap giữ nguyên (triệu hồi/toast); thêm nhấn giữ ở
      mobile trên thẻ khả dụng/thiếu 🔮 để xem thông tin, click sau bị nuốt.
- [x] Desktop giữ nguyên hành vi (tap vẫn mở drawer); chặn context menu
      mobile khi nhấn giữ; cập nhật dòng hướng dẫn ở màn hình mở đầu.
- [x] Test +8 (tests/v022-mobile.test.ts) → 208/208 PASS, build PASS;
      ảnh kiểm chứng v022-mobile-tap / v022-mobile-info / v022-desktop.
- [x] VERSION/package/lock/rules.json → 0.2.2; CHANGELOG [0.2.2].
- [x] Push GitHub + phát hành v0.2.2 — XONG 2026-12-04: commit bad74df, CI #13 + Deploy #9 success, trang live đã kiểm chứng (dòng hướng dẫn nhấn giữ/nút Thông tin đã hiện), Release https://github.com/DLoc03/beastmorph-chess/releases/tag/v0.2.2. Nhạc nền background.mp3 do chủ dự án gửi, tải lên qua web UI ở commit c0dba29 (đúng thư mục audio/), đã kiểm chứng phát được trên trang live (2:43).

## v0.3.0 — Bản cân bằng theo phản hồi chơi thử (Rùa tuyệt đối, pass khi bí nước, Tốt vua + giá mới, lửa kéo dài, tracker thần thú, dải gợi ý rút gọn) — XONG LOCAL 2026-12-04, CHỜ DUYỆT PUSH

- [x] A. Rùa: đẩy khi triệu hồi CHỈ đẩy quân địch (đồng minh đứng yên +
      chặn chuỗi); hào quang BẢO VỆ TUYỆT ĐỐI cho mọi đồng minh (thường +
      thần thú, trừ chính Rùa) — chặn mọi nguồn tiêu diệt + miễn nhiễm
      aura băng Ma Mút; bảo hộ Phượng thống nhất cùng chuẩn tuyệt đối.
- [x] B. Bí nước → TỰ ĐỘNG PASS (chạy đủ xử lý cuối lượt, log + toast);
      gỡ luật thua "no-moves"; đếm pass liên tiếp trong state, 6 pass
      liên tiếp → hòa 'pass-draw'; bot cũng pass khi bí.
- [x] C. Hình mới TỐT VUA ⚡5 (thẳng vào ô trống, ăn chéo trước; không
      2 ô / bắt qua đường / phong cấp). Bảng giá mới: tot-vua 5 · tot 5 ·
      kim 6 · dam 6 · ma-vua 8 · tuong 12 · xe 12 · phao 12; trần ⚡
      9 → 12 để hình ⚡12 tới được; bot đọc giá từ rules.json.
- [x] D. Lửa Rồng để lại Ô CHÁY 2 ply trên ô đất: bước vào (mọi cách) bị
      thiêu ngay trừ bảo vệ tuyệt đối; Thương Long dâng nước dập lửa;
      UI cảnh báo ô đích cháy + bấm 2 lần mới vào; bot không tự vào ô cháy.
- [x] E. Hiệu ứng: quầng sáng ô hào quang Rùa theo phe + vòng sáng dưới
      token quân được bảo vệ; khiên Phượng to/rõ hơn; ô cháy có lửa +
      biểu tượng, lửa yếu khi còn 1 ply.
- [x] F. Panel THẦN THÚ TRÊN BÀN: cả 2 phe, màu theo phe, badge ⏳ đếm
      ngược cập nhật mỗi nước; desktop cột trái, mobile hàng cuộn ngang
      dưới thanh thần thú; ẩn khi chưa có thần thú; bấm mục = chọn quân.
- [x] G. Dải gợi ý biến hình VIẾT LẠI: chỉ liệt kê TÊN HÌNH dùng được
      ngay (giá ≤ ⚡ hiện tại + có quân biến được), xếp theo giá tăng dần;
      bấm hình → chọn quân đầu tiên biến được + mở menu; trống → "Chưa đủ
      ⚡ để biến hình"; Cổ điển → ẩn.
- [x] Test 235/235 PASS (27 test mới tests/v030.test.ts; một số test cũ
      viết lại có ghi lý do khi luật đổi); build PASS; selfplay 40 ván.
- [x] VERSION/package/lock/rules.json → 0.3.0; CHANGELOG [0.3.0]; README
      cập nhật luật mới; ảnh v030-turtle-aura / v030-burning /
      v030-legend-tracker / v030-mobile.
- [x] Push GitHub + phát hành v0.3.0 — XONG 2026-12-04: commit 68900bc, CI #16 + Deploy #11 success, trang live đã kiểm chứng (trần ⚡12 + đủ 8 giá trong cẩm nang), Release https://github.com/DLoc03/beastmorph-chess/releases/tag/v0.3.0. Chủ dự án chơi thử kiểm tra cân bằng trước khi bắt đầu bản online 2 người.

## v0.4.0 — Chơi online 2 người (phòng bằng mã, server-authoritative trên Cloudflare) — XONG 2026-12-05

- [x] Thiết kế đã duyệt: phòng mã 6 ký tự (bỏ ký tự dễ nhầm), chủ phòng =
      Xanh, khách = Đỏ; không tài khoản (tên hiển thị lưu localStorage);
      KHÔNG spectator / ghép trận công cộng / chat / đồng hồ giờ ở v0.4.0.
- [x] RoomCore thuần TS (`src/online/room-core.ts`): chạy CHÍNH engine
      (import dùng chung); kiểm tra đúng ghế/đúng lượt + action thuộc
      legalActions, nhóm đặc biệt ngoài legalActions (convert, pass,
      summon Phượng kèm hồi sinh) mã hoá lại đúng hành vi UI offline;
      server tự xâu chuỗi pass khi bí nước; resign/claim_timeout ghi
      result RIÊNG cạnh GameState; rematch 2 bên → reset giữ nguyên màu;
      token riêng từng ghế cho reconnect. 19 test mới
      (tests/online-room.test.ts) — tổng 254/254 PASS, typecheck sạch
      (cả tsconfig chính lẫn worker/), build PASS.
- [x] Worker `beastmorph-online` + Durable Object mỗi phòng
      (`worker/worker.ts`, adapter mỏng: DO storage + WebSocket
      hibernation, serializeAttachment theo ghế): POST /rooms →
      {code, token, color green}; WS /ws?room&token&name. Deploy
      production qua Cloudflare API (scripts/deploy-worker.py — metadata
      durable_objects + migrations new_sqlite_classes), URL
      https://beastmorph-online.2k3xsleep.workers.dev; wrangler chỉ để
      dev local (worker/wrangler.toml).
- [x] Client (src/online/client.ts + tích hợp src/ui/game.ts): màn mở
      đầu thêm thẻ "Chơi online" — Tạo phòng (mã lớn + sao chép link
      ?room=CODE + trạng thái chờ) / Vào phòng (mã + tên, link ?room=
      điền sẵn); trong ván: chỉ điều khiển phe của mình, thanh phòng có
      chấm hiện diện đối thủ + trạng thái kết nối + tự reconnect backoff,
      nút Đầu hàng / Nhận thắng (đối thủ mất kết nối >60s) / Đánh lại /
      Rời phòng; trình diễn (animation/nhật ký/âm thanh/banner) dùng lại
      đường do* của offline từ snapshot + lastAction của máy chủ.
- [x] E2E 2 client độc lập (scripts/e2e-online.ts): PASS trên wrangler
      dev local VÀ trên Worker production — tạo phòng → vào phòng →
      nước hợp lệ → nước lậu + sai lượt bị từ chối → resign → rematch →
      ván mới đi được.
- [x] VERSION/package → 0.4.0; CHANGELOG [0.4.0]; README thêm mục online.
      (rules.json giữ nguyên theo kỷ luật không sửa file này — trường
      "version" trong đó vẫn ghi 0.3.0, engine/UI không đọc trường này.)
- [x] Push GitHub — XONG 2026-12-05: commit 1da7d66, CI #25 + Deploy
      #19 success, trang live đã kiểm chứng (màn hình mở đầu có thẻ
      "Chơi online"), Worker production đã chạy E2E PASS.
- [x] Phát hành Release v0.4.0 trên GitHub — XONG 2026-12-05: tạo qua
      web UI (connector MCP không có tool tạo release), tag trỏ đúng
      7ac661e: https://github.com/DLoc03/beastmorph-chess/releases/tag/v0.4.0
- [x] Đồng bộ trường "version" trong config/rules.json 0.3.0 → 0.4.0
      theo ý chủ dự án — commit 2ff8108, 254/254 test vẫn PASS.

## v0.4.1 — Vá lỗi hiện diện online + khép kiểm chứng claim_timeout — 2026-12-05

- [x] BUG (phát hiện khi chạy kiểm chứng claim_timeout LIVE): người chơi
      đóng tab/rớt mạng thì đối thủ KHÔNG nhận được cập nhật mất kết nối —
      chấm hiện diện không tắt, nút Nhận thắng không bao giờ hiện. Nguyên
      nhân ở worker/worker.ts: trong handler webSocketClose, socket ĐANG
      đóng vẫn còn nằm trong ctx.getWebSockets(side) (readyState CLOSING)
      nên phép đếm "ghế còn socket nào không" không bao giờ về 0. Đã sửa:
      loại chính socket đang đóng + mọi socket không còn OPEN khỏi phép
      đếm. Tái hiện và kiểm chứng bằng probe 2 client trước/sau khi sửa.
- [x] E2E claim_timeout LIVE (scripts/e2e-claim-timeout-live.ts, chờ thật
      65s): PASS cả local lẫn production — còn kết nối → từ chối; chưa đủ
      60s → từ chối; quá 60s → result winner=phe còn lại, reason=timeout,
      state.winner vẫn null. E2E online tổng chạy lại trên production sau
      khi deploy bản vá: PASS toàn bộ.
- [x] scripts/deploy-worker.py: tự thử lại KHÔNG kèm migration khi class
      DO đã tồn tại (API trả lỗi 10074 ở mọi lần deploy sau lần đầu).
- [x] VERSION/package/lock/rules.json → 0.4.1; CHANGELOG [0.4.1].

## v0.4.2 — Vá lỗi góc nhìn bàn cờ cho ghế Đỏ online — 2026-12-05

- [x] BUG (chủ dự án báo, nghiêm trọng): ghế Đỏ online nhìn bàn từ phía
      Xanh — quân mình ở phía xa, đi quân rất khó. Quy tắc: bàn cờ luôn
      ở phía góc nhìn của người chơi (bài học từ Cờ Vua vs Cờ Tướng).
- [x] Sửa: src/ui/board.ts thêm phía góc nhìn (displayToReal +
      BoardView.setViewSide) — ghế Đỏ đảo thứ tự hiển thị 180° (hàng +
      cột), ô luôn mang tọa độ thật nên bấm/kéo–thả/biến hình/triệu
      hồi/đặt Phượng/highlight đúng ở cả hai góc nhìn; game.ts đặt góc
      nhìn theo ghế khi vào phòng, rời phòng trả về mặc định; offline
      không đổi. Hình thú hoán đổi back/front + phía lật gương theo
      người xem; animateMove + hover peek lật hướng; viền lưới chuyển
      cạnh cho khung khép kín. GIỮ NGUYÊN mọi màu sắc.
- [x] Kiểm chứng: 262/262 test PASS (thêm tests/board-view.test.ts, 8
      test); trình duyệt thật 2 client online (build local + Worker
      production): ảnh hai ghế ở cùng thế khai cuộc (v042-seat-green /
      v042-seat-red trong ~/workspace/beastmorph-screenshots/), Đỏ đi
      bấm + kéo–thả đúng ô, đồng bộ sang máy Xanh.
- [x] VERSION/package/lock/rules.json → 0.4.2; CHANGELOG [0.4.2].

## v0.5.0 — Đợt cân bằng + mở rộng biến hình (PLAN-v050 mục H) + vá cẩm nang — 2026-12-05

- [x] A1: hình trượt vô hạn (Xe, Tượng vua, Hương Xa, Pháo pha đi thường)
      không đáp/trượt qua BẪY ĐỊCH; đường ăn Pháo không đổi; test đáp +
      băng qua cả hai phe.
- [x] A2: nhãn nhánh Ma Mút + hướng phun Rồng theo góc nhìn người bấm
      (viewSide) — ghế Đỏ không còn ngược trái/phải; hành động vẫn tuyệt
      đối; test cả hai ghế. (Thương Long không có chọn nhánh/hướng tay.)
- [x] B1: Rồng phun đường thẳng 8 hướng, dài 5 ô, 2 lần dùng.
- [x] B2: Mã 8 → 10⚡.
- [x] B3: bỏ Kim khỏi roster/UI/cẩm nang/gợi ý; giữ luật Kim legacy trong
      engine (transformMovesForPiece + applyTransform qua
      LEGACY_TRANSFORM_TIERS) cho ván đang dở.
- [x] C1 Vua ⚡7; C2 Tượng tướng ⚡8 (chặn điểm + nửa bàn mình); C3 Sĩ ⚡5
      (nửa bàn mình); C4a Hương Xa ⚡11 (trượt về trước, chịu A1); C4b
      Alfil ⚡5 tạm thêm (nhảy 2 ô chéo, không thiết kế hình riêng).
- [x] D: online — panel thần thú chỉ hiện của người xem; dải gợi ý biến
      hình chỉ tính cho phe người xem. Offline giữ nguyên.
- [x] E1: badge đếm ngược thần thú pulse khi ≤2 lượt (crit ở lượt cuối),
      tôn trọng reduced-motion.
- [x] E2: hiệu ứng tan biến thần thú dùng chung (~0,6s) khi hết hạn/bị
      diệt, cả hai chế độ, tôn trọng reduced-motion.
- [x] BỔ SUNG (Nguyen yêu cầu trong đợt): vá cẩm nang không cuộn dọc
      được — nguyên nhân .book-body thiếu flex:1 + min-height:0 khiến
      pane không bị giới hạn chiều cao; nay cuộn mượt tới cuối mọi tab
      trên desktop + mobile.
- [x] BỔ SUNG: dải CHUỖI CẤP ĐỘ (Voi 8 > Sư tử 7 > … > Chuột 1) ở đầu
      tab Quân thường trong cẩm nang, dựng từ rules.pieces theo rank.
- [x] Cập nhật bề mặt: pieceInfo (tên/glyph/cách đi 12 hình + mô tả Rồng
      mới + ghi chú A1), cẩm nang (bản v0.5 + mục đã loại thêm Kim),
      drawer qua pieceInfo, dải gợi ý (TF_STRIP_LABELS), README.
- [x] Test: toàn bộ suite xanh (296/296 — thêm tests/v050.test.ts 27
      test engine + tests/v050-ui.test.ts 7 test UI); typecheck chính +
      worker sạch; build PASS.
- [x] Selfplay bot-vs-bot 40 ván: biến hình 5,83 nước/ván (233 nước);
      cả 12 hình đều được chọn — alfil 65, si 31, dam 29, vua 24,
      tot-vua 24, tot 16, huong-xa 14, phao 12, ma-co-vua 8, xe 6,
      tuong-tuong 2, tuong_CONFIRM 2. Triệu hồi: Rùa 71, Phượng 51,
      Thương Long 43, Ma Mút 35, T-Rex 5, Rồng 5. Khó thắng 40/40
      (đúng chênh lệch mức bot như các đợt trước), 63,5 ply/ván.
- [x] Worker beastmorph-online bundle + deploy lại; E2E online
      production PASS; VERSION/package/lock/rules.json → 0.5.0;
      CHANGELOG [0.5.0].

## v0.5.1 — E3: hình quân đích thật + hiệu ứng biến hình — 2026-12-05

- [x] Tối ưu 11 hình thiết kế đã duyệt (PNG trong suốt ở
      beastmorph-form-designs/transparent) → WebP 512px, 41–132 KB/hình,
      đặt ở public/assets/forms/ (xe, tuong-vua, ma, vua, tot-vua, phao,
      tuong-tuong, si, tot-tuong, dam, huong-xa).
- [x] Ánh xạ form → hình đích ở pieceInfo.TRANSFORM_ART + formArtSrc();
      Alfil (tạm thêm) và Kim (legacy) KHÔNG có thiết kế → null → giữ
      hiển thị hình thú như trước.
- [x] board.syncPieces nhận `form`: figure thay bằng hình quân đích
      (class in-form/form-art), token + glow theo phe giữ nguyên; CSS
      chặn lật gương cho hình đích ở mọi góc nhìn (giữ đúng chữ Hán);
      ảnh đích lỗi tải thì tự quay về ảnh thú.
- [x] game.ts: bản đồ trình diễn lastFormByPieceId ghi ở doTransform
      (đủ cả 3 đường: người chơi, bot, snapshot online); syncBoard chỉ
      truyền form khi quân còn trong state.exhausted → figure giữ hình
      đích suốt kiệt sức, hết kiệt sức tự về hình thú; start/loadState
      dọn bản đồ.
- [x] Hiệu ứng biến hình: flashTransform thêm .tf-burst (chớp sáng +
      2 vòng năng lượng ~0,75s tại ô đích), tôn trọng
      prefers-reduced-motion; huy hiệu + nhãn thoáng qua và thông báo
      biến hình giữ nguyên.
- [x] Test: 306/306 PASS (thêm tests/v051.test.ts — 10 test: ánh xạ,
      figure theo trạng thái ở board, luồng game thật Xe/Mã qua UI);
      typecheck chính + worker sạch; build PASS.
- [x] Kiểm chứng trình duyệt thật (bản build local, Playwright lái UI):
      v051-transform-xe.png (hình Xe sau biến hình),
      v051-exhausted-xe.png (còn kiệt sức — vẫn hình Xe + huy hiệu z),
      v051-transform-ma.png (hình Mã + băng rôn), v051-transform-burst.png
      + v051-transform-burst-crop.png (vòng năng lượng tại ô đích).
- [x] VERSION/package/lock/rules.json → 0.5.1; CHANGELOG [0.5.1].
      File WebP là nhị phân — tải lên repo qua GitHub web UI (connector
      push-files chỉ đẩy được file text).

## v0.5.2 — Vá lỗi menu chọn biến hình bị header che (laptop) — 2026-12-05

- [x] Nguyên nhân: `#tfmenu` z-index 8 < `#topbar` (header sticky)
      z-index 30; menu neo bottom:96px, cao ~670px (12 hình) → trên
      viewport 768px phần trên của menu (gồm Tốt vua — lựa chọn đầu
      danh sách) chui dưới header, không bấm được.
- [x] Sửa ở `src/ui/board.css` (chỉ CSS): z-index #tfmenu 8 → 36 (trên
      header 30 + tfbanner 35; dưới toast 40, ngdlg 45, cẩm nang 50,
      drag-ghost 60) + `max-height: calc(100dvh - 190px)` +
      `overflow-y:auto` + `overscroll-behavior:contain` để menu cuộn
      nội bộ trên màn hình thấp.
- [x] Test: 306/306 PASS; typecheck chính + worker sạch; build PASS.
- [x] Kiểm chứng trình duyệt thật (Playwright, build local): 1366×768
      menu trọn dưới header (top y=94 > header bottom y=65),
      elementFromPoint tại tâm nút Tốt vua = chính nút; 1280×720 menu
      cuộn nội bộ (528/624px), Pháo (cuối danh sách) với tới được sau
      khi cuộn; bấm thật Tốt vua → biến hình diễn ra (log + figure
      hình Tốt + nhãn). Ảnh: v052-menu-1366x768.png,
      v052-menu-1280x720.png, v052-transformed-tot-vua.png.
- [x] MỞ RỘNG (chủ dự án chốt thêm trong đợt): QUY ƯỚC ĐỨNG — mọi
      dialog/panel bị chặn chiều cao (< viewport, hở nền quanh) + cuộn
      nội dung bên trong + đầu/nút hành động luôn bấm được. Đã áp:
      .drawer z-index 8 → 34 (nút đóng từng bị topbar che — cùng họ
      lỗi) + height 100% → calc(100dvh − 24px); .ngbox (mở đầu/ván
      mới/phòng online) max-height calc(100dvh − 44px) + cuộn trong
      hộp; cẩm nang mobile bỏ full-screen 100vh → calc(100dvh − 24px)
      (desktop 92vh đã đạt); #banner/#skillbar/#summonbar chặn an
      toàn. Đã đạt sẵn: #movelog, dải gợi ý biến hình. Ngoài phạm vi:
      toast/băng rôn tự ẩn + panel HUD trong luồng trang.
- [x] Kiểm chứng mở rộng ở 1366×600 (Playwright): hộp mở đầu chặn
      556px + cuộn trong hộp + nút BẮT ĐẦU tới được; cẩm nang chặn
      552px + pane cuộn + thẻ cuối tới được; drawer chặn 576px + thân
      cuộn + nút đóng bấm được. Ảnh: v052-start-1366x600.png,
      v052-book-1366x600.png, v052-drawer-1366x600.png.
- [x] VERSION/package/lock/rules.json → 0.5.2; CHANGELOG [0.5.2].

## v0.6.0 — Thiết kế lại Thương Long + Rồng (chốt Nguyen 2026-12-08)

- [x] Thương Long: GIỮ NGUYÊN vùng diệt + dâng nước + giá 16🔮/tồn tại 6;
      THÊM trượt chéo không giới hạn trong nước (chặn bởi quân trong nước)
      + ăn tối đa 1 quân/lượt (đáp ăn trong nước hoặc ĐỚP quân địch trên
      ô bờ tiếp giáp 8 hướng với ô nước đứng cuối; action `move` thêm
      trường tùy chọn `endAt`, protocol online không đổi type).
- [x] Rồng: lửa 2 chế độ CHỌN 1 — Đốt xung quanh (giữ nguyên + ô cháy) /
      Thập tự hủy diệt (dải 3 ô dọc + ngang suốt bàn, Rồng ở tâm, quét cả
      đồng minh + thần thú, trừ bảo vệ tuyệt đối, KHÔNG ô cháy); tổng lần
      phun 2 → 1 (fireBreath.uses), khóa chéo; bỏ chế độ Đường thẳng.
- [x] Bot: đớp bờ khi ăn được; thập tự khi hiệu quả ròng tốt (qua negamax
      + lượng giá chất liệu như cũ, không thêm heuristic riêng).
- [x] UI: highlight Thương Long gồm ô trượt chéo trong nước + ô bờ ăn
      được (đúng cả góc Đỏ lật 180°); thanh chọn chế độ lửa đủ 2 lựa
      chọn + ghi rõ khóa chéo; cẩm nang/drawer cập nhật 2 mục.
- [x] Test: 325/325 PASS (mới: tests/v060.test.ts 17 test; cập nhật D1/
      D1b/D3 legends.test.ts, B1 v050.test.ts, UI lửa game-legends +
      v050-ui); typecheck chính + worker sạch; build PASS.
- [x] Kiểm chứng trình duyệt thật (Playwright, build local): ảnh
      v060-mosasaur-highlights.png (ô sáng đúng 2,4 · 2,6 · 0,5 · 3,4),
      v060-dragon-fire-choice.png (đủ 2 chế độ + dòng khóa chéo).
- [x] Selfplay 40 ván (Dễ Xanh vs Khó Đỏ, think 150ms): Thương Long
      được gọi 49 lần (1,23/ván), 29 nước đi — 22 lần đớp bờ; Rồng chỉ
      được gọi 1 lần trong 40 ván (bot hiếm khi tích đủ 25🔮 trong tầm
      nhìn tìm kiếm) nên chưa có dữ liệu dùng lửa thập tự từ selfplay —
      hành vi thập tự đã phủ bằng test engine/UI + test bot chọn thập tự
      ở thế cờ hiệu quả ròng cao.
- [x] VERSION/package/lock/rules.json → 0.6.0; CHANGELOG [0.6.0].
- [x] Phát hành: Release v0.6.0 (agent cha đăng, tag trỏ commit 0bf4a2c).

## v0.6.1 — ĐÍNH CHÍNH đòn lửa Rồng: thập tự → đường thẳng chọn hướng (Nguyen đính chính 2026-12-08)

- [x] Engine: bỏ mode 'thap-tu' (v0.6.0 bắn cả hai dải cùng lúc — SAI mô
      tả); đòn diện rộng là ĐƯỜNG THẲNG: `mode: 'duong-thang'` + `dir:
      'doc' | 'ngang'` — MỘT dải duy nhất, DỌC = 3 cột × 11 hàng (11×3),
      NGANG = 3 hàng × 9 cột (3×9), Rồng ở tâm dải, cắt ở biên. Diệt cả
      đồng minh/thần thú trừ Rồng và bảo vệ tuyệt đối; không ô cháy;
      vẫn phá băng. Server đối chiếu cả `dir` (applySkill + actionEquals
      qua normalizeAction như cũ).
- [x] Giữ nguyên: Đốt xung quanh + ô cháy; khóa chéo 1 lần phun cho cả
      3 lựa chọn; bay 3, giá 25🔮, tồn tại 5; toàn bộ Thương Long v0.6.0.
- [x] Bot: lượng giá cả 3 lựa chọn qua negamax như cũ (test: bot chọn
      dải dọc khi hiệu quả ròng cao hơn dải ngang).
- [x] UI: thanh chọn lửa đủ 3 lựa chọn "Đốt xung quanh (8 ô kề)" /
      "Đường thẳng DỌC (dải 3 cột, suốt bàn)" / "Đường thẳng NGANG
      (dải 3 hàng, suốt bàn)" + chú thích khóa chéo; nhật ký ghi rõ
      hướng; cẩm nang/drawer sửa mục Rồng.
- [x] Test: 327/327 PASS (D1b legends.test.ts viết lại theo dải thẳng —
      gồm test khóa "quân chỉ thuộc dải không chọn thì SỐNG", cắt biên
      cột 0/hàng 0; B1 v050, khóa chéo + bot v060, UI game-legends +
      v050-ui cập nhật); typecheck chính + worker sạch; build PASS.
- [x] Kiểm chứng trình duyệt thật (Playwright, build local): ảnh
      v061-fire-choice-1366x768.png — thanh chọn lửa đủ 3 lựa chọn +
      drawer Rồng hiện đúng mô tả 11×3 / 3×9.
- [x] VERSION/package/lock/rules.json → 0.6.1; CHANGELOG [0.6.1].

## v0.6.2 — Preview dải lửa khi rê chuột lên nút chọn lửa của Rồng (Nguyen duyệt 2026-12-08)

- [x] UI only (engine/protocol/luật KHÔNG đổi): hover/focus 1 trong 3
      nút chọn lửa (Đốt xung quanh / Đường thẳng DỌC / NGANG) → bàn cờ
      tô ĐỎ–CAM LỬA đúng các ô lựa chọn đó sẽ quét (class 'fireprev');
      rời chuột/mất focus/đóng thanh/đã bắn → xóa preview. Trong lúc
      preview, highlight nước đi bay của Rồng (dấu cộng gây nhầm thập
      tự) bị làm mờ hẳn (cờ 'fpv' trên #board + CSS).
- [x] Hình học preview ở tầng UI (game.ts firePreviewCells) khớp
      engine: bề rộng dải đọc từ config fireBreath.crossWidth (3);
      BoardView thêm previewFireCells/clearFirePreview; đúng ở cả hai
      góc nhìn ghế (tọa độ thật). Cảm ứng giữ nguyên: chạm là bắn ngay.
- [x] Test: 329/329 PASS (thêm test hover DỌC 32 ô / NGANG 26 ô / Đốt
      xung quanh 8 ô + mouseleave/blur xóa preview ở
      game-legends.test.ts; test preview tọa độ thật ở ghế Đỏ trong
      v050-ui.test.ts); typecheck chính + worker sạch; build PASS.
- [x] Kiểm chứng trình duyệt thật (Playwright, build local): ảnh
      v062-preview-doc.png — hover nút DỌC tô đúng dải chữ nhật 11×3
      đỏ–cam (32 ô), ô chỉ thuộc dải ngang không bị tô.
- [x] VERSION/package/lock/rules.json → 0.6.2; CHANGELOG [0.6.2].
      Worker online KHÔNG cần deploy lại (không đụng engine/worker).
