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

/** Tóm tắt cách đi + kỹ năng của 6 thần thú theo luật v0.2 — mỗi con 2–4 gạch đầu dòng. */
export const LEGEND_SKILLS: Record<string, string[]> = {
  rong: [
    'Bay thẳng tối đa 3 ô, bay qua mọi vật cản; chỉ đáp xuống ô đất (không đáp sông, không vào hang).',
    'Phun lửa (CHỈ 1 LẦN cho mỗi lần triệu hồi — chọn 1 trong 3 lựa chọn, dùng lựa chọn nào thì các lựa chọn còn lại bị KHÓA): ĐỐT XUNG QUANH — thiêu diệt NGAY mọi quân trong 8 ô xung quanh; ĐƯỜNG THẲNG DỌC — MỘT dải rộng 3 cột chạy SUỐT 11 hàng (11×3), Rồng ở tâm dải; ĐƯỜNG THẲNG NGANG — MỘT dải rộng 3 hàng chạy SUỐT 9 cột (3×9), Rồng ở tâm dải. Cả ba lựa chọn đều diệt quân thường lẫn thần thú của CẢ HAI PHE (trừ chính Rồng và trừ quân được BẢO VỆ TUYỆT ĐỐI — bảo hộ Phượng hoặc hào quang Rùa của phe nó).',
    'Ô CHÁY KÉO DÀI (v0.3): CHỈ lựa chọn Đốt xung quanh mới để lại ô cháy — các ô đất trúng lửa tiếp tục cháy 2 lượt, quân nào BƯỚC VÀO ô đang cháy bị tiêu diệt ngay khi vào (trừ quân được bảo vệ tuyệt đối). Đòn Đường thẳng KHÔNG để lại ô cháy. Nước dâng của Thương Long dập tắt được ô cháy.',
    'Lửa phun trúng nhánh sông đang đóng băng sẽ phá băng cả nhánh.',
  ],
  'phuong-hoang': [
    'Bay thẳng tối đa 3 ô, bay qua mọi vật cản; chỉ đáp xuống ô đất.',
    'Triệu hồi kèm hồi sinh (tùy chọn): chọn 1 quân thường đã mất của mình, đặt vào bất kỳ ô trống thuộc nửa bàn phe mình, trừ ô sông.',
    'Quân hồi sinh nhận BẢO HỘ PHƯỢNG — chuẩn BẢO VỆ TUYỆT ĐỐI như hào quang Rùa: không thể bị tiêu diệt bởi bất cứ thứ gì (ăn trực tiếp, lửa Rồng, đóng băng sông, vùng diệt/dâng nước Thương Long, tan băng, nước rút, ô cháy) và không bị aura đóng băng của Ma Mút giữ chân — CHỪNG NÀO Phượng hoàng còn trên bàn; Phượng rời bàn là bảo hộ mất ngay.',
  ],
  't-rex': [
    'Trượt tối đa 2 ô theo cả 8 hướng (ngang, dọc và chéo), bị chặn bởi quân trên đường.',
    'ĂN CHUỖI: sau khi ăn một quân, nếu còn quân địch trong tầm 1 ô (8 hướng) từ ô vừa đáp thì được ăn tiếp quân đó — lặp lại không giới hạn trong cùng một hành động.',
  ],
  'rua-co-dai': [
    'Không di chuyển — thuần phòng thủ.',
    'Xuất hiện ở tế đàn mình hoặc ô trống kề hang mình.',
    'ĐẨY LÙI DÂY CHUYỀN khi xuất hiện: CHỈ đẩy quân ĐỊCH trong 8 ô xung quanh ra xa Rùa 1 ô (quân mình đứng yên và chặn chuỗi đẩy); ô đích không hợp lệ (ngoài bàn, sông với quân không biết bơi, hang) thì quân đó đứng yên và chuỗi phía sau dừng.',
    'HÀO QUANG BẢO VỆ TUYỆT ĐỐI (v0.3): mọi quân ĐỒNG MINH (thường + thần thú, trừ chính Rùa) đứng trong 8 ô quanh Rùa thì KHÔNG THỂ BỊ TIÊU DIỆT bởi bất cứ thứ gì — ăn trực tiếp, lửa Rồng và ô cháy, đóng băng sông Ma Mút, vùng diệt + dâng nước Thương Long, tan băng, nước rút — và không bị aura đóng băng của Ma Mút giữ chân. Rời vùng hoặc Rùa rời bàn là mất bảo vệ ngay.',
  ],
  'thuong-long': [
    'Xuất hiện ở ô giữa (hàng 5) của một nhánh sông chưa đóng băng.',
    'DI CHUYỂN (v0.6): trượt CHÉO THẲNG không giới hạn ô, chỉ trong vùng nước (sông + ô nước dâng); không lên bờ; bị quân đứng trong nước chặn đường như quân trượt thường.',
    'ĐỚP MỒI (v0.6): mỗi lượt ăn tối đa 1 quân địch như một phần của nước đi — hoặc đáp xuống ô nước có quân địch, hoặc từ ô nước đứng cuối ĐỚP quân địch đứng trên ô ĐẤT tiếp giáp (8 hướng) với ô nước đó (nó vẫn ở dưới nước, không lên bờ). Ăn chủ động chỉ áp quân địch và vẫn bị BẢO VỆ TUYỆT ĐỐI chặn như mọi thần thú.',
    'VÙNG DIỆT: mọi quân KHÁC (quân thường lẫn thần thú, cả hai phe, không ngoại lệ trừ BẢO VỆ TUYỆT ĐỐI — bảo hộ Phượng / hào quang Rùa) đứng trên bất kỳ ô nào của nhánh sông nó đang ở đều bị tiêu diệt — kiểm tra ngay khi nó xuất hiện và sau mọi hành động. Vùng diệt tính theo vị trí hiện tại của nó trong nhánh.',
    'Dâng nước (1 lần): các ô đất kề (8 hướng) với các ô sông của nhánh nó ở trở thành nước thuộc vùng diệt, tới khi nó rời bàn. Nước dâng DẬP TẮT mọi ô cháy trong phạm vi dâng.',
    'Nếu nhánh sông của nó bị đóng băng (Ma mút) thì nó cũng bị tiêu diệt như mọi quân trên sông.',
  ],
  'ma-mut-bang': [
    'Trượt thẳng (ngang/dọc) tối đa 2 ô; đi được trên sông đã đóng băng; không xuống sông chưa đóng băng, không vào hang.',
    'Đóng băng sông (1 lần): TIÊU DIỆT mọi quân đang trên các ô sông của nhánh được chọn (cả hai phe, gồm thần thú và Chuột — trừ quân được BẢO VỆ TUYỆT ĐỐI), rồi nhánh đó thành băng tới khi Ma mút rời bàn hoặc bị lửa phá. Khi băng tan, quân không biết bơi đang đứng trên băng bị loại (trừ bảo vệ tuyệt đối).',
    'AURA BĂNG: quân địch đứng kề (8 ô) Ma Mút bị đóng băng — không có nước đi chừng nào còn đứng kề nó. Quân được BẢO VỆ TUYỆT ĐỐI (hào quang Rùa / bảo hộ Phượng) miễn nhiễm aura này.',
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
  'Nước biến hình bỏ qua cấp: ăn được mọi quân thường địch, nhưng không ăn được thần thú và không được vào hang địch.',
  'Rào cản sông: ô đích phải cùng môi trường (nước/đất) với ô xuất phát, đường trượt của Tượng/Xe/Hương Xa không băng qua ô khác môi trường — NGOẠI LỆ DUY NHẤT là Pháo, bay được qua sông.',
  'BẪY CHẶN QUÂN TRƯỢT (v0.5): các hình trượt không giới hạn (Xe, Tượng vua, Hương Xa, và Pháo khi đi thường) KHÔNG được đáp vào hay trượt qua BẪY CỦA ĐỐI PHƯƠNG — đường trượt dừng ngay trước ô bẫy. Bẫy phe mình không ảnh hưởng; đường ĂN của Pháo (nhảy qua ngòi) không đổi.',
  'Sau khi biến hình, quân bị kiệt sức: lượt kế tiếp của chủ quân, quân đó không được đi (vẫn có thể bị ăn).',
];

/** Ghi chú chung cho mọi thần thú, theo luật v0.2. */
export const LEGEND_NOTES: string[] = [
  'Quân thường (kể cả khi biến hình) tuyệt đối không ăn được thần thú.',
  'Thần thú ăn quân thường bất kể cấp, và ăn lẫn nhau bằng cách đáp lên ô đối thủ. Hệ của thần thú chỉ là nhãn hiển thị — sức mạnh nằm ở năng lực riêng của từng loài.',
  'Thần thú không vào hang; bước vào bẫy của địch thì bị trói 1 lượt (không đi, không dùng kỹ năng). Lượt tồn tại chỉ trừ vào cuối mỗi lượt của chủ, không trừ khi ăn.',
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
    ? `assets/legends/${slug}_${view}_${side}.png?v=4`
    : `assets/animals/${slug}_${view}_${side}.png`;
}

/** Tên phe hiển thị. */
export function sideName(side: Side): string {
  return side === 'm' ? 'Phe Xanh' : 'Phe Đỏ';
}
