// RoomCore — logic PHÒNG CHƠI ONLINE thuần TypeScript (v0.4).
// Không phụ thuộc API Durable Object / WebSocket: lớp DO trong worker/ chỉ là
// adapter mỏng (lưu trữ + truyền tin), còn mọi luật phòng ở đây để unit-test
// bằng Vitest. Luật ván cờ dùng CHÍNH engine ở src/engine (import dùng chung,
// không fork): server là trọng tài — client gửi Action, RoomCore kiểm tra
// đúng ghế/đúng lượt + hành động phải thuộc legalActions(state) (hoặc thuộc
// nhóm hành động đặc biệt không nằm trong legalActions mà UI offline vẫn
// dispatch: 'convert' — thao tác miễn phí đổi ⚡→🔮 — và 'pass' — engine tự
// kiểm chỉ pass được khi bí nước), rồi applyAction và TỰ xâu chuỗi pass khi
// phe tới lượt bí nước, mirror đúng advanceGame() của UI offline.

import {
  applyAction,
  createInitialState,
  filterStateForViewer,
  fogOwnerAgainst,
  legalActions,
  otherSide,
  type Action,
  type GameMode,
  type GameState,
  type Side,
} from '../engine';
import type { RoomResult, StateMessage } from './protocol';

/** Đối thủ mất kết nối quá thời gian này (ms) thì người còn lại được nhận thắng. */
export const DISCONNECT_TIMEOUT_MS = 60_000;

export interface SeatData {
  /** Token bí mật của ghế; null = chưa có chủ. */
  token: string | null;
  name: string;
  connected: boolean;
  /** Epoch ms lúc ghế mất kết nối gần nhất; null khi đang kết nối. */
  disconnectedAt: number | null;
}

/** Toàn bộ dữ liệu phòng — JSON thuần, serialize/restore nguyên vẹn cho DO storage. */
export interface RoomData {
  mode: GameMode;
  state: GameState;
  seats: Record<Side, SeatData>;
  result: RoomResult | null;
  rematchOffer: Record<Side, boolean>;
  lastAction: Action | null;
  lastMover: Side | null;
  lastPasses: Side[];
  seq: number;
  actionSeq: number;
  /** seq của lần rematch reset gần nhất (snapshot mang reset=true khi seq === lastResetSeq). */
  lastResetSeq: number;
}

export type TokenGen = () => string;

/** Token mặc định: 16 byte ngẫu nhiên dạng hex (WebCrypto — có ở Worker, Node 24 và trình duyệt). */
export const defaultTokenGen: TokenGen = () => {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
};

const emptySeat = (): SeatData => ({
  token: null,
  name: '',
  connected: false,
  disconnectedAt: null,
});

/** Chuẩn hoá để so khớp hành động: bỏ field undefined, sắp xếp khóa — so bằng JSON. */
function normalizeAction(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeAction);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) out[key] = normalizeAction(v);
    }
    return out;
  }
  return value;
}

/** Hai hành động có bằng nhau về mặt luật không (mọi field, kể cả path/revive/dir). */
export function actionEquals(a: Action, b: Action): boolean {
  return JSON.stringify(normalizeAction(a)) === JSON.stringify(normalizeAction(b));
}

export class RoomCore {
  private data: RoomData;
  private readonly genToken: TokenGen;

  private constructor(data: RoomData, genToken: TokenGen) {
    this.data = data;
    this.genToken = genToken;
  }

  /** Tạo phòng mới: ghế Xanh có chủ ngay (token trả về cho chủ phòng), ghế Đỏ chờ khách. */
  static create(mode: GameMode, genToken: TokenGen = defaultTokenGen): RoomCore {
    const seats: Record<Side, SeatData> = { m: emptySeat(), o: emptySeat() };
    seats.m.token = genToken();
    return new RoomCore(
      {
        mode,
        state: createInitialState(mode, Math.floor(Math.random() * 4294967296)),
        seats,
        result: null,
        rematchOffer: { m: false, o: false },
        lastAction: null,
        lastMover: null,
        lastPasses: [],
        seq: 0,
        actionSeq: 0,
        lastResetSeq: 0,
      },
      genToken,
    );
  }

  /** Khôi phục phòng từ dữ liệu đã lưu (DO storage). */
  static restore(data: RoomData, genToken: TokenGen = defaultTokenGen): RoomCore {
    return new RoomCore(data, genToken);
  }

