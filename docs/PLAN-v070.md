# KẾ HOẠCH v0.7.0 — Chế độ THẦN THOẠI: bàn lớn 11×13 + điểm chuyển thần thú (CHƯA LÀM — chờ Nguyen duyệt)

Nguồn: thảo luận chốt từng trục với Nguyen ngày 2026-12-09 (sau v0.6.2), trước khi cho
nhóm thần thú tiếp theo gia nhập. Nguyên tắc xuyên suốt: **Classic 9×11 giữ nguyên vẹn**
(luật, cân bằng, số liệu); mọi cơ chế trong tài liệu này CHỈ áp cho chế độ Thần Thoại.
Mọi con số cân bằng nằm ở `config/rules.json` — engine đọc thông số theo chế độ từ
config, không code cứng. Chế độ là **tham số của state** (`mode`) để bản online sau này
áp dụng lại được. Các tọa độ trong mục B/D đã được **Nguyen DUYỆT nguyên trạng ngày
2026-12-09** (ghi ở mục N, tiểu mục "Bổ sung 2026-12-09").

Quy ước tọa độ dùng chung: `(c, r)` — c = cột 0..10 trái→phải, r = hàng 0..12 trên→dưới
theo hệ tọa độ thật của engine (như Classic: hàng 0 = đáy phe Đỏ `o`, hàng 12 = đáy phe
Xanh `m`). Đối xứng giữa hai phe là **đối xứng quay 180°**: `(c, r) ↔ (10−c, 12−r)`.

## A. Khung chế độ & phạm vi phát hành

- Danh sách chế độ (ruleset) ở màn hình ván mới: **Cổ điển** (cờ thú gốc) /
  **Beastmorph** (9×11 hiện tại) / **Thần Thoại** (11×13, bản này). Thần Thoại dùng
  toàn bộ hệ biến hình + thần thú của Beastmorph, cộng các luật mở rộng ở các mục dưới.
- Phạm vi v0.7.0: Thần Thoại chơi được ở **Người vs Máy** và **2 người cùng máy**.
  **Online cho Thần Thoại KHÔNG thuộc phạm vi bản này** (để bản kế tiếp) — nhưng engine
  phải giữ `mode` là tham số của state ngay từ bản này, không hardcode theo mode ở UI.
- v0.7.0 chạy với **6 thần thú hiện có** (Rùa cổ đại, Ma Mút băng, Thương Long,
  Phượng Hoàng, T-Rex, Rồng). Sóng thần thú mới đi ở đợt sau (mục L).

## B. Bàn cờ 11×13 — hình học & tọa độ ĐÃ DUYỆT (2026-12-09)

### B1. Khung bàn
- Kích thước: **11 cột × 13 hàng** (143 ô). Hàng nhà mỗi phe: **6 hàng** — Đỏ hàng 0–5,
  Xanh hàng 7–12; **hàng 6 là hàng giữa trung tính** (Classic: 5 + 1 + 5 = 11 hàng →
  Thần Thoại: 6 + 1 + 6 = 13 hàng). `owner_by_row`: `o: [0..5]`, `neutral: [6]`,
  `m: [7..12]`.
- Hệ quả phái sinh cần áp theo: luật "nửa bàn phe mình" của Tượng tướng + Sĩ (v0.5)
  trong Thần Thoại = 6 hàng nhà của phe đó, **không gồm hàng giữa 6** (đúng cách hiểu
  đã áp ở Classic: 5 hàng nhà, không gồm hàng 5).

### B2. Sông — 2 nhánh kéo dài (tọa độ ĐÃ DUYỆT 2026-12-09)
Giữ cấu trúc Classic (mỗi nhánh rộng 2 cột × 3 hàng, ôm hàng giữa và lấn 1 hàng vào
lãnh địa mỗi phe), dịch sang lưới mới:
- Nhánh **L**: cột **1–2**, hàng **5–7**.
- Nhánh **R**: cột **8–9**, hàng **5–7**.
(Hai nhánh đối xứng quay 180° với nhau; bờ ngoài giữ 1 cột đất ở cột 0 và cột 10 như
Classic.) Định nghĩa nhánh trong config (`river_branches`) cập nhật theo tọa độ này —
mọi cơ chế theo nhánh (Thương Long, Ma Mút đóng băng) tự chạy theo, không sửa luật.
Sư tử/Hổ nhảy sông: hình học nhảy giữ nguyên luật (nhảy dọc/ngang qua nhánh, bị Chuột
chặn) — chỉ thay đổi kích thước vùng nước nó áp lên.

### B3. Hang, bẫy, tế đàn (tọa độ ĐÃ DUYỆT 2026-12-09 — giữ cấu trúc Classic)
- Hang: Đỏ **(5, 0)**, Xanh **(5, 12)** (cột giữa như Classic).
- Bẫy (3/phe, quanh hang như Classic): Đỏ **(4, 0), (6, 0), (5, 1)**;
  Xanh **(4, 12), (6, 12), (5, 11)**.
- Tế đàn (2/phe, như Classic): Đỏ **(1, 1), (9, 1)**; Xanh **(1, 11), (9, 11)**.
  (Triệu hồi mặc định vẫn ở tế đàn phe mình khi trống — `defaultSpawn` không đổi.)

### B4. Hai cụm rừng tự nhiên ở khu trung lập (tọa độ ĐÃ DUYỆT 2026-12-09)
Mỗi cụm **2×2 = 4 ô đất**, đặt ôm hàng giữa ở trung tâm bàn, hai cụm đối xứng quay 180°:
- Cụm A: **(3, 5), (4, 5), (3, 6), (4, 6)**.
- Cụm B: **(6, 6), (7, 6), (6, 7), (7, 7)**.
Không chồng sông (cột 1–2 / 8–9), không chồng hang/bẫy/tế đàn. Luật rừng áp tại các ô
này: xem mục E.

