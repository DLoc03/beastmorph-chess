// Dữ liệu mô tả cho drawer thông tin quân (src/ui/drawer.ts) và Cẩm nang (src/ui/book.ts).
// Phần CHỮ mô tả (loài thật, kỹ năng, cách đi biến hình) nằm ở đây;
// mọi SỐ LIỆU (cấp, giá, chi phí ⚡...) luôn đọc từ config/rules.json qua rules.ts.
// v0.2: nội dung khớp luật thiết kế lại (xem config/rules.json + CHANGELOG [0.2.0]).

import { rules, type Side } from './rules';

/** Mô tả loài thú thật, 1–2 câu, cho 8 quân thường. */
export const DESCRIPTIONS: Record<string, string> = {
  voi: 'Voi là loài thú trên cạn lớn nhất thế giới, nổi bật với chiếc vòi linh hoạt dùng để cầm nắm, uống nước và giao tiếp. Voi sống theo đàn do một con cái đầu đàn dẫn dắt và có trí nhớ rất tốt.',
  'su-tu':
    'Sư tử là loài mèo lớn sống theo bầy đàn trên đồng cỏ châu Phi; con đực có bờm dày quanh cổ. Sư tử săn mồi theo nhóm và dành phần lớn thời gian trong ngày để nghỉ ngơi.',
  ho: 'Hổ là loài mèo lớn nhất, sống đơn độc và săn mồi chủ yếu vào ban đêm. Bộ lông vằn giúp hổ ngụy trang trong rừng rậm, và khác với hầu hết họ mèo, hổ rất thích bơi.',
  bao: 'Báo hoa mai có bộ lông vàng điểm hoa thị đen, leo cây rất giỏi và thường kéo con mồi lên cành cao để tránh kẻ thù. Báo sống đơn độc, hoạt động chủ yếu về đêm.',
  cho: 'Chó là loài vật được con người thuần hóa sớm nhất, nổi tiếng trung thành và có khứu giác cực kỳ nhạy bén. Chó nhà có vô số giống với kích thước và tập tính rất đa dạng.',
  soi: 'Sói sống theo đàn có thứ bậc rõ ràng và giao tiếp bằng tiếng hú vang xa. Sói là thợ săn bền bỉ, có thể rượt đuổi con mồi trên quãng đường rất dài.',
  meo: 'Mèo là thú săn mồi nhỏ nhanh nhẹn, có móng vuốt co rút được và khả năng nhìn trong bóng tối tốt. Mèo dành phần lớn thời gian trong ngày để ngủ và tự chải chuốt bộ lông.',
  chuot:
    'Chuột là loài gặm nhấm nhỏ, sinh sản nhanh và thích nghi với gần như mọi môi trường sống. Răng cửa của chuột mọc dài liên tục nên chúng phải gặm nhấm thường xuyên để mài răng.',
};

