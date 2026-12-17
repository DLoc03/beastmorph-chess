# CHANGELOG — Beastmorph

Ghi thay đổi theo phiên bản. Phiên bản hiện tại nằm ở file `VERSION`.

## [0.13.1] — 2026-12-17

Vá lưới hiển thị Thần Thoại: CSS grid còn khóa 11 cột trong khi bàn
đã nới 13 cột ở v0.13.0, khiến ô xuống hàng lệch đội hình và highlight
di chuyển trông sai vị trí. Nay lưới khớp 13 cột; đội hình, địa hình
và đường di chuyển đối xứng đúng thiết kế. Sót tên Rùa cổ đại trong
hướng dẫn nhanh đổi thành Huyền Vũ.

## [0.13.0] — 2026-12-17

**Gói thay máu (Nguyen chốt):** chế độ **Thần Thoại nới bàn 11→13 cột
(13×13)**, giữ 12 quân/phe, đội hình/địa hình đối xứng quay 180°.
**Ngưu Lộc** (20🔮) tạo **rừng toàn bàn**: toàn quân thường đồng minh
+1, mọi quân biến hình mất hình và không biến hình mới được khi rừng
còn. **Nhân Sư** (21🔮) đố **nhập tay** với ngân hàng ~90 câu phân
tầng dễ/vừa/khó trừu tượng. **Rồng** 28🔮, ô thiêu cháy bằng đúng quy
mô tấn công. **Thần Sương** 20🔮, **Nguyệt Lão** 15🔮, Huyền Vũ giữ
nguyên. **Thổ Địa** mới (21🔮): triệu hồi dời hang nhà một lần tới bất
kỳ ô đất nào trừ rừng/mặt nước rồi tan biến. Từ bản này gọi các loài
là **thần thoại** thay cho thần thú. Bot học để dành linh khí cho Cổ
Thần.

## [0.12.3] — 2026-12-17

**Cân bằng Địa Long + Pesta (Nguyen phán quyết sau chơi thử):**
**Địa Long** giá 18→21🔮 — cao hơn T-Rex (20🔮) một chút, vì khả năng
sống sót kèm cơ động vượt trội dù đã cấm tự chui hang; khả năng giữ
nguyên. **Pesta** giảm sức: vùng nhiễm trần bán kính 2→1 (vùng bao
quanh vật chủ 3×3), vật chủ chết sau 2 lượt của chủ Pesta thay vì 3,
và độc **chỉ tác dụng quân thường** — vật chủ gieo bệnh chỉ chọn quân
thường, thần thú đứng trong vùng nhiễm không chết, không giảm cấp.

## [0.12.2] — 2026-12-16

**Cải thiện UX Đế Giang (Nguyen đề xuất):** tới lượt chủ Đế Giang, kỹ
năng TỰ triển khai sau cửa sổ chờ ngắn để giữ quyền lăn thay thế —
không còn bắt người chơi tự bấm phân giải. Dòng chữ nhẹ fade in/out
báo Đế Giang chuẩn bị thi triển kỹ năng gì thay dialog chuẩn bị; hiệu
ứng nhiễu sóng/hỗn độn giữ nguyên; màn hình trở về bình thường mới
hiện thẻ hậu quả. Thẻ hậu quả fade in, tự đóng fade out sau ~6 giây,
bấm ra ngoài đóng luôn, rê chuột trên thẻ tạm dừng đếm.

## [0.12.1] — 2026-12-16

**Vá luật Pesta + Nguyệt Lão (Nguyen đính chính):** Pesta gieo bệnh
ĐÚNG 1 LẦN duy nhất trong đời, sau khi gieo chỉ di chuyển; Nguyệt Lão
buộc chỉ đỏ cũng ĐÚNG 1 LẦN duy nhất; Pesta và Nguyệt Lão KHÔNG có khả
năng ăn quân (ô quân địch không phải ô đích hợp lệ). Quân nhà bị buộc
chỉ được TỰ SÁT hai cách kéo quân địch chết cùng: lao xuống sông chết
đuối, hoặc lao đầu vào thần thú địch kề bên để chết (kể cả Chuột;
thần thú địch không hề hấn). **Rùa Cổ Đại đổi tên thành Huyền Vũ**
khắp giao diện (slug nội bộ giữ nguyên).

## [0.12.0] — 2026-12-16

**Thêm 6 thần thú mới (Nguyen chốt thông số, cân bằng sau trải nghiệm):**

1. **Kỳ Lân** (11🔮): triệu hồi tại tế đàn, giải toàn bộ hiệu ứng bất
   lợi địch gây lên phe mình (dập ô cháy; gỡ trói/kiệt sức/đóng băng;
   miễn vùng băng Ma Mút và sương Thần Sương của đúng con địch đó;
   gỡ rừng tạo/hang/nước dâng/chỉ đỏ/bệnh của địch) rồi tan biến ngay.
   Không tan băng sông, không gỡ bảo hộ/hào quang địch.
2. **Nhân Sư** (19🔮, sống 6, đi 1 ô 8 hướng): mỗi lượt chọn di chuyển
   hoặc ra câu đố dân gian Việt Nam (36 câu, 3 đáp án, không lặp trong
   ván, 30 giây, hết giờ tính sai, trả lời không tốn lượt). Đúng: Nhân
   Sư tan biến. Sai: người bị đố tự chọn 1 quân của mình (trừ bảo vệ
   tuyệt đối) cho nó ăn thịt. Máy đáp đúng theo mức Dễ 25% / Vừa 50% /
   Khó 75% / Cao thủ 90%; online đối thủ thật trả lời qua máy chủ, đáp
   án đúng không gửi xuống máy người trả lời.
3. **Thần Đèn Djinn** (21🔮): ban đúng 1 điều ước rồi tan biến — hồi
   sinh quân thường đã mất (không bảo hộ, không chọn vị trí, tự đặt
   gần hang nhà), đầy 12⚡ +8🔮, hoặc tráo vị trí 2 quân bất kỳ cùng
   môi trường đất/nước (không quân trong hang/bảo vệ tuyệt đối).
4. **Thần Sương** (22🔮, sống 4, trượt 2 ô 8 hướng): đối thủ chỉ thấy
   quân của mình, nước đi/nhật ký bị che, mù tuyệt đối kẻ tấn công;
   chỉ Kỳ Lân giải sương. Online máy chủ lọc snapshot theo ghế nên
   vị trí quân chủ sương không rò xuống máy đối thủ; máy bị sương nghĩ
   trên bản đã lọc.
5. **Nguyệt Lão** (17🔮, sống 6, đi 1 ô): buộc chỉ đỏ 1 quân thường nhà
   + 1 quân thường địch (tối đa 1 cặp đang hoạt động), thông báo rõ cả
   hai; một quân chết thì quân còn lại chết theo; quân nhà bị buộc kề
   nước được lao xuống sông tự sát (Chuột không tự sát bằng nước).
6. **Pesta** (18🔮, sống 6, trượt 2 ô): gieo bệnh lên quân địch, vùng
   nhiễm vuông tâm vật chủ lan bán kính +1 mỗi lượt của chủ Pesta
   (tối đa 2), quân trong vùng chết cả hai phe, vật chủ chết sau 3
   lượt của chủ Pesta; quân nhiễm cấp hiệu dụng 0 (huy hiệu trên
   quân), hết bệnh/Pesta rời bàn thì hồi cấp; hiển thị vùng nhiễm +
   đếm ngược.
7. Bảo vệ tuyệt đối **có từ trước** thì miễn nhiễm bệnh Pesta và miễn
   gắn chỉ đỏ; bảo hộ đến **sau** không gỡ được bệnh/dây đã dính.
8. Bot định giá + dùng được cả 6 loài; cẩm nang/drawer/chỉ dẫn từng
   bước/thông báo hai phía đầy đủ. Thương Long vẫn tạm ngưng.

## [0.11.4] — 2026-12-16

**Thương Long tạm ngưng khỏi danh sách thần thú (Nguyen chỉ đạo):**
khả năng thực hiện chưa đúng ý thiết kế nên rút khỏi roster để thảo
luận lại ở bản cập nhật sau. Không triệu hồi được ở mọi chế độ
(Beastmorph, Thần Thoại, online), ẩn khỏi thanh triệu hồi và cẩm
nang, bot không gọi nữa. Code/asset/âm thanh giữ nguyên
(`legendCommon.disabled` trong rules.json); ván đang dở có Thương
Long trên bàn vẫn chơi tiếp tới khi nó rời bàn. Roster còn 10 thần
thú. Ma Mút Băng vẫn đóng băng sông/rừng như cũ.

## [0.11.3] — 2026-12-16

**Thương Long nâng sức mạnh hướng 1+3 (Nguyen chốt):**

1. **Thủy triều dâng đoạn bờ 3 ô** (16🔮, sống 8): mỗi lượt dâng nước
   một đoạn bờ 3 ô — chọn ô trung tâm kề vùng nước và hướng đoạn
   ngang/dọc, cả đoạn thành nước thuộc vùng diệt, lấn về bất kỳ phía
   nào kể cả sân đối thủ. Chỉ ô bẫy bất khả xâm phạm (ô bẫy trong đoạn
   giữ nguyên, các ô còn lại vẫn ngập); địa hình ngập mất tác dụng như
   v0.11.2, quân trên ô ngập chết đuối cả hai phe trừ bảo vệ tuyệt đối.
2. **Kéo mồi xuống nước:** thay lượt di chuyển/đớp, kéo một quân địch
   thường (kể cả biến hình, không thần thú) đứng kề vùng nước của nó
   xuống nước chết đuối; bảo vệ tuyệt đối miễn.
3. **Bơi xuyên lãnh hải:** tới bất kỳ ô nước nào liên thông với vùng
   nước của nó trong một lượt, đớp bờ từ ô đứng cuối như cũ.
4. **Rồng miễn nhiễm ô cháy:** vào và đứng trên ô cháy — của chính nó
   hay Rồng địch — đều an toàn; quân/thần thú khác giữ nguyên luật.
5. **Sửa lỗi Địa Long:** đào miệng hang lên ô quân đang đứng thì quân
   đó vào trạng thái chờ ngay, lượt sau chui sang miệng kia được.
6. Ma Mút Băng vẫn khắc Thương Long như v0.11.2. Bot định giá lại +
   ưu tiên đoạn ngập quân địch/hướng hang, kéo mồi giá trị cao; cẩm
   nang/drawer/chỉ dẫn từng bước/thông báo cập nhật.

## [0.11.2] — 2026-12-15

**Thương Long bành trướng vùng nước dần (Nguyen đính chính thiết kế):**

1. **Dâng nước thiết kế lại** (16🔮, sống 8): bỏ cơ chế chọn nhánh sông
   của v0.11.1. Mỗi lượt Thương Long có thể dâng nước thêm **đúng 1 ô**
   kề vùng nước của nó (sông gốc + nước đã bành trướng), bành trướng về
   bất kỳ phía nào kể cả lấn sang sân đối thủ; dâng nước tốn lượt,
   không giới hạn số lần trong thời gian sống. Chỉ **ô bẫy** bất khả
   xâm phạm — rừng tạo, rừng nguyên thủy Thần Thoại, tế đàn, hang bị
   ngập đều mất tác dụng trong lúc ngập (rừng nguyên thủy trở về như
   cũ khi nước rút); quân trên ô vừa dâng chết đuối cả hai phe trừ bảo
   vệ tuyệt đối. Nước bành trướng tồn tại khi nó còn trên bàn.
2. **Ma Mút Băng khắc Thương Long:** Ma Mút xuất hiện thì mọi Thương
   Long trên bàn (cả hai phe) bị tiêu diệt ngay, vùng nước bành trướng
   biến mất theo (trừ bảo vệ tuyệt đối). Khi Ma Mút đang sống, hai
   nhánh sông đóng băng nên Thương Long không triệu hồi được.
3. Bot định giá vùng nước bành trướng + ưu tiên ô dâng lấn sân địch;
   cẩm nang/drawer/chỉ dẫn từng bước/thông báo cập nhật. Sửa kèm: hào
   quang Rùa trên draft còn sót bán kính 1, nay đúng 2 như luật v0.11.1.

## [0.11.1] — 2026-12-15

**Đợt cân bằng dàn thần thú cũ (Nguyen chốt đưa lên live):**

1. **Ma Mút Băng thiết kế lại** (15🔮, sống 6): xuất hiện là **Kỷ Băng
   Hà** — đóng băng CẢ HAI nhánh sông thành cầu băng đi qua được (quân
   trên sông đứng trên băng, không bị tiêu diệt) và đóng băng rừng
   (rừng tự nhiên + rừng tạo mất +1 cấp trong lúc nó sống; bonus đứng
   kề Ngưu Lộc vẫn còn). **Vùng băng lan tỏa** quanh nó: bán kính bắt
   đầu 1, mỗi lượt nó di chuyển +1, trần 4, đứng yên không tăng. Quân
   trong vùng — cả hai phe, trừ chính Ma Mút, thần thú bay (Chim Lạc
   Việt/Phượng Hoàng/Rồng) và Đế Giang — không di chuyển/dùng kỹ năng
   được, quân thường giảm 1 cấp hiệu dụng (huy hiệu -1); thần thú
   không bay trong vùng cũng bị đóng băng nhưng không trừ cấp; bảo vệ
   tuyệt đối miễn nhiễm. Thành bão cột băng quanh biên vùng, sương giá
   + tuyết toàn màn hình lúc nó sống. Bỏ đóng băng một nhánh + hào
   quang giữ chân cũ.
2. **Thương Long** (16🔮, sống 6→8): dâng nước được **chọn nhánh sông
   bất kỳ** để mở rộng — vòng ô đất kề nhánh đó thành nước dâng/vùng
   diệt.
3. **T-Rex** sống 5→7 (20🔮).
4. **Rùa Cổ Đại** bảo hộ bán kính 1→2 (vùng 5×5; 12🔮, sống 8). Đẩy
   lùi khi xuất hiện vẫn bán kính 1.
5. **Phượng Hoàng** bay tối đa 3 ô cả thẳng lẫn chéo (8 hướng) qua
   sông, ăn quân đáp đích (18🔮, sống 5).
6. **Rồng** bay tối đa 3 ô 8 hướng; dải lửa thẳng để ô cháy ở **trục
   trung tâm** của dải, hai biên chỉ thiêu quân (25🔮, sống 5, cổ thần).
7. **Ngưu Lộc** rừng tạo 3×3→**5×5**, giá 16→**18🔮** (sống 7).
8. Bot định giá lại các loài theo sức mạnh mới; cẩm nang/drawer/chỉ
   dẫn/thông báo cập nhật toàn bộ.

## [0.11.0] — 2026-12-15

**Thêm mức máy Cao thủ, máy tìm kiếm sâu hơn:**

1. **Bốn mức máy Dễ / Vừa / Khó / Cao thủ** (trước ba mức): Dễ nhìn
   trước 1 lớp và sai lầm có kiểm soát (chọn trong nhóm nước khá thay vì
   đi ngẫu nhiên thuần); Vừa sâu 2; Khó sâu 4, ngân sách nghĩ ~2,5 giây;
   **Cao thủ** sâu 5, ngân sách ~4 giây. Thần Thoại: Khó sâu 3, Cao thủ
   sâu 4. Lựa chọn mức máy được nhớ cho lần mở trang sau.
