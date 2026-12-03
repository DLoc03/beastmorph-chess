# ANCIENT REALMS — Tài liệu thiết kế game (GDD) v0.1

> Tên ANCIENT REALMS là tên tạm. Tài liệu này dành cho AI coding agent (Muse). Mọi con số nằm trong `config/rules.json`; tài liệu này giải thích ý nghĩa và thứ tự xử lý.
>
> **Ký hiệu trong tài liệu:**
> - **[CHỐT]** là luật chủ dự án đã duyệt, không được tự ý đổi.
> - **[MẶC ĐỊNH]** là chi tiết còn để mở. Hãy làm đúng như mô tả, đọc số từ `rules.json`, và không tự sáng tạo thêm.

---

## 1. Tổng quan

- Game cờ chiến thuật 2 người, nền tảng là **Cờ Thú** (Dou Shou Qi), có thêm 3 hệ thống: **Năng lượng → Biến hình**, **Linh khí → Triệu hồi bá chủ**, và **địa hình mở rộng**. [CHỐT]
- Tinh thần thiết kế: phần lớn số lượt là nước đi Cờ Thú thường. Biến hình và triệu hồi là những khoảnh khắc hiếm và mang tính quyết định.
- Phạm vi bản v0.1: chơi trên trình duyệt, **Người vs Máy** (3 mức độ khó) và **2 người cùng máy**. **Chưa làm chơi online.**
  - Engine luật phải viết thuần TypeScript, không dính DOM, để sau này đưa lên server chạy được (server-authoritative).

## 2. Bàn cờ [CHỐT]

Bàn 9 cột × 11 hàng. Phe Đỏ (`o`, máy hoặc người thứ 2) ở trên, phe Xanh (`m`, người chơi) ở dưới.

```
 r\c  0  1  2  3  4  5  6  7  8
  0   .  .  .  B  H  B  .  .  .     ← đáy phe Đỏ
  1   .  T  .  .  B  .  .  T  .
  2   R  R  .  .  .  .  .  R  R
  3   .  .  .  N  .  N  .  .  .
  4   .  ~  ~  .  .  .  ~  ~  .
  5   .  ~  ~  .  .  .  ~  ~  .     ← hàng giữa (trung tính)
  6   .  ~  ~  .  .  .  ~  ~  .
  7   .  .  .  N  .  N  .  .  .
  8   R  R  .  .  .  .  .  R  R
  9   .  T  .  .  B  .  .  T  .
 10   .  .  .  B  H  B  .  .  .     ← đáy phe Xanh
```

| Ký hiệu | Địa hình | Luật |
|---|---|---|
| `H` | Hang | Quân thường vào hang đối phương thì thắng. Không quân nào vào được hang của chính mình. Bá chủ không vào hang nào. |
| `B` | Bẫy | Quân thường của địch đứng trên bẫy của phe mình thì có cấp 0, quân nào của mình cũng ăn được. Bá chủ địch bước vào bẫy bị trói (xem §6.5). Bẫy của mình không ảnh hưởng quân mình. |
| `T` | Tế đàn | Ô triệu hồi bá chủ, mỗi phe có 2 ô. Đây cũng là nơi hiến tế lấy linh khí. Ô bị chiếm (quân bất kỳ đứng lên) thì không triệu hồi ở đó được. |
| `R` | Rừng | Ô đất bình thường. Ẩn quân (sương mù) để dành cho bản online: v0.1 tắt (`fogOfWarInForest_CONFIRM=false`), chỉ hiển thị hình rừng. |
| `N` | Núi | Không quân nào đứng hoặc đi xuyên qua được. Chỉ Rồng và Phượng hoàng bay qua được. |
| `~` | Sông | 2 nhánh, mỗi nhánh 2×3 ô. Chỉ Chuột (và Thương long) xuống nước được. Sư tử và Hổ nhảy qua sông. Sông có thể bị đóng băng (Ma mút), xem §6.6. |

- **Đã bỏ khỏi bàn:** suối năng lượng (suối chính và suối phụ). Không được tạo lại.
- Nửa bàn **hàng 0–4** thuộc phe Đỏ, **hàng 6–10** thuộc phe Xanh, **hàng 5** trung tính. Màu lưới theo phe xem `UI_SPEC.md`.

## 3. Quân thường [CHỐT]