/** Tóm tắt cách đi + kỹ năng của 6 thần thoại theo luật v0.2 — mỗi con 2–4 gạch đầu dòng. */
export const LEGEND_SKILLS: Record<string, string[]> = {
  rong: [
    'Bay tối đa 3 ô cả thẳng lẫn chéo (8 hướng, v0.11.1), bay qua mọi vật cản; chỉ đáp xuống ô đất (không đáp sông, không vào hang), ăn quân bằng đáp xuống đích.',
    'Phun lửa (CHỈ 1 LẦN cho mỗi lần triệu hồi — chọn 1 trong 3 lựa chọn, dùng lựa chọn nào thì các lựa chọn còn lại bị KHÓA): ĐỐT XUNG QUANH — thiêu diệt NGAY mọi quân trong 8 ô xung quanh; ĐƯỜNG THẲNG DỌC — MỘT dải rộng 3 cột chạy SUỐT 11 hàng (11×3), Rồng ở tâm dải; ĐƯỜNG THẲNG NGANG — MỘT dải rộng 3 hàng chạy SUỐT 9 cột (3×9), Rồng ở tâm dải. Cả ba lựa chọn đều diệt quân thường lẫn thần thoại của CẢ HAI PHE (trừ chính Rồng và trừ quân được BẢO VỆ TUYỆT ĐỐI — bảo hộ Phượng hoặc hào quang Huyền Vũ của phe nó).',
    'Ô CHÁY KÉO DÀI (v0.13.0): ô cháy bằng đúng quy mô tấn công — Đốt xung quanh cháy cả 3×3, đòn Đường thẳng cháy toàn bề ngang của dải. Ô cháy tiếp tục cháy 2 lượt, quân BƯỚC VÀO bị tiêu diệt ngay (trừ bảo vệ tuyệt đối). RỒNG MIỄN NHIỄM lửa cháy nền (v0.11.3): vào và đứng trên ô cháy — của chính nó hay Rồng địch — đều an toàn.',
    'Lửa phun trúng nhánh sông đang đóng băng sẽ phá băng cả nhánh.',
  ],
  'phuong-hoang': [
    'Bay tối đa 3 ô cả thẳng lẫn chéo (8 hướng, v0.11.1), bay qua sông và mọi vật cản; chỉ đáp xuống ô đất, ăn quân bằng đáp xuống đích.',
    'Triệu hồi kèm hồi sinh (tùy chọn): chọn 1 quân thường đã mất của mình, đặt vào bất kỳ ô trống thuộc nửa bàn phe mình, trừ ô sông.',
    'Quân hồi sinh nhận BẢO HỘ PHƯỢNG — chuẩn BẢO VỆ TUYỆT ĐỐI như hào quang Huyền Vũ: không thể bị tiêu diệt bởi bất cứ thứ gì (ăn trực tiếp, lửa Rồng, đóng băng sông, tan băng, ô cháy) và không bị vùng băng của Ma Mút giữ chân — CHỪNG NÀO Phượng hoàng còn trên bàn; Phượng rời bàn là bảo hộ mất ngay.',
  ],
  't-rex': [
    'Trượt tối đa 2 ô theo cả 8 hướng (ngang, dọc và chéo), bị chặn bởi quân trên đường.',
    'ĂN CHUỖI: sau khi ăn một quân, nếu còn quân địch trong tầm 1 ô (8 hướng) từ ô vừa đáp thì được ăn tiếp quân đó — lặp lại không giới hạn trong cùng một hành động.',
  ],
  'rua-co-dai': [
    'Không di chuyển — thuần phòng thủ.',
    'Xuất hiện ở tế đàn mình hoặc ô trống kề hang mình.',
    'ĐẨY LÙI DÂY CHUYỀN khi xuất hiện: CHỈ đẩy quân ĐỊCH trong 8 ô xung quanh ra xa Huyền Vũ 1 ô (quân mình đứng yên và chặn chuỗi đẩy); ô đích không hợp lệ (ngoài bàn, sông với quân không biết bơi, hang) thì quân đó đứng yên và chuỗi phía sau dừng.',
    'HÀO QUANG BẢO VỆ TUYỆT ĐỐI (v0.3): mọi quân ĐỒNG MINH (thường + thần thoại, trừ chính Huyền Vũ) đứng trong bán kính 2 ô quanh Huyền Vũ (vùng 5×5, v0.11.1) thì KHÔNG THỂ BỊ TIÊU DIỆT bởi bất cứ thứ gì — ăn trực tiếp, lửa Rồng và ô cháy, đóng băng sông Ma Mút, tan băng — và không bị vùng băng của Ma Mút giữ chân. Rời vùng hoặc Huyền Vũ rời bàn là mất bảo vệ ngay.',
  ],
  // v0.11.4: Thương Long TẠM NGƯNG khỏi roster — mục này giữ cho drawer
  // ván đang dở có nó trên bàn; cẩm nang/thanh triệu hồi không hiện nữa.
  'thuong-long': [
    'TẠM NGƯNG (v0.11.4): Thương Long đang được rút khỏi danh sách thần thoại để thảo luận thiết kế lại — không triệu hồi được nữa.',
    'Xuất hiện ở ô giữa (hàng 5) của một nhánh sông chưa đóng băng.',
    'BƠI XUYÊN LÃNH HẢI (v0.11.3): tới bất kỳ ô nước nào liên thông với vùng nước của nó trong một lượt (sông + nước bành trướng nối nhau); không lên bờ, không bơi xuyên qua quân, không đáp ô hang ngập.',
    'ĐỚP MỒI: mỗi lượt ăn tối đa 1 quân địch như một phần của nước đi — đáp xuống ô nước có quân địch, hoặc từ ô nước đứng cuối ĐỚP quân địch trên ô ĐẤT tiếp giáp (8 hướng) với ô nước đó. BẢO VỆ TUYỆT ĐỐI chặn như mọi thần thoại.',
    'KÉO MỒI XUỐNG NƯỚC (v0.11.3): thay lượt di chuyển/đớp, kéo một quân địch thường (kể cả biến hình, không thần thoại) đứng kề vùng nước của nó xuống nước chết đuối; bảo vệ tuyệt đối miễn, quân trong hang không kéo được.',
    'VÙNG DIỆT: mọi quân KHÁC (quân thường lẫn thần thoại, cả hai phe, không ngoại lệ trừ BẢO VỆ TUYỆT ĐỐI — bảo hộ Phượng / hào quang Huyền Vũ) đứng trên bất kỳ ô nào thuộc VÙNG NƯỚC của nó (nhánh sông nó đang ở + nước đã bành trướng) đều bị tiêu diệt — kiểm tra ngay khi nó xuất hiện và sau mọi hành động.',
    'THỦY TRIỀU DÂNG ĐOẠN BỜ (v0.11.3): mỗi lượt dâng nước một ĐOẠN BỜ 3 Ô — chọn ô trung tâm kề vùng nước và hướng đoạn ngang/dọc, cả đoạn thành nước thuộc vùng diệt, lấn về bất kỳ phía nào kể cả sân đối thủ; tốn lượt, không giới hạn số lần. CHỈ Ô BẪY bất khả xâm phạm (ô bẫy trong đoạn giữ nguyên, ô còn lại vẫn ngập) — rừng tạo, rừng nguyên thủy, tế đàn, hang bị ngập mất tác dụng trong lúc ngập (rừng nguyên thủy trở về khi nước rút); quân trên ô vừa dâng chết đuối cả hai phe trừ bảo vệ tuyệt đối. Nước tồn tại khi nó còn trên bàn, rời bàn rút hết; dập tắt ô cháy bị ngập.',
    'KHẮC TINH: Ma Mút Băng xuất hiện thì mọi Thương Long trên bàn (cả hai phe) bị tiêu diệt ngay và vùng nước bành trướng biến mất theo (trừ bảo vệ tuyệt đối). Khi Ma Mút đang sống, hai nhánh sông đóng băng nên Thương Long không triệu hồi được.',
  ],
  'ma-mut-bang': [
    'Trượt thẳng (ngang/dọc) tối đa 2 ô; đi được trên băng; không xuống nước, không vào hang. Giá 15🔮, sống 6 lượt.',
    'KỶ BĂNG HÀ (v0.11.1): khi xuất hiện đóng băng CẢ HAI nhánh sông thành cầu băng đi qua được (quân trên sông đứng trên băng, không bị tiêu diệt) và đóng băng rừng — rừng tự nhiên lẫn rừng tạo mất +1 cấp trong lúc nó sống (bonus đứng kề Ngưu Lộc vẫn còn). Ma Mút rời bàn thì sông tan băng (quân không biết bơi trên băng bị loại trừ bảo vệ tuyệt đối), rừng lấy lại +1.',
    'VÙNG BĂNG LAN TỎA: bán kính bắt đầu 1, mỗi lượt Ma Mút DI CHUYỂN tăng +1, trần 4; đứng yên không tăng. Quân trong vùng — CẢ HAI PHE, trừ chính Ma Mút, thần thoại bay (Chim Lạc Việt/Phượng Hoàng/Rồng) và Đế Giang — không di chuyển/dùng kỹ năng được; quân thường giảm 1 cấp hiệu dụng (huy hiệu -1). Thần thoại không bay trong vùng cũng bị đóng băng nhưng không trừ cấp. Bảo vệ tuyệt đối miễn nhiễm. Ra khỏi vùng hoặc Ma Mút rời bàn thì tan băng, hồi cấp.',
  ],
  'nguu-loc': [
    'Không di chuyển — thần thoại của rừng và vùng đất nhà. Giá 20🔮.',
    'RỪNG TOÀN BÀN (một lần, ngay khi triệu hồi): rừng phủ mọi ô đất trên bàn — ô sông và hang không thành rừng, ô bẫy phủ được nhưng bẫy địch thắng rừng. Rừng tồn tại theo mạng của Ngưu Lộc, nó rời bàn thì rừng tan.',
    'Toàn quân thường đồng minh +1 cấp hiệu dụng (không cộng dồn rừng tự nhiên). Mọi quân biến hình hai phe MẤT BIẾN HÌNH ngay, không hoàn năng lượng; rừng còn thì không phe nào biến hình mới được — sân chơi trở về bản năng hoang dã. Năng lượng vẫn tích và đổi sang linh khí được.',
    'Phá thế: Kỳ Lân hóa giải toàn bộ rừng; lửa Rồng đốt ô rừng thành lỗ hổng tới khi Ngưu Lộc rời bàn; Ma Mút đóng băng làm rừng mất +1; hoặc hạ chính Ngưu Lộc.',
  ],
  'chim-lac-viet': [
    'Bay tối đa 3 ô theo mọi hướng (kể cả chéo), bay qua sông và mọi vật cản, đáp được xuống ô sông; KHÔNG ăn quân — chỉ đáp ô trống, không vào hang.',
    'DỊCH CHUYỂN (kỹ năng, tốn lượt): đưa MỘT quân đồng minh thường — kể cả đang kiệt sức sau biến hình, không chở thần thoại — tới ô trống bất kỳ, trừ hang, bẫy và ô địch đang đứng. Ô đích phải cùng môi trường với quân được chở (đất→đất, nước→nước); không thả quân đang kiệt sức vào ô rừng, quân thường thả vào rừng được và nhận +1 như thường.',
    'Dùng kỹ năng xong Chim Lạc Việt BIẾN MẤT NGAY. Chưa dùng thì sống 4 lượt rồi hết hạn biến mất. Ở Thần Thoại, nếu nó là thần thoại đầu tiên rời bàn thì điểm chuyển vẫn kích hoạt như mọi thần thoại khác.',
  ],
  'ho-ly': [
    'Di chuyển: thẳng/ngang tối đa 2 ô, chéo 1 ô, ĐƯỢC ĐI XUYÊN quân khác ở ô giữa; chỉ đáp ô đất, không xuống sông, không vào hang. Không có cấp — ăn được bất kỳ quân nào trong tầm.',
    'NGOẠI LỆ ĂN QUÂN: Hồ Ly là thần thoại DUY NHẤT bị quân thường ăn được — chỉ quân cấp ≥4 (Chó/Báo/Hổ/Sư tử/Voi); cấp 1–3 không ăn được nó. Quân BIẾN HÌNH mọi hình cũng ăn được nó khi đáp xuống ô nó (v0.11.0). Thần thoại khác ăn nó bằng cách đáp lên ô như thường. Đuôi thế mạng vẫn kích hoạt trước mọi đòn ăn này.',
    'HOÁN ĐỔI (kỹ năng, tốn lượt, không giới hạn số lần): đổi vị trí với một quân ĐỒNG MINH trên toàn bàn — kể cả thần thoại khác cùng phe, KHÔNG đổi được quân địch (v0.11.0) — miễn là cùng môi trường (đất↔đất) và quân đích không đứng trong hang. Hoán đổi tác động được cả đồng minh đang BẢO VỆ TUYỆT ĐỐI (đổi chỗ không phải tác động ngoại lực). Thế chỗ cứu đồng minh bị vây, đưa quân chủ lực nhà tới vị trí của Hồ Ly, hoặc rút Hồ Ly về chỗ an toàn đều được.',
    'ĐUÔI THẾ MẠNG (bị động): khi sắp bị tiêu diệt — bị ăn trực tiếp hay trúng hiệu ứng diện như lửa Rồng — Hồ Ly tự cắt 1 đuôi thoát sang ô trống kề, tối đa 3 lần mỗi lần triệu hồi; kẻ tấn công đáp xuống ô cũ của nó và không ăn được gì. Không còn ô trống kề hợp lệ hoặc hết đuôi thì nó chết như thường. Số đuôi còn lại hiện trên quân và thanh đếm ngược.',
  ],
  'de-giang': [
    '?',
    'Bạn có dám triệu hồi một sinh vật mà đến bạn cũng không thể thao túng chứ?',
  ],
  'dia-long': [
    'Giá 21🔮, sống 7 lượt. Di chuyển: tối đa 3 ô thẳng hoặc chéo (8 hướng), XUYÊN qua mọi quân cờ, ăn quân bằng đáp xuống ô đích như thần thoại thường. Không băng qua ô sông/nước dâng (sông bất khả xâm phạm), không vào hang chính; các ô trung gian trên đường đi cũng phải là đất.',
    'ĐÀO HANG (kỹ năng, tốn lượt của Địa Long): mỗi lượt nó ĐƯỢC CHỌN đào cặp hang mới hoặc giữ cặp cũ để làm việc khác. Người chơi chọn CẢ miệng vào LẪN miệng đích — mỗi miệng ở BẤT KỲ ô đất nào trên bàn, trừ ô bẫy, hang chính, sông/nước dâng và ô Địa Long đang đứng (v0.11.0). Đào cặp mới thì cặp cũ sập; Địa Long chết hoặc hết hạn thì hang sập theo — quân đang chờ ở nguyên ô và mất trạng thái chờ.',
    'LUẬT CHUI HANG: quân thường và quân biến hình (kể cả đang kiệt sức) đi vào một miệng hang thì ĐỨNG CHỜ tại miệng đó, lượt kết thúc và quân chờ BỊ ĂN ĐƯỢC như thường. Lượt sau của chủ quân, quân chờ ĐƯỢC CHỌN chui sang miệng kia (hết lượt quân đó) hoặc đi bình thường từ miệng vào. Hai chiều đối xứng — miệng đích cũng là miệng vào cho chiều ngược. CẢ HAI PHE đều chui được, địch chui nhờ được — đường hầm là hạ tầng hai lưỡi! Thần thoại không chui lọt — kể cả chính Địa Long qua hang của mình (v0.11.0); chỉ quân thường/biến hình hai phe.',
    'CHẶN MIỆNG ĐÍCH: quân địch đứng tại miệng đích cấp hiệu dụng CAO HƠN quân chờ thì không chui qua được; bằng hoặc thấp hơn thì chui sang và ĂN luôn quân chặn (so cấp hiệu dụng tại ô đích, rừng +1 tính; quân chờ vào hang bằng biến hình dùng cấp gốc của loài). Thần thoại đứng chặn, quân địch được bảo vệ tuyệt đối chặn, hoặc quân đồng minh đứng miệng đích đều không chui qua được.',
  ],
  // v0.12.0: 6 thần thoại mới (Nguyen chốt thông số, cân bằng sau trải nghiệm).
  'ky-lan': [
    'Giá 11🔮 — triệu hồi tại tế đàn nhà, GIẢI TOÀN BỘ hiệu ứng bất lợi địch gây lên phe mình rồi TAN BIẾN NGAY, không ở lại bàn.',
    'Phạm vi giải: dập mọi ô cháy; gỡ trói/kiệt sức/đóng băng quân nhà; miễn vùng băng của Ma Mút địch và SƯƠNG của Thần Sương địch (theo đúng con đó tới khi nó rời bàn); gỡ rừng tạo, làm sập hang và rút nước dâng của địch; gỡ chỉ đỏ địch buộc quân nhà; chữa bệnh địch gieo.',
    'Không xóa thân thần thoại địch, không gỡ bảo hộ Phượng/hào quang Huyền Vũ của địch, không hồi quân đã chết, không tan băng hai nhánh sông (băng sông là cầu dùng chung).',
  ],
  'nhan-su': [
    'Giá 21🔮, sống 6 lượt, đi 1 ô mọi hướng (8 hướng), đáp đất, ăn như thần thoại thường.',
    'RA CÂU ĐỐ (kỹ năng, tốn lượt): đố đối thủ một câu trong ngân hàng ~90 câu phân tầng dễ/vừa/khó trừu tượng, không lặp câu trong ván. Đối thủ NHẬP TAY câu trả lời trong 30 giây (so khớp không dấu và cách gọi tương đương), hết giờ tính sai; trả lời không tốn lượt của họ.',
    'Đáp ĐÚNG: đối thủ không mất gì, Nhân Sư tan biến ngay. Đáp SAI: đối thủ tự chọn 1 quân của mình (quân thường hoặc thần thoại, trừ bảo vệ tuyệt đối) cho Nhân Sư ăn thịt. Nhân Sư lặp lại câu đố ở các lượt sau tới khi đối thủ đáp đúng hoặc nó hết hạn.',
    'Đấu máy: máy đáp đúng theo mức (Dễ ~25%, Vừa ~50%, Khó ~75%, Cao thủ ~90%); máy gọi Nhân Sư thì người chơi trả lời thật trên màn hình.',
  ],
  djinn: [
    'Giá 21🔮 — xuất hiện tại tế đàn nhà, ban ĐÚNG 1 điều ước rồi TAN BIẾN NGAY.',
    'Ước HỒI SINH: chọn loài quân thường đã mất; quân trở lại KHÔNG bảo hộ và KHÔNG được chọn vị trí — tự đặt ở ô đất trống gần hang nhà nhất (tránh hang/sông/nước dâng/ô cháy).',
    'Ước TÀI NGUYÊN: đầy 12⚡ và +8🔮.',
    'Ước TRÁO VỊ TRÍ: tráo vị trí 2 quân bất kỳ trên bàn (thường/thần thoại, cả hai phe) cùng môi trường đất/nước; không tráo quân trong hang, không tráo quân bảo vệ tuyệt đối; đáp ô cháy xét như thường.',
  ],
  'than-suong': [
    'Giá 20🔮, sống 4 lượt, trượt tối đa 2 ô 8 hướng (bị quân chặn), đáp đất, ăn như thần thoại thường.',
    'SƯƠNG MÙ: khi còn trên bàn, đối thủ CHỈ THẤY QUÂN CỦA MÌNH — quân của chủ sương, nước đi và nhật ký phía đối thủ bị che; chủ sương thấy toàn bàn. Mù tuyệt đối kẻ tấn công: quân bị ăn chỉ biến mất khỏi màn hình chủ nó.',
    'CHỈ Kỳ Lân giải được sương (miễn sương cho phe gọi tới khi con Thần Sương đó rời bàn), ngoài hết hạn/bị hạ. Online máy chủ lọc snapshot nên vị trí quân chủ sương không xuống máy đối thủ.',
  ],
  'nguyet-lao': [
    'Giá 15🔮, sống 6 lượt, đi 1 ô mọi hướng (8 hướng), đáp đất, KHÔNG ăn quân được.',
    'BUỘC CHỈ ĐỎ (kỹ năng, tốn lượt, ĐÚNG 1 LẦN duy nhất trong đời — sau khi buộc chỉ di chuyển): nối 1 quân thường nhà + 1 quân thường địch chưa bị buộc, thông báo rõ cả hai quân cho hai người chơi. Quân đang được BẢO VỆ TUYỆT ĐỐI TỪ TRƯỚC thì miễn gắn dây.',
    'Một trong hai quân bị buộc chết vì bất kỳ lý do gì thì quân còn lại chết theo — bảo hộ đến SAU khi gắn dây không gỡ được dây. Quân nhà bị buộc được TỰ SÁT hai cách kéo quân địch chết cùng: LAO XUỐNG SÔNG chết đuối (kề ô nước; Chuột biết bơi không tự sát bằng nước được) hoặc LAO ĐẦU VÀO THẦN THOẠI ĐỊCH kề bên để chết (kể cả Chuột, thần thoại địch không hề hấn). Chỉ vẫn tồn tại cả khi Nguyệt Lão rời bàn.',
  ],
  pesta: [
    'Giá 18🔮, sống 6 lượt, trượt tối đa 2 ô 8 hướng (bị quân chặn), đáp đất, KHÔNG ăn quân được.',
    'GIEO BỆNH (kỹ năng, tốn lượt, ĐÚNG 1 LẦN duy nhất trong đời — sau khi gieo chỉ di chuyển): chọn 1 quân THƯỜNG địch không bảo vệ tuyệt đối, không trong hang, chưa là vật chủ. Độc Pesta CHỈ tác dụng quân thường — thần thoại không làm vật chủ được, đứng trong vùng nhiễm cũng không chết, không giảm cấp. Vùng nhiễm là BUFF NGƯỢC của rừng Ngưu Lộc — vùng vuông tâm vật chủ, di chuyển theo vật chủ, bán kính 0 lúc gieo, mỗi lượt của chủ Pesta sau lượt gieo bán kính +1 (tối đa 1, vùng bao quanh 3×3).',
    'Quân THƯỜNG trong vùng nhiễm chết ngay CẢ HAI PHE, trừ vật chủ (tới khi đếm về 0) và quân được BẢO VỆ TUYỆT ĐỐI TỪ TRƯỚC khi nhiễm; thần thoại miễn độc hoàn toàn. Vật chủ chết sau 2 lượt của chủ Pesta — bảo hộ Huyền Vũ/Phượng đến SAU không cứu được quân đã nhiễm. Quân nhiễm cấp hiệu dụng 0 trong lúc nhiễm (huy hiệu cấp 0 trên quân). Vật chủ chết sớm, Kỳ Lân chữa hoặc Pesta rời bàn thì bệnh tan và quân nhiễm hồi cấp.',
  ],
  'tho-dia': [
    'Giá 21🔮 — thần đất giữ làng, xuất hiện tại tế đàn nhà, DỜI HANG nhà mình MỘT LẦN rồi TAN BIẾN NGAY.',
    'Hang mới đặt ở bất kỳ ô đất nào trừ rừng và mặt nước, kể cả sân địch; cấm ô có quân địch; ô có quân nhà thì quân đó coi như đã về hang. Bẫy không đi theo, ô hang cũ thành đất thường. Thông báo rõ cho cả hai người chơi và hang mới được đánh dấu trên bàn.',
    'Mục đích duy nhất là cứu thế thua trong gang tấc — dời hang khỏi đường tiến của địch hoặc đặt lại điểm thắng thua theo thế trận.',
  ],
};

