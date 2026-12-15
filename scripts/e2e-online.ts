// E2E chế độ CHƠI ONLINE (v0.4) — 2 client WebSocket độc lập nói chuyện với
// Worker thật (wrangler dev local hoặc production), dùng CHÍNH engine để tính
// nước hợp lệ từ snapshot máy chủ trả về.
// Chạy: npx vite-node scripts/e2e-online.ts -- [baseUrl]
//   baseUrl mặc định http://localhost:8787 (wrangler dev).
// Kịch bản: tạo phòng → vào phòng → đi 1 nước hợp lệ → thử nước lậu + sai
// lượt (phải bị từ chối) → khách đi tiếp → khách đầu hàng → rematch 2 bên →
// kiểm ván mới chơi được. Thoát mã 1 nếu có bước nào sai.

import { legalActions, type Action, type GameState } from '../src/engine';
import type { StateMessage } from '../src/online/protocol';

const base = (process.argv[2] ?? 'http://localhost:8787').replace(/\/$/, '');
const wsBase = base.replace(/^http/, 'ws');

let failures = 0;
function check(label: string, ok: boolean, detail = ''): void {
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

interface JoinedInfo {
  color: string;
  token: string;
}

class TestClient {
  ws!: WebSocket;
  joined: JoinedInfo | null = null;
  states: StateMessage[] = [];
  errors: string[] = [];
  private waiters: {
    pred: (c: TestClient) => boolean;
    resolve: () => void;
    reject: (e: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }[] = [];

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
      const timer = setTimeout(
        () => reject(new Error(`Timeout chờ: ${label}`)),
        ms,
      );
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

  sendAction(action: Action): void {
    this.send({ type: 'action', action });
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      /* đã đóng */
    }
  }
}

function firstLegalMove(state: GameState): Action {
  const a = legalActions(state).find((x) => x.type === 'move') ?? legalActions(state)[0];
  if (!a) throw new Error('Không có hành động hợp lệ nào trong snapshot.');
  return a;
}

async function main(): Promise<void> {
  console.log(`E2E online → ${base}`);

  // 1) Tạo phòng
  const res = await fetch(`${base}/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'beastmorph' }),
  });
  const created = (await res.json()) as { code?: string; token?: string; color?: string };
  check('POST /rooms tạo phòng', res.ok && !!created.code && !!created.token, `code=${created.code}`);
  if (!created.code || !created.token) throw new Error('Không tạo được phòng.');
  check('Chủ phòng cầm Xanh (green)', created.color === 'green');

  // 2) Chủ phòng kết nối WS
  const host = await TestClient.connect(created.code, created.token, 'Chủ Nhà');
  check('Chủ phòng nhận ghế green', host.joined?.color === 'green');
  await host.waitFor((c) => c.states.length > 0, 'snapshot đầu của chủ phòng');
  check(
    'Snapshot đầu: ván mới, Xanh đi trước, khách chưa vào',
    host.lastState.state.ply === 0 &&
      host.lastState.state.turn === 'm' &&
      host.lastState.presence.m === true &&
      host.lastState.presence.o === false,
  );

  // 3) Khách vào phòng (không token → ghế Đỏ + token mới)
  const guest = await TestClient.connect(created.code, '', 'Khách');
  check('Khách nhận ghế red + token riêng', guest.joined?.color === 'red' && !!guest.joined?.token);
  await host.waitFor((c) => c.lastState.presence.o === true, 'chủ phòng thấy khách vào');
  check('Chủ phòng thấy presence đủ 2 ghế', host.lastState.presence.m && host.lastState.presence.o);
  check('Tên hiển thị 2 bên có trong snapshot', host.lastState.names.m === 'Chủ Nhà' && host.lastState.names.o === 'Khách');

  // 4) Chủ đi 1 nước hợp lệ → cả hai nhận snapshot ply=1
  const hostStatesBefore = host.states.length;
  const guestStatesBefore = guest.states.length;
  host.sendAction(firstLegalMove(host.lastState.state));
  await host.waitFor((c) => c.lastState.state.ply === 1, 'chủ nhận snapshot sau nước đi');
  await guest.waitFor((c) => c.lastState.state.ply === 1, 'khách nhận snapshot sau nước đi');
  check(
    'Nước hợp lệ được áp dụng + broadcast cho cả hai',
    host.states.length > hostStatesBefore && guest.states.length > guestStatesBefore,
  );
  check(
    'Snapshot ghi lastAction/lastMover đúng',
    host.lastState.lastAction?.type === 'move' && host.lastState.lastMover === 'm',
  );

  // 5) Nước lậu: chủ đi tiếp khi đang lượt khách → bị từ chối, state không đổi
  const hostErrorsBefore = host.errors.length;
  host.sendAction(firstLegalMove(host.lastState.state));
  await host.waitFor((c) => c.errors.length > hostErrorsBefore, 'chủ nhận lỗi sai lượt');
  check('Sai lượt bị từ chối kèm lý do', /lượt/i.test(host.errors[host.errors.length - 1] ?? ''));
  check('State không đổi sau nước sai lượt', host.lastState.state.ply === 1);

  // 6) Nước lậu: khách gửi nước đi bịa → bị từ chối
  const guestErrorsBefore = guest.errors.length;
  guest.sendAction({ type: 'move', from: { c: 0, r: 0 }, to: { c: 8, r: 10 } });
  await guest.waitFor((c) => c.errors.length > guestErrorsBefore, 'khách nhận lỗi nước lậu');
  check('Nước bịa bị từ chối', guest.lastState.state.ply === 1);

  // 7) Khách đi nước hợp lệ → ply=2
  guest.sendAction(firstLegalMove(guest.lastState.state));
  await guest.waitFor((c) => c.lastState.state.ply === 2, 'snapshot ply=2');
  check('Khách đi hợp lệ → ply=2, lượt về Xanh', guest.lastState.state.turn === 'm');

  // 8) Khách đầu hàng → result winner=Xanh, reason=resign, state engine không winner
  guest.send({ type: 'resign' });
  await host.waitFor((c) => c.lastState.result !== null, 'kết quả đầu hàng');
  check(
    'Resign: result winner=m reason=resign, state.winner vẫn null',
    host.lastState.result?.winner === 'm' &&
      host.lastState.result?.reason === 'resign' &&
      host.lastState.state.winner === null,
  );

  // 9) Rematch: chủ mời trước (chưa reset), khách chấp nhận → ván mới
  host.send({ type: 'rematch' });
  await guest.waitFor(
    (c) => c.lastState.rematchOffer.m === true && c.lastState.result !== null,
    'lời mời rematch của chủ',
  );
  check('Một bên mời rematch: offer ghi nhận, ván cũ giữ nguyên', guest.lastState.state.ply === 2);
  guest.send({ type: 'rematch' });
  await host.waitFor(
    (c) => c.lastState.reset === true && c.lastState.state.ply === 0,
    'snapshot reset sau rematch',
  );
  check(
    'Rematch đủ 2 bên → ván mới (ply=0, result=null, lastAction=null)',
    host.lastState.result === null && host.lastState.lastAction === null,
  );

  // 10) Ván mới chơi được ngay
  host.sendAction(firstLegalMove(host.lastState.state));
  await guest.waitFor((c) => c.lastState.state.ply === 1, 'nước đầu ván mới');
  check('Ván mới sau rematch đi được', guest.lastState.state.ply === 1);

  host.close();
  guest.close();

  // 11) v0.10.7: phòng THẦN THOẠI online — mode đúng, bàn 11×13 (24 quân),
  // hai ghế đi được, rematch giữ mode.
  const mRes = await fetch(`${base}/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'than-thoai' }),
  });
  const mCreated = (await mRes.json()) as { code?: string; token?: string };
  check('POST /rooms tạo phòng Thần Thoại', mRes.ok && !!mCreated.code && !!mCreated.token, `code=${mCreated.code}`);
  if (!mCreated.code || !mCreated.token) throw new Error('Không tạo được phòng Thần Thoại.');
  const mHost = await TestClient.connect(mCreated.code, mCreated.token, 'Chủ Thần Thoại');
  await mHost.waitFor((c) => c.states.length > 0, 'snapshot đầu phòng Thần Thoại');
  const mGuest = await TestClient.connect(mCreated.code, '', 'Khách Thần Thoại');
  await mGuest.waitFor((c) => c.states.length > 0, 'snapshot khách Thần Thoại');
  await mHost.waitFor((c) => c.lastState.presence.o === true, 'phòng Thần Thoại đủ 2 ghế');
  check(
    'Snapshot Thần Thoại: mode than-thoai, 24 quân, chưa điểm chuyển',
    mHost.lastState.state.mode === 'than-thoai' &&
      mHost.lastState.state.pieces.length === 24 &&
      mHost.lastState.state.escalated === false &&
      mGuest.lastState.state.mode === 'than-thoai',
  );
  mHost.sendAction(firstLegalMove(mHost.lastState.state));
  await mGuest.waitFor((c) => c.lastState.state.ply === 1, 'Thần Thoại: chủ đi nước đầu');
  mGuest.sendAction(firstLegalMove(mGuest.lastState.state));
  await mHost.waitFor((c) => c.lastState.state.ply === 2, 'Thần Thoại: khách đi tiếp');
  check('Thần Thoại online: hai ghế đi được, lượt về Xanh', mHost.lastState.state.turn === 'm');
  mGuest.send({ type: 'resign' });
  await mHost.waitFor((c) => c.lastState.result !== null, 'Thần Thoại: đầu hàng');
  mHost.send({ type: 'rematch' });
  await mGuest.waitFor((c) => c.lastState.rematchOffer.m === true, 'Thần Thoại: mời đánh lại');
  mGuest.send({ type: 'rematch' });
  await mHost.waitFor(
    (c) => c.lastState.reset === true && c.lastState.state.ply === 0,
    'Thần Thoại: rematch reset',
  );
  check(
    'Thần Thoại rematch giữ mode + đội hình 24 quân',
    mHost.lastState.state.mode === 'than-thoai' &&
      mHost.lastState.state.pieces.length === 24,
  );
  mHost.close();
  mGuest.close();

  console.log(failures === 0 ? 'E2E PASS toàn bộ' : `E2E FAIL: ${failures} mục`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e: unknown) => {
  console.error('E2E lỗi:', e instanceof Error ? e.message : e);
  process.exit(1);
});
