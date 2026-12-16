// Worker `beastmorph-online` (v0.4) — máy chủ realtime cho chế độ chơi
// online 2 người của Beastmorph. Kiến trúc server-authoritative:
//   POST /rooms            → tạo phòng, trả { code, token, color: 'green' }
//   GET  /ws?room&token&name → nâng cấp WebSocket, chuyển vào Durable Object
// Mỗi phòng là MỘT Durable Object chạy RoomCore (src/online/room-core.ts) —
// chính engine ở src/engine là trọng tài; lớp này chỉ là adapter mỏng:
// định tuyến + lưu trữ (DO storage) + WebSocket hibernation API.
//
// Deploy production: bundle file này (esbuild) rồi PUT qua Cloudflare API
// bằng scripts/deploy-worker.py (metadata durable_objects + migrations
// new_sqlite_classes — tài khoản free dùng SQLite DO). Chạy local để test:
// `npx wrangler dev` trong thư mục worker/ (xem wrangler.toml).

import { RoomCore } from '../src/online/room-core';
import { colorOfSide, type ClientMessage } from '../src/online/protocol';
import type { Side } from '../src/engine';

interface Env {
  ROOMS: DurableObjectNamespace;
}

/** Bảng mã phòng: bỏ ký tự dễ nhầm (I, L, O, 0, 1). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

function genRoomCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]!).join('');
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Đã có lỗi xảy ra.';
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (url.pathname === '/rooms' && req.method === 'POST') {
      let mode: 'classic' | 'beastmorph' | 'than-thoai' = 'beastmorph';
      try {
        const body = (await req.json()) as { mode?: string };
        if (body?.mode === 'classic') mode = 'classic';
        else if (body?.mode === 'than-thoai') mode = 'than-thoai';
      } catch {
        /* body trống/không phải JSON — dùng mode mặc định */
      }
      // Sinh mã phòng; đụng độ (phòng đã tồn tại) thì thử mã khác.
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = genRoomCode();
        const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
        const res = await stub.fetch('https://room/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode }),
        });
        if (res.status === 409) continue;
        if (!res.ok) return json({ error: 'Không tạo được phòng.' }, 502);
        const data = (await res.json()) as { token: string };
        return json({ code, token: data.token, color: 'green' });
      }
      return json({ error: 'Không tạo được phòng, thử lại sau.' }, 500);
    }
    if (url.pathname === '/ws') {
      const room = (url.searchParams.get('room') ?? '').toUpperCase();
      if (!/^[A-Z2-9]{6}$/.test(room)) {
        return json({ error: 'Mã phòng không hợp lệ.' }, 400);
      }
      const stub = env.ROOMS.get(env.ROOMS.idFromName(room));
      return stub.fetch(req.url, { headers: req.headers, method: req.method });
    }
    if (url.pathname === '/' ) {
      return json({ ok: true, service: 'beastmorph-online' });
    }
    return json({ error: 'Không tìm thấy đường dẫn.' }, 404);
  },
};

/** Durable Object của một phòng — adapter mỏng quanh RoomCore. */
export class Room {
  private core: RoomCore | null = null;
  private loading: Promise<void> | null = null;

  constructor(private readonly ctx: DurableObjectState) {}

  /** Nạp RoomCore từ storage (sau hibernation/eviction instance bị tạo lại). */
  private ensureLoaded(): Promise<void> {
    if (this.core) return Promise.resolve();
    this.loading ??= (async () => {
      const data = await this.ctx.storage.get<ReturnType<RoomCore['serialize']>>('room');
      if (data) this.core = RoomCore.restore(data);
    })();
    return this.loading;
  }

  private async persist(): Promise<void> {
    if (this.core) await this.ctx.storage.put('room', this.core.serialize());
  }