/** Tên ngắn của từng hình dạng biến hình (tên đầy đủ + mốc ⚡ lấy từ rules.json). */
export const TRANSFORM_SHORT_NAMES: Record<string, string> = {
  'tot-vua': 'Tốt vua (cờ vua)',
  tot: 'Tốt (cờ tướng)',
  si: 'Sĩ (cờ tướng)',
  alfil: 'Alfil (Voi cổ)',
  dam: 'Đam (cờ đam)',
  vua: 'Vua (cờ vua)',
  'tuong-tuong': 'Tượng (cờ tướng)',
  'ma-co-vua': 'Mã cờ vua',
  'huong-xa': 'Hương Xa (Shogi)',
  tuong_CONFIRM: 'Tượng cờ vua',
  xe: 'Xe',
  phao: 'Pháo cờ tướng',
};

/** Ký hiệu (glyph) của từng hình biến hình — dùng cho huy hiệu trên token + Cẩm nang. */
export const TRANSFORM_GLYPHS: Record<string, string> = {
  'tot-vua': '♟',
  tot: '兵',
  si: '士',
  alfil: 'A',
  dam: '⛂',
  vua: '♔',
  'tuong-tuong': '象',
  'ma-co-vua': '♞',
  'huong-xa': '香',
  tuong_CONFIRM: '♝',
  xe: '♜',
  phao: '炮',
};

