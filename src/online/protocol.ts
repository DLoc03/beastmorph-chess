// Giao thức mạng cho chế độ CHƠI ONLINE 2 NGƯỜI (v0.4) — dùng chung cho
// client (src/online/client.ts), Worker (worker/worker.ts) và RoomCore.
// Server-authoritative: client chỉ gửi Action; máy chủ (Durable Object, một
// đối tượng cho mỗi phòng) chạy chính engine ở src/engine để kiểm tra + áp
// dụng, rồi phát snapshot đầy đủ cho cả hai người chơi.

import type { Action, GameState, Side } from '../engine';

/** Tên màu ở rìa API: 'green' = Xanh (engine 'm', đi trước), 'red' = Đỏ ('o'). */
export type SeatColorName = 'green' | 'red';

export const sideOfColor = (c: SeatColorName): Side => (c === 'green' ? 'm' : 'o');
export const colorOfSide = (s: Side): SeatColorName => (s === 'm' ? 'green' : 'red');

/**
 * Kết quả ván do PHÒNG ghi (đầu hàng / mất kết nối quá lâu) — đặt CẠNH
 * GameState chứ không giả mạo state engine: state.winner vẫn null trong
 * các trường hợp này.
 */
export interface RoomResult {
  winner: Side;
  reason: 'resign' | 'timeout';
}

/** Snapshot đầy đủ máy chủ phát cho cả hai sau mọi thay đổi. */
export interface StateMessage {
  type: 'state';
  /** Số thứ tự snapshot — tăng mỗi lần dữ liệu phòng thay đổi. */
  seq: number;
  /** Giá trị `seq` tại thời điểm `lastAction` được áp dụng (để client chỉ trình diễn mỗi hành động một lần). */
  actionSeq: number;
  state: GameState;
  /** Hành động vừa được áp dụng gần nhất (kèm bên đi ở `lastMover`) — null ngay sau rematch. */
  lastAction: Action | null;
  lastMover: Side | null;
  /** Các phe bị máy chủ TỰ pass (bí nước) ngay sau `lastAction`, theo thứ tự. */
  passes: Side[];
  /** Ghế nào đang có kết nối WebSocket. */
  presence: Record<Side, boolean>;
  /** Mốc thời gian (epoch ms) ghế bắt đầu mất kết nối; null khi đang kết nối. */
  disconnectedSince: Record<Side, number | null>;
  /** Tên hiển thị của hai ghế. */
  names: Record<Side, string>;
  result: RoomResult | null;
  /** Lời mời đánh lại của từng ghế (cả hai cùng true → ván mới bắt đầu). */
  rematchOffer: Record<Side, boolean>;
  /** true ở snapshot đầu tiên sau khi rematch reset ván. */
  reset: boolean;
}

/** Gửi riêng cho một kết nối ngay khi nó nhận được ghế. */
export interface JoinedMessage {
  type: 'joined';
  color: SeatColorName;
  /** Token bí mật của ghế — client lưu localStorage để reconnect đúng ghế. */
  token: string;
  code: string;
}

export interface ErrorMessage {
  type: 'error';
  message: string;
}

export type ServerMessage = StateMessage | JoinedMessage | ErrorMessage;

/** Mọi tin client → server qua WebSocket. */
export type ClientMessage =
  | { type: 'action'; action: Action }
  | { type: 'resign' }
  | { type: 'claim_timeout' }
  | { type: 'rematch' };