### B5. Chuỗi bản đồ đã duyệt (để đưa vào `board.map` của chế độ Thần Thoại)
```
r0:  ....BHB....
r1:  .T...B...T.
r2:  ...........
r3:  ...........
r4:  ...........
r5:  .~~RR...~~.
r6:  .~~RR.RR~~.
r7:  .~~...RR~~.
r8:  ...........
r9:  ...........
r10: ...........
r11: .T...B...T.
r12: ....BHB....
```
(`.` đất, `H` hang, `B` bẫy, `T` tế đàn, `R` rừng, `~` sông — cùng bảng chú giải Classic.
Chuỗi này đối xứng quay 180° tuyệt đối, đã kiểm tra tay từng ô.)

## C. Góc nhìn bàn theo ghế (chuẩn dự án — bắt buộc)

- Bàn 11×13 hiển thị **từ phía người chơi ở mọi ghế**: quân của người xem ở dưới gần
  mình, quân địch ở xa. Ghế đối diện được quay 180° qua **ánh xạ hiển thị**
  (display mapping như bản vá v0.4.2), **không** dùng CSS transform lật bàn.
- Màu sắc và luật quân **không đổi** khi quay góc nhìn; hình thú quay mặt về phía đối
  thủ theo ghế đang xem (dùng biến thể mặt trước/sau như hiện tại).
- Mọi lựa chọn theo hướng/nhánh trong UI kỹ năng (nhánh sông của Ma Mút/Thương Long,
  hướng dải lửa của Rồng, hướng tạo rừng/hang của các thần thú đợt sau…) phải hiểu theo
  **màn hình của người chọn** rồi dịch sang tọa độ thật theo viewSide — giữ nguyên bài
  học A2 của v0.5 cho lưới mới.
- Kiểm chứng bắt buộc trước phát hành: **đi một nước thật từ mỗi ghế** trên trình duyệt
  thật (cả chạm và kéo thả) và xác nhận ô đáp đúng ô người chơi chỉ định; chụp ảnh hai
  ghế đặt cạnh nhau để đối chiếu đối xứng.

## D. Đội hình xuất phát 12 quân/phe (tọa độ ĐÃ DUYỆT 2026-12-09)

Mỗi phe 12 quân: Chuột ×2, Mèo ×2, Sói ×2, Chó ×2, Báo ×1, Hổ ×1, Sư tử ×1, Voi ×1.
Thang cấp 1–8 không đổi. Đội hình Đỏ (hàng 0–3, không quân nào đứng trên hang/bẫy/tế
đàn); Xanh là ảnh quay 180° của Đỏ.

| Quân | Cấp | Đỏ (o) | Xanh (m) |
|---|---|---|---|
| Sư tử | 7 | (2, 0) | (8, 12) |
| Hổ | 6 | (8, 0) | (2, 12) |
| Chó #1 | 4 | (3, 1) | (7, 11) |
| Mèo #1 | 2 | (7, 1) | (3, 11) |
| Chuột #1 | 1 | (2, 2) | (8, 10) |
| Báo | 5 | (4, 2) | (6, 10) |
| Sói #1 | 3 | (6, 2) | (4, 10) |
| Voi | 8 | (8, 2) | (2, 10) |
| Chuột #2 | 1 | (3, 3) | (7, 9) |
| Sói #2 | 3 | (5, 3) | (5, 9) |
| Chó #2 | 4 | (7, 3) | (3, 9) |
| Mèo #2 | 2 | (9, 3) | (1, 9) |

Hàng 4 (Đỏ) / hàng 8 (Xanh) để trống làm vùng đệm trước sông (hàng 5–7) — cùng nhịp
với Classic (đội hình 3 hàng, 1 hàng đệm, rồi tới sông).

## E. Hai loại rừng — rừng tự nhiên & rừng Ngưu Lộc tạo (TÁCH RIÊNG — Nguyen chốt 2026-12-09)

Nguyen chốt (2026-12-09): rừng tự nhiên trên bàn Thần Thoại và rừng do Ngưu Lộc tạo là
**HAI LOẠI KHÁC NHAU** — không dùng chung một luật rừng. Tách như sau:

### E1. Rừng tự nhiên — ĐỊA HÌNH của bàn

- Là **địa hình cố định của bàn**: có sẵn từ đầu ván (2 cụm ở mục B4), **không ai tạo
  ra, không hết hạn, không bị phá**. Địa hình là trung tính — hiệu ứng địa hình áp cho
  quân của bất kỳ phe nào đang đứng trong rừng: quân đứng **trong ô rừng tự nhiên**
  được **+1 cấp** khi tính ăn/bị ăn, và **không thể bị quân biến hình ăn**. Quân biến
  hình **không được di chuyển vào** ô rừng tự nhiên.
- **Đã chốt (câu 6 — áp cho loại rừng này): lửa Rồng chỉ tác động lên quân cờ, không
  tác động địa hình** — lửa Rồng thiêu quân đứng trong rừng tự nhiên theo luật lửa như
  thường, nhưng **ô rừng tự nhiên trúng lửa vẫn là rừng, không cháy mất**.
- ⚠️ **Gắn cờ (chờ Nguyen xác nhận):** cơ chế lửa Rồng **phá băng sông** đang chạy ở
  Classic là hành vi hiện hành riêng — PLAN giữ nguyên như hiện hành, KHÔNG tự ý thay
  đổi. Nếu Nguyen muốn áp nguyên tắc "lửa không tác động địa hình" tuyệt đối sang cả
  băng sông thì cần anh xác nhận riêng.