2. **Tìm kiếm sâu hơn ở cùng thời gian nghĩ:** bảng ghi nhớ thế cờ
   (transposition), sắp xếp nước killer/history, xét cửa sổ hẹp (PVS),
   giảm độ sâu nước yên tĩnh xếp sau (LMR) và tìm kiếm yên tĩnh cho chuỗi
   ăn quân ở mức Khó/Cao thủ — máy hết mù chân trời kiểu ăn quân ở nước
   cuối rồi bị ăn lại ngay.
3. **Sinh nước nhanh hơn:** chỉ mục dẫn xuất theo thế cờ (bản đồ quân,
   tập ô nước dâng/rừng, nguồn hào quang), lưới địa hình/hang/tế đàn
   tính sẵn, cắt tỉa biến hình yên tĩnh và triệu hồi kèm hồi sinh trong
   không gian tìm kiếm của bot.
4. Ngân sách nghĩ cứng theo từng mức, kiểm tra hạn chót ở mọi vòng lặp —
   máy không treo quá ngân sách.

**Bản vá cân bằng Địa Long + Hồ Ly (Nguyen chốt):**

5. **Địa Long đào hang chọn cả hai miệng:** khi đào, người chơi chọn cả
   miệng vào lẫn miệng đích — mỗi miệng ở bất kỳ ô đất nào trừ bẫy, hang
   chính, sông/nước dâng và ô Địa Long đang đứng. **Địa Long không tự
   chui qua hang của mình** nữa; chỉ quân thường/biến hình hai phe chui
   được. Các luật chui hang còn lại giữ nguyên (chờ một lượt, ăn quân
   chặn bằng/thấp hơn cấp, địch chui nhờ, hai chiều đối xứng).
6. **Hồ Ly Hoán Đổi chỉ với đồng minh** — không còn bốc quân địch (bỏ trò
   bốc quân canh hang); giá 20🔮, sống 6, đuôi thế mạng giữ nguyên. Bù
   lại phía khắc chế: **quân biến hình mọi hình ăn được Hồ Ly** khi đáp
   xuống ô nó, đuôi thế mạng vẫn kích hoạt như luật cũ.

## [0.10.9] — 2026-12-15

**Địa Long thiết kế lại + Ma Mút Băng sống lâu hơn:**

1. **Địa Long 18🔮, sống 7 lượt** (trước 15🔮/8): di chuyển tối đa 3 ô
   thẳng hoặc chéo, XUYÊN qua mọi quân cờ, ăn quân bằng đáp xuống ô đích
   như thần thú thường; không băng qua sông/nước dâng, không vào hang
   chính, ô trung gian cũng phải là đất.
2. **Đào hang đích toàn bàn:** mỗi lượt Địa Long được chọn đào cặp hang
   mới (miệng vào tại ô nó đứng, miệng đích ở bất kỳ ô đất nào trừ bẫy,
   hang chính và sông/nước dâng) hoặc giữ cặp cũ để làm việc khác. Cặp
   hang tồn tại tới khi đào cặp mới hoặc Địa Long rời bàn.
3. **Chờ một lượt rồi chui:** quân thường/quân biến hình (kể cả kiệt sức)
   đi vào miệng hang thì đứng chờ tại miệng, bị ăn được như thường; lượt
   sau của chủ quân chọn chui sang miệng kia (hết lượt quân đó) hoặc đi
   bình thường. Hai chiều đối xứng, địch chui nhờ được, Địa Long tự chui
   theo cùng luật chờ. Quân địch chặn miệng đích cấp hiệu dụng cao hơn
   thì không chui qua được; bằng/thấp hơn thì chui sang ăn luôn quân
   chặn. Thần thú/bảo vệ tuyệt đối/quân nhà chặn cứng. Nước dâng phủ
   miệng hang thì tạm không chui được.
4. **Ma Mút Băng sống 6 → 8 lượt**, giá giữ 15🔮.
5. Bot định giá lại Địa Long theo giá/sống mới, chấm hạ tầng hang theo
   độ dài cặp + quân đang chờ, cắt tỉa đào hang đích toàn bàn giữ top
   ứng viên gần hang địch/đồng minh mạnh trong ngân sách nghĩ.

Kiểm chứng: 501 test xanh (22 test mới v0.10.9 cho toàn bộ luật Địa Long
mới + Ma Mút sống 8 + UI chờ/chui); tự chơi Khó vs Vừa 12 ván Beastmorph
không crash — Địa Long được gọi 5 lần, đào hang 9 lần, Ma Mút gọi 11 lần,
thời gian nghĩ Khó tối đa 353ms ở ngân sách rút 300ms; trình duyệt thật
desktop 1366×600 + mobile chụp đào đích xa/quân chờ/chui ăn quân chặn;
Worker deploy lại (engine đổi) + E2E online production PASS.

## [0.10.8] — 2026-12-15

**Bot đánh giá thế cờ tốt hơn: biết tích linh khí gọi thần thú lớn, thủ
hang, dùng buff/bảo hộ:**

Đại tu hàm lượng giá của bot (độ sâu tìm kiếm, ngân sách nghĩ 1500ms và tỉ
lệ ngẫu nhiên của 3 mức Dễ/Vừa/Khó giữ nguyên; không đổi luật/cân bằng):

1. **Thần thú định giá theo loài** — thân + mỗi lượt sống còn lại + quyền
   chọn kỹ năng chưa dùng (lửa Rồng, đóng băng Ma Mút, dâng nước Thương
   Long, đuôi Hồ Ly...). Rồng/Đế Giang nay đáng giá hơn Voi rõ rệt; Đế
   Giang được tính theo kỳ vọng hai mặt của Hỗn Mang, bot không còn nhìn
   trộm kết quả tung xu sắp tới.
2. **Linh khí có đường cong tích lũy** — 🔮 càng gần mốc thần thú đắt càng
   giá trị, bot biết tích gọi Rồng/Chim Lạc/Đế Giang thay vì tiêu lẻ loài
   rẻ; gọi một thần thú không còn làm mất toàn bộ giá trị quyền chọn các
   loài chưa gọi. ⚡ cũng chấm theo mốc biến hình hữu ích.
3. **Đe dọa hang phi tuyến + canh hang** — địch càng gần hang càng nguy
   cấp tăng vọt, bot giữ quân canh hang và tiến gần hang địch có thưởng
   tương xứng.
4. **Buff/bảo hộ có giá thật** — bảo vệ tuyệt đối (hào quang Rùa/bảo hộ
   Phượng), +1 rừng (rừng tạo/kề Ngưu Lộc/rừng tự nhiên), bẫy thắng rừng,
   quân kiệt sức/aura băng và quân treo bị ăn ngay đều được tính vào
   lượng giá.

Kiểm chứng A/B (ngân sách thật 1500ms, đổi phe cân bằng): Khó mới thắng
Khó cũ 14–2 ở Beastmorph (16 ván; Rồng được gọi 7 lần so với 0 của bot cũ,
cả 11 loài đều xuất hiện) và 7–1 ở Thần Thoại (8 ván); Khó mới thắng Vừa
12–0 (12 ván) — phân tầng độ khó giữ nguyên, trần sức mạnh của Khó nâng rõ.

## [0.10.7] — 2026-12-15

**Hoạt ảnh thực thi khả năng Đế Giang + Thần Thoại chơi online:**

1. **Đế Giang (Hỗn Độn):** giai đoạn thực thi nay có hoạt ảnh riêng cho
   từng khả năng theo mẫu demo đã duyệt — khói đen, tím sâu, đỏ máu,
   glitch xé hình và bảy điểm sáng chớp tắt; mặt ngửa thiên vàng ấm, mặt
   úp thiên đỏ lạnh. Quân bị tác động, quân được bảo vệ tuyệt đối, thanh
   tài nguyên và ô đáp đều hiện rõ chuyện gì vừa xảy ra. Vòng cảnh báo
   mờ quanh Đế Giang cho thấy vùng nguy hiểm kề bên, chuyển đỏ khi quân
   địch tiến gần.
2. **Thần Thoại online 2 người:** chủ phòng chọn chế độ khi tạo phòng
   (Cổ điển / Beastmorph / Thần Thoại), khách thấy rõ chế độ của phòng;
   bàn 11×13, điểm chuyển và Cổ Thần hoạt động online như chơi cùng máy;
   đánh lại giữ nguyên chế độ, reconnect về đúng ghế.

Cả hai người chơi online đều thấy hiệu ứng; reconnect không phát lại;
reduced-motion có trạng thái tĩnh. Không đổi luật/cân bằng.

## [0.10.6] — 2026-12-15

**Cải thiện chất lượng hình ảnh hiệu ứng thần thú (theo mẫu demo Nguyen
duyệt) + rút ngắn chữ hậu quả:**

1. **Bảo hộ Phượng Hoàng:** bỏ icon khiên tĩnh — quân được bảo hộ nay có
   quầng lửa hologram và 3 khiên lông vũ xoay quanh theo quỹ đạo
   ellipse nghiêng (ra sau nhỏ/mờ, ra trước lớn/rõ).
2. **Rừng Ngưu Lộc:** rừng mọc từng ô từ tâm lan ra khi triệu hồi; quân
   đồng minh được +1 cấp hiện số “+1” to rõ kèm quầng sáng xanh (cả
   rừng tạo, quân kề Ngưu Lộc và rừng tự nhiên Thần Thoại; bẫy địch
   vẫn thắng rừng).
3. **Phun lửa Rồng:** cụm lửa nhiều lưỡi nhỏ quanh lõi (mẫu B) ở từng
   ô, bùng theo hàng quét qua vùng thay vì cháy tức thì; quân bị thiêu
   tan thành hạt sáng. Ô cháy kéo dài giữ lửa nhỏ cháy âm ỉ thay emoji
   lửa. Giảm chi tiết theo số ô để dải lửa dài không giật.
4. **Rùa Cổ Đại:** vòm mai đá hologram phủ vùng 3×3 kèm vòng thành đất
   đá; đồng minh được bảo hộ có khiên đá tĩnh và vòng sáng bám đất —
   phân biệt rõ với khiên xoay của Phượng Hoàng và “+1” của rừng.
5. **Chữ hậu quả ngắn gọn hơn:** thẻ thông báo và nhật ký của mọi khả
   năng thần thú (kể cả Đế Giang) rút còn cốt lõi — ai, khả năng gì,
   hậu quả chính, số liệu quan trọng — bỏ câu diễn giải dài.

Cả hai người chơi online đều thấy hiệu ứng; reconnect không phát lại;
reduced-motion có trạng thái tĩnh. Không đổi luật/cân bằng.

## [0.10.5] — 2026-12-15

**UX kích hoạt thần thú + đại tu cẩm nang + nâng sức mạnh Ngưu Lộc:**

1. **Đế Giang phân giải thành 3 giai đoạn:** dialog Chuẩn bị ở giữa màn
   hình công bố mặt và hiệu ứng vừa rút, hiệu ứng Thực hiện trực quan
   trên bàn với highlight/chuyển động, rồi thẻ Hậu quả chi tiết kèm
   nhật ký. Cả hai người chơi đều thấy, kể cả bot/đối thủ online kích
   hoạt; có nút đi tiếp/bỏ qua, reduced-motion rút gọn, reconnect
   không phát lại. Cẩm nang vẫn giữ bí mật năng lực.
2. **Chỉ dẫn từng bước cho mọi kỹ năng thần thú và biến hình:** mỗi bước
   ghi rõ “Bước x/y”, việc cần chọn/làm ngay và điều kiện liên quan;
   Phượng Hoàng hồi sinh ghi rõ bước chọn tế đàn và bước chọn nơi đặt
   quân cờ hồi sinh.
3. **Thông báo khả năng thần thú cho cả hai người chơi:** mọi kỹ năng
   chủ động và sự kiện bị động có hậu quả lớn đều có thẻ hậu quả gọn,
   highlight quân/ô liên quan và nhật ký chi tiết. Hồ Ly cắt đuôi nêu
   quân tấn công, ô thoát và số đuôi còn lại; chết thật được phân biệt
   rõ với chạy trốn. Online giữ sự kiện qua chuỗi pass tự động,
   reconnect không phát lại.
4. **Cẩm nang đại tu:** tab đầu là Tổng quan cơ chế; các tab sau gồm
   Quân thường & địa hình, Biến hình, Thần thú, Hai thanh ⚡🔮 và
   Chế độ chơi. Bổ sung đầy đủ thắng/thua/hòa, lượt đi, địa hình, cấp
   bậc/ăn quân, hiến tế, đổi năng lượng, kiệt sức, giới hạn thần thú,
   bảo vệ tuyệt đối, bỏ lượt, giới hạn lượt và online cơ bản.
5. **Nâng sức mạnh Ngưu Lộc:** tâm rừng 3×3 nay đặt ở bất kỳ đâu trên
   bàn, bỏ giới hạn bán kính quanh Ngưu Lộc. Các luật còn lại giữ
   nguyên: chỉ ô đất thành rừng, phủ bẫy được nhưng bẫy địch thắng
   rừng, rừng theo mạng Ngưu Lộc và bị lửa Rồng đốt. Giá giữ 16🔮
   trong bản này để đo tác động sau buff.

## [0.10.4] — 2026-12-14

**Tiếng gầm riêng cho 5 thần thú mới (file âm thanh do Nguyen cấp):**
Ngưu Lộc, Chim Lạc Việt, Hồ Ly và Địa Long nay có tiếng gầm riêng căn
đỉnh vào mốc va chạm của vũ đạo triệu hồi thường như 6 thần thú gốc;
Đế Giang dùng file riêng làm lớp âm chính của màn Giáng Lâm Hỗn Mang,
đỉnh tiếng căn vào khoảnh khắc giáng lâm va chạm, các lớp trầm/glitch
tổng hợp giữ vai trò phụ underneath. Chỉ sửa lớp trình diễn, engine
không đổi.

## [0.10.3] — 2026-12-14

**Màn chào sân GIÁNG LÂM HỖN MANG dựng lại theo bản Nguyen duyệt trên
trang demo:** cảnh triệu hồi Đế Giang dài khoảng 5,2 giây, nặng hơn vũ
đạo triệu hồi thường — bàn đảo sắc sâu, sương tối ba lớp cuộn loạn
hướng, ấn chú nứt vỡ, glitch xé hình lệch nhịp, thân ngưng tụ từ khói
tối ở cỡ lớn với bảy điểm sáng chớp tắt bất ổn, sóng xung kích méo,
thẻ tên hiện kèm glitch; bảng màu đen khói/tím thẫm/đỏ máu trầm và âm
trầm lệch tông tổng hợp WebAudio. Bấm bất cứ đâu để bỏ qua,
reduced-motion chỉ hiện thẻ tên ngắn, cả hai người chơi đều thấy.
Mười thần thú còn lại giữ nguyên vũ đạo thường. Chỉ sửa lớp trình
diễn, engine không đổi.

## [0.10.2] — 2026-12-14

**Hotfix UX thông báo Đế Giang (Nguyen báo khi chơi thử):** mỗi lần
Đế Giang phân giải, cả hai người chơi nay thấy một thẻ thông báo nổi
bật ghi rõ mặt ngửa/úp, tên hiệu ứng và hậu quả cụ thể bằng tiếng
Việt — phe nào nhận/mất bao nhiêu 🔮/⚡ (kèm số trước → sau), quân
nào của phe nào bị nuốt hoặc được bảo vệ tuyệt đối cứu, Đế Giang còn
bao nhiêu lượt hay tan biến, quân bị ném đáp xuống loại ô nào và sống
hay chết, quân nào hồi sinh ở đâu; trường hợp tan vào hư vô cũng ghi
rõ lý do. Các ô/quân bị ảnh hưởng được tô sáng phân vai trên bàn
trong lúc thẻ còn hiện (bấm × đóng, tự tắt sau 10 giây), thanh tài
nguyên liên quan cũng sáng lên, và nhật ký nước đi ghi cùng nội dung
chi tiết. Bị động nuốt chửng cũng nêu rõ nạn nhân, phe và lý do đứng
tiếp giáp. Online: sự kiện được giữ qua chuỗi pass tự động của máy
chủ để cả hai ghế cùng nhận thông báo; reconnect không phát lại.
Cẩm nang/drawer vẫn giữ bí mật "?" như cũ.

