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

## Cách chơi (bản hiện tại — 2 người cùng máy)

- Hai người chơi luân phiên trên cùng một màn hình: **Xanh** đi trước, **Đỏ** đi sau.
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
  Linh khí 🔮 và 6 bá chủ sẽ đến ở GĐ3.
- Thanh điều khiển dưới bàn: **Ván mới** (chọn chế độ), **Hoàn tác** (lùi 1 nước),
  **Biến hình** (chế độ Beastmorph), Âm thanh, Linh thú hiện/ẩn, Quét sáng, Phát sáng
  thú. Thanh ⚡ của hai phe ở góc dưới trái. Nhật ký nước đi ở góc trái, thu gọn được
  bằng nút trên đầu panel.

## Trạng thái

Đang ở **GĐ2** (chế độ Beastmorph với năng lượng + biến hình đã chơi được; GĐ1 là
engine Cờ Thú cổ điển + 2 người cùng máy, GĐ0 là bàn cờ tĩnh giống bản tham chiếu).
Lộ trình GĐ0→GĐ5 và tiến độ xem ở [`TASK.md`](TASK.md), thay đổi theo phiên bản ở
[`CHANGELOG.md`](CHANGELOG.md).

## Deploy

Dự kiến deploy **GitHub Pages** bằng GitHub Actions ở GĐ5 (cần cấu hình `base` của Vite
theo tên repo khi đó). Link chơi thử sẽ cập nhật tại đây sau khi phát hành v0.1.0.
