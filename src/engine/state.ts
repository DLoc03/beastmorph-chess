// Kiểu trạng thái ván cờ + hàm tạo thế khai cuộc (GDD §10).
// State là dữ liệu thuần, immutable, serialize JSON được — applyAction luôn trả state MỚI.

import {
  FIRST_PLAYER,
  SPIRIT_PASSIVE_PER_TURN,
  boardProfile,
  denCell,
  isFullMode,
  terrainAt,
  startPosition,
  type RiverBranch,
  type RulesetMode,
  type Side,
} from './rules';

export type { RiverBranch, Side };

export interface Pos {
  c: number;
  r: number;
}

export const posKey = (c: number, r: number): string => `${c},${r}`;

/**
 * Chế độ luật: 'classic' = chỉ Cờ Thú gốc (GĐ1); 'beastmorph' = đầy đủ (GĐ2+);
 * 'than-thoai' = Thần Thoại (v0.7.0, PLAN-v070): khung Beastmorph trên bàn
 * 13×13 + rừng tự nhiên + điểm chuyển thần thoại. Chế độ là THAM SỐ của state
 * để bản online sau này áp dụng lại được.
 */
export type GameMode = RulesetMode;

export type WinReason =
  | 'den'
  | 'no-pieces'
  /** @deprecated v0.2 trở về trước: hết nước đi là thua. v0.3 thay bằng pass + hòa (xem 'pass-draw'). */
  | 'no-moves'
  | 'turn-limit'
  /** v0.3: hai bên cùng bí nước — đạt giới hạn lượt pass liên tiếp (winConditions.passDrawLimit). */
  | 'pass-draw';

export interface WinnerInfo {
  winner: Side | 'draw';
  reason: WinReason;
}

export interface PieceState {
  id: string;
  slug: string;
  side: Side;
  /** 'normal' = quân thường; 'legend' = bá chủ triệu hồi (GĐ3, GDD §6). */
  kind: 'normal' | 'legend';
  c: number;
  r: number;
  /** Chỉ bá chủ: số lượt tồn tại còn lại (chỉ trừ cuối mỗi lượt của chủ — v0.2 bỏ trừ khi ăn). */
  lifetimeLeft?: number;
  /**
   * @deprecated v0.1 — v0.2 đã bỏ maxCaptures nên engine không còn đọc/ghi field này;
   * giữ trong interface để UI (đợt 2 sẽ dọn) vẫn biên dịch.
   */
  capturesUsed?: number;
  /**
   * Chỉ quân thường được Phượng hoàng hồi sinh: id của con Phượng hoàng đã hồi
   * sinh quân này (v0.2.1 — thay cơ chế đếm ply của v0.2). Quân được BẢO HỘ
   * PHƯỢNG — CHUẨN BẢO VỆ TUYỆT ĐỐI (v0.3 thống nhất với hào quang Rùa, xem
   * moves.isAbsolutelyProtected): không thể bị tiêu diệt bởi bất cứ thứ gì và
   * miễn nhiễm aura đóng băng của Ma Mút — CHỪNG NÀO con Phượng đó còn trên
   * bàn; Phượng rời bàn (hết tồn tại / bị tiêu diệt) là bảo hộ mất ngay.
   */
  guardedById?: string;
  /** Chỉ bá chủ: số lần đã dùng từng kỹ năng, theo khóa kỹ năng (vd 'phun-lua'). */
  skillsUsed?: Readonly<Record<string, number>>;
  /**
   * Chỉ bá chủ: giá trị `ply` của ván tại thời điểm bá chủ xuất hiện (triệu hồi hoặc
   * tái sinh). Lượt xuất hiện không bị trừ tồn tại (lifetimeStartsNextOwnTurn).
   */
  summonedPly?: number;
  /**
   * Chỉ Hồ Ly Chín Đuôi (v0.9.0): số ĐUÔI THẾ MẠNG còn lại — mỗi lần sắp bị
   * tiêu diệt nó tự cắt 1 đuôi thoát sang ô trống kề (tối đa
   * tailEscape.maxUses lần mỗi lần triệu hồi). Đặt khi triệu hồi; state nạp
   * từ snapshot cũ không có trường này thì engine coi như còn đủ đuôi.
   */
  tailsLeft?: number;
  /**
   * Chỉ Ma Mút Băng (v0.11.1): bán kính vùng băng hiện tại — bắt đầu 1
   * khi xuất hiện, mỗi lượt nó DI CHUYỂN tăng +1, trần 4; đứng yên
   * không tăng. Quân trong vùng (trừ chính nó, thần thoại bay và Đế
   * Giang) bị đóng băng: không đi được, quân thường -1 cấp hiệu dụng.
   */
  freezeRadius?: number;
}

/**
 * Ô CHÁY (v0.3 — khôi phục và định nghĩa lại từ cơ chế đã bỏ ở v0.2): các ô ĐẤT
 * trúng lửa Rồng tiếp tục cháy `fireBreath.burnTurns` lượt; đếm theo PLY, giảm ở
 * cuối mỗi lượt đi (ô vừa cháy trong hành động hiện tại chưa bị trừ ngay).
 * Quân BƯỚC VÀO ô đang cháy bị tiêu diệt ngay khi vào — trừ quân được BẢO VỆ
 * TUYỆT ĐỐI (hào quang Rùa / bảo hộ Phượng). Vùng dâng nước của Thương Long
 * dập tắt ô cháy trong phạm vi dâng.
 */