## [0.10.1] — 2026-12-14

**Hotfix drawer tự mở (Nguyen báo khi chơi thử bản live v0.10.0):**
click/chạm vào quân cờ giờ CHỈ để chọn quân và đi quân như trước
v0.10.0, drawer thông tin KHÔNG tự bung ra nữa ở mọi khổ màn (kể cả
khi bấm quân địch hoặc quân không thuộc lượt đi). Xem thông tin quân
qua nút ⓘ "Thông tin" ngoài bàn (hiện ở mọi khổ màn, mở đúng quân
đang chọn hoặc quân vừa bấm gần nhất) và nhấn giữ quân trên điện
thoại. Layout drawer khi mở giữ nguyên: desktop panel cạnh bàn không
che bàn, mobile bottom sheet giới hạn chiều cao + cuộn trong, đóng
drawer không bỏ chọn quân. Chỉ sửa lớp giao diện, engine không đổi.

## [0.10.0] — 2026-12-14

**ĐỢT THẦN THÚ CUỐI: ĐẾ GIANG (HỖN ĐỘN) (hồ sơ Nguyen KHÓA
2026-12-09, đổi tên 2026-12-14). Tầng cổ thần: ở Thần Thoại bị khóa
trước điểm chuyển như Rồng; ở Beastmorph không có điểm chuyển nên
không khóa; không có ở Cổ điển. Năng lực: ?**

1. **Đế Giang (Hỗn Độn):** năng lực **?** — "Bạn có dám triệu hồi một
   sinh vật mà đến bạn cũng không thể thao túng chứ?"
2. **Màn chào sân GIÁNG LÂM HỖN MANG:** toàn bàn mất màu/đảo sắc thoáng
   chốc, sương hỗn mang xoáy tại ô triệu hồi, thân không mặt ngưng tụ
   dần, sóng xung kích lan ra, bảy điểm sáng lần lượt hiện trên thân
   rồi tắt, thẻ tên + câu mời gọi; khoảng 2 giây, bấm bỏ qua được,
   tôn trọng giảm chuyển động; âm thanh riêng tổng hợp bằng WebAudio
   (chuông trầm + âm sắc lệch, không thêm file âm thanh).
3. **Drawer thông tin quân:** click quân mở drawer (desktop panel cạnh
   bàn, không che bàn; màn hẹp phủ dưới chặn chiều cao + cuộn trong);
   nút ⓘ "Thông tin" ngoài bàn hiện ở mọi khổ màn, mở/đóng drawer cho
   quân đang chọn hoặc quân vừa click gần nhất; click ô đích vẫn đi
   quân bình thường và drawer đóng theo; đóng drawer không bỏ chọn
   quân. Mobile giữ nguyên chạm để đi, nhấn giữ/ⓘ xem thông tin.
4. **Cẩm nang bổ sung tab "Hai thanh ⚡🔮":** hướng dẫn đầy đủ kiếm và
   dùng ⚡ năng lượng để biến hình (chọn quân, chọn dạng, kiệt sức) và
   🔮 linh khí để triệu hồi thần thú (hiến tế, đổi ⚡ lấy 🔮, điểm
   chuyển Thần Thoại nhân đôi thu nhập thụ động), số liệu đọc từ
   config; sửa tab Thần Thoại hiện đúng tên cổ thần mới.
5. **Kỹ thuật:** hạt giống ngẫu nhiên nằm trong trạng thái ván để
   server online phân xử và kiểm thử xác định; bot không crash.

## [0.9.0] — 2026-12-14 (CHỈ LOCAL — chưa phát hành, chờ nghiệm thu tổng thể)

**ĐỢT THẦN THÚ 3: HỒ LY CHÍN ĐUÔI + ĐỊA LONG (hồ sơ Nguyen KHÓA
2026-12-09). Cả hai tầng thường, có ở Beastmorph + Thần Thoại, không có
ở Cổ điển; mỗi loài triệu hồi 1 lần/ván/phe như các thần thú khác.**

1. **Hồ Ly Chín Đuôi (20🔮, tồn tại 6 lượt):** không có cấp, ăn được
   bất kỳ quân nào trong tầm; di chuyển thẳng/ngang tối đa 2 ô, chéo
   1 ô, ĐƯỢC ĐI XUYÊN quân khác ở ô giữa; chỉ đáp ô đất, không vào
   hang. **Ngoại lệ ăn quân duy nhất trong game:** quân thường cấp ≥4
   (Chó/Báo/Hổ/Sư tử/Voi) ăn được nó — cấp 1–3 không, quân biến hình
   không (luật biến hình không ăn thần thú), thần thú khác đáp lên ô
   ăn như thường. Kỹ năng **HOÁN ĐỔI** (tốn lượt, không giới hạn số
   lần): đổi vị trí với BẤT KỲ quân nào trên toàn bàn kể cả đồng minh
   và thần thú khác, điều kiện cùng môi trường (đất↔đất), không đổi
   với quân đang đứng trong hang; hoán đổi tác động được cả quân đang
   bảo vệ tuyệt đối (hoán đổi không phải tác động ngoại lực — Nguyen
   chốt). Bị động **ĐUÔI THẾ MẠNG**: khi sắp bị hạ bởi bất kỳ đòn chí
   tử nào (bị ăn, lửa Rồng, nước dâng, đóng băng, đớp bờ, bước vào ô
   cháy...) nó tự cắt 1 đuôi thoát sang ô trống kề, tối đa 3 lần mỗi
   lần triệu hồi; không còn ô trống kề hợp lệ hoặc hết đuôi thì chết
   như thường; kẻ tấn công đáp xuống ô cũ của nó và không ăn được gì.
   Hết hạn tồn tại không kích hoạt đuôi; đang bảo vệ tuyệt đối thì
   không tốn đuôi. Số đuôi còn lại hiện trên quân và thanh thần thú
   trên bàn.
2. **Địa Long (15🔮, tồn tại 8 lượt):** bò 1 ô theo 8 hướng trên đất,
   không xuống sông, ăn quân như thần thú thường. Kỹ năng **ĐÀO HANG**
   (tốn lượt): tạo MỘT cặp miệng hang — miệng A tại ô nó đang đứng,
   miệng B ở ô đất trống bất kỳ trong bán kính 5 ô (không đặt lên
   hang hai phe; đặt được lên ô bẫy/rừng); đào cặp mới thì cặp cũ
   sập; hang tồn tại theo mạng của Địa Long (nó chết/hết hạn → hang
   sập, quân đứng trên miệng hang không sao). **Luật chui hang:** quân
   thường và quân biến hình kết thúc nước đi trên miệng hang thì chui
   ra miệng kia NGAY và kết thúc lượt (kể cả nước ăn quân đáp lên
   miệng hang, kể cả trượt Xe/Pháo vào miệng hang); không ăn quân khi
   chui ra; miệng ra bị quân khác đứng hoặc một trong hai miệng bị
   nước dâng phủ thì không chui được; thần thú không chui lọt trừ
   chính Địa Long; **CẢ HAI PHE đều chui được** (Nguyen chốt) — đào
   hang là dựng hạ tầng dùng chung, cân nhắc trước khi đào.
3. **Trình diễn:** thanh thần thú 10 thẻ (cuộn ngang); luồng Hoán Đổi
   sáng vàng mọi quân đổi được trên toàn bàn kèm hướng dẫn; luồng Đào
   Hang sáng vàng ô miệng B hợp lệ; lớp miệng hang trên bàn phân biệt
   A (vòng liền) / B (vòng đứt) nhuộm viền theo phe chủ hang; huy hiệu
   "đuôi ×N" trên quân Hồ Ly + băng rôn/nhật ký khi cắt đuôi thế mạng;
   nhật ký ghi nước chui hang; cẩm nang thêm mục 2 thần thú. Asset:
   8 file Ngưu Lộc/Chim Lạc Việt xử lý lại khoảng thở đáy ~20px theo
   yêu cầu Nguyen (hình nằm trọn trong khung, không cắt chi tiết);
   hình Hồ Ly/Địa Long cài mới cùng chuẩn.
4. **Bot:** cắt tỉa hành động rộng trong tìm kiếm (Hoán Đổi giữ 24 nước
   tốt nhất, Đào Hang 16 — chỉ trong bot, người chơi thấy đủ); lượng
   giá đuôi còn lại của Hồ Ly và cặp hang; bot không tự hoán đổi đồng
   minh xuống ô cháy.

## [0.8.0] — 2026-12-14 (CHỈ LOCAL — chưa phát hành, chờ nghiệm thu tổng thể)

**ĐỢT THẦN THÚ 2: NGƯU LỘC + CHIM LẠC VIỆT (hồ sơ Nguyen KHÓA
2026-12-14). Cả hai tầng thường, có ở Beastmorph + Thần Thoại, không có
ở Cổ điển; mỗi loài triệu hồi 1 lần/ván/phe như các thần thú khác.**

1. **Ngưu Lộc (16🔮, tồn tại 7 lượt, KHÔNG di chuyển):** khi triệu hồi
   tạo một khu rừng 3×3 MỘT LẦN DUY NHẤT — tâm rừng do người chơi chọn
   trong bán kính 4 ô quanh nó (rê chuột xem trước khu rừng); ô chồng
   sông/nước dâng/hang không thành rừng, phủ lên ô bẫy được. Rừng tạo
   tồn tại THEO MẠNG của Ngưu Lộc (nó chết/hết hạn → rừng tan); lửa Rồng
   đốt mất từng ô rừng tạo trong vùng lửa (rừng TỰ NHIÊN là địa hình,
   không bị đốt — hai loại rừng tách riêng). Đồng minh đứng trong rừng
   tạo HOẶC kề Ngưu Lộc được +1 cấp hiệu dụng, KHÔNG cộng dồn (kể cả
   với rừng tự nhiên); quân biến hình không ăn được quân trong rừng tạo
   và không đi vào được rừng tạo; BẪY THẮNG RỪNG (quân trên ô vừa bẫy
   địch vừa rừng thì +1 bị vô hiệu); Chuột trong rừng vẫn ăn Voi.
2. **Chim Lạc Việt (22🔮, tồn tại 4 lượt nếu chưa dùng kỹ năng):** bay
   tối đa 3 ô mọi hướng (kể cả chéo), qua sông được, đáp được xuống ô
   sông, KHÔNG ăn quân. Kỹ năng DỊCH CHUYỂN (tốn lượt): đưa MỘT quân
   đồng minh thường (kể cả đang kiệt sức; không chở thần thú) tới ô
   trống bất kỳ trừ hang, bẫy và ô địch đang đứng; ô đích cùng môi
   trường với quân được chở (đất→đất, nước→nước); không thả quân đang
   kiệt sức vào ô rừng (tự nhiên lẫn rừng tạo), quân thường thả vào
   rừng được và nhận +1 như thường. Dùng kỹ năng xong Chim Lạc Việt
   BIẾN MẤT NGAY — ở Thần Thoại, nếu là thần thú đầu tiên rời bàn thì
   ĐIỂM CHUYỂN vẫn kích hoạt như mọi đường rời bàn khác.
3. **Trình diễn:** thẻ triệu hồi 2 thần thú mới trên thanh thần thú
   (8 thẻ, cuộn ngang); luồng chọn tâm rừng 2 bước kèm xem trước rừng
   xanh lá; luồng dịch chuyển 2 bước (chọn quân → chọn ô đích) với
   hướng dẫn từng bước; lớp rừng tạo trên bàn nhuộm viền theo phe chủ
   rừng; cẩm nang thêm mục 2 thần thú + ghi chú rừng tạo; sửa quầng
   hào quang Rùa bị cắt ở bàn Thần Thoại 11×13.
4. **Bot:** lượng giá rừng tạo + đồng minh trong rừng; ưu tiên duyệt
   tâm rừng che nhiều đồng minh và nước dịch chuyển chở quân mạnh về
   phía hang địch.

## [0.7.0] — 2026-12-09

**CHẾ ĐỘ THẦN THOẠI — GIAI ĐOẠN 1 (khung chế độ; đợt 1 trong lộ trình
PLAN-v070 mục L): bàn lớn, rừng tự nhiên, hai đường thắng và sự kiện
ĐIỂM CHUYỂN. Chỉ OFFLINE (Người vs Máy + 2 người cùng máy); online Thần
Thoại chưa mở — engine đã giữ mode làm tham số state để đợt sau dùng.**

1. **Bàn 11×13 + đội hình 12 quân/phe:** hai nhánh sông kéo dài (hàng
   5–7), hang + 3 bẫy + 2 Tế Đàn mỗi phe giữ cấu trúc và dời theo tọa độ
   đã duyệt (PLAN-v070 mục B/D). Đội hình nhân đôi nhóm yếu: Chuột ×2,
   Mèo ×2, Sói ×2, Chó ×2; Báo/Hổ/Sư tử/Voi mỗi loài 1. Chuỗi cấp 1–8
   không đổi, Xanh đi trước, giới hạn 150 lượt/phe.
2. **Rừng tự nhiên (địa hình):** 2 cụm 2×2 đối xứng 180° ở vùng trung
   lập. Quân thường đứng trong rừng được +1 cấp hiệu dụng khi ăn và khi
   bị ăn (Chuột trong rừng vẫn ăn được Voi). Quân BIẾN HÌNH không di
   chuyển vào ô rừng và không ăn được quân đang đứng trong rừng (kể cả
   nhảy Đam qua quân trong rừng và trượt qua ô rừng). Thần thú không bị
   rừng ảnh hưởng. Lửa Rồng không tác động địa hình rừng.
3. **Hai đường thắng:** vào hang địch (chính) hoặc DIỆT SẠCH QUÂN
   THƯỜNG của địch (phụ — mất toàn bộ quân thường là thua ngay, kể cả
   đang có thần thú trên bàn; banner ghi rõ đường thắng).
4. **ĐIỂM CHUYỂN (bước ngoặt duy nhất của ván):** khi thần thú ĐẦU TIÊN
   rời bàn — bị hạ, hết hạn, vùng diệt, hay bất kỳ đường nào — cả hai
   phe cùng nhận: linh khí THỤ ĐỘNG mỗi lượt ×2 (chỉ nguồn thụ động;
   nguồn chủ động giữ nguyên), mở khóa tầng CỔ THẦN (Rồng — trước điểm
   chuyển không triệu hồi được, thẻ Rồng trên thanh thần thú hiện khóa
   kèm lý do), và giới hạn thần thú trên bàn tăng 1 → 2 mỗi phe. Mỗi
   loài vẫn chỉ triệu hồi 1 lần/ván/phe. Có banner + dòng nhật ký khi
   bước ngoặt kích hoạt.