### E2. Rừng Ngưu Lộc tạo — HIỆU ỨNG (đợt sau, ghi luật ngay từ bây giờ)

- Không phải địa hình mà là **hiệu ứng** do Ngưu Lộc tạo ra, mang đúng luật rừng trong
  hồ sơ Ngưu Lộc đã chốt: **đồng minh** đứng **trong rừng hoặc kề Ngưu Lộc** được
  **+1 cấp** và **không thể bị quân biến hình ăn** (quân thường vẫn ăn theo luật cấp
  trên cấp đã +1); quân biến hình **không được di chuyển vào** ô rừng tạo.
- **Đã chốt (câu 5 — áp cho loại rừng này):** Chuột đứng trong rừng Ngưu Lộc tạo (cấp
  hiệu dụng 2 nhờ +1) **VẪN ăn được Voi** — luật đặc biệt Chuột–Voi thắng thay đổi cấp
  hiệu dụng.
- **BỊ Rồng thiêu cháy như bình thường (Nguyen chốt 2026-12-09):** ô rừng tạo nào nằm
  trong vùng lửa của Rồng thì **ô đó mất rừng tạo** (quân đứng trên ô vẫn phân giải
  theo luật lửa như thường). Nếu ô đó đồng thời là rừng tự nhiên thì chỉ lớp hiệu ứng
  bị đốt mất — địa hình rừng tự nhiên bên dưới vẫn còn. Hệ quả: **Rồng là đối sách tự
  nhiên với Ngưu Lộc** — lửa dọn được rừng nó tạo, nhưng không phá được rừng của bàn.
- Tương tác chồng lấp: Ngưu Lộc tạo rừng chồng lên ô đã là rừng tự nhiên thì phần tạo
  thêm **không có tác dụng gì trên ô đó** (ô đã là rừng theo địa hình; hiệu ứng tạo
  không cộng dồn, không thay đổi ô đó). Khi rừng tạo hết hạn/bị đốt/rút đi, chỉ lớp
  hiệu ứng do Ngưu Lộc tạo bị gỡ; ô rừng tự nhiên giữ nguyên là rừng. Hệ quả kỹ thuật:
  state phải ghi **nguồn gốc từng ô rừng** (tự nhiên / thần thú tạo + của thần thú
  nào) — đưa vào thiết kế state ngay từ v0.7.0 dù Ngưu Lộc chưa vào, tránh phải vá
  state ở đợt sau.

## F. Hai đường thắng

1. **Vào hang địch** (đường chính, giữ nguyên): quân thường vào hang địch là thắng.
2. **Diệt sạch quân thường của địch** (đường phụ, công nhận chính thức ở Thần Thoại):
   phe nào mất **toàn bộ quân thường** là **thua ngay tại thời điểm quân thường cuối
   cùng bị tiêu diệt**, dù thần thú của phe đó còn trên bàn (thần thú là vũ khí thuê,
   không phải quân giữ ván — ván kết thúc ngay, thần thú còn lại không cứu được).
   - Thời điểm kiểm tra: sau khi phân giải trọn vẹn mỗi hành động/hiệu ứng (kể cả khi
     quân thường cuối cùng chết trong lượt của đối phương vì đòn diện rộng, vùng diệt,
     ô cháy… — thua ngay, không chờ tới lượt mình).
   - Ghi chú kỹ thuật: `winConditions.opponentHasNoNormalPieces` trong config hiện
     **đã mang giá trị `true`** — ở Thần Thoại, đường thắng này phải được hiển thị và
     thông báo rõ (banner thắng ghi lý do "diệt sạch quân thường"), không để là luật
     ngầm.
- Các luật hòa hiện tại (pass liên tiếp đạt giới hạn → hòa; hết giới hạn lượt tính
  điểm theo tổng cấp) giữ nguyên cơ chế; giới hạn lượt cho Thần Thoại **đã chốt
  (2026-12-09): 150 lượt/phe** (nâng từ 100 của Classic — xem mục M câu 4).

## G. Điểm chuyển & leo thang linh khí — định nghĩa chính xác

**Điểm chuyển** là một cờ trạng thái duy nhất trong state (`escalated`), đặt **một lần**
trong ván, không bao giờ tắt lại.

- **Kích hoạt:** khi thần thú **đầu tiên** trong ván **ngã xuống**. "Ngã xuống" gồm cả
  hai đường rời bàn: **bị tiêu diệt** (bị ăn, trúng hiệu ứng diện rộng, vùng diệt sông,
  nuốt chửng, tan băng, ô cháy… — bất kỳ nguyên nhân nào) **hoặc hết hạn tồn tại**.
  Không tính: thần thú chưa từng xuất hiện; việc triệu hồi tự nó không kích hoạt.
  Trường hợp biên (đã chốt 2026-12-09): thần thú ngã ngay trong chính hành động nó
  được triệu hồi (ví dụ bị hiệu ứng đang chờ xử lý) vẫn tính là đã ngã và **kích hoạt
  điểm chuyển** bình thường.
