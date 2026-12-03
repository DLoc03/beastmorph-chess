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

export type WinReason = 'den' | 'no-pieces' | 'no-moves' | 'turn-limit';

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
  /** Chỉ bá chủ: số lượt tồn tại còn lại (trừ cuối mỗi lượt của chủ + khi ăn quân). */
  lifetimeLeft?: number;
  /** Chỉ bá chủ: số quân thường đã ăn (chặn bởi maxCaptures trong rules.json). */
  capturesUsed?: number;
  /** Chỉ bá chủ: số lần đã dùng từng kỹ năng, theo khóa kỹ năng (vd 'phun-lua'). */
  skillsUsed?: Readonly<Record<string, number>>;
  /**
   * Chỉ bá chủ: giá trị `ply` của ván tại thời điểm bá chủ xuất hiện (triệu hồi hoặc
   * tái sinh). Lượt xuất hiện không bị trừ tồn tại (lifetimeStartsNextOwnTurn).
   */
  summonedPly?: number;
}

/** Một ô đang cháy bởi lửa Rồng (GDD §6.5): cấm mọi quân bước vào. */
export interface BurningCell {
  c: number;
  r: number;
  /** Phe sở hữu ngọn lửa (phe của Rồng đã phun). */
  owner: Side;
  /** Số lượt CỦA ĐỐI THỦ còn lại trước khi lửa tắt (đếm ngược cuối mỗi lượt đối thủ). */
  turnsLeft: number;
}

/** Vùng nước dâng của một Thương long (GDD §6.5): các ô đất tạm thành nước. */
export interface FloodState {
  /** Id của Thương long sở hữu vùng nước — nó rời bàn thì nước rút. */
  legendId: string;
  /** Các ô (dạng "c,r") đang là nước dâng. */
  cells: readonly string[];
}

/** Một Phượng hoàng đang chờ tái sinh (GDD §6.5) — vẫn chiếm suất 1 bá chủ của phe. */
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
  /** Các ô đang cháy (lửa Rồng) — xem BurningCell. */
  burning: readonly BurningCell[];
  /** Các vùng nước dâng đang hoạt động (Thương long) — xem FloodState. */
  floods: readonly FloodState[];
  /**
   * Nhánh sông bị đóng băng bởi con Ma mút nào (id quân), null nếu không phải băng
   * của Ma mút. Ma mút rời bàn thì nhánh của nó tan (kèm hệ quả tan băng).
   */
  frozenBy: Readonly<Record<RiverBranch, string | null>>;
  /**
   * Đóng băng quân: id quân thường → số lượt CỦA CHỦ QUÂN còn bị đứng im
   * (gầm T-Rex = 1, đóng băng quân của Ma mút = 2). Giảm ở cuối mỗi lượt của chủ quân.
   */
  frozenTurns: Readonly<Record<string, number>>;
  /**
   * Id các bá chủ đang bị TRÓI (bước vào bẫy địch — GDD §6.3): không đi/không kỹ năng
   * trong lượt kế tiếp của chủ; được dọn khi chủ đi xong lượt bị trói đó.
   */
  rooted: readonly string[];
  /** Các Phượng hoàng đang chờ tái sinh (tối đa 1 mỗi phe). */
  pendingRebirths: readonly PendingRebirth[];
}

export interface MoveAction {
  type: 'move';
  from: Pos;
  to: Pos;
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
 */
export interface SummonAction {
  type: 'summon';
  species: string;
  at: Pos;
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
 * Nước dùng kỹ năng bá chủ (GDD §6.5): bá chủ tại ô `at` dùng kỹ năng `skill`.
 * Khóa kỹ năng: 'phun-lua' (Rồng), 'hoi-sinh' (Phượng, kèm `species` + `target`),
 * 'lao' (T-Rex, `target` = ô T-Rex dừng), 'dop' (Thương long, `target` = ô quân bị đớp),
 * 'dang-nuoc' (Thương long, `branch` + `target` = ô đầu của cặp ô dâng),
 * 'dong-bang-song' (Ma mút, `branch`), 'dong-bang-quan' (Ma mút, `target` = ô quân bị đóng băng).
 * Tốn trọn 1 lượt.
 */
export interface SkillAction {
  type: 'skill';
  at: Pos;
  skill: string;
  target?: Pos;
  branch?: RiverBranch;
  species?: string;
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
 * Union hành động của engine. GĐ1 có 'move'; GĐ2 thêm 'transform';
 * GĐ3 thêm 'summon' | 'sacrifice' | 'skill' | 'convert' — API không đổi.
 */
export type Action =
  | MoveAction
  | TransformAction
  | SummonAction
  | SacrificeAction
  | SkillAction
  | ConvertAction;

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
    floods: [],
    frozenBy: { L: null, R: null },
    frozenTurns: {},
    rooted: [],
    pendingRebirths: [],
  };
}
