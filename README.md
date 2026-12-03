# Beastmorph — Cờ Thú Biến Hình

Game cờ chiến thuật trên trình duyệt: **Cờ Thú** (Dou Shou Qi) mở rộng với năng lượng
biến hình, linh khí triệu hồi 6 bá chủ và bàn cờ hologram 3D nghiêng 34°.

> Tài liệu bàn giao còn dùng tên tạm **ANCIENT REALMS** — đó là cùng một dự án.

## Hệ thống mở rộng so với Cờ Thú gốc

- **Năng lượng ⚡ → Biến hình:** tích năng lượng qua từng nước đi, đủ mốc 6/9 thì một quân
  thường được đi một nước theo cách đi của Mã/Tượng/Xe/Pháo của cờ vua và cờ tướng.
- **Linh khí 🔮 → Triệu hồi bá chủ:** gọi 1 trong 6 bá chủ (Rồng, Phượng hoàng, T-Rex,
  Rùa cổ đại, Thương long, Ma mút băng) lên tế đàn, có vòng khắc chế hệ
  Lửa → Băng → Nước → Đất → Lửa.
- **Địa hình mở rộng:** bàn 9×11 với rừng, núi, sông 2 nhánh (đóng băng được),
  bẫy, hang và tế đàn.

Luật đầy đủ: [`docs/GDD.md`](docs/GDD.md). Mọi con số cân bằng nằm ở
[`config/rules.json`](config/rules.json).

## Chạy local

Yêu cầu: Node.js 20+.

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in ra (mặc định `http://localhost:5173`).

Xem bản giao diện tham chiếu đã duyệt:

```bash
python3 -m http.server 8000
# mở http://localhost:8000/reference/index.html
```

## Test

```bash
npm test        # Vitest
npm run build   # kiểm tra type + build production
```

## Cách chơi

- **2 người cùng máy:** hai người chơi luân phiên trên cùng một màn hình:
  **Xanh** đi trước, **Đỏ** đi sau.
- **Người vs Máy** (chọn ở hộp thoại Ván mới): bạn cầm **Xanh** đi trước, máy cầm
  **Đỏ** với 3 mức **Dễ / Vừa / Khó** (bot alpha-beta trong `src/bot/`, chạy ở
  Web Worker; độ sâu và độ ngẫu nhiên theo `bot.levels` trong `config/rules.json`).
  Tới lượt máy, thao tác đi quân bị khóa và hiện "Máy đang nghĩ…"; nước của máy
  được áp dụng với cùng animation/hiệu ứng như nước người đi. Hoàn tác ở chế độ
  này lùi **1 cặp nước** (nước máy + nước người ngay trước). Bot chơi được cả
  chế độ Cổ điển (chỉ đi quân) lẫn Beastmorph (biến hình, triệu hồi, kỹ năng,
  hiến tế, đổi ⚡ → 🔮).
- Bấm vào một quân của phe đang tới lượt để xem các ô đi được (ô sáng), bấm vào ô sáng
  để đi quân; ăn quân có hiệu ứng tan hạt. Bấm quân bất kỳ để mở drawer thông tin ở
  cạnh phải (mô tả loài, quân ăn được, biến hình; với bá chủ là kỹ năng và khắc chế).
- Luật Cờ Thú gốc trên bàn 9×11: đi 1 ô ngang/dọc, ăn quân cấp ≤ mình, Chuột ăn Voi
  (Voi không ăn Chuột), Chuột bơi, Sư tử/Hổ nhảy sông (bị Chuột chặn), quân địch đứng
  trên bẫy của mình bị tính cấp 0, vào hang đối phương là thắng. Hết 100 lượt mỗi bên
  thì so tổng cấp quân còn lại.