/** Cách đi của từng hình dạng biến hình, theo luật v0.2 + v0.3 + v0.5. */
export const TRANSFORM_MOVES: Record<string, string> = {
  'tot-vua':
    'Đi THẲNG về phía địch 1 ô vào ô TRỐNG (không ăn thẳng); ĂN CHÉO về phía trước 1 ô. Không đi 2 ô, không bắt qua đường, không phong cấp.',
  tot: 'Tiến thẳng 1 ô về phía địch; khi quân đã sang nửa bàn địch thì đi thêm được 1 ô ngang.',
  si: 'Đi/ăn 1 ô chéo theo cả 4 hướng chéo (kể cả chéo lùi). CHỈ hoạt động trong NỬA BÀN PHE MÌNH (5 hàng nhà) — không qua sông.',
  alfil:
    'NHẢY đúng 2 ô chéo — nhảy qua ô ở giữa, KHÔNG bị chặn điểm như Tượng tướng. Ô đích vẫn phải cùng môi trường (không đáp xuống sông). Hình TẠM THÊM ở v0.5 — có thể bị rút ở bản sau.',
  dam: 'Đi thường: bước chéo 1 ô tới ô trống. Ăn: nhảy qua đầu quân địch ở ô chéo kề, đáp xuống ô trống ngay phía sau nó.',
  vua: 'Đi/ăn 1 ô theo cả 8 hướng (ngang, dọc, chéo) — như Vua cờ vua, nhưng không có nhập thành và không bị chiếu.',
  'tuong-tuong':
    'Đi ĐÚNG 2 ô chéo; bị chặn nếu ô chéo ở giữa có quân (điểm tượng). CHỈ hoạt động trong NỬA BÀN PHE MÌNH (5 hàng nhà) — không qua sông.',
  'ma-co-vua': 'Nhảy chữ L như Mã cờ vua, không bị cản.',
  'huong-xa':
    'Trượt THẲNG VỀ PHÍA TRƯỚC (hướng tiến của phe mình) không giới hạn số ô, ăn như đi; không đi ngang, không lùi. Tới hàng cuối thì hết nước đi — không phong cấp. Là quân trượt nên cũng bị bẫy địch chặn như Xe.',
  tuong_CONFIRM:
    'Trượt chéo không giới hạn số ô, dừng trước vật cản. Sông là rào cản tuyệt đối — không trượt qua, không ăn quân bên kia sông.',
  xe: 'Trượt ngang/dọc không giới hạn số ô, dừng trước vật cản. Không qua sông.',
  phao: 'Đi như Xe khi không ăn; khi ăn thì phải nhảy qua đúng 1 "ngòi" (quân bất kỳ). Đặc biệt: Pháo BAY được qua sông.',
};

