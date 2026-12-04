# Thư mục âm thanh tùy chỉnh — Beastmorph

Đặt các file MP3 của bạn vào thư mục này (`public/assets/audio/`) với **đúng tên file** trong bảng dưới đây. Game tự nạp theo tên — file nào chưa có thì game bỏ qua âm thanh đó trong im lặng (không lỗi, các tiếng gầm thần thú và tiếng hiệu ứng tổng hợp vẫn chạy bình thường).

| Tên file | Dùng cho | Ghi chú |
|---|---|---|
| `background.mp3` | Nhạc nền | Phát **lặp vô hạn** trong suốt ván. Nên là đoạn ngắn, vòng lặp liền mạch (điểm cuối nối mượt vào điểm đầu), âm lượng vừa phải. Trình duyệt chỉ cho phát sau lần chạm/bấm đầu tiên của người chơi. |
| `transformation.mp3` | Khi một quân **biến hình** | Tiếng ngắn, phát cùng lúc với thông báo biến hình trên màn hình. |
| `move.mp3` | Khi đi một nước thường | Rất ngắn, nhẹ. |
| `capture.mp3` | Khi ăn quân | Ngắn, dứt khoát. |
| `summon.mp3` | Khi triệu hồi thần thú | Phát bổ sung cùng tiếng gầm riêng của từng loài (vẫn nằm ở `../sounds/`). |
| `victory.mp3` | Khi thắng ván | Phát cùng băng rôn thắng. |
| `defeat.mp3` | Khi thua ván (chế độ Người vs Máy) | Phát cùng băng rôn thua. |
| `invalid.mp3` | Khi bấm vào nước đi không khả dụng | Phát cùng toast giải thích lý do. |

Mọi âm thanh trong bảng đều chịu điều khiển của nút **Âm thanh** trong game (tắt là tắt tất cả, lựa chọn được ghi nhớ).

Định dạng: MP3. Nhạc nền nên giữ dung lượng nhẹ (vài trăm KB) để trang tải nhanh.