5. **6 thần thú hiện có chạy nguyên vẹn trên khung mới** (chưa thêm
   thần thú mới ở giai đoạn này): hình học sông/hang/tế đàn/hồi sinh
   theo bàn 11×13; dải lửa Rồng chạy suốt 13 hàng / 11 cột; hai thần
   thú cùng phe sau điểm chuyển cùng đếm ngược tồn tại và cùng dùng
   được kỹ năng.
6. **Kỹ thuật:** engine tổng quát hóa theo HỒ SƠ BÀN của từng chế độ
   (`boardProfile(mode)` — Classic/Beastmorph giữ nguyên hồ sơ 9×11,
   online không đổi hành vi); số liệu Thần Thoại nằm ở khối
   `modes.than-thoai` trong `config/rules.json` (bản đồ, đội hình,
   giới hạn lượt, trần độ sâu bot). Bot: đào sâu lặp theo ngân sách
   thời gian + trần độ sâu riêng của chế độ; bàn hiển thị từ phía ghế
   người chơi như hai chế độ còn lại; mọi dialog giữ giới hạn chiều
   cao + cuộn nội dung.

## [0.6.2] — 2026-12-08

**XEM TRƯỚC dải lửa của Rồng khi chọn chế độ phun (chỉ tầng trình diễn —
KHÔNG đổi luật chơi, engine hay protocol online):**

1. **Hover/focus là thấy trước vùng quét:** khi thanh chọn lửa đang mở,
   rê chuột (hoặc focus bằng bàn phím) lên một trong 3 nút — "Đốt xung
   quanh (8 ô kề)" / "Đường thẳng DỌC" / "Đường thẳng NGANG" — bàn cờ tô
   sáng ĐỎ–CAM LỬA đúng các ô lựa chọn đó sẽ quét: Đốt xung quanh = 8 ô
   kề; DỌC = dải 3 cột × 11 hàng (11×3); NGANG = dải 3 hàng × 9 cột
   (3×9); Rồng ở tâm dải, dải tự cắt ở biên, ô của chính Rồng không thuộc
   vùng lửa — khớp hình học engine của v0.6.1. Rời chuột / mất focus /
   đóng thanh chọn / đã bắn → preview biến mất.
2. **Hết nhầm thập tự:** trong lúc xem trước, highlight nước đi BAY của
   Rồng (hình dấu cộng từng khiến người chơi đọc nhầm thành thập tự lửa
   ở v0.6.0) được làm mờ hẳn, để dải lửa đọc rõ ràng.
3. **Cảm ứng giữ nguyên:** trên thiết bị chạm, bấm nút là bắn ngay như
   cũ — tính năng xem trước chỉ dành cho rê chuột/focus bàn phím, không
   thêm bước chạm-xem-trước nào.
4. **Đúng ở cả hai góc nhìn ghế** (Xanh/Đỏ): preview tính theo tọa độ
   thật và vẽ qua cơ chế hiển thị sẵn có của bàn.
5. **Kỹ thuật:** chỉ sửa tầng UI (`src/ui/game.ts`, `src/ui/board.ts`,
   `src/ui/board.css`) — helper tính ô xem trước ở UI đọc bề rộng dải từ
   config `fireBreath.crossWidth` (hiện 3); BoardView có thêm
   `previewFireCells`/`clearFirePreview` (class `fireprev` + cờ `fpv`).
   Engine, bot, protocol và Worker online KHÔNG thay đổi (Worker không
   cần deploy lại).
6. **Kiểm chứng:** 329/329 test PASS (thêm test hover DỌC/NGANG/Đốt
   xung quanh + rời chuột xóa preview ở game-legends.test.ts, và test
   xem trước theo tọa độ thật ở góc nhìn Đỏ trong v050-ui.test.ts);
   typecheck chính + worker sạch; build PASS; trình duyệt thật
   (Playwright, build local): ảnh `v062-preview-doc.png` — hover nút
   DỌC tô đúng 32 ô của dải 11×3, ô chỉ thuộc dải ngang không bị tô.

## [0.6.1] — 2026-12-08

**ĐÍNH CHÍNH hình học đòn lửa diện rộng của Rồng (theo đúng mô tả của
chủ dự án — v0.6.0 đã hiểu sai):**

1. **Thập tự → ĐƯỜNG THẲNG chọn hướng:** v0.6.0 làm đòn mới thành thập
   tự (bắn CẢ dải dọc + dải ngang CÙNG LÚC). Đúng mô tả: đòn tấn công
   là ĐƯỜNG THẲNG — **MỘT dải duy nhất, người chơi CHỌN HƯỚNG**:
   - **DỌC:** dải rộng 3 cột × toàn bộ 11 hàng (**11×3**); cột giữa của
     dải là cột của Rồng (các cột c−1..c+1, tự cắt ở biên bàn).
   - **NGANG:** dải rộng 3 hàng × toàn bộ 9 cột (**3×9**); hàng giữa
     của dải là hàng của Rồng (các hàng r−1..r+1, tự cắt ở biên bàn).
   Phạm vi diệt không đổi: mọi quân trong dải đã chọn (cả đồng minh và
   thần thú khác, trừ chính Rồng và trừ quân được BẢO VỆ TUYỆT ĐỐI),
   KHÔNG để lại ô cháy, vẫn phá băng như lửa Rồng.
2. **Không đổi:** chế độ Đốt xung quanh (8 ô kề + ô cháy); luật KHÓA
   CHÉO — mỗi lần triệu hồi Rồng chỉ dùng lửa đúng 1 lần, chọn bất kỳ
   lựa chọn nào trong 3 lựa chọn (Đốt xung quanh / Thẳng dọc / Thẳng
   ngang) thì các lựa chọn còn lại đều khóa; bay 3 ô, giá 25🔮, tồn
   tại 5; toàn bộ phần Thương Long của v0.6.0.
3. **Kỹ thuật:** action phun lửa nay là `mode: 'duong-thang'` kèm
   `dir: 'doc' | 'ngang'` (mode 'thap-tu' của v0.6.0 bị loại bỏ —
   client/replay cũ không tương thích, chấp nhận vì bump version).
   Server online đối chiếu nguyên hành động (gồm cả `dir`) với
   legalActions như cũ. Bot lượng giá cả 3 lựa chọn qua tìm kiếm như
   trước. Thanh chọn kỹ năng lửa hiện đủ 3 lựa chọn kèm dòng chú thích
   khóa chéo; cẩm nang + drawer sửa mục Rồng theo mô tả mới.
4. **Kiểm chứng:** 327/327 test PASS (cập nhật các test hình học thập
   tự ở legends.test.ts / v050.test.ts / v060.test.ts /
   game-legends.test.ts / v050-ui.test.ts sang hình học dải thẳng;
   thêm test khóa: quân chỉ thuộc dải KHÔNG được chọn thì không chết —
   chứng minh không còn thập tự; dải cắt đúng ở biên cột/hàng; khóa
   chéo áp cho cả 3 lựa chọn); typecheck chính + worker sạch; build
   PASS; kiểm chứng trình duyệt thật trên bản build local (thanh chọn
   lửa đủ 3 lựa chọn — ảnh `v061-fire-choice-1366x768.png`).

## [0.6.0] — 2026-12-08

**Thiết kế lại kỹ năng Thương Long + Rồng (chốt Nguyen 2026-12-08):**

1. **Thương Long — giữ cơ chế cũ, THÊM di chuyển + đớp bờ (buff có chủ
   đích):** lý do anh nêu — thống kê thực tế cho thấy khi có Thương Long,
   người chơi né sông nên nó gần như không được dùng. GIỮ NGUYÊN 100%:
   vùng diệt (dâng nước + tiêu diệt bất kỳ quân nào di chuyển xuống sông /
   đứng trong nhánh sông của nó), dâng nước 1 lần, giá 16🔮, tồn tại 6,
   cách triệu hồi. THÊM:
   - **Di chuyển:** trượt CHÉO THẲNG không giới hạn ô, chỉ trong vùng
     nước (sông chưa đóng băng + ô nước dâng); không lên bờ; bị quân
     đứng trong nước chặn như quân trượt thường.
   - **Đớp mồi:** tối đa 1 quân địch mỗi lượt như một phần của nước đi —
     đáp xuống ô nước có quân địch, hoặc từ ô nước đứng cuối ĐỚP quân
     địch trên ô ĐẤT tiếp giáp (8 hướng) với ô nước đó (nó vẫn ở dưới
     nước). Ăn chủ động vẫn bị BẢO VỆ TUYỆT ĐỐI chặn như mọi thần thú.
     Khi nhiều ô nước cùng đớp được một quân, ô đứng cần ít bước trượt
     nhất thắng (tất định, client/server khớp nhau).
   - Vùng diệt tính theo vị trí hiện tại: nó bơi đi nơi khác trong nhánh
     thì vùng diệt vẫn là cả nhánh đó + ô nước dâng của nó.
2. **Rồng — lửa thành 2 CHẾ ĐỘ CHỌN 1, khóa chéo:** mỗi lần triệu hồi
   Rồng chỉ dùng lửa ĐÚNG 1 LẦN (fireBreath.uses 2 → 1); dùng chế độ nào
   thì chế độ còn lại bị khóa:
   - **Đốt xung quanh (giữ nguyên):** thiêu 8 ô kề + ô cháy kéo dài như cũ.
   - **Thập tự hủy diệt (MỚI, thay chế độ Đường thẳng của v0.2.1–v0.5):**
     cột dọc rộng 3 ô + hàng ngang rộng 3 ô chạy SUỐT toàn bàn, Rồng ở
     tâm; quét sạch MỌI quân trong hai dải — kể cả đồng minh và thần thú
     khác — trừ chính Rồng và trừ quân được BẢO VỆ TUYỆT ĐỐI (hào quang
     Rùa / bảo hộ Phượng); KHÔNG để lại ô cháy. Lửa thập tự vẫn phá băng
     như mọi lửa Rồng.
   - Bay 3 ô, giá 25🔮, tồn tại 5: giữ nguyên. Thanh kỹ năng hiện 2 lựa
     chọn với nhãn rõ ràng + dòng ghi chú khóa chéo.
3. **Kỹ thuật:** nước đớp bờ dùng lại action `move` với trường tùy chọn
   mới `endAt` (ô nước đứng cuối; `to` = ô bờ của nạn nhân) — protocol
   online không đổi type, server đối chiếu nguyên hành động với
   legalActions như cũ. Bot dùng được cả hai khả năng mới qua tìm kiếm
   (đớp bờ khi ăn được; thập tự khi hiệu quả ròng tốt).
4. **Cẩm nang + drawer** cập nhật mục Thương Long (thêm Di chuyển + Đớp
   mồi) và mục Rồng (2 chế độ chọn 1, khóa chéo, thập tự).
5. **Kiểm chứng:** 325/325 test PASS (thêm `tests/v060.test.ts` 17 test;
   cập nhật các test mã hóa luật cũ: D1/D1b/D3 ở legends.test.ts, B1 ở
   v050.test.ts, UI lửa ở game-legends.test.ts + v050-ui.test.ts);
   typecheck chính + worker sạch; build PASS; kiểm chứng trình duyệt
   thật trên bản build local (highlight Thương Long gồm ô trượt chéo
   trong nước + ô bờ ăn được ở cả hai góc nhìn ghế; thanh chọn chế độ
   lửa đủ 2 lựa chọn) + selfplay bot-vs-bot 40 ván.

## [0.5.2] — 2026-12-05

**Vá lỗi dialog bị header che + QUY ƯỚC ĐỨNG về chiều cao dialog:**

1. **Lỗi gốc (chủ dự án gặp trực tiếp khi chơi thử trên laptop):** menu
   chọn hình biến hình (`#tfmenu`) có z-index 8, THẤP HƠN header sticky
   (`#topbar`, z-index 30); menu neo ở đáy và cao ~670px (12 hình) nên
   trên viewport thấp (1366×768) phần trên của menu — gồm lựa chọn đầu
   danh sách là **Tốt vua** — chui xuống dưới header, không bấm được.
2. **QUY ƯỚC ĐỨNG (chủ dự án chốt trong đợt này, áp dụng từ nay):**
   MỌI dialog/panel trong game phải (1) bị **chặn chiều cao** dưới
   chiều cao viewport với khoảng hở trên/dưới hợp lý — không dialog
   nào cao bằng/toàn màn hình, luôn nhìn thấy nền quanh dialog; (2)
   **cuộn nội dung bên trong dialog** khi nội dung dài; (3) phần
   đầu/nút hành động (nếu có) giữ cố định để **luôn bấm được**.
3. **Áp dụng (chỉ CSS ở `src/ui/board.css`; không đổi luật/engine,
   màu sắc hay bố cục khác):**
   - `#tfmenu`: z-index 8 → **36** (trên header 30 và băng rôn biến
     hình 35; dưới toast lý do 40, hộp thoại ván mới 45, cẩm nang 50,
     drag-ghost 60) + `max-height: calc(100dvh - 190px)` + cuộn nội bộ.
   - `.drawer` (thông tin quân/thần thú): z-index 8 → **34** — kiểm
     chứng phát hiện góc trên phải của drawer (gồm **nút đóng**) cũng
     bị topbar che, cùng họ lỗi; chiều cao desktop 100% toàn màn hình
     → `calc(100dvh - 24px)` chừa hở 12px trên/dưới, bo góc trái
     (`.drawer-body` vốn cuộn nội bộ; mobile bottom sheet 72vh đã đạt).
   - `.ngbox` (màn mở đầu / ván mới / tạo–vào phòng online): thêm
     `max-height: calc(100dvh - 44px)` + cuộn BÊN TRONG hộp (trước đây
     hộp cao tùy nội dung và lớp phủ ngoài cuộn thay).
   - Cẩm nang `.book-box`: desktop vốn 92vh + pane cuộn (đã đạt);
     **mobile bỏ chế độ full-screen 100vh** → `calc(100dvh - 24px)`,
     lớp phủ chừa đệm 12px quanh hộp.
   - `#banner` (thắng/thua), `#skillbar`, `#summonbar`: thêm chặn
     chiều cao an toàn + cuộn nội bộ (nội dung vốn ngắn, hiển thị
     không đổi). Đã đạt sẵn, không phải sửa: nhật ký nước đi
     (`#movelog`) và dải gợi ý biến hình (vốn có max-height + cuộn).
     Toast và các băng rôn thông báo KHÔNG phải dialog (tự ẩn, không
     tương tác) nên ngoài phạm vi; các panel HUD nằm trong luồng trang
     cũng vậy.
4. **Kiểm chứng:** 306/306 test PASS; typecheck chính + worker sạch;
   build PASS. Trình duyệt thật (Playwright, bản build local):
   - 1366×768: menu biến hình nằm trọn dưới header (mép trên y=94,
     header kết thúc y=65), điểm bấm tại tâm nút Tốt vua trúng đúng
     nút; 1280×720: menu cuộn nội bộ (528/624px), lựa chọn cuối (Pháo)
     với tới được; bấm thật Tốt vua → biến hình diễn ra thật (nhật ký
     "biến hình Tốt", figure hiện hình Tốt + nhãn Tốt vua).
   - 1366×600: hộp thoại mở đầu bị chặn ở 556px (y 22→578), cuộn trong
     hộp, nút BẮT ĐẦU tới được; cẩm nang chặn ở 552px (92vh), pane
     cuộn, thẻ cuối tới được; drawer chặn ở 576px (y 12→588), thân
     cuộn nội bộ, nút đóng bấm được (trước sửa bị header che).
   Ảnh: `v052-menu-1366x768.png`, `v052-menu-1280x720.png`,
   `v052-transformed-tot-vua.png`, `v052-start-1366x600.png`,
   `v052-book-1366x600.png`, `v052-drawer-1366x600.png` trong thư mục
   ảnh kiểm chứng.

