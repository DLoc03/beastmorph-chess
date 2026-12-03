# SPEC THIẾT KẾ QUÂN CỜ THÚ — LINH THÚ PHÁT SÁNG (SPECTRAL)

> File này là nguồn sự thật duy nhất về thiết kế quân cờ. Mọi agent (Claude, OpenCode…)
> khi thiết kế, sinh ảnh, hoặc code quân cờ đều phải follow đúng file này.
> Nguồn gốc: trích từ bản demo đã chốt `Demo_tri_u_h_i_R_ng.html` (Nguyen duyệt)
> và ảnh mẫu cảm hứng "linh thú Triceratops phát sáng trên bầu trời sao".
> Nếu có xung đột giữa ý tưởng mới và file này: file này thắng, trừ khi Nguyen nói khác.

## 1. Ý tưởng cốt lõi — đọc kỹ, đây là chỗ hay làm sai nhất

Quân cờ KHÔNG phải tượng/thú đặc đứng trên đế. Quân cờ gồm 2 lớp tách rời:

1. **Token** — đĩa tròn phẳng nằm trên ô cờ, hiện **số cấp** của quân (và chỉ số cấp).
2. **Linh thú (figure)** — hình thú 3D dạng **linh hồn / hologram phát sáng, bán trong suốt**,
   dựng đứng phía trên token, như linh thú được triệu hồi hiện lên trên bàn cờ.
   Cảm hứng: con thú thật nhỏ ở mặt đất, linh thú khổng lồ phát sáng hiện trên bầu trời sao.

### TUYỆT ĐỐI KHÔNG làm
- ❌ Tượng thú đặc (solid) bằng gỗ/đá/nhựa/resin đứng trên đế, bệ, plinth.
- ❌ Thú hoạt hình trẻ con, chibi, mắt to, tỉ lệ đầu to, màu pastel dễ thương.
- ❌ Thú thật 100% (lông/màu tự nhiên như ảnh chụp động vật).
- ❌ Chỉ in tên loài + hình 2D phẳng lên mặt token (đó là thiết kế cũ bị loại bỏ).
- ❌ Vẽ số cấp, chữ, tên loài vào trong ảnh con thú — số cấp do token (code) hiển thị.

### BẮT BUỘC có
- ✅ Thân thú **bán trong suốt**: thấy được hoa văn đặc trưng xuyên qua lớp phát sáng
  (vằn của Hổ, bờm của Sư tử, ngà của Voi…), viền thân phát sáng mạnh nhất.
- ✅ Chất liệu như làm bằng ánh sáng: đỉnh sáng trắng → giữa nhạt → chân đậm và trong hơn.
- ✅ Giải phẫu thú trưởng thành, dáng uy nghiêm, tỉ lệ thật (semi-realistic).
- ✅ Thú luôn **quay mặt về phía đối thủ** (xem mục 4).

## 2. Bảng màu — dùng đúng mã hex, không tự chế màu khác

### Gradient thân linh thú (trên → dưới)
| Phe | ID gradient | Điểm 0 | Điểm 0.45–0.5 | Điểm 1 |
|---|---|---|---|---|
| Phe mình (`m`) | `gm` | `#ffffff` opacity .95 | `#a8f2ff` opacity .80 | `#1f8fd0` opacity .45 |
| Phe địch (`o`) | `go` | `#ffffff` opacity .95 | `#ffb8a6` opacity .80 | `#d0301f` opacity .45 |
| Huyền thoại (`L`, vd Rồng) | `gL` | `#fffbe0` | `#ffc24a` opacity .90 | `#ff5a14` opacity .60 |

### Glow (drop-shadow)
| Phe | CSS filter |
|---|---|
| Phe mình | `drop-shadow(0 0 2px #dff) drop-shadow(0 0 9px #3af)` |
| Phe địch | `drop-shadow(0 0 2px #fee) drop-shadow(0 0 9px #f53)` + lật ngang `scaleX(-1)` |
| Huyền thoại | `drop-shadow(0 0 3px #fff3c0) drop-shadow(0 0 14px #ff7a1a)` |

### Token
| Phe | Vòng token (radial, tâm trên) | Đáy / bóng đổ |
|---|---|---|
| Phe mình | `#3b82c4` → `#1d4e80` | `#1d4e80` |
| Phe địch | `#c4473b` → `#7a231b` | `#7a231b` |
| Ẩn/chưa rõ (`h`) | `#6c7488` → `#3a4050` | `#3a4050` |

- Viền token: `2px solid rgba(255,255,255,.55)`, chữ trắng.
- Số cấp: font-weight 900, cỡ `calc(var(--cell) * .25)`.

### Bối cảnh bàn (để đặt quân vào kiểm tra, không phải màu của quân)
Đêm xanh than `#0a0d12 → #141a24 → #2a3446`, viền đồng vàng `#f0c14b / #8a6d34`,
bàn đá cổ `#2b2418`, lửa cam `#ff7a2a`. Font toàn game: **Be Vietnam Pro**.

## 3. Kích thước & vị trí (theo ô cờ `--cell`)