/** Ghi chú chung cho mọi nước biến hình, theo luật v0.2 + v0.5. */
export const TRANSFORM_NOTES: string[] = [
  'Nước biến hình bỏ qua cấp: ăn được mọi quân thường địch, nhưng không ăn được thần thoại — trừ Hồ Ly Chín Đuôi khi đáp xuống ô nó (v0.11.0, đuôi thế mạng vẫn kích hoạt) — và không được vào hang địch.',
  'Rào cản sông: ô đích phải cùng môi trường (nước/đất) với ô xuất phát, đường trượt của Tượng/Xe/Hương Xa không băng qua ô khác môi trường — NGOẠI LỆ DUY NHẤT là Pháo, bay được qua sông.',
  'BẪY CHẶN QUÂN TRƯỢT (v0.5): các hình trượt không giới hạn (Xe, Tượng vua, Hương Xa, và Pháo khi đi thường) KHÔNG được đáp vào hay trượt qua BẪY CỦA ĐỐI PHƯƠNG — đường trượt dừng ngay trước ô bẫy. Bẫy phe mình không ảnh hưởng; đường ĂN của Pháo (nhảy qua ngòi) không đổi.',
  'Sau khi biến hình, quân bị kiệt sức: lượt kế tiếp của chủ quân, quân đó không được đi (vẫn có thể bị ăn).',
];

