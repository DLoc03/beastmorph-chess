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

## Trạng thái

Đang ở **GĐ0** (khởi tạo + bàn cờ tĩnh giống bản tham chiếu). Lộ trình GĐ0→GĐ5 và tiến độ
xem ở [`TASK.md`](TASK.md), thay đổi theo phiên bản ở [`CHANGELOG.md`](CHANGELOG.md).
Bấm vào một quân trên bàn để mở drawer thông tin ở cạnh phải (mô tả loài, quân ăn được,
biến hình; với bá chủ là kỹ năng đặc biệt và khắc chế).

## Deploy

Dự kiến deploy **GitHub Pages** bằng GitHub Actions ở GĐ5 (cần cấu hình `base` của Vite
theo tên repo khi đó). Link chơi thử sẽ cập nhật tại đây sau khi phát hành v0.1.0.