export interface BurningCell {
  c: number;
  r: number;
  /** Phe sở hữu ngọn lửa (phe của Rồng đã phun). */
  owner: Side;
  /** Số ply nữa lửa còn cháy (đếm ngược ở cuối mỗi lượt đi). */
  turnsLeft: number;
}

/** Vùng nước dâng của một Thương long (GDD §6.5): các ô đất tạm thành nước. */
export interface FloodState {
  /** Id của Thương long sở hữu vùng nước — nó rời bàn thì nước rút. */
  legendId: string;
  /** Các ô (dạng "c,r") đang là nước dâng. */
  cells: readonly string[];
}

/**
 * @deprecated v0.1 — v0.2 đã XÓA cơ chế Phượng tái sinh (thay bằng hồi sinh kèm
 * lúc triệu hồi). GameState.pendingRebirths luôn rỗng ở v0.2; giữ để UI biên dịch.
 */
export interface PendingRebirth {
  side: Side;
  /** Số lượt của chủ còn phải chờ (đếm ngược ở đầu mỗi lượt của chủ). */
  turnsLeft: number;
  /** Số lần dùng kỹ năng của Phượng trước khi bị hạ (giữ nguyên khi tái sinh). */
  skillsUsed: Readonly<Record<string, number>>;
}

/**
 * RỪNG DO THẦN THOẠI TẠO (v0.8.0 — Ngưu Lộc): các ô rừng hiệu ứng thuộc về
 * một con Ngưu Lộc cụ thể. Rừng tồn tại THEO MẠNG của nó: nó rời bàn
 * (bị hạ / hết hạn / bất kỳ đường nào) thì rừng tan; lửa Rồng đốt mất
 * từng ô trong vùng lửa. Phân biệt với rừng TỰ NHIÊN (địa hình của bàn
 * Thần Thoại — không bị đốt, không thuộc phe nào): một ô có thể mang cả
 * hai lớp (rừng tạo phủ lên rừng tự nhiên), đốt chỉ gỡ lớp tạo.
 * `forestOrigins` ghi nguồn gốc từng ô ('natural' | 'legend'); danh sách
 * này ghi CHỦ SỞ HỮU từng lớp rừng tạo để tính +1 cho đúng phe đồng minh.
 */
export interface LegendForest {
  /** Id của con Ngưu Lộc sở hữu khu rừng này. */
  legendId: string;
  /** Phe của Ngưu Lộc — chỉ đồng minh của phe này mới được +1 trong rừng. */
  side: Side;
  /** Các ô rừng tạo còn tồn tại (dạng "c,r"). */
  cells: readonly string[];
}

/**
 * CẶP MIỆNG HANG của Địa Long (v0.9.0; thiết kế lại v0.10.9): miệng A là ô
 * Địa Long đứng khi đào, miệng B là ô đất bất kỳ trên bàn nó chọn (trừ
 * bẫy/hang chính/sông/nước dâng). Hai miệng cố định một khi đã đào (Địa
 * Long đi khỏi miệng A thì miệng vẫn ở đó) và ĐỐI XỨNG hai chiều: miệng
 * nào cũng là miệng vào cho chiều ngược. Hang tồn tại theo mạng của Địa
 * Long: nó rời bàn hoặc đào cặp mới thì cặp cũ sập. CẢ HAI PHE đều chui
 * được (Nguyen chốt 2026-12-09, địch chui nhờ) — `side` chỉ ghi chủ hang
 * để hiển thị/nhận diện, không giới hạn người dùng.
 */
export type ChaosFace = 'heads' | 'tails';
export type ChaosEffect =
  | 'kho-troi'
  | 'nang-luong-dai-loan'
  | 'nuot-ke-manh'
  | 'sinh-tu'
  | 'nem-ke-manh-nhat'
  | 'hoi-sinh-dai-loan';

export interface ChaosPieceRef {
  id: string;
  slug: string;
  side: Side;
  c: number;
  r: number;
}

export type ChaosLandingKind =
  | 'empty-land'
  | 'river'
  | 'flooded-land'
  | 'frozen-river'
  | 'forest'
  | 'trap'
  | 'altar'
  | 'burning'
  | 'burrow';

export interface ChaosFlipDetail {
  targetSide?: Side;
  /** Mức tài nguyên hiệu ứng dự định cộng/trừ trước khi chạm trần/sàn. */
  requestedAmount?: number;
  amount?: number;
  resourceBefore?: number;
  resourceAfter?: number;
  destroyed?: ChaosPieceRef[];
  /** Quân cấp đủ cao nhưng sống sót nhờ bảo vệ tuyệt đối (v0.10.2: ghi tên rõ). */
  protectedPieces?: ChaosPieceRef[];
  /** @deprecated Giữ cho state cũ; bản mới dùng protectedPieces. */
  protectedCount?: number;
  lifetimeBefore?: number;
  lifetimeAfter?: number;
  vanished?: boolean;
  thrown?: (ChaosPieceRef & {
    from: Pos;
    to: Pos;
    died: boolean;
    cause?: 'swallow' | 'drown' | 'burn';
    /** Loại ô đáp tại thời điểm ném, để thông báo không bắt người chơi tự suy. */
    landing?: ChaosLandingKind;
    landingOwner?: Side;
  }) | null;
  revived?: ChaosPieceRef[];
  /** Số quân hiệu ứng dự định hồi sinh và số quân đã mất thực có. */
  reviveRequested?: number;
  reviveLostAvailable?: number;
}

/**
 * Sự kiện Hỗn Mang của HÀNH ĐỘNG GẦN NHẤT (v0.10.0). Engine ghi lại để UI
 * hai phía cùng hiện banner/nhật ký đúng một lần; convert (miễn phí) giữ
 * nguyên danh sách cũ nên UI so id trước/sau để không phát lại.
 */
