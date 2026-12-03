// Kiểu trạng thái ván cờ + hàm tạo thế khai cuộc (GDD §10).
// State là dữ liệu thuần, immutable, serialize JSON được — applyAction luôn trả state MỚI.

import { FIRST_PLAYER, startPosition, type RiverBranch, type Side } from './rules';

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
  /** GĐ1 chỉ có quân thường; bá chủ ('legend') sẽ thêm ở GĐ3. */
  kind: 'normal';
  c: number;
  r: number;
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
 * Union hành động của engine. GĐ1 có 'move'; GĐ2 thêm 'transform';
 * GĐ3 thêm 'summon' | 'sacrifice' | 'skill' — API không đổi.
 */
export type Action = MoveAction | TransformAction;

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
  };
}