## [0.5.1] — 2026-12-05

**E3 — Hình quân đích thật khi biến hình + hiệu ứng biến hình:**

1. **Figure hiện đúng hình quân đích:** quân đang trong thời gian biến
   hình (kể cả khi **kiệt sức**) thì hình dựng đứng của nó là ĐÚNG hình
   quân đích — biến thành Xe thì hiện hình Xe, thành Mã thì hiện hình
   Mã… — theo bộ thiết kế hologram đã được chủ dự án duyệt (11 hình:
   Xe, Tượng vua, Mã, Vua, Tốt vua, Pháo, Tượng tướng, Sĩ, Tốt tướng,
   Đam, Hương Xa; mỗi quân **1 mặt**, nền trong suốt, tối ưu WebP
   41–132 KB/hình ở `public/assets/forms/`). Hết kiệt sức (hết thời
   gian biến hình) là figure tự trở lại hình thú gốc. Áp dụng ở cả 3
   chế độ chơi (offline, vs bot, online — đối thủ biến hình cũng thấy
   hình đích qua đường trình diễn snapshot).
2. **Phân biệt phe giữ nguyên:** hình quân đích nằm trong cùng khung
   figure theo phe (glow cyan/đỏ) + màu token theo phe như quân thú;
   hình **không bị lật gương** ở bất kỳ góc nhìn nào (giữ đúng chữ Hán
   trên các quân cờ tướng/Shogi — thiết kế duyệt 1 mặt).
3. **Hiệu ứng biến hình ngắn:** ngay lúc một quân biến hình, tại ô
   đích có chớp sáng hologram + hai vòng năng lượng bung ra (~0,75s)
   chạy cùng thông báo biến hình và huy hiệu hình thoáng qua như cũ —
   đối thủ kịp nhận ra có biến hình vừa xảy ra. Tôn trọng
   `prefers-reduced-motion` (bỏ hiệu ứng, huy hiệu/nhãn vẫn hiện).
4. **Ngoại lệ theo chủ đích:** **Alfil** (hình tạm thêm ở v0.5) và
   **Kim** (legacy) chưa có thiết kế riêng → quân biến thành hai hình
   này giữ nguyên hiển thị hình thú + chỉ dấu như trước v0.5.1.
5. **Cách lắp:** engine không đổi (nước biến hình vẫn là tức thời) —
   lớp trình diễn ghi lại hình vừa biến của từng quân và chỉ hiện hình
   đích trong đúng khoảng quân còn kiệt sức (`state.exhausted`), nên
   thời gian hiển thị khớp tuyệt đối với luật. Nếu file hình đích lỗi
   tải, figure tự quay về ảnh thú (không để ô trống). Nạp lại trang/
   reconnect giữa ván: quân đang kiệt sức hiện hình thú như trước
   v0.5.1 cho tới khi hết kiệt sức (chỉ là hiển thị).
6. **Kiểm chứng:** 306/306 test PASS (thêm 10 test ở
   `tests/v051.test.ts`: ánh xạ 11 hình + Alfil/Kim → null, figure
   theo trạng thái ở tầng board, và luồng game thật — Hổ biến hình Xe/
   Mã qua UI, figure giữ hình đích qua lượt đối thủ, hết kiệt sức thì
   về hình thú). Typecheck chính + worker sạch; build PASS. Kiểm
   chứng trình duyệt thật trên bản build local (Playwright lái biến
   hình qua UI): ảnh `v051-transform-xe.png`, `v051-exhausted-xe.png`,
   `v051-transform-ma.png`, `v051-transform-burst(-crop).png` trong
   thư mục ảnh kiểm chứng.

## [0.5.0] — 2026-12-05

**Đợt cân bằng + mở rộng biến hình theo kế hoạch đã duyệt (PLAN-v050 mục H):**

1. **A1 — Bẫy chặn quân trượt:** hình biến hình TRƯỢT VÔ HẠN (Xe, Tượng
   vua, Hương Xa, và Pháo khi đi thường) KHÔNG đáp vào và KHÔNG trượt qua
   ô **BẪY CỦA ĐỐI PHƯƠNG** — đường trượt dừng ngay trước ô bẫy (kể cả
   quân địch đứng trên bẫy của chính nó cũng không bị các hình này ăn).
   Bẫy phe mình không ảnh hưởng; đường ĂN của Pháo (nhảy qua ngòi) giữ
   nguyên; quân bước/nhảy, quân thường và thần thú không đổi.
2. **A2 — Vá chọn nhánh/hướng ngược ở ghế Đỏ online:** nhãn nhánh sông
   (Ma Mút đóng băng) và nhãn hướng phun lửa (Rồng) nay hiểu theo **màn
   hình của người bấm** rồi dịch sang tọa độ tuyệt đối theo góc nhìn —
   ghế Đỏ bấm "nhánh Phải" là đúng nhánh họ thấy ở phía phải. Nhật ký
   nước đi cũng ghi theo góc nhìn của người vừa bấm. (Thương Long không
   có lựa chọn nhánh/hướng bằng tay — dâng nước theo nhánh của chính nó.)
3. **B1 — Rồng mạnh hơn (gói A+B):** phun lửa đường thẳng mở rộng từ 4
   hướng ngang/dọc → **8 hướng** (thêm 4 hướng chéo), dài 4 → **5 ô**, số
   lần phun 1 → **2 lần**. Chế độ vây quanh 8 ô và cơ chế ô cháy giữ nguyên.
4. **B2 — Mã đắt hơn:** Mã (cờ vua) 8 → **10⚡**.
5. **B3 — Bỏ Kim Tướng** khỏi danh sách biến hình được chọn (roster, giá,
   UI, cẩm nang, dải gợi ý). Luật di chuyển của Kim VẪN giữ trong engine
   (tier legacy) để ván đang dở không vỡ — chỉ không còn được đề xuất.
6. **Thêm 5 hình biến hình mới:**
   - **Vua (cờ vua) ⚡7** — đi/ăn 1 ô đủ 8 hướng.
   - **Tượng (cờ tướng) ⚡8** — đi đúng 2 ô chéo, bị chặn khi ô giữa có
     quân (điểm tượng), chỉ trong **nửa bàn phe mình**.
   - **Sĩ (cờ tướng) ⚡5** — đi/ăn 1 ô chéo cả 4 hướng (gồm chéo lùi), chỉ
     trong **nửa bàn phe mình**.
   - **Hương Xa (Shogi) ⚡11** — trượt thẳng về phía trước không giới hạn,
     không đi ngang/lùi; là quân trượt nên chịu luật bẫy A1.
   - **Alfil (Voi cổ) ⚡5** — NHẢY đúng 2 ô chéo, ô giữa không quan trọng
     (không bị chặn điểm). Hình TẠM THÊM để chơi thử — chưa có thiết kế
     hình riêng, có thể bị rút ở bản sau.
   Roster biến hình nay có **12 hình**.
7. **D — Hiển thị riêng khi online:** panel thần thú trên bàn chỉ hiện
   thần thú **của người xem**; dải gợi ý biến hình chỉ tính cho phe của
   người xem (chưa tới lượt mình thì hiện dòng chờ). Offline giữ nguyên.
8. **E1 — Ping đếm ngược:** badge số lượt còn lại của thần thú trong
   panel **pulse** khi còn ≤2 lượt, lượt cuối pulse nhanh hơn + nền đỏ;
   tôn trọng `prefers-reduced-motion`.
9. **E2 — Hiệu ứng tan biến thần thú:** thần thú hết hạn hoặc bị tiêu
   diệt để lại bóng ma tan biến (~0,6s: mờ dần + thu nhỏ + sáng bung)
   ngay tại ô cũ, ở cả hai chế độ chơi; tôn trọng `prefers-reduced-motion`.
10. **Vá lỗi cẩm nang không cuộn dọc được:** vùng nội dung của cẩm nang
    không bị giới hạn chiều cao đúng cách (`.book-body` thiếu flex +
    `min-height:0`) nên nội dung dài bị cắt cụt, không cuộn tới được các
    mục phía dưới. Nay cả 3 tab cuộn mượt tới cuối trên desktop và mobile.
11. **Cẩm nang — thêm dải Chuỗi cấp độ:** đầu tab Quân thường nay có dải
    thứ hạng ăn quân **Voi 8 > Sư tử 7 > Hổ 6 > Báo 5 > Chó 4 > Sói 3 >
    Mèo 2 > Chuột 1** để người đọc nắm chuỗi mạnh/yếu ngay trước khi đọc
    chi tiết từng quân.
12. **Kiểm chứng:** 296/296 test PASS (thêm 27 test engine + 7 test UI
    cho đợt này); typecheck chính + worker sạch; build PASS. Selfplay
    bot-vs-bot 40 ván: biến hình **5,83 nước/ván** (v0.3: 5,58) — cả 12
    hình đều được chọn (Alfil 1,63/ván, Sĩ 0,78, Đam 0,72, Vua 0,60, Tốt
    vua 0,60, Tốt tướng 0,40, Hương Xa 0,35, Pháo 0,30, Mã 0,20, Xe 0,15,
    Tượng tướng 0,05, Tượng 0,05). Worker online đã bundle + deploy lại
    (engine đổi) và E2E online production chạy lại PASS toàn bộ.

## [0.4.2] — 2026-12-05

**Vá lỗi GÓC NHÌN bàn cờ ở chế độ online (ghế Đỏ):**

1. **Lỗi:** ghế Đỏ nhìn bàn cờ từ phía Xanh — quân của mình nằm ở phía
   xa, đi quân rất khó. Nay bàn cờ **luôn hiển thị từ phía người chơi**:
   ghế Đỏ được lật 180° để quân Đỏ nằm phía dưới gần người chơi; ghế
   Xanh và hai chế độ offline giữ nguyên như cũ. **Giữ nguyên toàn bộ
   màu sắc** (bàn cờ, địa hình, màu quân hai phe).
2. **Cách làm:** tầng dựng bàn (`src/ui/board.ts`) thêm khái niệm phía
   góc nhìn — `displayToReal()` ánh xạ thứ tự hiển thị → tọa độ thật và
   `BoardView.setViewSide()`; `game.ts` đặt góc nhìn theo ghế khi vào
   phòng online, trả về mặc định khi rời phòng. Mọi ô luôn mang tọa độ
   thật (`dataset` + `cells[r][c]`) nên bấm chọn, kéo–thả (hit-test theo
   tọa độ thật), menu biến hình, triệu hồi, đặt quân Phượng hồi sinh và
   highlight đều đúng ở cả hai góc nhìn. Hướng trượt khi đi quân và
   hiệu ứng hover cũng lật theo; viền lưới chuyển cạnh để khung khép
   kín ở cả hai phía.
3. **Hướng quay mặt của hình thú** đổi theo người xem: quân của người
   xem dùng ảnh BACK (quay mặt về phía đối thủ), quân đối thủ dùng ảnh
   FRONT; phía được lật gương chuyển theo phe địch của người xem. Màu
   hai phe không đổi, chữ trên token/nhãn địa hình đọc bình thường.
4. **Kiểm chứng:** 262/262 test PASS (thêm 8 test góc nhìn ở
   `tests/board-view.test.ts`). Kiểm chứng bằng trình duyệt thật với 2
   client online (bản build local + Worker production): chụp cùng thế
   khai cuộc từ hai ghế — Đỏ ở phía dưới trong ảnh ghế Đỏ, Xanh ở phía
   dưới trong ảnh ghế Xanh; ghế Đỏ đi 1 nước bằng bấm và 1 nước bằng
   kéo–thả, quân đi đúng ô và đồng bộ sang máy Xanh.

## [0.4.1] — 2026-12-05

**Vá lỗi hiện diện online + khép kiểm chứng claim_timeout:**

1. **Lỗi:** một người chơi đóng tab/rớt mạng thì đối thủ **không** nhận
   được cập nhật mất kết nối — chấm hiện diện không tắt, nút **Nhận
   thắng** không bao giờ hiện. Nguyên nhân: trong sự kiện đóng socket
   của Durable Object, socket đang đóng vẫn còn được đếm là đang kết
   nối nên máy chủ tưởng ghế vẫn còn người. Đã sửa ở `worker/worker.ts`
   (loại socket đang đóng và mọi socket không còn OPEN khỏi phép đếm);
   tái hiện bằng probe 2 client trước khi sửa và xác nhận hết lỗi sau
   khi sửa, cả local lẫn production.
2. **Kiểm chứng sống nút Nhận thắng** bằng
   `scripts/e2e-claim-timeout-live.ts` (chờ thật 65 giây): nhận thắng
   khi đối thủ còn kết nối → bị từ chối; chưa đủ 60 giây → bị từ chối;
   sau 65 giây → thành công (`winner` = phe còn lại, `reason` timeout,
   `state.winner` vẫn null). PASS trên production; E2E online tổng
   (`scripts/e2e-online.ts`) chạy lại trên production: PASS toàn bộ.
3. `scripts/deploy-worker.py`: tự thử lại không kèm migration khi
   class Durable Object đã tồn tại (API trả lỗi 10074 ở mọi lần deploy
   sau lần đầu tiên).
4. Đồng bộ trường `version` trong `config/rules.json`: 0.3.0 → 0.4.0
   (trong bản 0.4.0, theo ý chủ dự án) và → 0.4.1 ở bản này.

## [0.4.0] — 2026-12-05

**Chế độ CHƠI ONLINE 2 NGƯỜI** — bản online đầu tiên, máy chủ là trọng tài:

1. **Phòng bằng mã 6 ký tự** (bảng chữ cái bỏ ký tự dễ nhầm) hoặc link mời
   `?room=MÃ`: chủ phòng cầm **Xanh**, khách vào bằng mã/link cầm **Đỏ**.
   Không tài khoản — chỉ tên hiển thị (lưu trên máy). Màn hình mở đầu thêm
   thẻ chế độ "Chơi online" (Tạo phòng: hiện mã lớn + nút sao chép link +
   trạng thái chờ; Vào phòng: nhập mã + tên).
2. **Server-authoritative:** Worker Cloudflare `beastmorph-online` + một
   **Durable Object cho mỗi phòng** chạy **chính engine** `src/engine`
   (import dùng chung, không fork luật). Client chỉ gửi Action; máy chủ
   kiểm tra đúng ghế/đúng lượt + action thuộc `legalActions(state)` — nhóm
   đặc biệt ngoài legalActions (`convert`, `pass`, summon Phượng kèm hồi
   sinh) được mã hoá lại đúng hành vi UI offline kèm test — rồi mới
   `applyAction` và phát snapshot đầy đủ cho cả hai. Bí nước: máy chủ **tự
   xâu chuỗi pass** như UI offline.
3. **Logic phòng thuần để test:** `RoomCore` (`src/online/room-core.ts`)
   không phụ thuộc Durable Object — lớp DO trong `worker/` chỉ là adapter
   (storage + WebSocket hibernation). 19 test mới cho RoomCore; tổng
   **254/254 test PASS**.
4. **Resign + mất kết nối:** Đầu hàng → phòng ghi kết quả riêng cạnh
   GameState (không giả mạo state engine). Đối thủ mất kết nối **quá 60
   giây** → người còn lại bấm **Nhận thắng** (máy chủ đối chiếu mốc
   disconnect đã lưu). Snapshot luôn kèm **hiện diện 2 ghế** (chấm
   xanh/xám trên thanh phòng) + tên hai người chơi.