export type ChaosEvent =
  | {
      id: string;
      ply: number;
      kind: 'flip';
      side: Side;
      legendId: string;
      /** Ô Đế Giang đứng khi phân giải (để highlight kể cả khi nó tan biến). */
      legendAt?: Pos;
      face: ChaosFace;
      effect: ChaosEffect;
      fizzled: boolean;
      detail: ChaosFlipDetail;
    }
  | {
      id: string;
      ply: number;
      kind: 'swallow';
      side: Side;
      legendId: string;
      /** Ô Đế Giang gây nuốt chửng, để cả hai phía thấy nguồn + nạn nhân. */
      legendAt?: Pos;
      victimId: string;
      victimSlug: string;
      victimSide: Side;
      victimKind: 'normal' | 'legend';
      at: Pos;
    };

/**
 * v0.10.5 — SỰ KIỆN THẦN THOẠI của hành động gần nhất, ngoài sự kiện Hỗn Mang
 * riêng của Đế Giang. Engine ghi sẵn tiêu đề/hậu quả/highlight để cả hai
 * client online hiện cùng một thẻ thông báo + nhật ký; UI so `id` trước/sau
 * nên reconnect/nạp state/convert không phát lại. `{branch}` trong chữ được
 * UI thay bằng nhãn Trái/Phải theo góc nhìn của người xem.
 */
export interface LegendEventHighlight {
  c: number;
  r: number;
  kind: 'source' | 'harm' | 'benefit' | 'protected' | 'neutral';
  label: string;
}

export interface LegendEvent {
  id: string;
  ply: number;
  kind: string;
  side: Side;
  legendSlug: string;
  legendId?: string;
  branch?: RiverBranch;
  title: string;
  lines: readonly string[];
  logText: string;
  highlights: readonly LegendEventHighlight[];
}

export interface BurrowState {
  /** Id của con Địa Long đã đào cặp hang này. */
  legendId: string;
  /** Phe của Địa Long chủ hang. */
  side: Side;
  /** Miệng A — ô Địa Long đứng lúc đào. */
  a: Pos;
  /** Miệng B — ô đích Địa Long chọn lúc đào. */
  b: Pos;
}

/**
 * QUÂN ĐANG CHỜ CHUI HANG (v0.10.9): quân thường/quân biến hình (kể cả
 * kiệt sức) hoặc chính Địa Long kết thúc nước đi trên một miệng hang thì
 * đứng chờ tại miệng đó — lượt kết thúc, quân chờ BỊ ĂN ĐƯỢC như thường.
 * Lượt sau của chủ quân, quân chờ được chọn hành động 'burrow' chui sang
 * miệng kia (ăn luôn quân địch chặn cấp hiệu dụng bằng/thấp hơn) hoặc đi
 * bình thường từ miệng vào. Trạng thái chờ giữ tới khi quân hành động/rời
 * ô/bị ăn, hoặc cặp hang bị đào thay/sập (khi đó quân ở nguyên ô, mất
 * trạng thái chờ). `transformed` ghi quân vào hang bằng nước biến hình —
 * khi so cấp với quân chặn, quân chờ biến hình dùng cấp GỐC của loài.
 */
export interface BurrowWaiting {
  /** Id quân đang chờ tại miệng vào. */
  pieceId: string;
  /** Id con Địa Long chủ cặp hang. */
  legendId: string;
  /** Miệng vào — ô quân đang đứng chờ. */
  entry: Pos;
  /** Miệng đích — ô quân sẽ chui sang. */
  exit: Pos;
  /** Vào hang bằng nước biến hình (so cấp theo cấp gốc loài). */
  transformed?: boolean;
}

/** v0.12.0 — CHỈ ĐỎ Nguyệt Lão: nối 1 quân thường nhà + 1 quân thường địch. */
export interface FateLink {
  id: string;
  legendId: string;
  side: Side;
  allyId: string;
  enemyId: string;
}

/** v0.12.0 — BỆNH Pesta: vùng nhiễm Chebyshev tâm vật chủ (v0.12.3: trần bán kính 1, độc chỉ quân thường). */
export interface PlagueState {
  id: string;
  legendId: string;
  side: Side;
  hostId: string;
  radius: number;
  /** Số lượt của chủ Pesta còn lại trước khi vật chủ chết (2 → 0, v0.12.3). */
  turnsLeft: number;
  seededPly: number;
}

/** v0.12.0 — Kỳ Lân giải hiệu ứng: phe `side` miễn hiệu ứng của đúng thần thoại `legendId`. */
export interface DispelState {
  side: Side;
  legendId: string;
  kind: 'fog' | 'freeze';
}

/** v0.12.0 — Câu đố Nhân Sư đang chờ đối thủ trả lời / chọn quân bị ăn. */
export interface PendingRiddle {
  legendId: string;
  askerSide: Side;
  answerSide: Side;
  riddleId: string;
  question: string;
  /** @deprecated v0.13.0 nhập tay — giữ cho snapshot cũ. */
  options?: readonly string[];
  /** @deprecated v0.13.0 nhập tay — giữ cho snapshot cũ. */
  correctIndex?: number;
  /** v0.13.0: đáp án đúng + cách gọi tương đương — KHÔNG gửi client (fog.ts lọc). */
  answers?: readonly string[];
  tier?: 'de' | 'vua' | 'kho';
  phase: 'answer' | 'sacrifice';
}

