// Dữ liệu mô tả cho drawer thông tin quân (src/ui/drawer.ts).
// Phần CHỮ mô tả (loài thật, kỹ năng, cách đi biến hình) nằm ở đây;
// mọi SỐ LIỆU (cấp, giá, uy lực, chi phí ⚡...) luôn đọc từ config/rules.json qua rules.ts.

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

/** Tóm tắt kỹ năng đặc biệt của 6 bá chủ, theo GDD §6.5 — mỗi con 2–4 gạch đầu dòng. */
export const LEGEND_SKILLS: Record<string, string[]> = {
  rong: [
    'Bay thẳng tối đa 3 ô, vượt qua mọi vật cản; không đáp xuống sông, núi hay hang.',
    'Phun lửa (1 lần): đốt 3 ô hàng ngang ngay phía trước — ô cháy cấm mọi quân bước vào trong 2 lượt của đối thủ, quân thường địch đứng trong vùng cháy bị −2 cấp.',
    'Lửa phun trúng ô băng sẽ phá băng ô đó.',
  ],
  'phuong-hoang': [
    'Bay thẳng tối đa 2 ô, vượt qua vật cản; không ăn được quân thường cấp ≥ 6.',
    'Hồi sinh (1 lần): đưa 1 quân thường đã mất của phe mình về một ô trống kề hang mình.',
    'Tái sinh (1 lần): khi bị bá chủ khác hạ, Phượng quay lại tế đàn trống sau 2 lượt của chủ, với 2 lượt tồn tại.',
    'Bay vào ô băng thì phá băng ô đó.',
  ],
  't-rex': [
    'Đi 1 ô mỗi lượt như quân thường.',
    'Lao: đi thẳng 2 ô; quân thường địch đầu tiên trên đường bị đẩy thêm 1 ô cùng hướng — nếu không đẩy được (mép bàn, núi, quân khác, hay nước mà quân đó không bơi được) thì quân đó bị ăn, tính vào số ăn tối đa.',
    'Gầm (tự động khi vừa xuất hiện): quân thường địch cấp ≤ 4 ở 8 ô kề bị đứng im 1 lượt.',
  ],
  'rua-co-dai': [
    'Không di chuyển và không ăn quân.',
    'Xuất hiện ở tế đàn mình hoặc ô trống kề hang mình.',
    'Hào quang: quân phe mình ở 8 ô kề Rùa không bị bất kỳ ai ăn.',
  ],
  'thuong-long': [
    'Chỉ sống dưới nước: xuất hiện ở ô sông trống bất kỳ chưa đóng băng, bơi tối đa 2 ô trong nước.',
    'Đớp: ăn quân thường địch ở ô đất kề ô sông nó đang đứng, bản thân vẫn ở yên dưới nước.',
    'Dâng nước (1 lần): biến 2 ô đất ngay trên hoặc dưới một nhánh sông thành nước cho đến khi Thương long rời bàn; 2 ô đó phải trống hoặc chỉ có Chuột.',
    'Nếu nhánh sông nó đang ở bị đóng băng thì Thương long bị hạ (Băng khắc Nước).',
  ],
  'ma-mut-bang': [
    'Đi 1 ô mỗi lượt, đi được trên sông đã đóng băng.',
    'Đóng băng sông (1 lần): đóng băng 1 nhánh sông — nhánh đó thành đất cho mọi quân. Băng tồn tại tới khi Ma mút rời bàn hoặc bị lửa phá; khi băng tan, quân không biết bơi đang đứng trên băng bị loại.',
    'Đóng băng quân (1 lần): 1 quân thường địch kề bên không đi được trong 2 lượt của chủ nó.',
  ],
};

/** Tên ngắn của từng hình dạng biến hình (tên đầy đủ + mốc ⚡ lấy từ rules.json). */
export const TRANSFORM_SHORT_NAMES: Record<string, string> = {
  'ma-co-vua': 'Mã cờ vua',
  'ma-co-tuong': 'Mã cờ tướng',
  tuong_CONFIRM: 'Tượng cờ vua',
  xe: 'Xe',
  phao: 'Pháo cờ tướng',
};

/** Cách đi của từng hình dạng biến hình, theo GDD §4.2. */
export const TRANSFORM_MOVES: Record<string, string> = {
  'ma-co-vua': 'Nhảy chữ L như Mã cờ vua, không bị cản.',
  'ma-co-tuong': 'Nhảy chữ L, bị cản "chân mã" nếu ô kề theo hướng đi có quân hoặc núi.',
  tuong_CONFIRM: 'Trượt chéo không giới hạn số ô, dừng trước vật cản.',
  xe: 'Trượt ngang/dọc không giới hạn số ô, dừng trước vật cản.',
  phao: 'Đi như Xe khi không ăn; khi ăn thì phải nhảy qua đúng 1 "ngòi" (quân bất kỳ).',
};

/** Ghi chú chung cho mọi nước biến hình, theo GDD §4.2. */
export const TRANSFORM_NOTES: string[] = [
  'Nước biến hình bỏ qua cấp: ăn được mọi quân thường địch, nhưng không ăn được bá chủ và không được vào hang địch.',
  'Quân trượt (Tượng, Xe, Pháo) không trượt qua và không dừng trên sông hay núi; Mã cũng không đáp xuống sông/núi — trừ quân biến hình là Chuột thì được đáp xuống nước. Sông đã đóng băng tính như đất.',
  'Sau khi biến hình, quân bị kiệt sức: lượt kế tiếp của chủ quân, quân đó không được đi (vẫn có thể bị ăn).',
];

/** Ghi chú chung cho mọi bá chủ, theo GDD §6.2–6.3. */
export const LEGEND_NOTES: string[] = [
  'Quân thường (kể cả khi biến hình) tuyệt đối không ảnh hưởng được bá chủ: không ăn được, không chặn bằng hiệu ứng nào.',
  'Bá chủ ăn được quân thường bất kể cấp; mỗi lần ăn bị trừ thêm 1 lượt tồn tại.',
  'Bá chủ không vào hang, không vào núi, không xuống sông (trừ Thương long); bước vào bẫy của địch thì bị trói 1 lượt.',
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