/** Ghi chú chung cho mọi thần thoại, theo luật v0.2 (+ ngoại lệ v0.9.0). */
export const LEGEND_NOTES: string[] = [
  'Quân thường tuyệt đối không ăn được thần thoại — NGOẠI LỆ DUY NHẤT là Hồ Ly Chín Đuôi: quân thường cấp ≥4 ăn được nó, và quân biến hình mọi hình cũng ăn được nó khi đáp xuống ô nó (v0.11.0); nhưng nó có đuôi thế mạng thoát chết tối đa 3 lần.',
  'Thần thoại ăn quân thường bất kể cấp, và ăn lẫn nhau bằng cách đáp lên ô đối thủ. Hệ của thần thoại chỉ là nhãn hiển thị — sức mạnh nằm ở năng lực riêng của từng loài.',
  'Thần thoại không vào hang; bước vào bẫy của địch thì bị trói 1 lượt (không đi, không dùng kỹ năng). Lượt tồn tại chỉ trừ vào cuối mỗi lượt của chủ, không trừ khi ăn.',
  'Ngoại lệ ăn quân: Chim Lạc Việt không ăn được quân nào (chỉ bay đáp ô trống); Ngưu Lộc không di chuyển nên cũng không ăn quân.',
  'Bảo vệ tuyệt đối có TỪ TRƯỚC thì miễn nhiễm bệnh Pesta và miễn gắn chỉ đỏ Nguyệt Lão; bảo hộ đến SAU không gỡ được bệnh/dây đã dính (v0.12.0).',
  'Miệng hang của Địa Long là hạ tầng dùng chung hai chiều: quân thường/biến hình cả hai phe đều chui được (địch chui nhờ), nhưng thần thoại thì không — kể cả chính Địa Long. Quân vào miệng hang phải chờ một lượt và bị ăn được khi chờ, nên hãy canh miệng hang phía nhà mình và chặn miệng đích bằng quân cấp cao hơn!',
];