  /** Dữ liệu thuần để lưu trữ (JSON-safe). */
  serialize(): RoomData {
    return JSON.parse(JSON.stringify(this.data)) as RoomData;
  }

  get mode(): GameMode {
    return this.data.mode;
  }

  get state(): GameState {
    return this.data.state;
  }

  get result(): RoomResult | null {
    return this.data.result;
  }

  /** Token của ghế Xanh (chủ phòng) — Worker trả cho client ở POST /rooms. */
  get hostToken(): string {
    const t = this.data.seats.m.token;
    if (!t) throw new Error('Phòng chưa có token chủ phòng.');
    return t;
  }

  /**
   * Nhận ghế cho một kết nối mới:
   * - token khớp ghế nào → reconnect đúng ghế đó (cập nhật tên nếu có);
   * - token rỗng → nhận ghế Đỏ còn trống (khách mới); ghế Đỏ đã có chủ mà
   *   ghế Xanh lại trống (không xảy ra qua POST /rooms) thì nhận ghế Xanh;
   * - token lạ / cả hai ghế đã có chủ → ném Error.
   */
  claimSeat(token: string, name: string): { side: Side; token: string } {
    const d = this.data;
    const t = (token ?? '').trim();
    if (t) {
      for (const side of ['m', 'o'] as Side[]) {
        if (d.seats[side].token === t) {
          if (name) d.seats[side].name = name;
          return { side, token: t };
        }
      }
      throw new Error('Mã phiên không hợp lệ cho phòng này.');
    }
    for (const side of ['o', 'm'] as Side[]) {
      if (d.seats[side].token === null) {
        const tk = this.genToken();
        d.seats[side].token = tk;
        d.seats[side].name = name;
        return { side, token: tk };
      }
    }
    throw new Error('Phòng đã đầy — cả hai ghế đã có người.');
  }

  /** Cập nhật hiện diện khi một kết nối mở/đóng. */
  setConnected(side: Side, connected: boolean, now: number): void {
    const seat = this.data.seats[side];
    seat.connected = connected;
    seat.disconnectedAt = connected ? null : now;
  }

