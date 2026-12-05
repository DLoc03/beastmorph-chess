# Beastmorph — Cờ Thú Biến Hình

Game cờ chiến thuật chơi trên trình duyệt: **Cờ Thú** (Dou Shou Qi) mở rộng với
năng lượng biến hình, linh khí triệu hồi 6 thần thú và bàn cờ hologram 3D nghiêng 34°.
Chơi được trên cả máy tính và điện thoại (giao diện mobile đầy đủ từ v0.2).

## ▶ Chơi ngay

**https://dloc03.github.io/beastmorph-chess/**

![Bàn cờ Beastmorph](docs/images/board.png)

![Triệu hồi bá chủ Rồng](docs/images/summon.png)

![Người vs Máy](docs/images/vs-bot.png)

## Cách chơi tóm tắt

- **Bàn 9×11**, hai phe **Xanh** (đi trước) và **Đỏ**: sông 2 nhánh, bẫy, hang
  và tế đàn (v0.2 đã bỏ địa hình núi). Bấm quân của phe đang tới lượt để xem ô
  đi được, bấm ô sáng để đi — hoặc **kéo–thả** quân; bấm quân bất kỳ để mở
  drawer thông tin. Bấm vào quân/ô không đi được sẽ hiện **toast nêu lý do**
  (kiệt sức, đóng băng, thiếu ⚡/🔮…). Bấm vào GIỮA hình thú cũng chọn đúng ô.
- **Luật Cờ Thú cổ điển:** đi 1 ô ngang/dọc, ăn quân cấp ≤ mình; Chuột ăn Voi
  (Voi không ăn Chuột), Chuột bơi được, Sư tử/Hổ nhảy qua sông (bị Chuột nằm
  trên đường chặn), quân địch đứng trên bẫy của mình bị tính cấp 0. **Thắng**
  khi đưa quân thường vào hang đối phương hoặc đối phương hết quân thường;
  hết 100 lượt mỗi bên thì so tổng cấp quân thường còn lại (bằng nhau thì
  hòa). **Bí nước không còn là thua (v0.3):** phe tới lượt mà không có bất kỳ
  hành động hợp lệ nào thì lượt **tự động bỏ qua** (vẫn chạy đủ xử lý cuối
  lượt, có ghi nhật ký + thông báo); **6 lượt bỏ qua liên tiếp → hòa** vì
  "hai bên cùng bí nước".
- **Năng lượng ⚡ → Biến hình** (chế độ Beastmorph): tích ⚡ qua từng nước (đi
  thường +1, ăn quân +⌈cấp quân bị ăn/2⌉, mất quân +1; tối đa **12** kể từ
  v0.3, trần +3 trong một lượt của mình). 12 hình biến hình (roster v0.5):
  **Tốt vua ⚡5** (đi thẳng vào ô trống, ăn chéo trước, không phong cấp),
  **Tốt tướng ⚡5, Sĩ ⚡5** (chéo 1 ô, chỉ trong nửa bàn mình), **Alfil ⚡5**
  (nhảy 2 ô chéo, tạm thêm ở v0.5), **Đam ⚡6** (ăn bằng nhảy qua đầu), **Vua
  ⚡7** (1 ô đủ 8 hướng), **Tượng cờ tướng ⚡8** (đúng 2 ô chéo, chặn điểm,
  chỉ trong nửa bàn mình), **Mã cờ vua ⚡10, Hương Xa ⚡11** (trượt thẳng về
  phía trước), **Tượng ⚡12, Xe ⚡12, Pháo ⚡12** — ăn bỏ qua cấp nhưng không
  ăn được thần thú, không vào hang đối phương. Kim Tướng đã rút khỏi roster
  ở v0.5 (luật đi vẫn giữ cho ván đang dở). **Sông là rào cản tuyệt đối cho
  biến hình cả hai chiều — chỉ Pháo bay qua được. Từ v0.5, quân trượt vô hạn
  (Xe, Tượng, Hương Xa, Pháo khi đi thường) còn bị BẪY CỦA ĐỐI PHƯƠNG chặn:
  không đáp vào, không trượt qua ô bẫy địch.** Mỗi lần biến hình có
  **thông báo trên màn hình** và quân mang **huy hiệu + nhãn hình** thoáng
  qua trên token; dùng xong ⚡ về 0 và quân đó **kiệt sức** ở lượt kế tiếp
  của mình. Dải **Gợi ý biến hình** (v0.3 rút gọn) chỉ liệt kê **tên các
  hình dùng được ngay** (đủ ⚡ và có quân biến được), bấm vào tên hình để
  chọn quân và mở menu biến hình.