5. **Reconnect:** mỗi ghế có **token bí mật riêng** (máy chủ cấp, client
   lưu localStorage theo mã phòng) — rớt mạng hoặc tải lại trang là lấy
   lại đúng ghế và đúng ván đang dở; client tự nối lại với backoff.
6. **Rematch:** một bên bấm Đánh lại = lời mời, bên kia chấp nhận → ván
   mới bằng `createInitialState` cùng luật, **giữ nguyên màu**, xoá kết
   quả. Trong ván online: chỉ điều khiển được phe của mình, nút Đầu hàng /
   Đánh lại / Rời phòng trên thanh phòng; hiệu ứng, nhật ký, âm thanh đi
   lại đúng đường trình diễn của bản offline từ snapshot + hành động vừa áp.
7. **Kiểm chứng:** E2E 2 client độc lập (tạo phòng → vào phòng → nước hợp
   lệ → nước lậu + sai lượt bị từ chối → đầu hàng → rematch → ván mới)
   PASS cả trên `wrangler dev` local lẫn Worker production
   `https://beastmorph-online.2k3xsleep.workers.dev` (script
   `scripts/e2e-online.ts`). Hạ tầng: deploy Worker qua Cloudflare API
   (`scripts/deploy-worker.py`), Durable Objects SQLite (gói free).
   **Chưa có:** spectator, ghép trận công cộng, chat, đồng hồ giờ.

## [0.3.0] — 2026-12-04

Bản cân bằng lớn theo phản hồi chơi thử của chủ dự án (engine + UI):

1. **Rùa cổ đại thiết kế lại:** (a) đẩy khi triệu hồi **chỉ đẩy quân địch**
   (quân mình đứng yên và chặn chuỗi đẩy); (b) hào quang thành **BẢO VỆ
   TUYỆT ĐỐI** — mọi quân đồng minh (thường + thần thú, trừ chính Rùa)
   trong 8 ô quanh Rùa không thể bị tiêu diệt bởi bất cứ thứ gì (ăn trực
   tiếp, lửa Rồng + ô cháy, đóng băng sông, vùng diệt + dâng nước Thương
   Long, tan băng, nước rút) và miễn nhiễm hào quang băng của Ma Mút; rời
   vùng hoặc Rùa rời bàn là mất ngay. Quân được Phượng hồi sinh hưởng
   **cùng chuẩn tuyệt đối** này (bổ sung miễn nhiễm aura băng). Các ô hào
   quang hiện quầng sáng theo màu phe; quân được bảo vệ có vòng sáng dưới
   token; khiên bảo hộ Phượng to và rõ hơn.
2. **Bỏ qua lượt khi bí nước:** phe tới lượt có 0 hành động hợp lệ thì
   **tự động bỏ qua lượt** (vẫn chạy đủ xử lý cuối lượt), ghi nhật ký +
   toast; luật cũ "bí nước = thua" bị gỡ. Đếm pass liên tiếp trong state —
   **6 pass liên tiếp → hòa** ("hai bên cùng bí nước"). Áp cho cả người và
   bot.
3. **Hình biến hình mới TỐT VUA (cờ vua)** ⚡5: đi thẳng 1 ô vào ô trống,
   ăn chéo trước 1 ô; không đi 2 ô, không bắt qua đường, không phong cấp.
   **Bảng giá mới:** Tốt vua 5 · Tốt tướng 5 · Kim 6 · Đam 6 · Mã 8 ·
   Tượng 12 · Xe 12 · Pháo 12 (không còn hình giá 4). Trần thanh năng
   lượng nâng **9 → 12** để các hình ⚡12 tới được.
4. **Lửa Rồng kéo dài:** ô đất trúng lửa **tiếp tục cháy 2 ply** (đếm
   ngược cuối mỗi lượt đi) — quân bước vào ô đang cháy (đi thường, biến
   hình, bay/nhảy đáp, bị đẩy vào, vừa triệu hồi) bị tiêu diệt ngay, trừ
   quân được bảo vệ tuyệt đối; thần thú cũng bị thiêu. Nước dâng của
   Thương Long **dập tắt** ô cháy trong phạm vi dâng. UI: ô cháy có hiệu
   ứng lửa (yếu dần khi sắp tắt); ô đích đang cháy hiện cảnh báo 🔥 và
   phải **bấm 2 lần** mới đi vào (lần 1 toast cảnh báo). Bot không bao giờ
   tự đi vào ô cháy (trừ quân bot được bảo vệ tuyệt đối).
5. **Panel THẦN THÚ TRÊN BÀN:** liệt kê mọi thần thú đang sống của cả hai
   phe — ảnh thu nhỏ, viền/nền theo màu phe, badge ⏳ đếm ngược lượt tồn
   tại (cập nhật sau mỗi nước đi); desktop ở cột trái (dưới dải gợi ý,
   trên nhật ký), mobile là hàng cuộn ngang ngay dưới thanh thần thú;
   chưa có thần thú nào thì ẩn panel. Bấm một mục = chọn thần thú đó trên
   bàn.
6. **Dải gợi ý biến hình rút gọn (viết lại):** chỉ liệt kê **tên các hình
   dùng được ngay** (giá ≤ ⚡ hiện tại VÀ có quân biến được thành hình đó),
   xếp theo giá tăng dần — không còn liệt kê quân/cặp quân → hình. Bấm một
   hình → chọn quân đầu tiên biến được thành hình đó + mở menu biến hình.
   Không hình nào → dòng mờ "Chưa đủ ⚡ để biến hình".
7. Test: 235/235 PASS (208 test cũ — một số viết lại có ghi rõ lý do khi
   luật đổi: giá biến hình, Rùa, lửa kéo dài, bỏ thua-bí-nước, dải gợi ý —
   + 27 test mới cho các mục A–G ở `tests/v030.test.ts`). Build PASS.
   Selfplay 40 ván Khó vs Dễ: xem báo cáo phát hành.

## [0.2.2] — 2026-12-04

Bản vá thao tác chạm trên mobile (chủ dự án báo sau khi chơi thử v0.2.1
trên điện thoại: mỗi lần chạm vào quân, drawer thông tin dạng bottom sheet
hiện lên che bàn → không chọn quân để đi/biến hình được):

1. **Mobile (≤820px): tap quân = thao tác chơi thuần** — chọn quân mình,
   hiện nước đi, bấm ô đích đi/ăn, mở menu biến hình… — drawer KHÔNG còn
   tự mở ở bất kỳ đường tap nào (chọn quân mình, bấm quân không thuộc
   lượt, chế độ xem tĩnh). Nhận diện viewport bằng
   `matchMedia('(max-width: 820px)')` — cùng ngưỡng với CSS.
2. **Xem thông tin trên mobile bằng 2 đường mới:** (a) **NHẤN GIỮ ~450ms**
   trên một quân bất kỳ → mở drawer của quân đó; hủy khi nhả sớm hoặc
   ngón di chuyển quá 10px (bắt đầu kéo), và cú click theo sau bị nuốt
   đúng 1 lần nên không chọn/đi quân ngoài ý muốn; (b) nút **"Thông tin"**
   (icon info) trong thanh tác vụ — chỉ hiện trên mobile khi đang có quân
   được chọn — mở drawer của quân đang chọn. Đóng drawer xong chơi tiếp
   bình thường.
3. **Thẻ thần thú:** tap của thẻ vốn không mở drawer (tap = bắt đầu luồng
   triệu hồi / toast thiếu 🔮) nên giữ nguyên; bổ sung **nhấn giữ trên thẻ
   khả dụng/thiếu 🔮** ở mobile để xem drawer thông tin thần thú (click
   theo sau bị nuốt, không chạy nhầm luồng triệu hồi).
4. **Desktop giữ nguyên 100%:** tap quân vẫn mở drawer song song với lựa
   chọn đi như trước; nhấn giữ không tồn tại trên desktop.
5. Chặn menu ngữ cảnh/bong bóng iOS khi nhấn giữ trong bàn cờ ở mobile;
   dòng hướng dẫn ở màn hình mở đầu cập nhật theo hành vi mới.
6. Test: +8 test (tests/v022-mobile.test.ts) — toàn bộ 208/208 PASS,
   không sửa test cũ nào.

## [0.2.1] — 2026-12-04

Bản vá theo phản hồi chơi thử sau v0.2.0 (engine + UI trong một đợt):

1. **Bảo hộ Phượng đổi thời hạn:** quân được Phượng hồi sinh được bảo hộ
   **chừng nào chính con Phượng đó còn trên bàn** (hết tồn tại hoặc bị tiêu
   diệt là mất ngay) — thay cơ chế đếm ply của v0.2 (`guardedThroughPly` →
   `guardedById`). Khiên vàng trên token vẫn hiện khi đang được bảo hộ.
2. **Điều tra "Voi ăn được Ma Mút":** rà soát toàn bộ đường sinh nước ăn +
   viết test tổng lực (mỗi loài thường × mỗi thần thú × nhiều thế cờ, gồm
   thần thú đứng trên bẫy địch) — engine và tầng UI đều KHÔNG có đường nào
   cho quân thường ăn thần thú; xem mục riêng trong báo cáo v0.2.1.
3. **Lửa Rồng 2 chế độ** (vẫn chỉ dùng 1 lần): **Vây quanh** — thiêu 8 ô
   xung quanh (như v0.2); **Đường thẳng** — thiêu 4 ô liên tiếp theo 1 trong
   4 hướng ngang/dọc từ ô kề Rồng. UI: bấm Phun lửa → chọn chế độ/hướng;
   nhật ký ghi rõ chế độ; cẩm nang + drawer Rồng cập nhật.
4. **Nhãn biến hình không còn dính trên token:** huy hiệu + nhãn hình chỉ
   hiện thoáng qua (~1,2s) cùng thông báo biến hình rồi token trở lại nguyên
   dạng thú; bỏ dòng "Đang mang hình…" trong drawer (nhật ký vẫn ghi).
5. **Dải gợi ý biến hình:** liệt kê quân của phe tới lượt có nước biến hình
   hợp lệ ("Tên quân → các hình đủ ⚡"); bấm một mục để chọn quân và mở menu
   biến hình. Cổ điển thì ẩn; không quân nào đủ ⚡ thì hiện dòng mờ.
6. **Desktop ≥1024px — cột trái:** thanh tác vụ + dải gợi ý + nhật ký nước
   đi chuyển sang cột trái ~300px (nhật ký cuộn trong cột); bàn ở giữa,
   drawer bên phải như cũ. Mobile giữ bố cục v0.2.
7. **Mobile — bàn bị cắt:** chẩn đoán bằng Playwright — mép dưới bàn bị
   phối cảnh (rotateX + perspective) phóng đại ~6% vượt khỏi màn hình
   360/390px. Đã đổi công thức `--cell` ở ≤820px để chừa hao phối cảnh:
   toàn bộ bàn 9×11 nằm trọn trong bề ngang, không cuộn ngang, bấm vẫn
   trúng ô (hit-test theo tọa độ ô).
8. **Desktop — hàng HUD chung:** bảng ⚡/🔮 và thanh thần thú nằm CÙNG MỘT
   HÀNG ngay dưới thanh trên; ô thần thú thu nhỏ (thumbnail 30px, thẻ gọn)
   để hàng thấp và vừa bề ngang, không đè lên bàn. Mobile giữ nguyên.

## [0.2.0] — 2026-12-04

Thiết kế lại theo phản hồi chơi thử của chủ dự án (chốt 2026-12-04): đợt 1 làm
ENGINE + config + bot + test, đợt 2 làm toàn bộ GIAO DIỆN theo bố cục preview
đã duyệt. Test toàn bộ 178/178 PASS, build PASS.

### Đợt 1 (engine) — 2026-12-04

- **Bug A1 (người chơi báo: T-Rex ăn Hổ ở lượt tồn tại cuối, Hổ "sống lại"):**
  rà soát toàn bộ đường ăn của bá chủ trong engine — nước ăn luôn được chốt
  vào `lostPieces` TRƯỚC mọi xử lý hết hạn, và không đường code nào khôi
  phục quân đã mất (đã kiểm chứng bằng test mô phỏng + chơi thật trên bản
  build). Khả năng cao hiện tượng đến từ nước **Lao** của T-Rex: đẩy được
  thì T-Rex đáp đúng ô của Hổ trông như đã ăn, nhưng Hổ chỉ bị đẩy sang ô
  kề (bị hình T-Rex lớn che khuất) và "xuất hiện lại" khi T-Rex biến mất.
  Đợt này: xóa hẳn cơ chế Lao, và khóa hồi quy bằng test cho cả 3 đường ăn
  còn lại (T-Rex ăn đơn/chuỗi, Rồng bay ăn) — quân bị ăn ở yên trong
  `lostPieces` bất kể thần thú hết hạn cùng lượt.
- **Sửa bug A2:** biến hình không còn đổi môi trường nước↔đất — ô đích phải
  cùng môi trường với ô xuất phát, đường trượt Xe/Tượng không băng qua ô
  khác môi trường. Ngoại lệ duy nhất: **Pháo bay được qua sông** (đi thường
  lẫn ăn qua ngòi, đáp ở bất kỳ môi trường nào).
- **Biến hình — roster mới:** bỏ Mã cờ tướng; thêm **Tốt (cờ tướng) ⚡4**
  (tiến thẳng, sang nửa bàn địch thêm đi ngang), **Kim Tướng (Shogi) ⚡5**
  (6 hướng: tiến, 2 chéo trước, 2 ngang, lùi thẳng), **Đam (cờ đam) ⚡5**
  (bước chéo tới ô trống; ăn chỉ bằng nhảy qua đầu quân địch chéo kề).
  Mã vua ⚡6, Tượng ⚡6, Xe ⚡9, Pháo ⚡9 giữ nguyên.
- **Bỏ địa hình núi:** các ô `N` trong bản đồ thành ô đất thường; mọi luật
  liên quan núi trong engine đã dọn sạch.
- **Thần thú — thiết kế lại toàn bộ:** bỏ Uy lực, vòng khắc chế hệ, cơ chế
  đấu, `maxCaptures` và trừ tồn tại khi ăn (hệ chỉ còn là nhãn hiển thị).
  Thần thú ăn quân thường và ăn lẫn nhau bằng cách đáp lên ô đối thủ; quân
  thường vẫn không ăn được thần thú. Tồn tại mới: Rùa **8**, Ma Mút **6**,
  Thương Long **6**, Phượng **5**, T-Rex **5**, Rồng **5** (giá 🔮 giữ nguyên).
  - **Rồng:** bay thẳng ≤3 ô chỉ đáp ô đất; **Phun lửa** (1 lần) thiêu diệt
    tức thì mọi quân trong 8 ô xung quanh (cả hai phe, gồm thần thú), vẫn
    phá băng cả nhánh. Xóa cơ chế ô cháy theo thời gian.
  - **Phượng hoàng:** bay thẳng 3 ô; **triệu hồi kèm hồi sinh** 1 quân
    thường đã mất vào ô trống bất kỳ thuộc nửa bàn mình (trừ sông) — quân
    hồi sinh nhận **bảo hộ Phượng** (không bị ăn, miễn nhiễm diện rộng) tới
    hết lượt kế tiếp của chủ nó. Xóa tái sinh + hồi sinh kiểu cũ; bỏ giới
    hạn không ăn cấp ≥6.
  - **Thương Long:** không di chuyển; xuất hiện ở ô giữa của một nhánh sông;
    **vùng diệt** liên tục — mọi quân khác trên nhánh sông của nó bị tiêu
    diệt sau mọi hành động; **Dâng nước** (1 lần) biến các ô đất kề nhánh
    thành nước thuộc vùng diệt tới khi nó rời bàn.
  - **Ma Mút băng:** trượt thẳng ≤2 ô; **Đóng băng sông** (1 lần) nay tiêu
    diệt mọi quân đang trên sông của nhánh rồi mới đóng băng; thêm **aura
    băng** — quân địch đứng kề (8 ô) không có nước đi chừng nào còn kề.
  - **Rùa cổ đại:** khi xuất hiện **đẩy lùi dây chuyền** mọi quân trong 8 ô
    xung quanh ra xa 1 ô (ô đích không hợp lệ thì quân đứng yên, chuỗi sau
    dừng); hào quang giữ nguyên (chỉ chống ăn trực tiếp, không chống diện rộng).
  - **T-Rex:** trượt ≤2 ô theo 8 hướng + **ĂN CHUỖI** — ăn xong được ăn
    tiếp quân địch trong tầm 1 ô từ ô đáp, lặp lại không giới hạn trong một
    hành động (action mang `path`). Xóa Lao/đẩy và Gầm.
