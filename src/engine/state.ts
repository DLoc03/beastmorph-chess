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
}

export interface MoveAction {
  type: 'move';
  from: Pos;
  to: Pos;
}

/**
 * Union hành động của engine. GĐ1 chỉ có 'move';
 * GĐ2 thêm 'transform', GĐ3 thêm 'summon' | 'sacrifice' | 'skill' — API không đổi.
 */
export type Action = MoveAction;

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
  };
}
