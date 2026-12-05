// E2E LIVE: claim_timeout thật trên Worker production (v0.4).
// Khác với unit test RoomCore (đã khóa 3 biên 60s), kịch bản này chờ THẬT
// đối thủ mất kết nối >60s rồi mới nhận thắng — mục duy nhất của v0.4 chưa
// được chạy live trước khi phát hành.
// Chạy: npx vite-node scripts/e2e-claim-timeout-live.ts -- https://beastmorph-online.2k3xsleep.workers.dev
// Kịch bản: tạo phòng → 2 ghế vào → nhận thắng khi đối thủ còn kết nối (phải
// bị từ chối) → chủ ngắt kết nối → nhận thắng khi chưa đủ 60s (phải bị từ
// chối) → chờ đủ 65s → nhận thắng thành công (result winner=Đỏ, reason
// timeout, state.winner vẫn null). Thoát mã 1 nếu có bước nào sai.

import type { StateMessage } from '../src/online/protocol';

const base = (process.argv[2] ?? 'https://beastmorph-online.2k3xsleep.workers.dev').replace(/\/$/, '');
const wsBase = base.replace(/^http/, 'ws');

let failures = 0;
function check(label: string, ok: boolean, detail = ''): void {
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

class TestClient {
  ws!: WebSocket;
  joined: { color: string; token: string } | null = null;
  states: StateMessage[] = [];
  errors: string[] = [];
  private waiters: { pred: (c: TestClient) => boolean; resolve: () => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }[] = [];

  static async connect(room: string, token: string, name: string): Promise<TestClient> {
    const c = new TestClient();
    const qs = new URLSearchParams({ room, token, name });
    c.ws = new WebSocket(`${wsBase}/ws?${qs.toString()}`);
    c.ws.onmessage = (ev: MessageEvent) => {
      const msg = JSON.parse(String(ev.data)) as
        | StateMessage
        | { type: 'joined'; color: string; token: string }
        | { type: 'error'; message: string };
      if (msg.type === 'joined') c.joined = { color: msg.color, token: msg.token };
      else if (msg.type === 'state') c.states.push(msg);
      else if (msg.type === 'error') c.errors.push(msg.message);
      c.pump();
    };
    await c.waitFor((x) => x.joined !== null, 'nhận ghế (joined)');
    return c;
  }

  private pump(): void {
    this.waiters = this.waiters.filter((w) => {
      if (w.pred(this)) {
        clearTimeout(w.timer);
        w.resolve();
        return false;
      }
      return true;
    });
  }

  waitFor(pred: (c: TestClient) => boolean, label: string, ms = 10_000): Promise<void> {
    if (pred(this)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout chờ: ${label}`)), ms);
      this.waiters.push({ pred, resolve, reject, timer });
    });
  }

  get lastState(): StateMessage {
    const s = this.states[this.states.length - 1];
    if (!s) throw new Error('Chưa có snapshot nào.');
    return s;
  }

  send(obj: unknown): void {
    this.ws.send(JSON.stringify(obj));
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      /* đã đóng */
    }
  }
}

async function main(): Promise<void> {
  console.log(`E2E claim_timeout LIVE → ${base}`);

  // 1) Tạo phòng + 2 ghế vào
  const res = await fetch(`${base}/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'beastmorph' }),
  });
  const created = (await res.json()) as { code?: string; token?: string };
  check('POST /rooms tạo phòng', res.ok && !!created.code && !!created.token, `code=${created.code}`);
  if (!created.code || !created.token) throw new Error('Không tạo được phòng.');
  const host = await TestClient.connect(created.code, created.token, 'Chủ Nhà');
  const guest = await TestClient.connect(created.code, '', 'Khách');
  await host.waitFor((c) => c.lastState.presence.o === true, 'đủ 2 ghế');
  check('Đủ 2 ghế, cả hai đang kết nối', host.lastState.presence.m && host.lastState.presence.o);

  // 2) Âm tính 1: nhận thắng khi đối thủ CÒN kết nối → không được ghi result
  const errorsBefore = guest.errors.length;
  guest.send({ type: 'claim_timeout' });
  await sleep(1500);
  check(
    'Nhận thắng khi đối thủ còn kết nối: bị từ chối, chưa có result',
    guest.lastState.result === null && guest.errors.length > errorsBefore,
    guest.errors[guest.errors.length - 1] ?? '(không có lỗi trả về)',
  );

  // 3) Chủ ngắt kết nối; khách thấy presence mất + mốc disconnect
  host.close();
  await guest.waitFor(
    (c) => c.lastState.presence.m === false && c.lastState.disconnectedSince.m !== null,
    'khách thấy chủ mất kết nối',
  );
  const disconnectedAt = guest.lastState.disconnectedSince.m!;
  check('Snapshot ghi mốc chủ mất kết nối', disconnectedAt > 0, `disconnectedSince.m=${disconnectedAt}`);

  // 4) Âm tính 2: nhận thắng khi chưa đủ 60s → không được ghi result
  await sleep(5000);
  const errorsBefore2 = guest.errors.length;
  guest.send({ type: 'claim_timeout' });
  await sleep(1500);
  check(
    'Nhận thắng khi chưa đủ 60s: bị từ chối, chưa có result',
    guest.lastState.result === null && guest.errors.length > errorsBefore2,
    guest.errors[guest.errors.length - 1] ?? '(không có lỗi trả về)',
  );

  // 5) Chờ đủ 65s kể từ lúc chủ ngắt kết nối, rồi nhận thắng
  const elapsed = Date.now() - disconnectedAt;
  const remaining = 65_000 - elapsed;
  console.log(`Đã mất kết nối ${Math.round(elapsed / 1000)}s — chờ thêm ${Math.max(0, Math.round(remaining / 1000))}s…`);
  if (remaining > 0) await sleep(remaining);
  guest.send({ type: 'claim_timeout' });
  await guest.waitFor((c) => c.lastState.result !== null, 'result sau claim_timeout đủ 60s', 15_000);
  check(
    'Nhận thắng sau >60s: result winner=o reason=timeout, state.winner vẫn null',
    guest.lastState.result?.winner === 'o' &&
      guest.lastState.result?.reason === 'timeout' &&
      guest.lastState.state.winner === null,
    `result=${JSON.stringify(guest.lastState.result)}`,
  );

  guest.close();
  console.log(failures === 0 ? 'E2E claim_timeout LIVE PASS' : `E2E FAIL: ${failures} mục`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e: unknown) => {
  console.error('E2E lỗi:', e instanceof Error ? e.message : e);
  process.exit(1);
});