  private broadcast(): void {
    if (!this.core) return;
    // v0.12.0: snapshot RIÊNG theo ghế của từng socket — sương Thần Sương
    // được lọc phía server, không phát chung một payload cho cả hai.
    const payloads = new Map<Side, string>();
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as { side?: Side } | null;
      const side = attachment?.side;
      if (side !== 'm' && side !== 'o') continue;
      let payload = payloads.get(side);
      if (!payload) {
        payload = JSON.stringify(this.core.snapshotFor(side));
        payloads.set(side, payload);
      }
      try {
        ws.send(payload);
      } catch {
        /* socket đã chết — sự kiện close sẽ dọn presence */
      }
    }
  }

  async fetch(req: Request): Promise<Response> {
    await this.ensureLoaded();
    const url = new URL(req.url);

    if (url.pathname === '/create' && req.method === 'POST') {
      if (this.core) return json({ error: 'Phòng đã tồn tại.' }, 409);
      let mode: 'classic' | 'beastmorph' | 'than-thoai' = 'beastmorph';
      try {
        const body = (await req.json()) as { mode?: string };
        if (body?.mode === 'classic') mode = 'classic';
        else if (body?.mode === 'than-thoai') mode = 'than-thoai';
      } catch {
        /* mặc định beastmorph */
      }
      this.core = RoomCore.create(mode);
      await this.persist();
      return json({ token: this.core.hostToken });
    }

    if (req.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      if (!this.core) return json({ error: 'Phòng không tồn tại.' }, 404);
      const code = (url.searchParams.get('room') ?? '').toUpperCase();
      const token = url.searchParams.get('token') ?? '';
      const name = (url.searchParams.get('name') ?? '').slice(0, 24);
      let seat: { side: Side; token: string };
      try {
        seat = this.core.claimSeat(token, name);
      } catch (e) {
        return json({ error: errorMessage(e) }, 403);
      }
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      // Hibernation API: DO ngủ được khi không có tin nhắn, socket vẫn sống.
      this.ctx.acceptWebSocket(server, [seat.side]);
      server.serializeAttachment({ side: seat.side });
      this.core.setConnected(seat.side, true, Date.now());
      await this.persist();
      server.send(
        JSON.stringify({
          type: 'joined',
          color: colorOfSide(seat.side),
          token: seat.token,
          code,
        }),
      );
      this.broadcast();
      return new Response(null, { status: 101, webSocket: client });
    }

    return json({ error: 'Không tìm thấy đường dẫn.' }, 404);
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    await this.ensureLoaded();
    if (!this.core) return;
    const attachment = ws.deserializeAttachment() as { side?: Side } | null;
    const side = attachment?.side;
    if (side !== 'm' && side !== 'o') return;
    let msg: ClientMessage;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)) as ClientMessage;
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Tin nhắn không hợp lệ.' }));
      return;
    }
    try {
      switch (msg.type) {
        case 'action':
          this.core.submitAction(side, msg.action);
          break;
        case 'resign':
          this.core.resign(side);
          break;
        case 'claim_timeout':
          this.core.claimTimeout(side, Date.now());
          break;
        case 'rematch':
          this.core.rematch(side);
          break;
        default:
          throw new Error('Loại tin nhắn không được hỗ trợ.');
      }
    } catch (e) {
      // Lỗi luật/lượt chỉ báo cho NGƯỜI GỬI — trạng thái phòng không đổi.
      ws.send(JSON.stringify({ type: 'error', message: errorMessage(e) }));
      return;
    }
    await this.persist();
    this.broadcast();
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.ensureLoaded();
    if (!this.core) return;
    const attachment = ws.deserializeAttachment() as { side?: Side } | null;
    const side = attachment?.side;
    if (side !== 'm' && side !== 'o') return;
    // Chỉ đánh dấu mất kết nối khi ghế không còn socket nào khác (reconnect
    // chớp nhoáng mở socket mới trước khi socket cũ đóng hẳn). LƯU Ý: khi
    // webSocketClose chạy, socket ĐANG đóng vẫn còn nằm trong getWebSockets
    // (readyState CLOSING) — phải loại chính nó (và mọi socket không còn
    // OPEN) khỏi phép đếm, nếu không presence không bao giờ tắt.
    const remaining = this.ctx
      .getWebSockets(side)
      .filter((s) => s !== ws && s.readyState === 1);
    if (remaining.length === 0) {
      this.core.setConnected(side, false, Date.now());
      await this.persist();
      this.broadcast();
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}