- **Chế độ Beastmorph** (chọn ở hộp thoại Ván mới): thêm **năng lượng ⚡** và **biến hình**
  theo GDD §4. Mỗi phe tích ⚡ qua từng nước (đi thường +1, ăn quân +⌈cấp quân bị ăn/2⌉,
  mất quân +1; tối đa 9, trần +3 trong một lượt của mình). Khi ⚡ ≥ 6: chọn một quân rồi
  bấm **Biến hình** để đi 1 nước theo cách của Mã/Tượng (mốc 6) hoặc Xe/Pháo (mốc 9) —
  ăn bỏ qua cấp nhưng không vào được hang đối phương; dùng xong ⚡ về 0 và quân đó
  **kiệt sức** (không đi được ở lượt kế tiếp của mình, có huy hiệu "z" trên token).
- **Linh khí 🔮 và 6 bá chủ** (GDD §5–§6): tích 🔮 (tối đa 30) bằng cách ăn quân thường
  cấp ≥ 5 (+3), **hiến tế** quân của mình đang đứng trên tế đàn (+ bằng cấp quân đó),
  khi đối thủ triệu hồi (+3), đổi 2⚡ → 1🔮 (nút ở thanh điều khiển, không tốn lượt),
  và +1 mỗi đầu lượt của mình. Bấm một bá chủ ở **thanh BÁ CHỦ** bên phải rồi chọn ô
  xuất hiện: tế đàn của mình (Thương long ở ô sông bất kỳ chưa đóng băng, Rùa thêm ô
  kề hang). Mỗi loài gọi 1 lần/người, mỗi phe 1 bá chủ trên bàn; triệu hồi có hiệu ứng
  hologram và tiếng gầm. Bá chủ miễn nhiễm với quân thường, ăn quân thường bất kể cấp,
  có lượt tồn tại (trừ dần mỗi lượt và mỗi lần ăn) và số ăn tối đa; gặp nhau thì theo
  vòng khắc chế **Lửa → Băng → Nước → Đất → Lửa** (khắc thì thắng bất kể Uy lực, bị
  khắc thì không đánh được, còn lại so Uy lực). Chọn bá chủ trên bàn để dùng **kỹ năng**
  riêng: Rồng phun lửa (ô cháy cấm vào, −2 cấp), Phượng hồi sinh/tái sinh, T-Rex lao
  và gầm, Rùa hào quang bảo vệ, Thương long đớp và dâng nước, Ma mút đóng băng
  sông/quân.
- Thanh điều khiển dưới bàn: **Ván mới** (chọn chế độ luật + đối thủ), **Hoàn tác** (lùi 1 nước; ở chế độ Người vs Máy lùi 1 cặp nước),
  **Biến hình** (chế độ Beastmorph), **⚡2 → 🔮1**, Bỏ qua hiệu ứng, Quay chậm,
  Âm thanh, Linh thú hiện/ẩn, Quét sáng, Phát sáng thú. Thanh ⚡/🔮 của hai phe ở góc
  dưới trái. Nhật ký nước đi ở góc trái, thu gọn được bằng nút trên đầu panel.

## Trạng thái

Đang ở **GĐ3** (đủ luật Beastmorph: năng lượng + biến hình, linh khí + 6 bá chủ +
khắc chế + kỹ năng + hiệu ứng triệu hồi/âm thanh; GĐ2 là năng lượng + biến hình,
GĐ1 là engine Cờ Thú cổ điển + 2 người cùng máy, GĐ0 là bàn cờ tĩnh giống bản
tham chiếu). Còn lại: GĐ4 bot Người vs Máy, GĐ5 hoàn thiện + deploy.
Lộ trình GĐ0→GĐ5 và tiến độ xem ở [`TASK.md`](TASK.md), thay đổi theo phiên bản ở
[`CHANGELOG.md`](CHANGELOG.md).

## Deploy

Dự kiến deploy **GitHub Pages** bằng GitHub Actions ở GĐ5 (cần cấu hình `base` của Vite
theo tên repo khi đó). Link chơi thử sẽ cập nhật tại đây sau khi phát hành v0.1.0.
