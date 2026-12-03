# CLAUDE.md — Hướng dẫn cho AI agent làm việc trong dự án Beastmorph

> Đọc file này đầu mỗi phiên làm việc.

## Tóm tắt dự án

**Beastmorph — Cờ Thú Biến Hình**: game cờ chiến thuật trên trình duyệt, nền tảng là
Cờ Thú (Dou Shou Qi) mở rộng với 3 hệ thống: **Năng lượng → Biến hình**,
**Linh khí → Triệu hồi 6 bá chủ**, và **địa hình mở rộng** (bàn 9×11, sông đóng băng được…).

> **ANCIENT REALMS là tên tạm** còn sót trong tài liệu bàn giao (`docs/`, `reference/`,
> `PROMPT_MUSE.md`, `HUONG_DAN.md`) và ở tiêu đề của bản tham chiếu. Tên chính thức của
> game là **Beastmorph — Cờ Thú Biến Hình**. Không tự ý sửa tên trong tài liệu đã duyệt;
> khi cần đổi hiển thị thì hỏi chủ dự án.

Phạm vi v0.1: Người vs Máy (Dễ/Vừa/Khó) và 2 người cùng máy. **Không** online,
không backend, không đăng nhập.

## Tài liệu chuẩn (đọc trước khi code)

| File | Nội dung |
|---|---|
| `docs/GDD.md` | Luật chơi đầy đủ. Mục **[CHỐT]** cấm thay đổi; mục **[MẶC ĐỊNH]** làm đúng như mô tả |
| `docs/UI_SPEC.md` | Đặc tả giao diện — nguyên tắc số 1: giống `reference/index.html` |
| `docs/ASSETS.md` | Quy tắc đặt tên ảnh/âm thanh, bảng căn tiếng gầm |
| `config/rules.json` | Mọi con số cân bằng. Engine/UI đọc từ đây, **không code cứng số** |
| `reference/index.html` | Bản giao diện ĐÃ DUYỆT — chuẩn hình ảnh tuyệt đối |
| `PROMPT_MUSE.md` | Kế hoạch 6 giai đoạn GĐ0→GĐ5 và mẫu báo cáo |

## Cấu trúc thư mục

```
index.html            Entry của app (nạp spectral-piece.css/js rồi tới src/main.ts)
src/
  main.ts             Điểm vào: dựng bàn + nối nút hiển thị + tạo ván đấu
  ui/                 Render bàn hologram, HUD, hiệu ứng (port từ reference/)
    board.ts          Dựng bàn, pick quân, peek, setRiverFrozen(), hooks cho game.ts
                      (GĐ3: syncFieldEffects ô cháy/nước dâng, highlightCells, hook onCellAction)
    board.css         CSS bàn cờ port nguyên văn từ reference + khối FX triệu hồi (GĐ3)
                      + HUD mới (drawer, thanh ⚡/🔮, thanh bá chủ, thanh kỹ năng…)
    drawer.ts         Drawer thông tin quân ở cạnh phải
    pieceInfo.ts      Phần chữ mô tả cho drawer (số liệu vẫn đọc từ rules.json)
    game.ts           Controller ván đấu: nối engine ↔ bàn, lượt/nhật ký/hoàn tác,
                      thanh ⚡ + Biến hình (GĐ2), 🔮 + thanh bá chủ + kỹ năng +
                      hiến tế + đổi (GĐ3), Người vs Máy qua BotClient + hoàn tác
                      theo cặp nước (GĐ4), móc dev ?bmstate=
    summonfx.ts       Hiệu ứng triệu hồi port nguyên module từ reference (GĐ3):
                      canvas hạt/vòng, tiếng gầm căn đỉnh ROAR, băng rôn glitch
    rules.ts          Lớp đọc config/rules.json cho UI
    spectral.d.ts     Khai báo hàm createPiece() của file spec
  engine/             Engine luật thuần TS, không DOM, state immutable (cổ điển GĐ1 + năng lượng/biến hình GĐ2 + linh khí/bá chủ GĐ3)
    state.ts          GameState + createInitialState() + kiểu Action (union: move, transform, summon, sacrifice, skill, convert)
    rules.ts          Lớp đọc config/rules.json cho engine (địa hình, bẫy/hang, sông, energy/transform/spirit/legends)
    moves.ts          Sinh nước đi: legalActions(), movesForPiece(), transformMovesForPiece(), canCapture(), isImmobilized()
    legends.ts        Sinh hành động bá chủ (GĐ3): legendMoveTargets(), spawnCells(), skillActionsFor(), duelOutcome()
    apply.ts          applyAction() — kiểm tra hợp lệ, xử lý trên draft + transition() theo thứ tự lượt §7, trả state mới
    win.ts            getWinner() theo GDD §8 (chỉ tính quân thường)
  bot/                Bot Người vs Máy (GĐ4): alpha-beta chạy trong Web Worker
    config.ts         Đọc bot.levels + bot.maxThinkMs từ rules.json (Dễ/Vừa/Khó)
    evaluate.ts       Hàm lượng giá thế cờ theo GDD §9 (chất liệu, hang, ⚡/🔮, bá chủ, khắc chế)
    search.ts         Negamax + alpha-beta + sắp xếp nước + đào sâu lặp theo giới hạn
                      giờ; chooseBotTurn() trả kế hoạch { converts, action } (đổi ⚡ ở nút gốc)
    index.ts          API công khai của bot (cho UI, Worker, test, selfplay)
    worker.ts         Web Worker: nhận { state, level, requestId } → trả { plan, requestId }
    client.ts         BotClient: gọi Worker, chống kết quả lỗi thời (requestId + thế hệ),
                      fallback tính trên luồng chính khi Worker không khả dụng
scripts/
  selfplay.ts         npm run selfplay — bot Khó (Đỏ) đấu bot Dễ (Xanh) 50 ván Beastmorph
tests/                Test Vitest
public/
  assets/             Ảnh + âm thanh game (animals/, legends/, terrain/, sounds/) — giữ nguyên tên
  reference/          Bản sao nguyên văn spectral-piece.css/js để app nạp qua đường dẫn reference/...
reference/            Bản gốc đã duyệt: index.html + spectral-piece.css + spectral-piece.js
docs/  config/        Tài liệu + rules.json (bản sao trong repo bàn giao)
tools/                unify_assets.py — chuẩn hoá ảnh mới
```