export interface GameState {
  mode: GameMode;
  turn: Side;
  pieces: readonly PieceState[];
  /** Sông đóng băng theo nhánh — GĐ1 (cổ điển) luôn false; GĐ3 nối kỹ năng Ma mút vào đây. */
  frozen: Readonly<Record<RiverBranch, boolean>>;
  /** Số lượt mỗi phe đã đi xong — phục vụ giới hạn lượt của GDD §8. */
  turnsPlayed: Readonly<Record<Side, number>>;
  /** Tổng số nước (nửa lượt) đã đi. */
  ply: number;
  winner: WinnerInfo | null;
  /**
   * Thanh năng lượng ⚡ của mỗi phe (GDD §4.1, chỉ dùng ở mode 'beastmorph';
   * mode 'classic' luôn 0). Trần ENERGY_MAX, dùng biến hình thì về 0.
   * GĐ3 sẽ thêm linh khí 🔮 cạnh trường này — không chặn đường mở rộng.
   */
  energy: Readonly<Record<Side, number>>;
  /**
   * Id các quân đang KIỆT SỨC (GDD §4.2): quân vừa biến hình sẽ không được đi
   * (cả đi thường lẫn biến hình tiếp) trong lượt kế tiếp của chủ nó.
   * Danh sách được dọn khi chủ quân đi xong lượt bị kiệt sức đó (xem apply.ts).
   */
  exhausted: readonly string[];
  /**
   * Năng lượng phe vừa hành động THỰC CỘNG trong hành động gần nhất (sau trần +3/lượt
   * và sau trần thanh 9) — phục vụ kiểm tra trần cộng của GDD §4.1/§7. Đặt lại mỗi nước.
   * Không tính khoản đền +1 cho phe bị mất quân (khoản đó xảy ra ở lượt đối thủ).
   */
  energyGainedThisTurn: number;
  /**
   * Thanh linh khí 🔮 của mỗi phe (GDD §5, chỉ dùng ở mode 'beastmorph';
   * mode 'classic' luôn 0). Trần SPIRIT_MAX = 30; triệu hồi trừ đúng giá.
   */
  spirit: Readonly<Record<Side, number>>;
  /**
   * Các loài bá chủ mỗi phe ĐÃ triệu hồi trong ván (mỗi loài tối đa 1 lần/người — GDD §5.2).
   * Phượng chờ tái sinh vẫn tính là đã gọi (không gọi lại được).
   */
  summonedSpecies: Readonly<Record<Side, readonly string[]>>;
  /**
   * Slug các quân THƯỜNG mỗi phe đã mất (bị ăn, hiến tế, tan băng…) theo thứ tự mất —
   * nguồn cho kỹ năng Hồi sinh của Phượng hoàng.
   */
  lostPieces: Readonly<Record<Side, readonly string[]>>;
  /** Các ô ĐẤT đang cháy vì lửa Rồng (v0.3) — xem BurningCell. */
  burning: readonly BurningCell[];
  /**
   * v0.3: số lượt BỎ QUA (pass) LIÊN TIẾP tính tới hiện tại — reset về 0 khi có
   * bất kỳ hành động thật nào; đạt PASS_DRAW_LIMIT thì ván hòa ('pass-draw').
   */
  consecutivePasses: number;
  /** Các vùng nước dâng đang hoạt động (Thương long) — xem FloodState. */
  floods: readonly FloodState[];
  /**
   * Nhánh sông bị đóng băng bởi con Ma mút nào (id quân), null nếu không phải băng
   * của Ma mút. Ma mút rời bàn thì nhánh của nó tan (kèm hệ quả tan băng).
   */
  frozenBy: Readonly<Record<RiverBranch, string | null>>;
  /**
   * Đóng băng quân: id quân → số lượt CỦA CHỦ QUÂN còn bị đứng im.
   * v0.2: không còn nguồn đóng-băng-quân (gầm T-Rex + đóng băng quân của Ma mút
   * đã bỏ; thay bằng AURA băng theo vị trí của Ma mút — xem moves.isAuraFrozen).
   * Field giữ lại (luôn rỗng ở v0.2) để tương thích UI/định dạng state.
   */
  frozenTurns: Readonly<Record<string, number>>;
  /**
   * Id các bá chủ đang bị TRÓI (bước vào bẫy địch — GDD §6.3): không đi/không kỹ năng
   * trong lượt kế tiếp của chủ; được dọn khi chủ đi xong lượt bị trói đó.
   */
  rooted: readonly string[];
  /** @deprecated v0.1 — v0.2 luôn rỗng (bỏ tái sinh); giữ để UI biên dịch. */
  pendingRebirths: readonly PendingRebirth[];
  /**
   * v0.7.0 (chỉ Thần Thoại) — ĐIỂM CHUYỂN thần thoại (PLAN-v070 mục G): true từ
   * khi thần thoại ĐẦU TIÊN của ván rời bàn (bị diệt hoặc hết hạn), không bao
   * giờ tắt lại. Hệ quả: linh khí thụ động ×2 cả hai phe, cổ thần mở khóa,
   * giới hạn thần thoại mỗi phe 1 → 2. Hai chế độ còn lại luôn false.
   */
  escalated: boolean;
  /** `ply` của ván ngay sau hành động đã kích hoạt điểm chuyển; null khi chưa kích hoạt. */
  escalatedPly: number | null;
  /**
   * v0.7.0 (chỉ Thần Thoại) — NGUỒN GỐC từng ô rừng, khóa "c,r" (PLAN-v070
   * mục E): 'natural' = rừng tự nhiên (địa hình của bàn, có từ đầu ván);
   * 'legend' = rừng do thần thoại tạo (đợt Ngưu Lộc — v0.7.0 chưa có nguồn
   * này nhưng state đã ghi nguồn gốc ngay từ đầu để đợt sau không phải vá).
   * Chế độ khác: rỗng.
   */
  forestOrigins: Readonly<Record<string, 'natural' | 'legend'>>;
  /**
   * v0.8.0 — các khu RỪNG TẠO đang tồn tại (Ngưu Lộc), xem LegendForest.
   * Có ở cả Beastmorph lẫn Thần Thoại (rừng tạo không phụ thuộc chế độ);
   * Cổ điển luôn rỗng. State nạp từ snapshot cũ có thể thiếu trường này —
   * mọi nơi đọc đều dùng `?? []`.
   */
  legendForests: readonly LegendForest[];
  /**
   * v0.9.0 — các cặp MIỆNG HANG đang tồn tại (Địa Long), xem BurrowState.
   * Mỗi Địa Long tối đa 1 cặp; một ô chỉ là miệng của tối đa 1 cặp.
   * State nạp từ snapshot cũ có thể thiếu trường này — mọi nơi đọc đều
   * dùng `?? []`.
   */
  burrows: readonly BurrowState[];
  /**
   * v0.10.9 — các quân ĐANG CHỜ tại miệng hang (xem BurrowWaiting).
   * State nạp từ snapshot cũ có thể thiếu trường này — mọi nơi đọc đều
   * dùng `?? []`.
   */
  burrowWaiting: readonly BurrowWaiting[];
  /** v0.10.0: trạng thái RNG mulberry32 (uint32) nằm trong state để online server-authoritative + test tất định. */
  rngState: number;
  /** v0.10.0: sự kiện Hỗn Mang của hành động tốn lượt gần nhất. */
  chaosEvents: readonly ChaosEvent[];
  /** v0.10.5: sự kiện khả năng thần thoại của hành động gần nhất (snapshot cũ có thể thiếu). */
  legendEvents?: readonly LegendEvent[];
  /** v0.12.0: chỉ đỏ Nguyệt Lão đang hoạt động (snapshot cũ có thể thiếu). */
  fateLinks?: readonly FateLink[];
  /** v0.12.0: bệnh Pesta đang hoạt động (snapshot cũ có thể thiếu). */
  plagues?: readonly PlagueState[];
  /** v0.12.0: miễn nhiễm sương/băng do Kỳ Lân giải (snapshot cũ có thể thiếu). */
  dispels?: readonly DispelState[];
  /** v0.12.0: câu đố Nhân Sư đang chờ (null/thiếu = không có). */
  pendingRiddle?: PendingRiddle | null;
  /** v0.12.0: id câu đố đã dùng trong ván — không lặp câu. */
  usedRiddleIds?: readonly string[];
  /** v0.13.0: vị trí hang hiện tại mỗi phe (Thổ Địa dời hang); thiếu = hang gốc bản đồ. */
  dens?: Readonly<Record<Side, Pos>>;
}