- **Linh khí 🔮 → Triệu hồi 6 thần thú:** tích 🔮 (tối đa 30) bằng cách ăn quân
  thường cấp ≥ 5 (+3), **hiến tế** quân của mình đang đứng trên tế đàn (+ bằng
  cấp quân đó), khi đối thủ triệu hồi (+3), đổi 2⚡ → 1🔮 (không tốn lượt) và
  +1 mỗi đầu lượt của mình. 6 thần thú — **Rồng, Phượng hoàng, T-Rex, Rùa cổ
  đại, Thương long, Ma mút băng** — xuất hiện ở tế đàn của mình (Thương long ở
  ô giữa sông), có hiệu ứng triệu hồi hologram và tiếng gầm. Mỗi loài gọi 1
  lần/người, mỗi phe tối đa 1 thần thú trên bàn. Từ v0.2, thần thú **không
  phân cấp, không Uy lực, không vòng khắc chế hệ** (hệ chỉ là nhãn): trong tầm
  tấn công ăn được mọi quân, năng lực riêng có thể hại cả quân mình. Tồn tại:
  Rùa 8, Ma Mút 6, Thương Long 6, Phượng 5, T-Rex 5, Rồng 5 lượt. Panel
  **THẦN THÚ TRÊN BÀN** (v0.3) liệt kê thần thú đang sống kèm số lượt tồn
  tại còn lại (v0.5: khi chơi online chỉ hiện thần thú của chính người xem;
  badge đếm ngược **pulse** khi còn ≤2 lượt), bấm vào một mục để chọn thần
  thú đó. Năng lực:
  Rồng **phun lửa** (v0.5: **2 lần**, 2 chế độ: thiêu 8 ô xung quanh, hoặc
  thiêu **5 ô** liên tiếp theo 1 trong **8 hướng** — ngang, dọc và chéo) —
  từ v0.3 các ô đất trúng lửa **tiếp tục
  cháy 2 lượt**: quân nào bước vào ô đang cháy bị tiêu diệt ngay (ô đích
  đang cháy hiện cảnh báo và phải bấm 2 lần mới đi vào; nước dâng của Thương
  Long dập tắt được ô cháy); Phượng **hồi sinh** 1 quân đã mất khi triệu hồi
  (quân hồi sinh mang **bảo vệ tuyệt đối** chừng nào Phượng còn trên bàn);
  Thương Long **vùng diệt** cả nhánh sông + **dâng nước**; Ma Mút **đóng
  băng sông** diệt quân trên sông + hào quang băng kề bên; Rùa **đẩy lùi dây
  chuyền** khi xuất hiện (từ v0.3 **chỉ đẩy quân địch**) + **hào quang bảo
  vệ TUYỆT ĐỐI**: mọi quân đồng minh (thường + thần thú, trừ chính Rùa)
  trong 8 ô quanh Rùa **không thể bị tiêu diệt bởi bất cứ thứ gì** — ăn
  trực tiếp, lửa Rồng và ô cháy, đóng băng sông, vùng diệt/dâng nước, tan
  băng, nước rút — và không bị hào quang băng của Ma Mút giữ chân (chuẩn
  bảo vệ này cũng áp dụng cho quân được Phượng hồi sinh); T-Rex **ăn
  chuỗi** liên tiếp trong 1 hành động.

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
- **Chơi online 2 người (v0.4):** tạo phòng bằng **mã 6 ký tự** (hoặc link
  mời `?room=MÃ`) — chủ phòng cầm Xanh, khách cầm Đỏ; không cần tài khoản,
  chỉ đặt tên hiển thị. Máy chủ realtime (Cloudflare Worker + Durable
  Object, mã nguồn ở `worker/` + `src/online/`) chạy **chính engine của
  game** để kiểm tra mọi nước đi (server-authoritative, chống gian lận);
  rớt mạng vào lại đúng ván đang dở bằng token ghế lưu trên máy; đối thủ
  mất kết nối quá 60 giây thì được nhận thắng; có Đầu hàng và Đánh lại
  (giữ nguyên màu). Chưa có xem ké / ghép trận công cộng / chat.