| Loài | slug | Cấp |
|---|---|---|
| Voi | `voi` | 8 |
| Sư tử | `su-tu` | 7 |
| Hổ | `ho` | 6 |
| Báo | `bao` | 5 |
| Chó | `cho` | 4 |
| Sói | `soi` | 3 |
| Mèo | `meo` | 2 |
| Chuột | `chuot` | 1 |

> Chó 4 > Sói 3 là bảng cấp của dự án này, **không** theo bảng Cờ Thú truyền thống.

**Luật Cờ Thú gốc:**
1. Mỗi lượt đi 1 quân, 1 ô theo hàng ngang hoặc dọc.
2. Quân ăn được quân địch có cấp **nhỏ hơn hoặc bằng** mình.
3. **Chuột ăn được Voi.** Voi **không** ăn được Chuột.
4. Chuột bơi được. Chuột đang ở dưới nước **không** ăn được quân trên bờ, và quân trên bờ không ăn được Chuột dưới nước. Hai Chuột cùng ở dưới nước thì ăn được nhau.
5. **Sư tử và Hổ nhảy qua sông:**
   - Nhảy dọc qua 3 ô nước (hàng 3 ↔ hàng 7, ở các cột 1, 2, 6, 7).
   - Nhảy ngang qua 2 ô nước (cột 0 ↔ 3, cột 5 ↔ 8, ở hàng 4–6).
   - Bị chặn nếu có Chuột (của bất kỳ phe nào) nằm trên đường nhảy.
   - Ô đáp xuống tuân theo luật ăn quân bình thường.
   - Nhánh sông đã đóng băng thì không cần nhảy: đi bộ qua như ô đất.
6. Luật bẫy và hang như bảng §2.

**Thế khai cuộc:** xem `startPosition_CONFIRM` trong rules.json. Đây là bố cục Cờ Thú chuẩn đặt vào giữa bàn, đối xứng tâm. **Lưu ý:** bàn trong `reference/index.html` là thế cờ giữa ván để duyệt giao diện, không phải thế khai cuộc.

**Hệ số cấp tạm thời** (áp lên cấp hiệu lực khi xét ăn quân):
- Đứng trên bẫy địch: cấp = 0.
- Đứng trong ô đang cháy (lửa Rồng): cấp − 2, tối thiểu 0.
- Luật đặc biệt Chuột ăn Voi xét theo loài, không theo cấp hiệu lực.

## 4. Năng lượng ⚡ → Biến hình

### 4.1 Thanh năng lượng [CHỐT]
- Tối đa **9**. Khi dùng biến hình thì **về 0**, dù còn dư.
- Nguồn:
  - Quân thường đi 1 nước: **+1**.
  - Ăn quân: **+ceil(cấp quân bị ăn / 2)** (ăn Voi +4, ăn Chuột +1). Ăn bằng bá chủ cũng được cộng.
  - Bị mất 1 quân thường: **+1** (cộng ngay trong lượt của đối thủ).
- Trong một lượt của mình, tổng năng lượng cộng thêm tối đa **+3**.
- Nước biến hình **không** cộng năng lượng.

### 4.2 Biến hình [CHỐT]
Trong lượt của mình, nếu đủ năng lượng, người chơi chọn **1 quân thường** rồi chọn hình dạng. Quân đó đi **đúng 1 nước** theo cách đi của hình dạng ấy, sau đó trở lại hình cũ.

| Mốc | Hình dạng | Cách đi |
|---|---|---|
| ≥ 6 | Mã cờ vua | Nhảy chữ L, không bị cản. |
| ≥ 6 | Mã cờ tướng | Chữ L, bị cản "chân mã": ô kề theo hướng đi có quân hoặc núi. |
| ≥ 6 | Tượng [MẶC ĐỊNH: Tượng cờ vua] | Trượt chéo không giới hạn số ô, dừng trước vật cản. |
| ≥ 9 | Xe | Trượt ngang/dọc không giới hạn, dừng trước vật cản. |
| ≥ 9 | Pháo cờ tướng | Đi như Xe khi không ăn. Khi ăn thì phải nhảy qua đúng 1 "ngòi" (quân bất kỳ). |

Không có quân Hậu.