- **Bot:** lượng giá bỏ mọi hạng tử Uy lực/đấu/khắc chế — thần thú chấm theo
  giá 🔮 + tồn tại còn lại; điểm cộng "triệu hồi ngay" ở nút gốc được tổng
  quát hoá cho mọi nước summon (chống hiệu ứng hoãn triệu hồi). Bot dùng
  `legalActions` nên tự dùng được hình biến hình mới, chuỗi T-Rex, kỹ năng
  mới và hồi sinh của Phượng.
- **Test:** viết lại `legends.test.ts` theo luật mới (51 test), cập nhật
  `transform.test.ts` (44 test: roster mới + A2 + Tốt/Kim/Đam), `bot.test.ts`
  (bỏ khắc chế, thêm test không crash với Thương Long/Rùa), `engine.test.ts`
  (bỏ núi, khai cuộc 30 nước). Tổng 175/178 PASS. Còn 3 test UI của v0.1 fail
  vì luật mới (drawer Uy lực/khắc chế, thanh bá chủ "ăn còn", luồng Phun lửa
  ô cháy) — để đợt 2 xử lý cùng UI.
- **Lỗi phát hiện nhờ selfplay:** ô hồi sinh của Phượng có thể trùng ô Phượng
  đáp → 2 quân chồng 1 ô (làm bot crash khi tìm kiếm). Đã chặn ở cả sinh
  hành động lẫn `applyAction`, kèm test hồi quy.

### Đợt 2 (giao diện) — 2026-12-04

- **Màn hình mở đầu:** overlay toàn trang khi mở game — logo, thẻ chọn chế độ
  (Người vs Máy là mặc định + mức Dễ/Vừa/Khó; 2 người cùng máy), gạt luật
  Beastmorph/Cổ điển, khối "Cách chơi nhanh", nút Cẩm nang. Nút "Ván mới"
  trong ván mở lại màn hình này (thay hộp thoại cũ). Font toàn giao diện đổi
  sang **Montserrat** (ghi đè ở tầng UI, không sửa spectral-piece).
- **Cẩm nang (icon sách Lucide):** modal 3 tab — Quân thường / Biến hình (7
  hình, ghi rõ "Pháo bay được qua sông" và các hình đã loại) / Thần thú (luật
  mới: không Uy lực, không khắc chế, tồn tại 8/6/6/5/5/5). Drawer và
  `pieceInfo.ts` cập nhật khớp: thần thú hiện Hệ (nhãn) + giá + tồn tại +
  cách đi/kỹ năng mới; quân đang mang hình biến hình được ghi rõ trong drawer.
- **HUD mới:** thanh trên gọn (chip lượt, chip ⚡/🔮 của phe đang đi, nút icon
  Lucide: sách, âm thanh, hoàn tác, ván mới); thanh thần thú thành **hàng
  ngang** (ảnh + giá + trạng thái khả dụng/thiếu 🔮/đã dùng/đang trên bàn kèm
  ⏳ tồn tại còn — bỏ hẳn "ăn còn"); ô thiếu 🔮 vẫn bấm được để nghe lý do.
- **Toast lý do:** bấm quân không đi được / ô đích không hợp lệ / nút chưa đủ
  điều kiện → toast nêu lý do cụ thể (kiệt sức, đóng băng kỹ năng, hào quang
  băng Ma Mút, bị trói ở bẫy, thiếu ⚡/🔮, Rùa bảo vệ, bảo hộ Phượng, quân
  thường không ăn được thần thú, thần thú không di chuyển, máy đang nghĩ,
  sông cản biến hình trừ Pháo) + tiếng `invalid.mp3` nếu có file.
- **Biến hình có thông báo + ngoại hình:** mỗi lần biến hình hiện băng rôn
  "<Quân> của <Phe> biến hình thành <HÌNH>!" + `transformation.mp3`; token
  mang huy hiệu ký hiệu + nhãn hình (兵 TỐT, 金 KIM, ⛂ ĐAM, ♞ MÃ, ♝ TƯỢNG,
  ♜ XE, 炮 PHÁO) tới khi quân bị ăn.
- **Tương tác:** sửa lỗi vùng chết — sự kiện bấm tính theo Ô (lớp hình thú
  `pointer-events:none`, bấm giữa hình thú vẫn chọn/đi đúng ô); thêm
  **kéo–thả** bằng Pointer Events (chuột + cảm ứng), ô đích hợp lệ sáng, thả
  sai thì quân trả về (+ toast nếu có lý do); cursor grab/grabbing/pointer.
- **Âm thanh tùy chỉnh:** thư mục `public/assets/audio/` với tên file cố định
  (xem README trong thư mục) — nạp lười, thiếu file thì bỏ qua im lặng và
  không thử lại: `background.mp3` lặp vô hạn sau tương tác đầu tiên
  (âm lượng 0.35), `transformation/move/capture/summon/victory/defeat/
  invalid.mp3`; tất cả qua cùng công tắc Âm thanh (lưu localStorage).
- **Icon Lucide:** gói `lucide` cho mọi nút chức năng (sách, âm thanh, hoàn
  tác, ván mới, đóng, cảnh báo, chơi, bot, người dùng…) thay icon tự vẽ.
- **Mobile đầy đủ:** breakpoints ≤820px và ≤480px — bàn vừa bề ngang (góc
  nghiêng giảm còn 25°), thanh trên 2 hàng, ⚡/🔮 thành chip, thanh thần thú
  vuốt ngang, drawer thành **bottom sheet** (đóng bằng X hoặc vuốt xuống),
  màn mở đầu xếp dọc, cẩm nang toàn màn hình, toast full-width, vùng bấm
  ≥44px, kéo–thả cảm ứng không cuộn trang.
- **Luồng mới theo engine đợt 1:** triệu hồi Phượng 4 bước (chọn loài → chọn
  quân hồi sinh → chọn ô đáp tế đàn → chọn ô đặt quân hồi sinh theo
  `reviveCells`); Thương Long chọn 1 trong 4 ô giữa sông; T-Rex ăn chuỗi —
  người chơi chọn ô CUỐI của chuỗi, UI áp dụng đúng `MoveAction.path` và
  trượt animation qua từng ô đáp; khiên vàng trên token quân có bảo hộ Phượng.
- **Test:** sửa 3 test UI của v0.1 theo luật/hiển thị mới (drawer thần thú,
  thanh thần thú "⏳ tồn tại", Phun lửa diệt ngay không ô cháy) — toàn bộ
  suite **178/178 PASS**; `npm run build` PASS. Kiểm chứng Playwright: màn
  mở đầu, trong ván, cẩm nang, thông báo biến hình, mobile 390×844 (drawer
  bottom sheet), bấm GIỮA hình thú vẫn chọn được quân ở desktop + mobile.

## 0.1.0 — 2026-12-03 (phát hành đầu tiên)

Bản phát hành hoàn chỉnh của Beastmorph: Cờ Thú cổ điển trên bàn 9×11 hologram
+ năng lượng ⚡/biến hình 5 hình + linh khí 🔮/triệu hồi 6 bá chủ với vòng khắc
chế hệ; chơi 2 người cùng máy hoặc Người vs Máy (bot alpha-beta 3 mức trong Web
Worker); deploy GitHub Pages: https://dloc03.github.io/beastmorph-chess/

### GĐ5: Hoàn thiện + deploy GitHub Pages + phát hành v0.1.0

- Băng rôn thắng/thua nâng cấp glitch như băng rôn triệu hồi (cùng keyframes
  `glit` + lớp quét scanline + hiệu ứng hiện `bnpop`), nhuộm màu phát sáng theo
  phe thắng (Xanh cyan / Đỏ đỏ) qua `data-winner`; tiêu đề "XANH THẮNG" /
  "ĐỎ THẮNG" / "HÒA" + lý do kết thúc lấy từ `WinnerInfo.reason` của engine
  (vào hang / hết quân / hết nước đi / hết 100 lượt kèm tổng cấp hai phe).
  Banner có sẵn nút Ván mới, không chặn thao tác mở ván mới.
- Âm thanh: nút Âm thanh điều khiển toàn bộ âm thanh (tiếng gầm + tiếng tổng
  hợp charge/impact/glitch — tất cả qua cổng `soundOn` của summonfx); lựa chọn
  lưu `localStorage` (khóa `beastmorph.sound`) và khôi phục khi mở lại trang.
- `prefers-reduced-motion`: hiệu ứng triệu hồi rút gọn tối đa (đặt quân ngay —
  đã có trong summonfx), băng rôn thắng hiện tĩnh, ô đi hết nhấp nháy, các
  animation trang trí tắt theo media query.
- Sửa lỗi che token hàng cuối (phát hiện ở GĐ4): trang chuyển sang bố cục chảy
  theo luồng dọc — `#stage` ở luồng thường, thanh điều khiển `#ui` nối tiếp
  ngay dưới bàn thay vì `fixed` phủ lên; trang cuộn tự nhiên khi thiếu chiều
  cao. Kiểm chứng Playwright ở 1366×768: token r=10 bấm được (hit-test trúng
  token, drawer mở, ô đi sáng), thanh điều khiển nằm hoàn toàn dưới bàn;
  1920×1080 vừa khít không cần cuộn. Diện mạo bàn/tỉ lệ/phong cách giữ nguyên.
- Branding phát hành: header đổi "ANCIENT REALMS / Mẫu bàn cờ hologram · bản
  duyệt" → "BEASTMORPH / Cờ Thú Biến Hình" (chỉ chữ hiển thị trong index.html;
  reference/ và spectral-piece giữ nguyên).
- Deploy: Vite `base` = `/beastmorph-chess/` cho bản build production và
  `vite preview` (dev/test giữ `/`); mọi đường dẫn tài nguyên trong code là
  tương đối nên chạy đúng dưới base — đã kiểm chứng thật qua preview dưới base:
  ảnh quân/địa hình hiện, file âm thanh tải 200, chunk Web Worker của bot tải
  200 và máy đáp nước thật, không request lỗi.
- GitHub Actions: `.github/workflows/ci.yml` (mọi push + pull request: Node 20,
  npm ci, npm test, npm run build) và `.github/workflows/deploy.yml` (chỉ push
  vào main: test + build, configure-pages, upload-pages-artifact với `dist`,
  deploy-pages; quyền pages/id-token tối thiểu).
- Hồ sơ: `VERSION` = `0.1.0` (cả package.json/package-lock.json), README viết
  hoàn chỉnh kèm 3 ảnh `docs/images/` (board/summon/vs-bot chụp lại với
  branding phát hành), TASK.md đóng GĐ5 — toàn bộ 6 giai đoạn hoàn thành.
- Test mới: `tests/game-release.test.ts` (4 test: banner 3 trường hợp thắng/
  hòa kèm lý do + data-winner; âm thanh lưu/khôi phục localStorage). Tổng
  147/147 PASS; build PASS ở cả base Pages và base dev.

### GĐ4: Bot Người vs Máy (3 mức Dễ/Vừa/Khó)

- `src/bot/` mới (thuần TypeScript trên engine, không DOM): negamax + cắt tỉa
  alpha-beta có sắp xếp nước (nước thắng/ăn quân/triệu hồi khắc chế duyệt trước),
  đào sâu lặp dưới giới hạn `bot.maxThinkMs` (1500ms) — hết giờ dùng kết quả của
  độ sâu hoàn thành gần nhất. Độ sâu/ngẫu nhiên theo `bot.levels` trong rules.json:
  Dễ sâu 1 (35% chọn nước ngẫu nhiên), Vừa sâu 2 (10%), Khó sâu 3 (0%).
- Hàm lượng giá theo GDD §9: tổng cấp quân thường, áp sát hang địch, an toàn hang
  mình, năng lượng ⚡, linh khí 🔮, bá chủ trên bàn (Uy lực + tồn tại + lượt ăn
  còn), điểm khắc chế giữa hai bá chủ, quyền chọn triệu hồi còn lại; thắng/thua
  chung cuộc = ±1.000.000 nên bot không bỏ nước thắng ngay.