export interface CaptureEntry {
  slug: string;
  name: string;
  rank: number;
}

/**
 * Danh sách loài mà quân thường `slug` ăn được, theo GDD §3:
 * cấp ≤ mình, cộng luật đặc biệt Chuột ăn Voi / Voi không ăn Chuột.
 * Sắp xếp theo cấp giảm dần.
 */
export function capturesOf(slug: string): CaptureEntry[] {
  const me = rules.pieces[slug];
  if (!me) return [];
  const out: CaptureEntry[] = [];
  for (const [s, def] of Object.entries(rules.pieces)) {
    let ok = def.rank <= me.rank;
    if (slug === 'chuot' && s === 'voi') ok = true; // Chuột ăn được Voi
    if (slug === 'voi' && s === 'chuot') ok = false; // Voi không ăn được Chuột
    if (ok) out.push({ slug: s, name: def.name, rank: def.rank });
  }
  return out.sort((a, b) => b.rank - a.rank);
}

/** Ghi chú luật ăn quân gắn với loài đang xem (chỉ hiện khi liên quan), theo GDD §2–3. */
export function captureNotes(slug: string): string[] {
  const notes: string[] = [
    'Quân địch đứng trên bẫy của phe mình bị tính là cấp 0 — quân nào của mình cũng ăn được.',
  ];
  const def = rules.pieces[slug];
  if (!def) return notes;
  if (slug === 'chuot') {
    notes.push('Đặc biệt: Chuột ăn được Voi dù chỉ cấp 1.');
    notes.push(
      'Chuột bơi được xuống sông. Khi ở dưới nước, Chuột không ăn được quân trên bờ và quân trên bờ cũng không ăn được Chuột; hai Chuột cùng ở dưới nước thì ăn được nhau.',
    );
  }
  if (slug === 'voi') {
    notes.push('Đặc biệt: Voi không ăn được Chuột, dù Chuột chỉ cấp 1.');
  }
  if (def.rank >= 4) {
    notes.push(
      `Đặc biệt: ${def.name} (cấp ≥4) ăn được Hồ Ly Chín Đuôi — thần thoại duy nhất quân thường hạ được; nhưng nó có đuôi thế mạng thoát chết tối đa 3 lần.`,
    );
  }
  if (def.jumpRiver) {
    notes.push(
      `${def.name} nhảy qua sông: dọc qua 3 ô nước, ngang qua 2 ô nước; bị chặn nếu có Chuột nằm trên đường nhảy. Nhánh sông đã đóng băng thì đi bộ qua như ô đất.`,
    );
  }
  if (def.swim && slug !== 'chuot') {
    notes.push(`${def.name} bơi được xuống sông.`);
  }
  return notes;
}