**Ràng buộc** (đều có trong rules.json):
- Nước biến hình **bỏ qua cấp**: ăn được mọi quân thường địch.
- **Không ăn được bá chủ.**
- Không ăn được quân đang được Rùa bảo vệ.
- Không được đi vào hang đối phương.
- Các quân trượt (Tượng, Xe, Pháo) **không trượt qua và không dừng trên** ô sông hoặc núi. Sông đã đóng băng tính như đất.
- Mã không đáp xuống sông hoặc núi. Ngoại lệ: quân biến hình là Chuột thì được đáp xuống nước.
- Quân vừa biến hình bị **kiệt sức**: lượt kế tiếp của chủ quân, quân đó **không được đi**. Nó vẫn có thể bị ăn.

## 5. Linh khí 🔮 → Triệu hồi bá chủ

### 5.1 Thanh linh khí [CHỐT]
- Tối đa **30**, tách riêng với năng lượng.
- Khi triệu hồi chỉ **trừ đúng giá** của bá chủ, phần dư giữ lại.
- Nguồn:
  - Ăn quân thường có cấp ≥ 5: **+3**.
  - **Hiến tế:** quân thường của mình đang đứng trên tế đàn của mình thì có thể bị hiến tế. Quân đó bị loại khỏi bàn, mình nhận linh khí bằng **cấp** của nó. Việc này tốn trọn 1 lượt.
  - **Phản ứng:** khi đối thủ triệu hồi, mình nhận ngay **+3**.
  - **Đổi 2 năng lượng → 1 linh khí**, chỉ một chiều. [MẶC ĐỊNH] Đây là thao tác miễn phí, không tốn lượt, làm được trong lượt của mình.
  - [MẶC ĐỊNH — chờ chốt] **+1 linh khí mỗi lượt của mình.** Đây là nguồn thay cho suối đã bỏ. Số này lấy từ `passivePerOwnTurn_CONFIRM` và có thể đặt về 0.

### 5.2 Triệu hồi [CHỐT]
- Cả **6 bá chủ** đều dùng được, không cần chọn trước trận.
- **Mỗi người gọi mỗi loài tối đa 1 lần** trong ván. Hai bên đều có thể gọi cùng một loài, ví dụ Rồng đấu Rồng.
- Không khóa lượt đầu, không giới hạn tổng số lần gọi. Chỉ cần đủ linh khí.
- Mỗi phe chỉ có **1 bá chủ trên bàn** tại một thời điểm.
- Triệu hồi tốn trọn 1 lượt. Bá chủ xuất hiện ở **tế đàn trống của phe mình**. Ngoại lệ ở §6.
- Không có ô hợp lệ thì không triệu hồi được.

## 6. Bá chủ

### 6.1 Bảng chỉ số [CHỐT]

| Bá chủ | slug | Hệ | Uy lực | Giá | Tồn tại | Ăn tối đa |
|---|---|---|---|---|---|---|
| Rùa cổ đại | `rua-co-dai` | Đất | 1 | 12 | 5 lượt | 0 |
| Ma mút băng | `ma-mut-bang` | Băng | 2 | 15 | 4 lượt | 1 |
| Thương long | `thuong-long` | Nước | 2 | 16 | 4 lượt | 2 |
| Phượng hoàng | `phuong-hoang` | Lửa | 2 | 18 | 3 lượt | 1 |
| T-Rex | `t-rex` | Đất | 3 | 20 | 3 lượt | 3 |
| Rồng | `rong` | Lửa | 3 | 25 | 3 lượt | 2 + vùng lửa |

### 6.2 Danh hiệu bá chủ [CHỐT]
- **Quân thường (kể cả khi biến hình) tuyệt đối không ảnh hưởng được bá chủ**: không ăn được, không chặn bằng hiệu ứng nào, không bao vây.
- Bá chủ **ăn được quân thường bất kể cấp**. Ngoại lệ là giới hạn riêng của từng con, ví dụ Phượng không ăn được quân cấp ≥ 6.

### 6.3 Giới hạn của bá chủ [CHỐT]
- **Tồn tại:** mỗi lượt của chủ quân trôi qua thì trừ 1 lượt. Theo mặc định, lượt triệu hồi không tính. Về 0 thì bá chủ biến mất.
- **Ăn tối đa:** đạt giới hạn thì không ăn thêm được.
- Mỗi lần ăn quân, bá chủ bị **trừ thêm 1 lượt tồn tại**.
- Không vào hang.
- Bước vào **bẫy của địch** thì bị **trói 1 lượt**: lượt kế tiếp không đi và không dùng kỹ năng được.
- Không đi xuyên qua quân khác. Ngoại lệ: Rồng và Phượng bay qua được.
- Không vào núi. Không xuống sông, trừ Thương long. Ma mút được đi trên sông đã đóng băng.