  /**
   * Áp dụng một hành động từ ghế `side`. Ném Error (kèm lý do tiếng Việt để
   * client hiện toast) khi: ván đã kết thúc, sai lượt, hoặc hành động không
   * thuộc legalActions và không phải hành động đặc biệt hợp lệ.
   * Sau khi áp dụng, TỰ xâu chuỗi pass nếu phe tới lượt bí nước (mirror UI).
   */
  submitAction(side: Side, action: Action): void {
    const d = this.data;
    if (d.result) throw new Error('Ván đã kết thúc.');
    if (d.state.winner) throw new Error('Ván đã kết thúc.');
    if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
      throw new Error('Hành động không hợp lệ.');
    }
    if (action.type === 'convert') {
      // 'convert' không nằm trong legalActions (thao tác miễn phí, không đổi
      // lượt) — engine tự kiểm tra đủ ⚡/chưa đầy 🔮; ghế gửi phải là phe
      // đang tới lượt vì applyConvert luôn trừ tài nguyên của phe tới lượt.
      if (side !== d.state.turn) throw new Error('Chưa tới lượt của bạn.');
      d.state = applyAction(d.state, action);
      this.recordAction(action, side, []);
      return;
    }
    if (action.type === 'pass') {
      // 'pass' cũng không nằm trong legalActions — engine tự kiểm chỉ pass
      // được khi không còn nước hợp lệ nào; vẫn qua commit để xâu chuỗi.
      if (side !== d.state.turn) throw new Error('Chưa tới lượt của bạn.');
      this.commit(action, side, applyAction(d.state, action));
      return;
    }
    if (side !== d.state.turn) throw new Error('Chưa tới lượt của bạn.');
    // v0.13.0: trả lời câu đố nhập tay — text tự do không nằm trong legalActions.
    if (action.type === 'riddle' && d.state.pendingRiddle?.phase === 'answer') {
      this.commit(action, side, applyAction(d.state, action));
      return;
    }
    const legal = legalActions(d.state);
    if (!legal.some((a) => actionEquals(a, action))) {
      throw new Error('Nước đi không hợp lệ.');
    }
    this.commit(action, side, applyAction(d.state, action));
  }

  /** Đầu hàng: phòng ghi result riêng (winner = đối thủ), không đụng state engine. */
  resign(side: Side): void {
    const d = this.data;
    if (d.result || d.state.winner) throw new Error('Ván đã kết thúc.');
    d.result = { winner: otherSide(side), reason: 'resign' };
    d.seq += 1;
  }

  /**
   * Nhận thắng vì đối thủ mất kết nối quá DISCONNECT_TIMEOUT_MS: chỉ hợp lệ
   * khi ghế đối thủ đang mất kết nối và đã quá hạn tính từ mốc disconnect
   * máy chủ đã lưu.
   */
  claimTimeout(side: Side, now: number): void {
    const d = this.data;
    if (d.result || d.state.winner) throw new Error('Ván đã kết thúc.');
    const foe = otherSide(side);
    const seat = d.seats[foe];
    if (seat.connected || seat.disconnectedAt === null) {
      throw new Error('Đối thủ vẫn đang kết nối.');
    }
    if (now - seat.disconnectedAt <= DISCONNECT_TIMEOUT_MS) {
      throw new Error('Đối thủ chưa mất kết nối đủ 60 giây.');
    }
    d.result = { winner: side, reason: 'timeout' };
    d.seq += 1;
  }

  /**
   * Đánh lại: một bên gửi = lời mời; cả hai cùng mời → reset ván mới bằng
   * createInitialState cùng mode, GIỮ NGUYÊN MÀU, xoá result. Trả true nếu
   * ván vừa được reset.
   */
  rematch(side: Side): boolean {
    const d = this.data;
    if (!d.result && !d.state.winner) throw new Error('Ván chưa kết thúc.');
    d.rematchOffer[side] = true;
    if (d.rematchOffer.m && d.rematchOffer.o) {
      d.state = createInitialState(d.mode, Math.floor(Math.random() * 4294967296));
      d.result = null;
      d.rematchOffer = { m: false, o: false };
      d.lastAction = null;
      d.lastMover = null;
      d.lastPasses = [];
      d.seq += 1;
      d.actionSeq = d.seq;
      d.lastResetSeq = d.seq;
      return true;
    }
    d.seq += 1;
    return false;
  }

  /**
   * Snapshot RIÊNG cho ghế `side` (v0.12.0): server lọc sương Thần Sương
   * phía máy chủ — quân/nước đi/sự kiện của chủ sương không bao giờ
   * xuống client đối thủ; đáp án câu đố Nhân Sư cũng bị che. lastAction
   * của chủ sương bị bỏ (null) với người bị sương.
   */
  snapshotFor(side: Side): StateMessage {
    const d = this.data;
    const fogOwner = fogOwnerAgainst(d.state, side);
    return {
      type: 'state',
      seq: d.seq,
      actionSeq: d.actionSeq,
      state: filterStateForViewer(d.state, side),
      lastAction: fogOwner && d.lastMover === fogOwner ? null : d.lastAction,
      lastMover: d.lastMover,
      passes: [...d.lastPasses],
      presence: { m: d.seats.m.connected, o: d.seats.o.connected },
      disconnectedSince: {
        m: d.seats.m.disconnectedAt,
        o: d.seats.o.disconnectedAt,
      },
      names: { m: d.seats.m.name, o: d.seats.o.name },
      result: d.result,
      rematchOffer: { ...d.rematchOffer },
      reset: d.seq > 0 && d.seq === d.lastResetSeq,
    };
  }

  /** Chốt một hành động tốn lượt: xâu chuỗi pass cho tới khi có phe đi được hoặc ván kết thúc. */
  private commit(action: Action, side: Side, next0: GameState): void {
    let next = next0;
    const passes: Side[] = [];
    // v0.10.2: giữ sự kiện Đế Giang của hành động chính khi server tự xâu
    // chuỗi pass — nếu không, state cuối chỉ còn sự kiện của pass và cả hai
    // client đều mất thông báo phân giải/nuốt chửng vừa xảy ra.
    const chaosEvents = [...(next.chaosEvents ?? [])];
    const legendEvents = [...(next.legendEvents ?? [])];
    while (!next.winner && legalActions(next).length === 0) {
      passes.push(next.turn);
      next = applyAction(next, { type: 'pass' });
      chaosEvents.push(...(next.chaosEvents ?? []));
      legendEvents.push(...(next.legendEvents ?? []));
    }
    this.data.state = { ...next, chaosEvents, legendEvents };
    this.recordAction(action, side, passes);
  }

  private recordAction(action: Action, side: Side, passes: Side[]): void {
    const d = this.data;
    d.lastAction = action;
    d.lastMover = side;
    d.lastPasses = passes;
    d.seq += 1;
    d.actionSeq = d.seq;
  }
}