- Bot dùng mọi loại hành động của engine (move/transform/summon/sacrifice/skill);
  thao tác miễn phí 'convert' (2⚡ → 1🔮) được xét ở nút gốc dưới dạng kế hoạch
  { số lần đổi, hành động chính } — chỉ xét mức đổi mở khóa thêm loài triệu hồi.
  Bot biết gọi bá chủ KHẮC CHẾ bá chủ đối thủ (thưởng lượng giá + điểm "đáp trả
  ngay" ở nút gốc để không hoãn triệu hồi vì hiệu ứng chân trời).
- Bot chạy trong Web Worker (giao thức requestId chống kết quả lỗi thời khi ván
  mới/hoàn tác giữa lúc máy nghĩ); fallback tính trên luồng chính nếu Worker
  không khả dụng. RNG tiêm được cho test/selfplay.
- UI: hộp thoại Ván mới bật "Người vs Máy" + fieldset mức máy; người cầm Xanh đi
  trước, máy cầm Đỏ; tới lượt máy khóa thao tác và hiện "Máy đang nghĩ…"; nước
  của máy đi qua cùng đường animation/hiệu ứng (trượt quân, tan hạt, hiệu ứng
  triệu hồi), đổi ⚡ của máy áp dụng thầm lặng và ghi nhật ký; hoàn tác ở chế độ
  vs Máy lùi 1 CẶP nước (2 người cùng máy vẫn lùi 1 nước).
- Script `npm run selfplay` (vite-node): bot Khó (Đỏ) đấu bot Dễ (Xanh) 50 ván
  Beastmorph, nghĩ 150ms/nước, RNG có seed — in tỉ lệ thắng, ply trung bình,
  tần suất biến hình và triệu hồi từng loài. Kết quả chạy thật (352,9s): Khó
  thắng 50/50 (100%), 0 hòa; 65,5 ply/ván; biến hình 7,04 nước/ván; triệu hồi
  248 lần/50 ván (Thương long 82, Ma mút băng 62, Rùa cổ đại 54, Phượng hoàng
  40, T-Rex 7, Rồng 3).
- Test mới: `tests/bot.test.ts` (12) + `tests/game-bot.test.ts` (3). Tổng
  143/143 PASS; `npm run build` PASS (Worker được Vite đóng gói thành chunk riêng).

### GĐ3: Linh khí + 6 bá chủ + khắc chế + hiệu ứng triệu hồi/âm thanh

- Engine theo GDD §5–§7, mọi số đọc từ `config/rules.json`:
  - Linh khí 🔮 (trần 30): ăn quân thường cấp ≥ 5 → +3 (mọi hình thức ăn kể cả biến
    hình/Đớp/Lao), hiến tế quân trên tế đàn mình → +cấp (tốn 1 lượt), đối thủ triệu
    hồi → +3 phản ứng, đổi 2⚡ → 1🔮 (thao tác miễn phí, không tốn lượt), thụ động
    +1 ở đầu lượt của mình. Triệu hồi trừ đúng giá.
  - Action mới: `summon`, `sacrifice`, `skill`, `convert`; `move` mở rộng cho bá chủ
    (đi/ăn/đấu). State thêm theo dõi bá chủ (tồn tại, số ăn, kỹ năng đã dùng, trói,
    chờ tái sinh), ô cháy, ô nước dâng, đóng băng theo nhánh + chủ băng, đóng băng quân.
  - Luật bá chủ §6: quân thường (kể cả biến hình) tuyệt đối không ăn/ảnh hưởng bá chủ;
    bá chủ ăn quân thường bất kể cấp (Phượng trừ cấp ≥ 6), mỗi lần ăn −1 tồn tại,
    maxCaptures, không vào hang/núi/sông (trừ Thương long, Ma mút trên băng), vào bẫy
    địch bị trói 1 lượt. Đấu §6.4 theo vòng Lửa → Băng → Nước → Đất → Lửa: khắc thì
    thắng bất kể Uy lực, bị khắc thì nước đi không hợp lệ, còn lại so Uy lực (bằng →
    cùng biến mất, yếu hơn tấn công → tự biến mất); đấu không tính ăn tối đa/không trừ
    tồn tại.
  - Kỹ năng §6.5 đủ 6 loài: Rồng phun lửa (ô cháy cấm vào 2 lượt đối thủ, quân địch
    trong lửa −2 cấp, lửa phá băng), Phượng hồi sinh + tái sinh (chờ 2 lượt của chủ,
    về tế đàn với 2 lượt tồn tại, vẫn chiếm suất bá chủ) + đáp băng phá băng, T-Rex
    lao (đẩy 1 ô, không đẩy được thì ăn) + gầm đóng băng cấp ≤ 4 khi xuất hiện, Rùa
    hào quang (quân mình 8 ô kề không bị bất kỳ ai ăn), Thương long đớp + dâng nước
    (chết khi nhánh bị đóng băng), Ma mút đóng băng sông (tan băng loại quân không
    bơi, cả hai phe) + đóng băng quân 2 lượt.
  - Thắng/thua và giới hạn lượt chỉ tính quân thường; phe hết hành động hợp lệ
    (mọi quân bị đứng im) thì thua — `convert` không tính là hành động lượt.
- UI/HUD (UI_SPEC §3–§5, khối CSS mới — không sửa khối port nguyên văn):
  - Thanh 🔮 2 phe cạnh thanh ⚡ (thanh nạp tỉ lệ + số x/30). THANH BÁ CHỦ riêng ở
    cạnh phải: 6 ô (ảnh, tên, giá, hệ) với trạng thái khả dụng / thiếu 🔮 (hiện số
    còn thiếu) / đã dùng (gạch) / đang trên bàn (viền vàng, ⏳ tồn tại + ăn còn);
    bấm ô khả dụng → ô xuất hiện hợp lệ sáng vàng trên bàn → bấm để triệu hồi.
  - Thanh kỹ năng khi chọn bá chủ (tên kỹ năng + số lần, thông tin tồn tại/ăn còn),
    chế độ chọn đích cho lao/đớp/dâng nước/đóng băng quân, hồi sinh 2 bước
    (chọn quân → chọn ô); nút Hiến tế khi chọn quân mình trên tế đàn mình; nút
    ⚡2 → 🔮1 ở thanh điều khiển (khóa khi ⚡ < 2 hoặc 🔮 đầy).
  - Ô cháy phủ cam–đỏ nhấp nháy + số lượt còn; ô nước dâng dùng texture nước; sông
    đóng băng/tan theo đúng state engine; huy hiệu ❄ (đóng băng quân) và ⛓ (trói)
    trên token; nhật ký cho triệu hồi/hiến tế/đổi/kỹ năng/đấu.
  - Hiệu ứng triệu hồi port nguyên module của reference (`src/ui/summonfx.ts`):
    tụ lực ~1100ms, rơi, va chạm ở 1360ms, rung + lún bàn, sóng lưới pulsewave,
    scan-in, băng rôn glitch theo phe; nút Bỏ qua hiệu ứng + Quay chậm. Âm thanh:
    tải trước 6 file `assets/sounds/*.mp3` bằng Web Audio, phát tiếng gầm căn đỉnh
    theo bảng ROAR; giữ tiếng charge/impact/glitch tổng hợp của reference.
- Test: +55 test (spirit 11, legends 38, game-legends 6) — tổng 128/128 PASS.

### GĐ2: Năng lượng + biến hình (chế độ Beastmorph)

- Engine mở rộng theo GDD §4, mọi số đọc từ `config/rules.json`:
  - `GameState` thêm `energy` mỗi phe (tối đa 9), `exhausted` (id các quân đang kiệt
    sức) và `energyGainedThisTurn`; vẫn bất biến và serialize JSON được. Chế độ
    'classic' không tích năng lượng và không có nước biến hình.
  - Cộng ⚡: đi thường +1; ăn quân +ceil(cấp quân bị ăn/2); mất 1 quân thường được đền
    +1 ngay trong lượt đối thủ; trần +3 cho phần cộng trong lượt của người đang đi
    (khoản đền ở lượt đối thủ không tính vào trần lượt mình). Nước biến hình không
    cộng ⚡; dùng biến hình thì ⚡ về 0 dù còn dư.
  - Action mới `{ type: 'transform', from, to, form }` với 5 hình dạng ở 2 mốc ⚡6/⚡9:
    Mã cờ vua (nhảy L, không bị cản), Mã cờ tướng (bị cản chân mã bởi quân hoặc núi),
    Tượng (trượt chéo), Xe (trượt ngang/dọc), Pháo (đi như Xe; ăn phải nhảy qua đúng
    1 ngòi là quân bất kỳ). Ràng buộc §4.2: ăn bỏ qua cấp nhưng chỉ quân thường (bá chủ
    miễn nhiễm — kiểm tra theo loại quân, nối GĐ3), không vào hang nào kể cả hang địch,
    quân trượt/Mã không qua hay dừng trên sông/núi (sông đóng băng tính như đất),
    riêng Chuột biến hình được dừng trên nước. Sau nước biến hình quân trở lại hình cũ.
  - Kiệt sức: quân vừa biến hình bị loại khỏi mọi action ở lượt kế tiếp của chủ nó
    (vẫn bị ăn bình thường), hết lượt đó thì tự hết kiệt sức.
- UI/HUD (phong cách hologram UI_SPEC §5–§6, khối CSS mới — không sửa khối port):
  - Thanh ⚡ hai phe (Đỏ trên, Xanh dưới) ở góc dưới trái: 9 vạch, vạch mốc 6/9 viền
    vàng kim, số hiện tại; cập nhật sau mỗi nước; chế độ Cổ điển ẩn hẳn panel.
  - Hộp thoại Ván mới bật chọn "Beastmorph (năng lượng + biến hình)" (linh khí + bá chủ
    ghi chú đến ở GĐ3). Luồng biến hình: chọn quân → nút **Biến hình** → menu 5 hình
    (hình chưa đủ mốc bị mờ kèm "cần ⚡N") → ô đích vàng kim → quân trượt tới đích,
    chớp vàng kim quanh token + nhãn tên hình ("Mã", "Xe"…) hiện tạm; quân trở lại
    hình cũ ngay. Bấm lại nút Biến hình hoặc đổi lựa chọn quân để hủy.
  - Quân kiệt sức có huy hiệu "z" vàng kim ở góc token và linh thú mờ đi; chọn quân
    kiệt sức không hiện ô đi, nút Biến hình bị khóa kèm tooltip lý do.
  - Nhật ký ghi nước biến hình riêng, ví dụ "Xanh · Hổ biến hình Mã (4,7) → (5,5)"
    (ăn quân thì thêm "ăn <loài>"); Hoàn tác khôi phục cả ⚡ và kiệt sức.
  - Sửa nhỏ: nhật ký hết bị trùng số thứ tự (trước đây hiện "1. 1. …").
  - Thêm móc dev/test `?bmstate=<base64 JSON GameState>` + `game.loadState()` để dựng
    thế cờ kiểm chứng; không ảnh hưởng ván thường.
- Test: `tests/transform.test.ts` 28 test engine (từng hình dạng, từng ràng buộc,
  năng lượng + trần +3, kiệt sức, classic không transform, bất biến/serialize) và
  `tests/game-transform.test.ts` 4 test nối UI (mở ván Beastmorph, luồng biến hình
  trọn vẹn, hoàn tác, quân kiệt sức). Tổng 73/73 pass, build pass.

### GĐ1: Engine Cờ Thú cổ điển + chơi 2 người cùng máy

- Thêm `src/engine/` thuần TypeScript (không DOM, không ngẫu nhiên ngầm), mọi số liệu
  đọc từ `config/rules.json`:
  - `state.ts`: `GameState` immutable + serialize JSON được (quân, lượt, `frozen` theo
    nhánh sông, bộ đếm lượt mỗi phe, kết quả ván); `createInitialState(mode)` với
    mode 'classic' | 'beastmorph' (GĐ1 cả hai cùng chạy luật cổ điển).
  - `moves.ts`: đi 1 ô ngang/dọc; ăn quân cấp ≤ mình với cấp hiệu lực (đứng trên bẫy
    địch → 0); Chuột ăn Voi / Voi không ăn Chuột theo loài; Chuột bơi và luật ăn
    nước/bờ hai chiều; Sư tử/Hổ nhảy sông bị Chuột chặn; núi chặn; cấm vào hang mình.
  - `apply.ts`: `applyAction` kiểm tra hợp lệ (ném Error nếu sai) và trả state mới;
    `win.ts`: `getWinner` theo §8 — vào hang địch, hết quân, hết nước đi, và hết
    100 lượt mỗi bên thì so tổng cấp (hòa khi bằng nhau).
  - `legends.ts`: khung trống ghi rõ phạm vi GĐ3.
- Nối engine vào UI qua `src/ui/game.ts` và cơ chế hooks của `board.ts`
  (`setGameHooks`, `syncPieces`, `animateMove`):
  - Bấm quân của phe tới lượt → hiện ô đi được thật từ engine; bấm ô đích hoặc quân
    địch trên ô đích → quân trượt ~220ms; ăn quân có hiệu ứng tan hạt theo màu phe
    (tắt khi `prefers-reduced-motion`). Bấm quân không thuộc lượt chỉ mở drawer.
  - Chỉ báo lượt (chấm màu + "Lượt của Xanh/Đỏ"), nhật ký nước đi thu gọn được,
    nút Ván mới mở hộp thoại chọn chế độ (2 người cùng máy; Người vs Máy ghi GĐ4;
    Cổ điển bật mặc định, Beastmorph đầy đủ ghi GĐ2–GĐ3), Hoàn tác lùi 1 nước.
  - Kết thúc ván hiện băng rôn hologram đơn giản (thắng/hòa + lý do) kèm nút Ván mới;
    bản glitch đầy đủ để GĐ5.
  - Thanh điều khiển thêm nút Âm thanh (giữ trạng thái bật/tắt; âm thanh thuộc GĐ3).
  - Sông trên bàn đồng bộ theo `state.frozen` của engine: ván cổ điển cả hai nhánh
    là nước (bản tĩnh GĐ0 ngoài ván đấu vẫn giữ nhánh trái đóng băng như reference).
- Test: `tests/engine.test.ts` 25 test cho từng luật + thế cờ biên (nhảy sông bị chặn
  cả dọc/ngang, bẫy hai chiều, stalemate hết nước đi, giới hạn lượt, bất biến +
  serialize); `tests/game.test.ts` 4 test nối UI. Tổng 41/41 pass, build pass.


### GĐ0: Khởi tạo + bàn cờ tĩnh

- Khởi tạo dự án Vite + TypeScript (strict) + Vitest trong thư mục bàn giao, giữ nguyên
  `docs/`, `config/`, `reference/`, `tools/` và assets ở `public/assets/`.
- Copy nguyên văn `spectral-piece.css` / `spectral-piece.js` sang `public/reference/`
  để app nạp qua đúng đường dẫn `reference/...` như bản tham chiếu.
- Port bàn cờ tĩnh từ `reference/index.html` sang `src/ui/`:
  - Lưới 9×11 theo `board.map` trong `config/rules.json`, màu theo nửa bàn
    (Đỏ trên, hàng 5 trung tính, Xanh dưới), địa hình + nhãn HANG/BẪY/TẾ ĐÀN/RỪNG/NÚI/SÔNG.
  - Sông có nước dập dềnh; hàm `setRiverFrozen(branch, frozen)` đổi texture
    nước ↔ băng theo từng nhánh (trạng thái đầu giống reference: trái băng, phải nước).
  - 16 quân khai cuộc theo `startPosition_CONFIRM`, dựng bằng `createPiece()`,
    mặt token chỉ ghi tên loài.
  - Bấm quân thì nâng lên + tô sáng ô kề (chưa có luật đi); rê chuột làm mờ (.peek);
    các nút Linh thú hiện/ẩn, Quét sáng, Phát sáng thú.
  - Chưa port module triệu hồi/âm thanh (thuộc GĐ3).
- Thêm các file gốc: `CLAUDE.md`, `README.md`, `TASK.md`, `VERSION`, `CHANGELOG.md`.
- Test Vitest: nạp rules.json, kích thước bản đồ, thế khai cuộc, render 99 ô / 16 quân,
  đổi trạng thái đóng băng sông.

### Bổ sung sau duyệt GĐ0: Drawer thông tin quân

- Theo yêu cầu của chủ dự án: bấm vào một quân thì ngoài việc nâng quân + tô ô kề,
  còn mở **drawer thông tin trượt từ cạnh phải** (phong cách HUD UI_SPEC §5: viền mảnh
  theo màu phe, nền `rgba(4,14,22,.75)`, Chakra Petch; tôn trọng `prefers-reduced-motion`).
  Bấm lại quân đó, bấm ra ngoài bàn hoặc nút × thì đóng; đổi quân thì cập nhật nội dung.
- Quân thường: ảnh linh thú đúng phe, tên, cấp, phe; mục **Mô tả** loài thật;
  mục **Ăn được** dạng chip theo luật §3 (gồm luật đặc biệt Chuột ăn Voi, Voi không ăn
  Chuột, ghi chú bẫy và luật nước/nhảy sông khi liên quan); mục **Biến hình** với
  5 hình dạng + mốc ⚡ đọc từ rules.json và ghi chú ràng buộc §4.2.
- Bá chủ: ảnh, hệ, Uy lực, giá 🔮, lượt tồn tại, ăn tối đa (từ rules.json);
  mục **Kỹ năng đặc biệt** tóm tắt §6.5 và mục **Khắc chế** theo vòng hệ.
- File mới: `src/ui/drawer.ts` (component), `src/ui/pieceInfo.ts` (phần chữ mô tả);
  style `.drawer` thêm ở cuối `src/ui/board.css`; test mới `tests/drawer.test.ts`
  (tổng 12/12 test pass).