### 6.4 Khắc chế giữa bá chủ [CHỐT]

Vòng khắc chế: **Lửa → Băng → Nước → Đất → Lửa**. Mũi tên chỉ chiều "khắc".

| Quan hệ khi bá chủ A tấn công bá chủ B | Kết quả |
|---|---|
| A khắc B | B bị hạ, A chiếm ô, bất kể Uy lực. |
| B khắc A | Nước đi **không hợp lệ**. |
| Không liên quan (Lửa–Nước, Băng–Đất) hoặc cùng hệ | So Uy lực. Bên cao hơn thắng. Bằng nhau thì **cả hai cùng biến mất**. |

- [MẶC ĐỊNH] Nếu A tấn công mà Uy lực thấp hơn thì A biến mất, B ở nguyên chỗ.
- [MẶC ĐỊNH] Hạ bá chủ địch không tính vào "ăn tối đa" và không trừ lượt tồn tại.

### 6.5 Kỹ năng từng bá chủ [MẶC ĐỊNH, đọc `legendDetails_CONFIRM`]

Dùng kỹ năng tốn trọn 1 lượt, thay cho nước đi.

- **Rồng (Lửa)**
  - Bay thẳng tối đa 3 ô, qua được mọi vật cản. Không đáp xuống sông, núi hay hang.
  - **Phun lửa:** dùng 1 lần, đốt 3 ô hàng ngang ngay phía trước (hướng về phe địch).
    - Ô cháy cấm mọi quân bước vào trong 2 lượt của đối thủ.
    - Quân thường địch đang đứng trong vùng cháy bị −2 cấp.
    - Lửa trúng ô băng thì phá băng.
- **Phượng hoàng (Lửa)**
  - Bay thẳng tối đa 2 ô. Không ăn quân cấp ≥ 6.
  - **Hồi sinh:** dùng 1 lần, đưa 1 quân thường đã mất của phe mình về một ô trống kề hang mình.
  - **Tái sinh:** 1 lần. Khi bị bá chủ khác hạ, Phượng quay lại tế đàn trống sau 2 lượt của chủ, với 2 lượt tồn tại. Trong lúc chờ, Phượng vẫn chiếm suất "1 bá chủ trên bàn".
  - Đi vào ô băng thì phá băng.
- **T-Rex (Đất)**
  - Đi 1 ô.
  - **Lao:** đi thẳng 2 ô. Quân thường địch đầu tiên trên đường bị đẩy thêm 1 ô cùng hướng. Nếu không đẩy được (gặp mép bàn, núi, quân khác, hoặc nước mà quân đó không bơi được) thì quân đó bị ăn, tính vào "ăn tối đa".
  - **Gầm:** tự động khi vừa xuất hiện. Quân thường địch cấp ≤ 4 ở 8 ô kề bị đứng im 1 lượt.
- **Rùa cổ đại (Đất)**
  - Không di chuyển, không ăn quân.
  - Xuất hiện ở tế đàn mình **hoặc** ô trống kề hang mình.
  - **Hào quang:** quân phe mình ở 8 ô kề Rùa không bị bất kỳ ai ăn.
- **Thương long (Nước)**
  - Chỉ ở dưới nước, xuất hiện ở ô sông trống bất kỳ chưa đóng băng.
  - Bơi tối đa 2 ô trong nước.
  - **Đớp:** ăn quân thường địch ở ô đất kề ô sông nó đứng, Thương long vẫn ở yên dưới nước.
  - **Dâng nước:** dùng 1 lần, biến 2 ô đất ngay trên hoặc dưới một nhánh sông thành nước cho đến khi Thương long rời bàn. Chỉ dùng được khi 2 ô đó trống hoặc chỉ có Chuột.
  - Nhánh sông nó đang ở bị đóng băng thì Thương long bị hạ (Băng khắc Nước).