| Phần tử | Kích thước | Vị trí / neo |
|---|---|---|
| Token | 76% ô, hình tròn | Giữa ô |
| Linh thú thường | `1.5 × --cell` (rộng × cao) | `left:50%; bottom:50%` của ô, neo đáy `transform-origin: 50% 100%` |
| Linh thú huyền thoại | `2.5 × --cell` | Như trên |
| Bàn cờ | 9 cột × 11 hàng, nghiêng `rotateX(34deg)` | — |
| Linh thú trên bàn nghiêng | **`rotateX(-34deg)`** (billboard dựng thẳng ngược độ nghiêng bàn) + `translateZ(3px)` | Bắt buộc, thiếu là thú nằm bẹp theo bàn |

Animation đứng yên (đã có sẵn, không thiết kế lại):
`bob 2.6s ease-in-out infinite alternate` → `translateY(-4%)` (thú nhấp nhô nhẹ trên token).

## 4. Hướng quay & góc nhìn — 2 asset bắt buộc cho mỗi loài

Mỗi loài cần **2 tư thế cùng một thiết kế, cùng tỉ lệ**:

| Asset | Dùng cho | Camera thấy |
|---|---|---|
| `<loài>_back` | Quân **phe mình** | Lưng, đuôi, gáy — thú quay lưng về phía người chơi, mặt hướng về đối thủ ở phía xa bàn |
| `<loài>_front` | Quân **phe địch** | Mặt, ngực, hai chân trước — thú quay mặt thẳng về phía người chơi |

- Hai asset phải nhận ra ngay là **cùng một con thú**: cùng hoa văn, cùng dáng đứng,
  chỉ khác góc nhìn. Không sinh 2 con khác nhau rồi gọi là 2 góc.
- Màu phe KHÔNG vẽ chết vào tư thế: mỗi asset xuất 2 bản màu (`_m` cyan, `_o` đỏ)
  bằng đúng gradient mục 2 → tổng **4 file/loài**. (Phe địch còn được code lật ngang.)
- Tư thế chuẩn: **đứng 4 chân, đầu ngẩng hướng về phía trước**.
  Không dùng tư thế ngồi, nằm, đang nhảy/đang tấn công cho asset thường —
  các tư thế đó dành cho animation/hiệu ứng riêng.

## 5. Cấp bậc (nguồn: bảng PCS trong demo đã chốt)

| Cấp | Loài | Slug file |
|---|---|---|
| 8 | Voi | `voi` |
| 7 | Sư tử | `su-tu` |
| 6 | Hổ | `ho` |
| 5 | Báo | `bao` |
| 4 | Chó | `cho` |
| 3 | Sói | `soi` |
| 2 | Mèo | `meo` |
| 1 | Chuột | `chuot` |
| Đặc biệt | Rồng (triệu hồi, hệ Lửa, tồn tại 3 lượt) | `rong` — màu `L`, cỡ 2.5 ô |

⚠️ Chó 4 > Sói 3 là theo demo đã chốt của Nguyen, **không** tự đổi theo cờ thú truyền thống.

## 6. Quy cách file asset

- Định dạng: **PNG nền trong suốt** (bản thật thay cho SVG vẽ bằng code trong demo).
- Tên file: `assets/animals/<slug>_<back|front>_<m|o>.png` — vd `ho_back_m.png`, `ho_front_o.png`.
- Khung hình: vuông, thú chiếm ~90% chiều cao, chân chạm gần đáy khung (điểm neo ở chân),
  không có nền, không có bóng đổ vẽ sẵn (bóng/glow do CSS làm), không chữ, không số, không watermark.
- Độ phân giải gợi ý: 1024×1024.

## 7. Checklist tự kiểm trước khi bàn giao 1 loài

- [ ] Nhìn là linh hồn phát sáng bán trong suốt, không phải tượng đặc / thú thật / chibi?
- [ ] Hoa văn đặc trưng của loài vẫn đọc được xuyên qua lớp phát sáng?
- [ ] Đúng gradient + glow của từng phe (cyan = mình, đỏ = địch, vàng cam = huyền thoại)?
- [ ] Đủ 4 file: back/front × m/o, silhouette của bản m và o giống hệt nhau?
- [ ] Thú đứng 4 chân, back thì quay về đối thủ, front thì quay về người chơi?
- [ ] Trong ảnh không có chữ, số, nền, đế, bệ?
- [ ] Thả vào demo: cỡ 1.5 ô, neo chân trên token, dựng thẳng `rotateX(-34deg)`, không che quá 1 ô kề?
- [ ] Số cấp trên token đúng bảng mục 5 (Hổ là 6, không phải 8)?

## 8. Mẫu đã duyệt làm chuẩn so sánh

- Quân mẫu: **Hổ** — bản "Spectral Holographic Redesign, 2 views"
  (cyan sau lưng / đỏ mặt trước, trên bàn đá cổ tối). Mọi loài sau làm theo đúng chất này.
- Bản bị loại, không được quay lại: Hổ tượng đặc bán hiện thực ngồi trên đế gỗ đồng.