export interface MoveAction {
  type: 'move';
  from: Pos;
  to: Pos;
  /**
   * Chỉ T-Rex ĂN CHUỖI (v0.2): danh sách các ô ĐÁP ĂN liên tiếp — phần tử đầu là
   * quân bị ăn đầu tiên (trong tầm trượt ≤2 ô), các phần tử sau mỗi ô kề 1 ô với
   * ô trước và đều là nước ăn. `to` luôn là phần tử cuối của `path`.
   * Nước đi thường / ăn đơn không có trường này.
   */
  path?: Pos[];
  /**
   * Chỉ Thương Long ĂN BỜ (v0.6): ô NƯỚC mà Thương Long thực sự đứng lại sau
   * nước đi — còn `to` là ô BỜ chứa quân bị đớp (Thương Long không lên bờ).
   * Mọi nước đi khác không có trường này: ô đứng cuối luôn là `to`.
   */
  endAt?: Pos;
}

/**
 * Nước biến hình (GDD §4.2): quân thường ở `from` đi 1 nước theo cách đi của
 * hình dạng `form` (khóa trong transform.tiers của rules.json: 'ma-co-vua',
 * 'ma-co-tuong', 'tuong_CONFIRM', 'xe', 'phao') tới `to`, rồi trở lại hình cũ.
 */
export interface TransformAction {
  type: 'transform';
  from: Pos;
  to: Pos;
  form: string;
}

/**
 * Nước triệu hồi bá chủ (GDD §5.2): loài `species` xuất hiện tại ô `at`
 * (tế đàn trống của mình; ngoại lệ Rùa/Thương long xem §6.5). Tốn trọn 1 lượt.
 * Riêng Phượng hoàng (v0.2): kèm tùy chọn `revive` — hồi sinh 1 quân thường đã
 * mất của mình vào ô `revive.at` (ô trống thuộc nửa bàn phe mình, trừ ô sông);
 * quân hồi sinh nhận bảo hộ Phượng gắn với chính con Phượng đó
 * (xem PieceState.guardedById).
 */