- **Ma mút băng (Băng)**
  - Đi 1 ô, đi được trên băng.
  - **Đóng băng sông:** dùng 1 lần, đóng băng 1 nhánh sông (trái hoặc phải). Nhánh đó thành đất cho mọi quân, Sư tử và Hổ đi bộ qua được. Băng tồn tại tới khi Ma mút rời bàn hoặc bị lửa phá. Khi băng tan, quân không biết bơi đang đứng trên băng bị loại.
  - **Đóng băng quân:** dùng 1 lần, 1 quân thường địch kề bên không đi được trong 2 lượt của chủ nó.

## 7. Thứ tự một lượt

1. Đầu lượt:
   - Cập nhật trạng thái hết hạn: lửa cháy, trói, đóng băng quân, kiệt sức, đếm ngược tái sinh của Phượng.
   - Cộng linh khí thụ động.
2. Người chơi có thể đổi năng lượng sang linh khí bao nhiêu lần tùy ý. Thao tác này miễn phí.
3. Người chơi thực hiện **đúng 1 hành động**:
   - `move`: đi quân thường, hoặc đi bá chủ.
   - `transform`: biến hình và đi.
   - `summon`: triệu hồi.
   - `sacrifice`: hiến tế.
   - `skill`: kỹ năng bá chủ.
4. Giải quyết hệ quả: ăn quân, cộng năng lượng/linh khí theo trần +3, phản ứng +3 cho đối thủ nếu vừa triệu hồi, trừ lượt tồn tại khi bá chủ ăn quân.
5. Cuối lượt:
   - Trừ 1 lượt tồn tại cho bá chủ của mình nếu không phải lượt vừa triệu hồi.
   - Bá chủ về 0 thì biến mất. Nếu là Ma mút thì băng tan.
6. Kiểm tra thắng thua rồi đổi lượt.

## 8. Thắng / thua

- Quân thường vào hang đối phương thì **thắng ngay**. [CHỐT]
- Đối thủ hết quân thường thì thắng. Bá chủ không tính là quân thường.
- Đối thủ không còn hành động hợp lệ thì thắng.
- [MẶC ĐỊNH] Sau 100 lượt mỗi bên, so tổng cấp quân thường còn lại. Bên nhiều hơn thắng, bằng nhau thì hòa.

## 9. Chế độ chơi v0.1

- **Người vs Máy:** người cầm phe Xanh và đi trước. Máy có 3 mức Dễ, Vừa, Khó.
  - Máy dùng alpha-beta theo `bot.levels`, chạy trong Web Worker để không làm đứng giao diện.
  - Máy **phải biết** dùng biến hình, triệu hồi, hiến tế, kỹ năng bá chủ và khắc chế.
  - Hàm lượng giá tối thiểu gồm: tổng cấp quân, khoảng cách tới hang địch, an toàn hang mình, năng lượng, linh khí, bá chủ đang có trên bàn, và các loài còn được gọi.
- **2 người cùng máy:** hai người luân phiên trên một màn hình, bàn không xoay.
- **Hoàn tác (Undo):** vs Máy thì lùi 1 cặp nước, 2 người thì lùi 1 nước.
- **Cổ điển (tùy chọn dev):** tắt năng lượng, linh khí, biến hình và bá chủ để kiểm thử lõi Cờ Thú.

## 10. Kiến trúc bắt buộc

- `src/engine/`: thuần TypeScript, không DOM, không ngẫu nhiên ngầm.
  - `state.ts`, `rules.ts`, `moves.ts`, `legends.ts`, `apply.ts`, `win.ts`.
  - Hàm chính: `legalActions(state)` và `applyAction(state, action) → newState`.
  - Trạng thái immutable, serialize được ra JSON để sau này đưa lên server.
  - Đọc `config/rules.json`.
- `src/bot/`: alpha-beta và hàm lượng giá, chạy trong Web Worker.
- `src/ui/`: render bàn hologram, HUD và hiệu ứng, port từ `reference/index.html`.
- `tests/`: Vitest.
  - Mỗi luật trong tài liệu này có ít nhất 1 test.
  - Bắt buộc có test cho các luật: Chuột ăn Voi, Voi không ăn Chuột, nhảy sông bị Chuột chặn, bẫy, hang, trần năng lượng +3, kiệt sức, biến hình không ăn được bá chủ, vòng khắc chế, bằng Uy lực thì cùng biến mất, mỗi loài gọi 1 lần, mỗi phe 1 bá chủ, Rùa bảo vệ, băng tan làm loại quân.