- **Hai luật chơi:** **Cổ điển** (chỉ Cờ Thú gốc) hoặc **Beastmorph** (đầy đủ
  ⚡/🔮) — chọn ở **màn hình mở đầu** cùng với đối thủ và mức máy.

## Màn hình mở đầu & Cẩm nang

Mở game là gặp **màn hình mở đầu**: chọn Người vs Máy (mặc định) hoặc 2 người,
mức máy, luật chơi, xem "Cách chơi nhanh" rồi bấm **Bắt đầu chơi**. Nút **Ván
mới** trong ván mở lại màn hình này. **Cẩm nang** (icon cuốn sách ở màn mở đầu
và trên thanh trên) có 3 tab tra cứu nhanh: Quân thường, Biến hình và Thần
thú — nội dung lấy thẳng từ `config/rules.json`. Tab Quân thường mở đầu bằng
dải **Chuỗi cấp độ** (Voi 8 > Sư tử 7 > … > Chuột 1). V0.5 cũng đã vá lỗi
cẩm nang không cuộn dọc được (vùng nội dung nay cuộn mượt tới cuối mọi tab,
cả desktop lẫn mobile).

## Âm thanh tùy chỉnh

Thả file MP3 của bạn vào `public/assets/audio/` với đúng tên cố định (xem
`public/assets/audio/README.md`): `background.mp3` (nhạc nền lặp vô hạn),
`transformation.mp3`, `move.mp3`, `capture.mp3`, `summon.mp3`, `victory.mp3`,
`defeat.mp3`, `invalid.mp3`. Thiếu file nào game bỏ qua im lặng file đó; mọi
âm thanh đi qua cùng công tắc **Âm thanh** (lựa chọn được ghi nhớ).

## Mobile

Dưới 820px giao diện chuyển hẳn sang bố cục điện thoại: bàn vừa bề ngang (góc
nghiêng giảm), thanh trên gọn 2 hàng, thanh thần thú vuốt ngang, drawer thông
tin thành **bottom sheet** vuốt xuống để đóng, cẩm nang toàn màn hình, kéo–thả
bằng cảm ứng. Vùng bấm tối thiểu ~44px.

Thanh thao tác: trên cùng là chip lượt + chip ⚡/🔮 và các nút icon (Cẩm nang,
Âm thanh, Hoàn tác, Ván mới); dưới bàn là Biến hình, Đổi 2⚡ → 1🔮 và các nút
hiển thị (Linh thú, Quét sáng, Phát sáng). Game tôn trọng
`prefers-reduced-motion` của hệ điều hành.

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
src/ui/       Bàn cờ hologram, HUD, drawer, cẩm nang, hiệu ứng triệu hồi (port từ reference/)
public/assets/  Ảnh quân/thần thú/địa hình + thư mục audio/ cho âm thanh tùy chỉnh
config/       rules.json — mọi con số cân bằng của game
docs/         GDD (luật), UI_SPEC, ASSETS + images/ (ảnh README)
tests/        Vitest: engine, biến hình, linh khí, thần thú, bot, UI
scripts/      selfplay.ts — bot đấu bot lấy số liệu cân bằng
reference/    Bản giao diện đã duyệt (chuẩn hình ảnh, không sửa)
```

## Phiên bản

**v0.2.0** — xem [`CHANGELOG.md`](CHANGELOG.md) và lộ trình ở
[`TASK.md`](TASK.md). Tài liệu bàn giao gốc dùng tên tạm
**ANCIENT REALMS** — đó là cùng một dự án.