- **Hệ quả 1 — thu nhập linh khí ×2 (áp cả hai phe, tới hết ván):** kể từ khi cờ đặt,
  mọi khoản **thu nhập linh khí thụ động theo lượt** (`spirit.gain.passivePerOwnTurn`,
  hiện 1🔮/lượt phe mình) được **nhân đôi (→ 2🔮)** cho cả hai phe. Thời điểm bắt đầu:
  khoản thu nhập thụ động đầu tiên được cộng **sau thời điểm cờ đặt** đã được nhân đôi
  (kể cả nếu đó là lượt của phe không làm thần thú ngã). **Phạm vi đã chốt
  (2026-12-09):** CHỈ nhân đôi nguồn thụ động; các nguồn chủ động (ăn quân cấp ≥5 +3,
  hiến tế ở tế đàn, quy đổi ⚡→🔮, phản ứng khi địch triệu hồi +3) **không nhân đôi**,
  giữ nguyên giá trị — lý do: giữ nhịp chủ động theo thiết kế riêng, tránh lạm phát
  kép cuối trận. Trần linh khí giữ **30🔮**; ⚡ giữ nguyên cơ chế Classic.
- **Hệ quả 2 — mở khóa cổ thần (áp cả hai phe):** trước điểm chuyển, **cổ thần bị khóa,
  không triệu hồi được** — cổ thần gồm **Rồng** và **Hỗn Độn** (đợt sau). Sau điểm
  chuyển, cả hai phe đều triệu hồi được cổ thần, hiệu lực ngay từ hành động triệu hồi
  hợp lệ đầu tiên sau khi cờ đặt. T-Rex ở **tầng thường** (đã chốt 2026-12-09 — được
  gọi trước điểm chuyển); cổ thần chỉ gồm Rồng và Hỗn Độn. Ghi chú phân loại của
  Nguyen (2026-12-09): T-Rex thuộc **nhóm cá thể mạnh nhất của tầng thường** vì có kỹ
  năng Chain Capture — mạnh nhất tầng thường nhưng vẫn không vào cổ thần.
- **Hệ quả 3 — tối đa 2 thần thú/phe cùng lúc:** trước điểm chuyển,
  `maxLegendsOnBoardPerSide = 1` như Classic. Sau điểm chuyển, giới hạn nâng lên **2**
  — chỉ áp cho các lần triệu hồi thực hiện sau điểm chuyển (không có tình huống vượt
  giới hạn hồi tố vì trước đó mỗi phe tối đa 1). Luật mỗi loài 1 lần/ván/phe
  (`oncePerSpeciesPerPlayer`) không đổi ở cả hai giai đoạn.
