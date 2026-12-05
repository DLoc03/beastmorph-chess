// Client mạng cho chế độ CHƠI ONLINE (v0.4) — chạy ở trình duyệt.
// Tạo phòng qua HTTP POST /rooms; vào/ở trong phòng qua WebSocket với token
// ghế lưu ở localStorage (theo mã phòng) để reconnect đúng ghế sau khi rớt
// mạng hoặc tải lại trang. Tự reconnect với backoff tăng dần (1s → tối đa
// 15s). Máy chủ là trọng tài — client này chỉ gửi Action và nhận snapshot.

import type { Action, GameMode } from '../engine';
import type {
  ClientMessage,
  SeatColorName,
  ServerMessage,
  StateMessage,
} from './protocol';

/** URL Worker production — hằng số DUY NHẤT cấu hình máy chủ online. */
export const ONLINE_SERVER_URL = 'https://beastmorph-online.2k3xsleep.workers.dev';

const NAME_KEY = 'beastmorph.playerName';
const SERVER_OVERRIDE_KEY = 'beastmorph.onlineServer';
const seatKey = (code: string): string => `beastmorph.seat.${code.toUpperCase()}`;

/** URL máy chủ hiệu lực (cho phép ghi đè bằng localStorage khi test local). */
export function onlineServerUrl(): string {
  try {
    return localStorage.getItem(SERVER_OVERRIDE_KEY) || ONLINE_SERVER_URL;
  } catch {
    return ONLINE_SERVER_URL;
  }
}

export function loadPlayerName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* môi trường chặn localStorage — bỏ qua */
  }
}

export function loadSeatToken(code: string): string {
  try {
    return localStorage.getItem(seatKey(code)) ?? '';
  } catch {
    return '';
  }
}

export function saveSeatToken(code: string, token: string): void {
  try {
    localStorage.setItem(seatKey(code), token);
  } catch {
    /* môi trường chặn localStorage — bỏ qua */
  }
}

/** Tạo phòng mới ở máy chủ — trả mã phòng + token ghế Xanh cho chủ phòng. */
export async function createRoomOnline(
  mode: GameMode,
): Promise<{ code: string; token: string }> {
  const res = await fetch(`${onlineServerUrl()}/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    code?: string;
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.code || !data.token) {
    throw new Error(data.error ?? `Không tạo được phòng (HTTP ${res.status}).`);
  }
  return { code: data.code, token: data.token };
}

export interface OnlineHandlers {
  /** Nhận được ghế (kể cả sau mỗi lần reconnect thành công). */
  onJoined: (color: SeatColorName, token: string) => void;
  onState: (msg: StateMessage) => void;
  /** Lỗi do máy chủ báo (nước lậu, sai lượt, phòng đầy…) — hiện toast. */
  onError: (message: string) => void;
  /** Trạng thái kết nối vật lý (mở = true, rớt/đang nối lại = false). */
  onConnection: (connected: boolean) => void;
}

export class OnlineClient {
  private ws: WebSocket | null = null;
  private closedByUser = false;
  private attempt = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private token: string;

  constructor(
    readonly code: string,
    token: string,
    private readonly name: string,
    private readonly handlers: OnlineHandlers,
  ) {
    this.token = token;
  }

  connect(): void {
    this.closedByUser = false;
    this.open();
  }

  private open(): void {
    const base = onlineServerUrl().replace(/^http/, 'ws');
    const qs = new URLSearchParams({
      room: this.code,
      token: this.token,
      name: this.name,
    });
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${base}/ws?${qs.toString()}`);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.attempt = 0;
      this.handlers.onConnection(true);
    };
    ws.onmessage = (ev: MessageEvent) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerMessage;
      } catch {
        return;
      }
      if (msg.type === 'joined') {
        this.token = msg.token;
        saveSeatToken(this.code, msg.token);
        this.handlers.onJoined(msg.color, msg.token);
      } else if (msg.type === 'state') {
        this.handlers.onState(msg);
      } else if (msg.type === 'error') {
        this.handlers.onError(msg.message);
      }
    };
    ws.onclose = () => {
      this.handlers.onConnection(false);
      if (!this.closedByUser) this.scheduleReconnect();
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        /* đã đóng */
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.closedByUser || this.timer !== null) return;
    const delay = Math.min(15_000, 1000 * 2 ** this.attempt);
    this.attempt += 1;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.closedByUser) this.open();
    }, delay);
  }

  private send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  sendAction(action: Action): void {
    this.send({ type: 'action', action });
  }

  resign(): void {
    this.send({ type: 'resign' });
  }

  claimTimeout(): void {
    this.send({ type: 'claim_timeout' });
  }

  rematch(): void {
    this.send({ type: 'rematch' });
  }

  /** Đóng hẳn (rời phòng) — không reconnect nữa. */
  close(): void {
    this.closedByUser = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    try {
      this.ws?.close();
    } catch {
      /* đã đóng */
    }
    this.ws = null;
  }
}
