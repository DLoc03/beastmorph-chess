// Kiểu trạng thái ván cờ + hàm tạo thế khai cuộc (GDD §10).
// State là dữ liệu thuần, immutable, serialize JSON được — applyAction luôn trả state MỚI.

import {
  FIRST_PLAYER,
  SPIRIT_PASSIVE_PER_TURN,
  startPosition,
  type RiverBranch,
  type Side,
} from './rules';

export type { RiverBranch, Side };

export interface Pos {
  c: number;
  r: number;
}

export const posKey = (c: number, r: number): string => `${c},${r}`;

/** Chế độ luật: 'classic' = chỉ Cờ Thú gốc (GĐ1); 'beastmorph' = đầy đủ (GĐ2+). */
export type GameMode = 'classic' | 'beastmorph';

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
 * 'dang-nuoc' (Thương long, `branch` = nhánh của chính nó — dâng nước quanh nhánh),
 * 'dong-bang-song' (Ma mút, `branch` — diệt mọi quân trên sông của nhánh + đóng băng).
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
  /** Chỉ 'phun-lua' + mode 'duong-thang': hướng của dải thẳng. */
  dir?: 'doc' | 'ngang';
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
 * (trừ tồn tại thần thú, đếm ngược ô cháy, vùng diệt Thương Long…) và tăng
 * bộ đếm pass liên tiếp; KHÔNG xuất hiện trong legalActions.
 */
export interface PassAction {
  type: 'pass';
}

/**
 * Union hành động của engine. GĐ1 có 'move'; GĐ2 thêm 'transform';
 * GĐ3 thêm 'summon' | 'sacrifice' | 'skill' | 'convert'; v0.3 thêm 'pass'.
 */
export type Action =
  | MoveAction
  | TransformAction
  | SummonAction
  | SacrificeAction
  | SkillAction
  | ConvertAction
  | PassAction;

export function otherSide(side: Side): Side {
  return side === 'm' ? 'o' : 'm';
}

export function pieceAt(state: GameState, c: number, r: number): PieceState | undefined {
  return state.pieces.find((p) => p.c === c && p.r === r);
}

/** Thế khai cuộc từ startPosition_CONFIRM trong rules.json; Xanh (m) đi trước theo firstPlayer. */
export function createInitialState(mode: GameMode = 'classic'): GameState {
  const pieces: PieceState[] = [];
  const start = startPosition();
  for (const side of ['o', 'm'] as Side[]) {
    for (const [key, slug] of Object.entries(start[side])) {
      const [c, r] = key.split(',').map(Number) as [number, number];
      pieces.push({ id: `${side}:${slug}`, slug, side, kind: 'normal', c, r });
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
    spirit:
      mode === 'beastmorph'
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
  };
}
