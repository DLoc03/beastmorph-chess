# Beastmorph — Cờ Thú Biến Hình

Game cờ chiến thuật chơi trên trình duyệt: **Cờ Thú** (Dou Shou Qi) mở rộng với
năng lượng biến hình, linh khí triệu hồi 6 bá chủ và bàn cờ hologram 3D nghiêng 34°.

## ▶ Chơi ngay

**https://dloc03.github.io/beastmorph-chess/**

![Bàn cờ Beastmorph](docs/images/board.png)

![Triệu hồi bá chủ Rồng](docs/images/summon.png)

![Người vs Máy](docs/images/vs-bot.png)

## Cách chơi tóm tắt

- **Bàn 9×11**, hai phe **Xanh** (đi trước) và **Đỏ**: rừng, núi, sông 2 nhánh,
  bẫy, hang và tế đàn. Bấm quân của phe đang tới lượt để xem ô đi được, bấm ô
  sáng để đi; bấm quân bất kỳ để mở drawer thông tin (mô tả loài, quân ăn được,
  biến hình, kỹ năng và khắc chế của bá chủ).
- **Luật Cờ Thú cổ điển:** đi 1 ô ngang/dọc, ăn quân cấp ≤ mình; Chuột ăn Voi
  (Voi không ăn Chuột), Chuột bơi được, Sư tử/Hổ nhảy qua sông (bị Chuột nằm
  trên đường chặn), quân địch đứng trên bẫy của mình bị tính cấp 0, núi chặn
  đường. **Thắng** khi đưa quân thường vào hang đối phương, hoặc đối phương
  hết quân thường, hoặc đối phương không còn nước đi hợp lệ; hết 100 lượt mỗi
  bên thì so tổng cấp quân thường còn lại (bằng nhau thì hòa).
- **Năng lượng ⚡ → Biến hình** (chế độ Beastmorph): tích ⚡ qua từng nước (đi
  thường +1, ăn quân +⌈cấp quân bị ăn/2⌉, mất quân +1; tối đa 9, trần +3 trong
  một lượt của mình). Đủ mốc **⚡6** thì một quân thường được đi 1 nước như
  **Mã cờ vua / Mã cờ tướng / Tượng**; mốc **⚡9** như **Xe / Pháo** — ăn bỏ qua
  cấp nhưng không ăn được bá chủ, không vào hang đối phương; dùng xong ⚡ về 0
  và quân đó **kiệt sức** ở lượt kế tiếp của mình.
- **Linh khí 🔮 → Triệu hồi 6 bá chủ:** tích 🔮 (tối đa 30) bằng cách ăn quân
  thường cấp ≥ 5 (+3), **hiến tế** quân của mình đang đứng trên tế đàn (+ bằng
  cấp quân đó), khi đối thủ triệu hồi (+3), đổi 2⚡ → 1🔮 (không tốn lượt) và
  +1 mỗi đầu lượt của mình. 6 bá chủ — **Rồng, Phượng hoàng, T-Rex, Rùa cổ đại,
  Thương long, Ma mút băng** — xuất hiện ở tế đàn của mình (Thương long ở ô
  sông, Rùa thêm ô kề hang), có hiệu ứng triệu hồi hologram và tiếng gầm. Mỗi
  loài gọi 1 lần/người, mỗi phe tối đa 1 bá chủ trên bàn. Bá chủ miễn nhiễm với
  quân thường, ăn quân thường bất kể cấp, có lượt tồn tại và số lần ăn tối đa;
  gặp nhau thì theo vòng khắc chế **Lửa → Băng → Nước → Đất → Lửa** (khắc thì
  thắng bất kể Uy lực, bị khắc thì không đánh được, còn lại so Uy lực, bằng
  nhau cùng biến mất). Mỗi bá chủ có kỹ năng riêng: phun lửa, hồi sinh/tái
  sinh, lao + gầm, hào quang bảo vệ, đớp + dâng nước, đóng băng sông/quân.

Luật đầy đủ: [`docs/GDD.md`](docs/GDD.md) · Đặc tả giao diện:
[`docs/UI_SPEC.md`](docs/UI_SPEC.md) · Mọi con số cân bằng nằm ở
[`config/rules.json`](config/rules.json) (engine đọc từ file này, không code cứng).

## Chế độ chơi

- **2 người cùng máy:** luân phiên trên cùng một màn hình; Hoàn tác lùi 1 nước.
- **Người vs Máy:** bạn cầm **Xanh** đi trước, máy cầm **Đỏ** với 3 mức
  **Dễ / Vừa / Khó** (bot alpha-beta trong `src/bot/`, chạy ở Web Worker; độ
  sâu và độ ngẫu nhiên theo `bot.levels` trong rules.json). Tới lượt máy, thao
  tác bị khóa và hiện "Máy đang nghĩ…"; nước của máy đi qua cùng
  animation/hiệu ứng như nước người; Hoàn tác lùi **1 cặp nước**.
- **Hai luật chơi:** **Cổ điển** (chỉ Cờ Thú gốc) hoặc **Beastmorph** (đầy đủ
  ⚡/🔮) — chọn trong hộp thoại **Ván mới** cùng với đối thủ và mức máy.

Thanh điều khiển dưới bàn: Ván mới, Hoàn tác, Biến hình, ⚡2 → 🔮1, Bỏ qua hiệu
ứng, Quay chậm, Âm thanh (lựa chọn được ghi nhớ), Linh thú hiện/ẩn, Quét sáng,
Phát sáng thú. Game tôn trọng `prefers-reduced-motion` của hệ điều hành.

## Chạy local

Yêu cầu: Node.js 20+.

```bash
npm install
npm run dev        # mở địa chỉ Vite in ra (mặc định http://localhost:5173)
npm test           # Vitest — toàn bộ test luật + bot + UI
npm run build      # kiểm tra type (tsc) + build production (base GitHub Pages)
npm run preview    # xem bản build tại http://localhost:4173/beastmorph-chess/
npm run selfplay   # bot Khó đấu bot Dễ 50 ván, in số liệu cân bằng
                   # (tỉ lệ thắng, ply trung bình, tần suất biến hình/triệu hồi)
```

Số liệu selfplay tham chiếu (Khó cầm Đỏ, nghĩ 150ms/nước, seed cố định): Khó
thắng 50/50, trung bình 65,5 ply/ván, biến hình 7,04 nước/ván, triệu hồi
≈4,96 lần/ván (Thương long nhiều nhất, Rồng ít nhất).

## Cấu trúc thư mục

```
src/engine/   Engine luật thuần TypeScript (state immutable, không DOM)
src/bot/      Bot alpha-beta + Web Worker (client/worker)
src/ui/       Bàn cờ hologram, HUD, drawer, hiệu ứng triệu hồi (port từ reference/)
public/assets/  Ảnh quân/bá chủ/địa hình + âm thanh (giữ nguyên bản bàn giao)
config/       rules.json — mọi con số cân bằng của game
docs/         GDD (luật), UI_SPEC, ASSETS + images/ (ảnh README)
tests/        Vitest: engine, biến hình, linh khí, bá chủ, bot, UI
scripts/      selfplay.ts — bot đấu bot lấy số liệu cân bằng
reference/    Bản giao diện đã duyệt (chuẩn hình ảnh, không sửa)
```

## Phiên bản

**v0.1.0** — xem [`CHANGELOG.md`](CHANGELOG.md) và lộ trình 6 giai đoạn
GĐ0–GĐ5 ở [`TASK.md`](TASK.md). Tài liệu bàn giao gốc dùng tên tạm
**ANCIENT REALMS** — đó là cùng một dự án.