- **Thông báo:** tại thời điểm kích hoạt phải có banner/hiệu ứng rõ ràng cho cả hai
  người chơi (ví dụ "Một thần thú đã ngã — trời đất biến động: linh khí chảy gấp đôi,
  cổ thần thức tỉnh") + ghi vào nhật ký nước đi. Tracker và panel triệu hồi cập nhật
  trạng thái khóa cổ thần ngay lập tức.

## H. Tương tác cần làm rõ — hướng xử lý đề xuất

### H1. Hỗn Độn trong chế độ Thần Thoại
Hồ sơ Hỗn Độn đã chốt đủ (tóm tắt ở Phụ lục — **không thiết kế lại ở đây**). Trong Thần
Thoại nó là cổ thần: bị khóa trước điểm chuyển; giá 30🔮 = đúng trần nên muốn gọi phải
tích đầy kho — sau điểm chuyển thu nhập ×2 giúp đường tới 30 khả thi trong ván 70–100
lượt. Bị động nuốt chửng và bảng tung xu chạy theo đúng hồ sơ phụ lục.

### H2. Combo Rùa bảo hộ + quân đứng kề Hỗn Độn
Hào quang Rùa cho **bảo vệ tuyệt đối** — và bảo vệ tuyệt đối là **ngoại lệ duy nhất**
của nuốt chửng (đã chốt). Hệ quả: đồng minh đứng trong hào quang Rùa thì đứng kề Hỗn
Độn mà **không bị nuốt** — đây là combo hợp lệ, có chủ đích, và là cách duy nhất cho
quân đứng cạnh Hỗn Độn an toàn. Ngược lại Hỗn Độn của chính phe đó nếu nằm trong hào
quang Rùa phe mình thì không bị tiêu diệt bởi tác nhân bên ngoài (kể cả ăn trực tiếp —
theo đúng chuẩn bảo vệ tuyệt đối hiện tại). **Đã chốt (2026-12-09): bảo vệ tuyệt đối
đứng vững trong MỌI trường hợp** — kể cả hiệu ứng tự hại từ chính đồng xu của Hỗn Độn
(mặt úp): mặt úp **không xuyên** bảo vệ tuyệt đối trên quân của chính phe triệu hồi.
Bảo vệ tuyệt đối là ngoại lệ duy nhất và tuyệt đối đối với **mọi** hiệu ứng diệt của
Hỗn Độn (nuốt chửng, các mặt úp diện rộng như "Nuốt kẻ mạnh"…), không phân biệt hiệu
ứng đó đang hại địch hay hại chính chủ. Hệ quả: combo Rùa + Hỗn Độn càng mạnh — quân
mình được bảo hộ không chỉ đứng kề Hỗn Độn an toàn mà còn sống qua cả các mặt úp diện
rộng của chính nó.

### H3. Đường thắng diệt sạch quân thường × thần thú còn sống
Đã định nghĩa ở mục F: mất hết quân thường là thua ngay dù thần thú còn. Hệ quả phụ cần
ghi rõ cho người chơi trong cẩm nang: cuối ván, giữ lại ít nhất một quân thường là điều
kiện sống còn — thần thú mạnh đến đâu cũng không thay được.

### H4. Chim Lạc Việt dịch chuyển vào rừng (đợt sau — ghi hướng ngay)
Dịch chuyển của Chim Lạc Việt tuân theo luật đích của chính nó (không vào hang, không
vào bẫy, không đáp lên quân địch). Đề xuất: ô rừng là đích hợp lệ cho quân thường được
dịch chuyển (quân đó hưởng luật rừng từ khi đứng vào); nếu quân được dịch chuyển đang ở
dạng **biến hình**, ô rừng **không** là đích hợp lệ (nhất quán với luật "quân biến hình
không di chuyển vào rừng" — dịch chuyển vẫn là một hình thức vào rừng).

### H5. Ngưu Lộc tạo rừng chồng rừng tự nhiên
Đã xử lý ở mục E2: theo khung hai loại rừng (Nguyen chốt 2026-12-09), ô đã là rừng tự
nhiên thì phần rừng tạo chồng lên **không có tác dụng gì trên ô đó** — không cộng dồn,
không thay đổi ô; khi lớp hiệu ứng bị gỡ (hết hạn / bị lửa đốt) ô vẫn là rừng tự nhiên.
State ghi nguồn gốc từng ô rừng ngay từ v0.7.0.

## I. Phạm vi code

- **Config (`config/rules.json`):** thêm khối thông số theo chế độ cho Thần Thoại (bàn
  11×13 + `map`, `owner_by_row`, `river_branches`, đội hình xuất phát 12 quân, thông số
  điểm chuyển: nguồn thu nhập được nhân đôi + hệ số ×2, danh sách cổ thần, giới hạn thần
  thú trước/sau điểm chuyển). Số liệu Classic giữ nguyên, không sửa.
- **Engine (`src/engine/`):** đọc thông số theo `state.mode`; thêm cờ `escalated` +
  xử lý đặt cờ trong luồng phân giải khi thần thú rời bàn (cả chết lẫn hết hạn — mọi
  đường rời bàn phải đi qua một điểm kiểm tra duy nhất để không sót trường hợp); luật
  triệu hồi đọc giới hạn thần thú + khóa cổ thần theo cờ; thu nhập thụ động đọc hệ số
  theo cờ; kiểm tra đường thắng diệt sạch quân thường sau mỗi lần phân giải hiệu ứng.
  Chế độ là tham số state — online bản sau dùng lại nguyên trạng.
- **UI:** màn hình bắt đầu/hộp thoại ván mới thêm lựa chọn chế độ **Thần Thoại** —
  dialog tuân quy ước dự án: **chặn chiều cao dưới chiều cao màn hình, nội dung cuộn
  bên trong, z-index trên header**, kiểm ở viewport **1366×600** với danh sách lựa chọn
  dài nhất. Panel triệu hồi: cổ thần hiển thị trạng thái **bị khóa** trước điểm chuyển
  (mờ + ghi chú "mở khóa khi thần thú đầu tiên ngã"); banner điểm chuyển; **tracker
  thần thú hiển thị được 2 thần thú/phe** sau điểm chuyển.
- **Cẩm nang (`src/ui/book.ts` + nội dung):** thêm mục chế độ Thần Thoại — bàn 11×13,
  rừng tự nhiên, hai đường thắng, điểm chuyển và ba hệ quả, lưu ý giữ quân thường
  (mục H3).
- **Bot:** xem mục J.

## J. Bot trên bàn lớn & mục tiêu tự chơi

- Bàn 143 ô, 24 quân, thêm hành động thần thú → hệ số rẽ nhánh tăng mạnh. Bot hiện tại
  (alpha-beta độ sâu 1/2/3, `maxThinkMs` 1500) có nguy cơ vượt ngân sách thời gian ở
  độ sâu 3 trên bàn lớn. Đề xuất: giữ nguyên 3 cấp độ nhưng **giới hạn theo thời gian
  là chuẩn chính** (iterative deepening dừng ở `maxThinkMs`, dùng kết quả độ sâu hoàn
  thành gần nhất) + sắp xếp thứ tự nước đi (ăn quân trước) để cắt tỉa hiệu quả; thông
  số độ sâu theo chế độ nằm ở config. Không đổi hành vi bot ở Classic.
- **Mục tiêu tự chơi (selfplay) cho v0.7.0 — đề xuất, chờ Nguyen duyệt ngưỡng:**
  - Độ dài ván trung vị trong khoảng **70–100 lượt** (mục tiêu thiết kế của chế độ).
  - Tổng số thần thú xuất hiện trung bình **≥ 3/ván** hai phe cộng lại; cổ thần (Rồng)
    xuất hiện trong **≥ 30%** số ván (chứng tỏ điểm chuyển mở được và trần 30 với tới
    được sau leo thang).
  - Điểm chuyển kích hoạt trong **≥ 80%** số ván (nếu thấp hơn hẳn, cần xem lại nhịp
    triệu hồi thần thú đầu tiên).
  - Tỉ lệ thắng của phe đi trước trong biên **45–55%**; tỉ lệ hòa không vượt quá
    Classic một cách bất thường.
  - Bot không nước nào vượt `maxThinkMs` trên máy kiểm chứng.

## K. Kế hoạch kiểm chứng

1. **Test đơn vị từng cơ chế:** hình học bàn mới (sông/hang/bẫy/tế đàn/rừng đúng tọa
   độ config; đối xứng quay 180° của toàn bộ bản đồ + đội hình); luật rừng (+1 cấp,
   miễn ăn bởi biến hình, cấm biến hình vào); điểm chuyển kích hoạt bởi **cả hai**
   đường (thần thú bị diệt / thần thú hết hạn) và **chỉ một lần**; thu nhập ×2 bắt đầu
   đúng thời điểm (khoản thụ động đầu tiên sau cờ đặt, cho cả hai phe); khóa cổ thần
   trước điểm chuyển + mở sau; giới hạn 1 → 2 thần thú khi triệu hồi sau điểm chuyển;
   đường thắng diệt sạch quân thường kích hoạt **ngay trong lượt đối phương** khi quân
   thường cuối chết vì hiệu ứng; luật nửa bàn của Tượng tướng/Sĩ trên 13 hàng; nhảy
   sông của Sư tử/Hổ trên nhánh sông mới.
2. **Tự chơi cân bằng:** chạy selfplay theo mục J, báo cáo số đo thật đối chiếu ngưỡng
   (không đạt ngưỡng thì ghi rõ, không tự kết luận đạt).
3. **Trình duyệt thật, hai ghế:** đi nước thật từ ghế Xanh và ghế Đỏ (chạm + kéo thả),
   kiểm ánh xạ hiển thị; dialog chọn chế độ ở **1366×600**; panel triệu hồi trước/sau
   điểm chuyển; banner điểm chuyển xuất hiện đúng lúc thần thú đầu tiên ngã.
4. **Ảnh trước/sau cho hiệu ứng không gian:** cụm rừng hiển thị trên bàn; trạng thái
   khóa/mở của cổ thần trong panel; banner điểm chuyển — ảnh sau phải cho thấy thay đổi
   thật so với ảnh trước, và highlight nào dễ đọc nhầm thành hiệu ứng phải được làm mờ
   hoặc loại khỏi khung hình kiểm chứng.
5. **Phiên bản:** trường `version` trong `config/rules.json` và các trường phiên bản
   liên quan khớp số bản phát hành trước khi đăng (bài học các đợt trước).

## L. Lộ trình sóng thần thú

- **v0.7.0 (bản này):** khung Thần Thoại chạy với **6 thần thú hiện có** — mục đích là
  kiểm chứng khung (bàn, điểm chuyển, nhịp ván) trước khi thêm biến số mới.
- **Đợt ngay sau (trên khung mới):** **Ngưu Lộc** + **Chim Lạc Việt** gia nhập (Nguyen
  đã xác nhận hai con này cho bản cập nhật tiếp theo, 2026-12-08) — kèm các tương tác
  rừng/dịch chuyển đã ghi hướng ở mục E/H4/H5.
- **Tiếp nữa:** **Hỗn Độn** gia nhập với hồ sơ đã chốt đủ (Phụ lục) — nó là cổ thần nên
  tự khớp luật khóa trước điểm chuyển của mục G.
- Các ứng viên sáng giá còn lại (Hồ Ly Chín Đuôi, Địa Long, Tỳ Hưu, Ankylosaurus) chưa
  có lịch — không thuộc phạm vi tài liệu này.

## M. Câu hỏi mở (ĐÃ CHỐT TOÀN BỘ 10/10 câu — 2026-12-09)

1. **Tọa độ ở mục B/D** — **ĐÃ CHỐT (2026-12-09): Nguyen duyệt nguyên trạng** (sông
   cột 1–2 & 8–9 hàng 5–7; rừng cụm A/B; hang/bẫy/tế đàn; đội hình 12 quân từng ô).
2. **Phạm vi ×2 của leo thang** — **ĐÃ CHỐT (2026-12-09): chỉ thu nhập linh khí thụ
   động mỗi lượt**; các nguồn linh khí khác không nhân đôi (đã khóa vào mục G).
3. **T-Rex ở tầng thường** — **ĐÃ CHỐT (2026-12-09): tầng thường** (gọi được trước
   điểm chuyển); cổ thần chỉ gồm Rồng + Hỗn Độn (đã khóa vào mục G). Nguyen bổ sung
   ghi chú phân loại: T-Rex thuộc **nhóm cá thể mạnh nhất của tầng thường** vì có kỹ
   năng Chain Capture.
4. **Giới hạn lượt của Thần Thoại** — **ĐÃ CHỐT (2026-12-09): theo đề xuất — nâng
   lên 150 lượt/phe** (Classic là 100) để ván không bị cắt bởi đồng hồ trước khi vào
   giai đoạn cổ thần (đã khóa vào mục F).
5. **Chuột trong rừng (cấp hiệu dụng 2 nhờ +1) còn ăn được Voi không?** —
   **ĐÃ CHỐT (2026-12-09): VẪN ăn được Voi** theo luật Chuột–Voi — luật đặc biệt
   Chuột–Voi thắng thay đổi cấp hiệu dụng (đã khóa vào mục E).
6. **Lửa Rồng có phá ô rừng không?** — **ĐÃ CHỐT (2026-12-09): lửa Rồng chỉ tác
   động lên quân cờ, không tác động địa hình** — ô rừng trúng lửa vẫn là rừng, quân
   trong đó vẫn phân giải như thường theo luật lửa + luật rừng (đã khóa vào mục E;
   riêng cơ chế phá băng sông hiện hành ở Classic có ghi chú gắn cờ ở mục E, chờ
   Nguyen xác nhận nếu muốn áp nguyên tắc này tuyệt đối sang cả băng). **Lưu ý bổ
   sung 2026-12-09:** chốt này áp cho **rừng tự nhiên** (địa hình); **rừng Ngưu Lộc
   tạo là hiệu ứng nên BỊ Rồng thiêu cháy như bình thường** — xem ghi chú bổ sung ở
   cuối mục này và mục E2.
7. **Mặt úp của chính Hỗn Độn có xuyên bảo vệ tuyệt đối trên chính nó không?** —
   **ĐÃ CHỐT (2026-12-09): KHÔNG xuyên.** Bảo vệ tuyệt đối đứng vững trong mọi trường
   hợp, kể cả khi Hỗn Độn hại chính phe triệu hồi (đã khóa vào mục H2).
8. **Thần thú ngã ngay trong hành động được triệu hồi** có kích hoạt điểm chuyển
   không? — **ĐÃ CHỐT (2026-12-09): theo đề xuất — CÓ kích hoạt** (đã khóa vào mục G).
9. **Ô rừng ở rìa nhà trong bản đồ Classic** (các ô `R` ở hàng 2/8 của Classic) —
   **ĐÃ CHỐT (2026-12-09): xác nhận theo đề xuất — KHÔNG mang sang Thần Thoại** (chỉ
   giữ 2 cụm rừng trung lập cho sạch bàn).
10. **Cách hiểu nước thay thế của Hỗn Độn** (một lượt chọn lăn Hỗn Độn thay cho tung
    xu, lượt đó mất lần tung) — **ĐÃ CHỐT (2026-12-09): Nguyen XÁC NHẬN cách hiểu
    này đúng** (đã khóa vào Phụ lục Hỗn Độn).

**Bổ sung 2026-12-09:** tách rừng tự nhiên / rừng Ngưu Lộc tạo thành hai loại khác
nhau (không dùng chung một luật rừng) — xem mục E (E1/E2) và quyết định 19–20 ở mục N.
Theo đó: câu 5 áp cho rừng Ngưu Lộc tạo; câu 6 áp cho rừng tự nhiên.

## N. QUYẾT ĐỊNH CỦA NGUYEN (2026-12-09 — chốt miệng từng trục)

1. **Bàn:** 11×13 cho chế độ Thần Thoại; sông giữ 2 nhánh kéo dài theo bàn; thêm 2 cụm
   rừng tự nhiên đối xứng ở khu trung lập (mỗi cụm ~2×2, theo luật rừng của Ngưu Lộc);
   hang + 3 bẫy mỗi phe giữ cấu trúc.
2. **Quân số:** 12 quân/phe — nhân đôi nhóm yếu (Chuột, Mèo, Sói, Chó ×2), nhóm mạnh
   ×1 (Báo, Hổ, Sư tử, Voi); thang cấp 1–8 không đổi.
3. **Điều kiện thắng:** hai đường — vào hang địch (chính) + diệt sạch quân thường của
   địch (thua ngay khi mất hết quân thường, dù thần thú còn trên bàn).
4. **Leo thang:** khi thần thú đầu tiên ngã xuống (chết hoặc hết hạn), thu nhập linh
   khí của cả hai phe ×2 tới hết ván; trần linh khí giữ 30; ⚡ giữ cơ chế Classic;
   mục tiêu ván 70–100 lượt.
5. **Một điểm chuyển duy nhất:** trước điểm chuyển — tối đa 1 thần thú/phe trên bàn +
   cổ thần (Rồng, Hỗn Độn) bị khóa; sau điểm chuyển — mở cổ thần + tối đa 2 thần thú/phe
   cùng lúc. Mỗi loài vẫn 1 lần/ván/phe.
6. **Khung:** Classic 9×11 giữ nguyên vẹn; Thần Thoại là chế độ riêng, ra mắt ở Người
   vs Máy + 2 người cùng máy; online cho Thần Thoại để bản kế tiếp.
7. **Tên chế độ:** "Thần Thoại" (Nguyen chọn trong buổi thảo luận 2026-12-09).

### Bổ sung 2026-12-09 (Nguyen duyệt PLAN — khóa 4 câu hỏi mở ở mục M)

8. **Tọa độ mục B/D: ĐƯỢC DUYỆT nguyên trạng** — sông, rừng, hang/bẫy/tế đàn và đội
   hình 12 quân giữ đúng tọa độ đã đề xuất trong tài liệu này.
9. **Phạm vi ×2 leo thang: CHỈ thu nhập linh khí thụ động mỗi lượt** — các nguồn linh
   khí khác (ăn quân, hiến tế, quy đổi, phản ứng khi địch triệu hồi…) không nhân đôi.
10. **T-Rex ở tầng thường** — cổ thần chỉ gồm Rồng + Hỗn Độn.
11. **Bảo vệ tuyệt đối đứng vững trong MỌI trường hợp** — mặt úp tự hại của Hỗn Độn
    KHÔNG xuyên bảo vệ tuyệt đối trên quân của chính phe triệu hồi; bảo vệ tuyệt đối
    là ngoại lệ duy nhất và tuyệt đối đối với mọi hiệu ứng diệt của Hỗn Độn.

### Bổ sung lần 2 — 2026-12-09 (Nguyen chốt tiếp các câu hỏi mở ở mục M)

12. **Giới hạn lượt của Thần Thoại: 150 lượt/phe** (theo đề xuất, câu 4) — nâng từ
    100 của Classic, hết giới hạn thì tính điểm theo tổng cấp như luật hòa hiện tại.
13. **Thần thú ngã ngay trong hành động được triệu hồi: CÓ kích hoạt điểm chuyển**
    (theo đề xuất, câu 8).
14. **Ô rừng rìa nhà của Classic: KHÔNG mang sang Thần Thoại** (xác nhận theo đề
    xuất, câu 9) — bản đồ Thần Thoại chỉ có 2 cụm rừng trung lập.
15. **Nước thay thế của Hỗn Độn: XÁC NHẬN** (câu 10) — một lượt có thể chọn lăn Hỗn
    Độn thay cho tung xu, và lượt đó mất lần tung.
16. **Ghi chú phân loại T-Rex** (bổ sung cho quyết định 10): T-Rex thuộc **nhóm cá
    thể mạnh nhất của tầng thường** vì có kỹ năng Chain Capture.

### Bổ sung lần 3 — 2026-12-09: khóa toàn bộ PLAN

17. **Chuột trong rừng VẪN ăn được Voi** (câu 5) — Chuột đứng trong rừng có cấp hiệu
    dụng 2 nhờ +1 của luật rừng, nhưng luật đặc biệt Chuột–Voi thắng thay đổi cấp
    hiệu dụng, nên Chuột trong rừng vẫn ăn được Voi như thường.
18. **Lửa Rồng chỉ tác động lên quân cờ, không tác động địa hình** (câu 6) — lửa
    Rồng không phá ô rừng; ô rừng trúng lửa vẫn là rừng. (Cơ chế lửa phá băng sông
    hiện hành ở Classic giữ nguyên như hiện hành — xem ghi chú gắn cờ ở mục E.)

### Bổ sung lần 4 — 2026-12-09: tách hai loại rừng

19. **Rừng tự nhiên ≠ rừng Ngưu Lộc tạo:** hai loại rừng là HAI LOẠI KHÁC NHAU, không
    dùng chung một luật rừng (cấu trúc hai loại đã khóa vào mục E1/E2).
20. **Lửa và hai loại rừng:** rừng tự nhiên là **ĐỊA HÌNH** cố định — lửa Rồng không
    tác động được; rừng Ngưu Lộc tạo là **HIỆU ỨNG** — **bị Rồng thiêu cháy như bình
    thường**: ô rừng tạo nằm trong vùng lửa của Rồng thì ô đó mất rừng tạo (quân đứng
    trên ô vẫn phân giải theo luật lửa như thường). Rồng là đối sách tự nhiên với
    Ngưu Lộc.

**Kết luận: PLAN ĐÃ KHÓA TOÀN BỘ (10/10 câu hỏi mở đã chốt, 2026-12-09) — sẵn sàng
triển khai khi Nguyen ra hiệu.**

## Phụ lục — Tóm tắt hồ sơ Hỗn Độn đã chốt (chỉ tóm tắt, không thiết kế lại)

- **Giá 30🔮** — bằng đúng trần linh khí, đắt nhất game (chốt 2026-12-09; lý do của
  Nguyen: theo cấp độ, mối đe dọa của Hỗn Độn không còn ở mức thiên tai thông thường
  như rồng phương tây).
- **Tồn tại 7 lượt = 7 lần tung xu** (gắn tích bảy khiếu trong Trang Tử — mỗi lần tung
  là một khiếu bị khoan, hết lần 7 nó tan biến). Đồng xu **tự tung ở đầu mỗi lượt** của
  người triệu hồi, tỉ lệ **50/50** không thiên vị; mặt ngửa phe triệu hồi được lợi, mặt
  úp chính phe triệu hồi bị thiệt; kỹ năng cụ thể rút ngẫu nhiên mỗi lần tung; **mỗi
  lần tung là hết một lượt đi** (lượt tung thì không đi thêm quân khác) — vì vậy thực
  tế gần như không ai dùng nó để di chuyển; nó là cột hỗn mang gần như đứng yên.
  Nước thay thế (Nguyen xác nhận 2026-12-09): một lượt có thể chọn **lăn Hỗn Độn thay
  cho tung xu**, và lượt đó **mất lần tung**. Di chuyển (khi dùng): lăn 1 ô 8 hướng;
  ăn quân như thần thú thường. Mọi hiệu ứng **tự
  phân giải** — người chơi không được chọn mục tiêu; hiệu ứng không có mục tiêu hợp lệ
  thì tan vào hư vô.
- **Bảng kỹ năng v2** (Nguyen duyệt hướng 2026-12-09 — 6 cặp gương Ngửa/Úp):
  (1) Kho trời: +12🔮 cho mình / +12🔮 cho ĐỊCH;
  (2) Năng lượng đại loạn: toàn quân thường phe mình đầy 12⚡ / về 0⚡;
  (3) Nuốt kẻ mạnh: diệt mọi quân địch cấp ≥5 / diệt mọi quân MÌNH cấp ≥5;
  (4) Sinh tử: chính nó +3 lượt tồn tại / chính nó tan biến ngay;
  (5) Ném kẻ mạnh nhất: quân địch cấp cao nhất bị ném tới ô trống ngẫu nhiên (rơi sông
      có thể chết đuối) / quân mình cấp cao nhất bị ném;
  (6) Hồi sinh đại loạn: hồi sinh 2 quân thường đã chết mạnh nhất của mình cạnh hang
      nhà / hồi sinh 2 quân thường đã chết mạnh nhất của ĐỊCH cạnh hang của họ.
- **Bị động nuốt chửng (không random):** bất kỳ quân nào đứng **tiếp giáp** với Hỗn Độn
  đều bị nuốt **ngay lập tức** khi ở/đến vị trí tiếp giáp (kể cả đồng minh, kể cả thần
  thú địch; áp dụng ngay lúc triệu hồi và ngay sau khi chính nó lăn tới kề). Nuốt không
  sinh tài nguyên cho bất kỳ phe nào. **Ngoại lệ duy nhất: quân được bảo vệ tuyệt đối**
  (bảo vệ tuyệt đối không thể phá — đã chốt).
- **Cẩm nang:** năng lực hiển thị dấu **"?"** + một dòng mô tả gợi tinh thần mạo
  hiểm/đánh cược ("Bạn có dám triệu hồi một sinh vật mà đến bạn cũng không thể thao
  túng chứ?") — không lộ cơ chế; chỉ Nguyen biết trước bảng kỹ năng thật, năng lực chỉ
  lộ khi người chơi triệu hồi trong ván.
- **Tạo hình:** theo Đế Giang trong Sơn Hải Kinh — thân như túi vàng, đỏ như lửa đan,
  sáu chân bốn cánh, **không diện mục**; đã có concept hologram.