## Ràng buộc cứng

1. **Giao diện phải giống `reference/index.html`**: màu, font Chakra Petch, góc nghiêng 34°,
   quân khối vòng sáng, mặt quân chỉ ghi **TÊN LOÀI** (không ghi cấp), linh thú hologram,
   địa hình, nước dập dềnh, sông băng. Port nguyên văn CSS/DOM từ reference; không thiết kế
   lại, không "cải tiến" phong cách. HUD mới phải cùng phong cách hologram.
2. **Không sửa** `spectral-piece.css` và `spectral-piece.js` (cả bản gốc trong `reference/`
   lẫn bản sao trong `public/reference/`). Cần đổi hành vi thì bọc ở code của app.
3. **Không sửa, nén hay đổi màu** bất kỳ file nào trong `public/assets/`, `reference/`,
   `docs/`, `config/`.
4. **Không tự đổi luật [CHỐT]** trong GDD. Chỗ nào tài liệu mâu thuẫn hoặc thiếu thì ghi
   vào báo cáo để hỏi chủ dự án, không tự quyết.
5. Mọi con số đọc từ `config/rules.json`.
6. Làm theo giai đoạn GĐ0→GĐ5 trong `PROMPT_MUSE.md`. Xong mỗi giai đoạn thì **DỪNG**,
   báo cáo theo mẫu và chờ duyệt — không tự làm sang giai đoạn sau.
7. Mọi báo cáo, giải thích, comment trong code và commit message đều viết bằng **TIẾNG VIỆT**.

## Công nghệ

- Vite + TypeScript (strict), DOM thuần (không React/Vue).
- Vitest cho unit test (môi trường jsdom cho test UI).
- Engine luật ở `src/engine/`: thuần TS, không DOM, state immutable, serialize JSON được.
- Bot ở `src/bot/`: alpha-beta, chạy trong Web Worker.

## Lệnh chạy / test

```bash
npm install     # cài dependencies
npm run dev     # chạy dev server (Vite)
npm test        # chạy Vitest một lần
npm run build   # kiểm tra type (tsc --noEmit) + build production vào dist/
npm run preview # xem thử bản build
npm run selfplay # bot Khó đấu bot Dễ 50 ván (Beastmorph) — số liệu cân bằng GĐ4
```

Xem bản tham chiếu: chạy `python3 -m http.server` ở thư mục gốc rồi mở
`http://localhost:8000/reference/index.html` (phải qua http thì âm thanh mới tải được;
lưu ý bản tham chiếu cần thư mục `assets/` ở gốc — khi so sánh trực quan hãy phục vụ kèm
ánh xạ tới `public/assets/`).