export interface SummonAction {
  type: 'summon';
  species: string;
  at: Pos;
  revive?: { species: string; at: Pos };
  /**
   * Chỉ Ngưu Lộc: TÂM của khu rừng 3×3 tạo ngay khi triệu hồi (một lần
   * duy nhất) — chọn ở bất kỳ đâu trên bàn (v0.10.5). Triệu hồi Ngưu Lộc
   * BẮT BUỘC kèm trường này; các loài
   * khác không có.
   */
  forestCenter?: Pos;
  /**
   * Chỉ Djinn (v0.12.0): điều ước chọn lúc triệu hồi — 'hoi-sinh' kèm
   * `wishSpecies` (loài đã mất, vị trí tự động gần hang nhà), 'tai-nguyen'
   * (đầy ⚡ + 🔮), 'trao-vi-tri' kèm `wishTarget` + `wishPassenger` là ô
   * của 2 quân tráo vị trí. Djinn tan biến ngay sau khi ban ước.
   */
  wish?: 'hoi-sinh' | 'tai-nguyen' | 'trao-vi-tri';
  wishSpecies?: string;
  wishTarget?: Pos;
  wishPassenger?: Pos;
  /** Chỉ Thổ Địa (v0.13.0): ô hang mới. */
  denTarget?: Pos;
}

/**
 * Nước hiến tế (GDD §5.1): quân thường của mình đang đứng trên tế đàn của mình
 * tại ô `at` bị loại, nhận linh khí bằng cấp của nó. Tốn trọn 1 lượt.
 */
export interface SacrificeAction {
  type: 'sacrifice';
  at: Pos;
}

/**
 * Nước dùng kỹ năng bá chủ: bá chủ tại ô `at` dùng kỹ năng `skill`. Tốn trọn 1 lượt.
 * Khóa kỹ năng v0.2: 'phun-lua' (Rồng — 2 chế độ CHỌN 1, xem `mode`),
 * 'dang-nuoc' (Thương Long, `target` = tâm đoạn bờ 3 ô + `dir` hướng đoạn), 'keo-moi' (Thương Long kéo mồi, `target` = ô quân địch bị kéo),
 * 'dong-bang-song' (Ma mút, `branch` — diệt mọi quân trên sông của nhánh + đóng băng).
 * v0.8.0: 'dich-chuyen' (Chim Lạc Việt — `passenger` + `target`).
 * v0.9.0: 'hoan-doi' (Hồ Ly — `target` = ô quân đổi chỗ), 'dao-hang'
 * (Địa Long — `target` = ô miệng hang B).
 * v0.10.0: 'hon-mang' (Đế Giang tự phân giải ở lượt của chủ; khóa trung
 * tính để không lộ cơ chế trước khi nó xuất hiện trong ván).
 */
export interface SkillAction {
  type: 'skill';
  at: Pos;
  skill: string;
  target?: Pos;
  branch?: RiverBranch;
  species?: string;
  /**
   * Chỉ 'phun-lua': chế độ phun — 'vung-quanh' = thiêu 8 ô xung quanh Rồng
   * (luật v0.2, kèm ô cháy kéo dài); 'duong-thang' = ĐƯỜNG THẲNG hủy diệt
   * (v0.6.1, đính chính từ bản thập tự của v0.6.0): MỘT dải duy nhất rộng
   * fireBreath.crossWidth ô chạy SUỐT toàn bàn theo hướng `dir` — 'doc' =
   * dải 3 cột × 11 hàng, 'ngang' = dải 3 hàng × 9 cột; Rồng ở TÂM dải (cột/
   * hàng giữa của dải là cột/hàng của Rồng, dải tự cắt ở biên bàn); KHÔNG
   * để lại ô cháy. Mọi lựa chọn dùng CHUNG 1 lần phun duy nhất
   * (fireBreath.uses = 1): dùng lựa chọn nào thì các lựa chọn còn lại bị khóa.
   */
  mode?: 'vung-quanh' | 'duong-thang';
  /** 'phun-lua' duong-thang: hướng dải; 'dang-nuoc': hướng đoạn bờ. */
  dir?: 'doc' | 'ngang';
  /**
   * Chỉ 'dich-chuyen' (Chim Lạc Việt, v0.8.0): ô của quân ĐỒNG MINH được
   * chở; `target` là ô đích dịch chuyển tới. Dùng xong Chim Lạc Việt
   * biến mất ngay.
   */
  passenger?: Pos;
  // v0.9.0: 'hoan-doi' (Hồ Ly Chín Đuôi) dùng `target` = ô của quân bị đổi
  // chỗ (v0.11.0: chỉ quân ĐỒNG MINH).
  // v0.11.3: 'dang-nuoc' (Thương Long) dùng `target` = TÂM đoạn bờ 3 ô
  // kề vùng nước + `dir` = hướng đoạn ('ngang'/'doc'); 'keo-moi' dùng
  // `target` = ô quân địch thường kề vùng nước bị kéo xuống nước.
  /**
   * Chỉ 'dao-hang' (Địa Long, v0.11.0): ô MIỆNG VÀO do người chơi chọn
   * tự do; `target` là ô MIỆNG ĐÍCH. Cả hai miệng là ô đất bất kỳ trừ
   * bẫy/hang chính/sông-nước dâng, khác nhau và KHÔNG trùng ô Địa Long
   * đang đứng. Địa Long không tự chui qua hang của mình.
   */
  entry?: Pos;
  // v0.12.0: 'ra-cau-do' (Nhân Sư, không đích); 'buoc-chi-do' (Nguyệt Lão:
  // target = ô quân nhà, passenger = ô quân địch); 'lao-xuong-song' (quân
  // nhà bị buộc: at = ô quân nhà, target = ô nước kề); 'gieo-benh' (Pesta:
  // target = ô vật chủ địch).
}

/**
 * Đổi 2⚡ → 1🔮 (GDD §5.1): thao tác MIỄN PHÍ, không tốn lượt, làm nhiều lần —
 * applyAction trả state mới nhưng KHÔNG đổi lượt/đếm lượt, và hành động này
 * KHÔNG xuất hiện trong legalActions.
 */
export interface ConvertAction {
  type: 'convert';
}