/**
 * v0.5.1 (E3): hình HOLOGRAM của quân ĐÍCH cho từng hình biến hình — bộ
 * thiết kế đã được chủ dự án duyệt (mỗi quân 1 mặt, nền trong suốt, WebP ở
 * public/assets/forms/). Khóa là khóa hình trong rules.transform.tiers,
 * giá trị là tên file (không đuôi). Hình KHÔNG có thiết kế riêng thì vắng
 * mặt ở đây: 'alfil' (tạm thêm ở v0.5, chủ đích chưa thiết kế) và 'kim'
 * (legacy) → quân giữ nguyên hiển thị hình thú như trước v0.5.1.
 */
export const TRANSFORM_ART: Record<string, string> = {
  'tot-vua': 'tot-vua',
  tot: 'tot-tuong',
  si: 'si',
  dam: 'dam',
  vua: 'vua',
  'tuong-tuong': 'tuong-tuong',
  'ma-co-vua': 'ma',
  'huong-xa': 'huong-xa',
  tuong_CONFIRM: 'tuong-vua',
  xe: 'xe',
  phao: 'phao',
};

/** Đường dẫn hình quân đích của `form`, hoặc null nếu hình đó chưa có thiết kế riêng. */
export function formArtSrc(form: string): string | null {
  const file = TRANSFORM_ART[form];
  return file ? `assets/forms/${file}.webp` : null;
}

/** Đường dẫn ảnh linh thú đúng phe, cùng quy tắc createPiece()/legendPiece() trong board.ts. */
export function pieceImage(slug: string, side: Side, legend: boolean): string {
  const view = side === 'o' ? 'front' : 'back';
  return legend
    ? `assets/legends/${slug}_${view}_${side}.png?v=5`
    : `assets/animals/${slug}_${view}_${side}.png`;
}

/** Tên phe hiển thị. */
export function sideName(side: Side): string {
  return side === 'm' ? 'Phe Xanh' : 'Phe Đỏ';
}