/**
 * BỎ QUA LƯỢT (v0.3): chỉ hợp lệ khi phe đang tới lượt có 0 hành động hợp lệ
 * (legalActions rỗng). Vẫn chạy đầy đủ xử lý cuối lượt như một hành động thật
 * (trừ tồn tại thần thoại, đếm ngược ô cháy, vùng diệt Thương Long…) và tăng
 * bộ đếm pass liên tiếp; KHÔNG xuất hiện trong legalActions.
 */
export interface PassAction {
  type: 'pass';
}

/**
 * CHUI HANG (v0.10.9): quân đang chờ tại miệng vào `from` chui sang miệng
 * đích `to` của cặp hang Địa Long — tốn trọn lượt của quân đó. Chỉ hợp lệ
 * khi quân đang trong burrowWaiting, không bị đứng im, hai miệng không bị
 * nước dâng phủ và miệng đích không bị chặn cứng (quân nhà / thần thoại /
 * bảo vệ tuyệt đối / quân địch cấp hiệu dụng cao hơn quân chờ). Quân địch
 * chặn cấp bằng/thấp hơn bị ăn luôn khi chui sang.
 */
export interface BurrowAction {
  type: 'burrow';
  from: Pos;
  to: Pos;
}

/**
 * Union hành động của engine. GĐ1 có 'move'; GĐ2 thêm 'transform';
 * GĐ3 thêm 'summon' | 'sacrifice' | 'skill' | 'convert'; v0.3 thêm 'pass';
 * v0.10.9 thêm 'burrow' (chui hang sau một lượt chờ).
 */
/**
 * TRẢ LỜI CÂU ĐỐ Nhân Sư (v0.12.0): hành động ngắt lượt của người bị đố —
 * không tốn lượt của họ. Pha 'answer': `choice` là chỉ số đáp án (0..2),
 * -1 = hết giờ. Đúng: Nhân Sư tan biến. Sai: chuyển pha 'sacrifice',
 * người bị đố gửi tiếp hành động này với `sacrificeAt` = ô quân của mình
 * cho Nhân Sư ăn thịt. Xong xuôi người bị đố đi lượt thường của mình.
 */
export interface RiddleAction {
  type: 'riddle';
  /** @deprecated v0.13.0 nhập tay. */
  choice?: number;
  /** v0.13.0: câu trả lời nhập tay; rỗng/thiếu ở pha answer = hết giờ/bỏ cuộc (sai). */
  answer?: string;
  sacrificeAt?: Pos;
}

export type Action =
  | MoveAction
  | RiddleAction
  | TransformAction
  | SummonAction
  | SacrificeAction
  | SkillAction
  | BurrowAction
  | ConvertAction
  | PassAction;

export function otherSide(side: Side): Side {
  return side === 'm' ? 'o' : 'm';
}

/**
 * CHỈ MỤC DẪN XUẤT của một state (v0.11.0 — tăng tốc sinh nước cho bot tìm
 * sâu): bản đồ ô→quân, id→quân, các tập ô nước dâng/rừng, tập id kiệt
 * sức/trói và vị trí các thần thoại phát hào quang. State là immutable nên
 * chỉ mục cache theo chính object state bằng WeakMap là an toàn: state mới
 * (kể cả bản xem trên draft của apply.ts) luôn là object mới, không bao giờ
 * đọc phải chỉ mục cũ. Không đổi bất kỳ luật nào — chỉ thay quét tuyến
 * tính bằng tra cứu O(1).
 */
export interface StateIndex {
  byPos: Map<string, PieceState>;
  byId: Map<string, PieceState>;
  flooded: Set<string>;
  createdForest: Set<string>;
  exhausted: Set<string>;
  rooted: Set<string>;
  /** Thần thoại phát hào quang theo loài (Rùa/Ma Mút/Ngưu Lộc). */
  auraSources: Record<'rua-co-dai' | 'ma-mut-bang' | 'nguu-loc', PieceState[]>;
}

const stateIndexCache = new WeakMap<GameState, StateIndex>();

export function stateIndex(state: GameState): StateIndex {
  const cached = stateIndexCache.get(state);
  if (cached) return cached;
  const byPos = new Map<string, PieceState>();
  const byId = new Map<string, PieceState>();
  const auraSources: StateIndex['auraSources'] = {
    'rua-co-dai': [],
    'ma-mut-bang': [],
    'nguu-loc': [],
  };
  for (const p of state.pieces) {
    byPos.set(posKey(p.c, p.r), p);
    byId.set(p.id, p);
    if (p.kind === 'legend' && p.slug in auraSources) {
      auraSources[p.slug as keyof typeof auraSources].push(p);
    }
  }
  const flooded = new Set<string>();
  for (const f of state.floods) for (const cell of f.cells) flooded.add(cell);
  const createdForest = new Set<string>();
  for (const f of state.legendForests ?? []) {
    for (const cell of f.cells) createdForest.add(cell);
  }
  const index: StateIndex = {
    byPos,
    byId,
    flooded,
    createdForest,
    exhausted: new Set(state.exhausted),
    rooted: new Set(state.rooted),
    auraSources,
  };
  stateIndexCache.set(state, index);
  return index;
}

export function pieceAt(state: GameState, c: number, r: number): PieceState | undefined {
  return stateIndex(state).byPos.get(posKey(c, r));
}

/**
 * Ô (c, r) có phải ô RỪNG TỰ NHIÊN không (địa hình — PLAN-v070 mục E1).
 * Chỉ Thần Thoại mới có forestOrigins; hai chế độ còn lại luôn false nên
 * luật rừng không bao giờ rò sang Classic/Beastmorph.
 */
export function isNaturalForest(state: GameState, c: number, r: number): boolean {
  // `?.` — state nạp từ snapshot cũ (trước v0.7.0) có thể chưa có trường này.
  return state.forestOrigins?.[posKey(c, r)] === 'natural';
}

/** Ô (c, r) có đang mang lớp RỪNG TẠO (Ngưu Lộc, v0.8.0) không. */
export function isCreatedForest(state: GameState, c: number, r: number): boolean {
  return stateIndex(state).createdForest.has(posKey(c, r));
}

/** Ô (c, r) có là rừng BẤT KỲ loại nào (tự nhiên hoặc rừng tạo) không. */
export function isAnyForest(state: GameState, c: number, r: number): boolean {
  return isNaturalForest(state, c, r) || isCreatedForest(state, c, r);
}


/** v0.13.0 — Ô hang hiện tại của một phe (Thổ Địa có thể đã dời). */
export function denCellOf(state: { mode: GameMode; dens?: Readonly<Record<Side, Pos>> }, side: Side): Pos {
  return state.dens?.[side] ?? denCell(side, state.mode);
}

/** v0.13.0 — Phe chủ hang tại ô (c,r) theo vị trí hang hiện tại, null nếu không phải hang. */
export function denOwnerOf(state: { mode: GameMode; dens?: Readonly<Record<Side, Pos>> }, c: number, r: number): Side | null {
  for (const side of ['m', 'o'] as Side[]) {
    const d = denCellOf(state, side);
    if (d.c === c && d.r === r) return side;
  }
  return null;
}

/**
 * v0.13.0 — Địa hình hiệu lực theo state: ô hang mới là 'hang', ô hang gốc
 * đã bị dời đi trở thành đất thường. Mọi luật đọc địa hình qua hàm này.
 */
export function terrainAtState(state: { mode: GameMode; dens?: Readonly<Record<Side, Pos>> }, c: number, r: number): string {
  if (!state.dens) return terrainAt(c, r, state.mode);
  if (denOwnerOf(state, c, r)) return 'hang';
  const t = terrainAt(c, r, state.mode);
  return t === 'hang' ? 'dat_trong' : t;
}

/** Thế khai cuộc từ startPosition trong rules.json (theo chế độ); Xanh (m) đi trước theo firstPlayer. */
export const DEFAULT_RNG_SEED = 0x6d2b79f5;

/** Một bước mulberry32 thuần: trả số [0,1) + trạng thái uint32 kế tiếp. */
export function chaosRandomStep(seed: number): { value: number; state: number } {
  const state = (seed + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state };
}

export function createInitialState(
  mode: GameMode = 'classic',
  seed: number = DEFAULT_RNG_SEED,
): GameState {
  const pieces: PieceState[] = [];
  const start = startPosition(mode);
  for (const side of ['o', 'm'] as Side[]) {
    // Thần Thoại có quân TRÙNG LOÀI (Chuột ×2…): id phải duy nhất — bản sao
    // thứ n (n ≥ 2) mang hậu tố ":n". Cổ điển/Beastmorph không trùng loài
    // nên id giữ nguyên dạng cũ.
    const seen = new Map<string, number>();
    for (const [key, slug] of Object.entries(start[side])) {
      const [c, r] = key.split(',').map(Number) as [number, number];
      const n = (seen.get(slug) ?? 0) + 1;
      seen.set(slug, n);
      pieces.push({
        id: n === 1 ? `${side}:${slug}` : `${side}:${slug}:${n}`,
        slug,
        side,
        kind: 'normal',
        c,
        r,
      });
    }
  }
  // Rừng tự nhiên của Thần Thoại: suy từ các ô 'R' trong bản đồ của chế độ
  // (PLAN-v070 mục E — state ghi nguồn gốc rừng ngay từ v0.7.0).
  const forestOrigins: Record<string, 'natural' | 'legend'> = {};
  if (mode === 'than-thoai') {
    const profile = boardProfile(mode);
    for (let r = 0; r < profile.rows; r++) {
      for (let c = 0; c < profile.cols; c++) {
        if (profile.map[r]?.[c] === 'R') forestOrigins[posKey(c, r)] = 'natural';
      }
    }
  }
  return {
    mode,
    turn: FIRST_PLAYER,
    pieces,
    frozen: { L: false, R: false },
    turnsPlayed: { m: 0, o: 0 },
    ply: 0,
    winner: null,
    energy: { m: 0, o: 0 },
    exhausted: [],
    energyGainedThisTurn: 0,
    // Linh khí khởi đầu 0; riêng phe đi trước nhận sẵn +1 thụ động của lượt đầu
    // (mọi lượt đều cộng thụ động ở đầu lượt — xem transition trong apply.ts).
    spirit: isFullMode(mode)
      ? { m: 0, o: 0, [FIRST_PLAYER]: SPIRIT_PASSIVE_PER_TURN }
      : { m: 0, o: 0 },
    summonedSpecies: { m: [], o: [] },
    lostPieces: { m: [], o: [] },
    burning: [],
    consecutivePasses: 0,
    floods: [],
    frozenBy: { L: null, R: null },
    frozenTurns: {},
    rooted: [],
    pendingRebirths: [],
    escalated: false,
    escalatedPly: null,
    forestOrigins,
    legendForests: [],
    burrows: [],
    burrowWaiting: [],
    rngState: seed >>> 0,
    chaosEvents: [],
    legendEvents: [],
    fateLinks: [],
    plagues: [],
    dispels: [],
    pendingRiddle: null,
    usedRiddleIds: [],
  };
}
