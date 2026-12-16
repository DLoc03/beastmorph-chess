// Test RoomCore — logic phòng chơi online (v0.4): ghế/token, kiểm tra lượt +
// hợp lệ của hành động theo ĐÚNG engine, hành động đặc biệt không nằm trong
// legalActions (convert / summon kèm hồi sinh Phượng / pass), resign,
// claim_timeout, rematch, serialize/restore cho Durable Object storage.
import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  legalActions,
  type Action,
  type GameState,
  type SummonAction,
} from '../src/engine';
import {
  DISCONNECT_TIMEOUT_MS,
  RoomCore,
  actionEquals,
} from '../src/online/room-core';

/** Token gen xác định để test không phụ thuộc ngẫu nhiên. */
function seqTokens(): () => string {
  let n = 0;
  return () => `tok-${++n}`;
}

function makeRoom(): RoomCore {
  return RoomCore.create('beastmorph', seqTokens());
}

/** Phòng đã có đủ 2 ghế: chủ Xanh (token của create) + khách Đỏ vừa claim. */
function makeFullRoom(): { room: RoomCore; hostToken: string; guestToken: string } {
  const room = makeRoom();
  const hostToken = room.hostToken;
  const guest = room.claimSeat('', 'Khách');
  expect(guest.side).toBe('o');
  return { room, hostToken, guestToken: guest.token };
}

/** Sửa state trong phòng qua đường serialize/restore (đúng cách DO nạp lại phòng). */
function withState(room: RoomCore, mutate: (s: GameState) => GameState): RoomCore {
  const data = room.serialize();
  data.state = mutate(data.state);
  return RoomCore.restore(data, seqTokens());
}

describe('RoomCore — tạo phòng & ghế', () => {
  it('tạo phòng: ghế Xanh có token ngay, state là thế khai cuộc beastmorph, Xanh đi trước', () => {
    const room = makeRoom();
    expect(room.hostToken).toBe('tok-1');
    const snap = room.snapshotFor('m');
    expect(snap.state.mode).toBe('beastmorph');
    expect(snap.state.turn).toBe('m');
    expect(snap.state.ply).toBe(0);
    expect(snap.presence).toEqual({ m: false, o: false });
    expect(snap.result).toBeNull();
    expect(snap.lastAction).toBeNull();
  });

  it('khách vào bằng token rỗng → nhận ghế Đỏ + token mới; tên được lưu', () => {
    const room = makeRoom();
    const guest = room.claimSeat('', 'Bạn B');
    expect(guest.side).toBe('o');
    expect(guest.token).toBe('tok-2');
    expect(room.snapshotFor('m').names.o).toBe('Bạn B');
  });

  it('phòng đầy: token rỗng thứ hai bị từ chối; token lạ bị từ chối', () => {
    const { room } = makeFullRoom();
    expect(() => room.claimSeat('', 'Người thứ ba')).toThrow(/đầy/);
    expect(() => room.claimSeat('tok-khong-ton-tai', 'Lạ')).toThrow(/không hợp lệ/);
  });

  it('reconnect đúng token → lấy lại đúng ghế (cả chủ lẫn khách)', () => {
    const { room, hostToken, guestToken } = makeFullRoom();
    expect(room.claimSeat(hostToken, 'Chủ').side).toBe('m');
    expect(room.claimSeat(guestToken, 'Khách').side).toBe('o');
  });

  it('setConnected cập nhật presence + mốc mất kết nối trong snapshot', () => {
    const { room } = makeFullRoom();
    room.setConnected('m', true, 100);
    room.setConnected('o', true, 100);
    expect(room.snapshotFor('m').presence).toEqual({ m: true, o: true });
    room.setConnected('o', false, 5000);
    const snap = room.snapshotFor('m');
    expect(snap.presence.o).toBe(false);
    expect(snap.disconnectedSince.o).toBe(5000);
    room.setConnected('o', true, 9000);
    expect(room.snapshotFor('m').disconnectedSince.o).toBeNull();
  });
});

describe('RoomCore — nộp hành động', () => {
  it('sai lượt bị từ chối (Đỏ đi khi đang lượt Xanh)', () => {
    const { room } = makeFullRoom();
    const legal = legalActions(room.state);
    expect(legal.length).toBeGreaterThan(0);
    expect(() => room.submitAction('o', legal[0]!)).toThrow(/Chưa tới lượt/);
    expect(room.state.ply).toBe(0);
  });

  it('hành động lậu (không thuộc legalActions) bị từ chối', () => {
    const { room } = makeFullRoom();
    // Quân Xanh ở (0,10) nhảy thẳng tới (0,0) — không bao giờ hợp lệ.
    const bogus: Action = { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 0 } };
    expect(() => room.submitAction('m', bogus)).toThrow(/không hợp lệ/);
    expect(room.state.ply).toBe(0);
  });

  it('hành động hợp lệ được áp dụng: đổi lượt, ghi lastAction/lastMover, tăng seq', () => {
    const { room } = makeFullRoom();
    const legal = legalActions(room.state);
    const first = legal.find((a) => a.type === 'move') ?? legal[0]!;
    room.submitAction('m', first);
    expect(room.state.ply).toBe(1);
    expect(room.state.turn).toBe('o');
    const snap = room.snapshotFor('m');
    expect(snap.lastAction).toEqual(first);
    expect(snap.lastMover).toBe('m');
    expect(snap.seq).toBe(1);
    expect(snap.actionSeq).toBe(1);
    // Lượt kế: Đỏ đi được, Xanh bị chặn sai lượt.
    const legal2 = legalActions(room.state);
    room.submitAction('o', legal2[0]!);
    expect(room.state.ply).toBe(2);
    expect(() => room.submitAction('o', legal2[0]!)).toThrow(/Chưa tới lượt/);
  });

  it("'convert' (không nằm trong legalActions) được nhận khi đủ ⚡ — không đổi lượt, không tăng ply", () => {
    let { room } = makeFullRoom();
    room = withState(room, (s) => ({ ...s, energy: { ...s.energy, m: 5 } }));
    expect(legalActions(room.state).some((a) => a.type === 'convert')).toBe(false);
    const spiritBefore = room.state.spirit.m;
    room.submitAction('m', { type: 'convert' });
    expect(room.state.energy.m).toBe(3);
    expect(room.state.spirit.m).toBe(spiritBefore + 1);
    expect(room.state.turn).toBe('m');
    expect(room.state.ply).toBe(0);
    expect(room.snapshotFor('m').lastAction).toEqual({ type: 'convert' });
  });

  it("'convert' bị từ chối khi không đủ ⚡ hoặc sai ghế", () => {
    const { room } = makeFullRoom();
    expect(() => room.submitAction('m', { type: 'convert' })).toThrow();
    const rich = withState(room, (s) => ({ ...s, energy: { ...s.energy, o: 9 } }));
    expect(() => rich.submitAction('o', { type: 'convert' })).toThrow(/Chưa tới lượt/);
  });

  it("summon Phượng KÈM hồi sinh (action đặc biệt do UI ghép 3 bước) được nhận khi hợp lệ", () => {
    let { room } = makeFullRoom();
    // Bàn gần trống + đủ 🔮 + có quân đã mất → legalActions sinh summon+revive.
    room = withState(room, (s) => {
      const base = createInitialState('beastmorph');
      return {
        ...base,
        pieces: [
          { id: 'm:chuot', slug: 'chuot', side: 'm' as const, kind: 'normal' as const, c: 0, r: 10 },
          { id: 'o:chuot', slug: 'chuot', side: 'o' as const, kind: 'normal' as const, c: 8, r: 0 },
        ],
        spirit: { m: 30, o: 0 },
        lostPieces: { m: ['meo'], o: [] },
      };
    });
    const withRevive = legalActions(room.state).filter(
      (a): a is SummonAction => a.type === 'summon' && a.species === 'phuong-hoang' && !!a.revive,
    );
    expect(withRevive.length).toBeGreaterThan(0);
    const action = withRevive[0]!;
    room.submitAction('m', action);
    expect(room.state.ply).toBe(1);
    // Quân hồi sinh có mặt trên bàn với bảo hộ Phượng; Phượng cũng có mặt.
    const revived = room.state.pieces.find((p) => p.slug === action.revive!.species && p.side === 'm');
    expect(revived).toBeDefined();
    expect(revived!.guardedById).toBeDefined();
    expect(room.state.pieces.some((p) => p.slug === 'phuong-hoang' && p.side === 'm')).toBe(true);
    expect(room.state.lostPieces.m).not.toContain('meo');
  });

  it("'pass' do client gửi khi vẫn còn nước đi → engine từ chối", () => {
    const { room } = makeFullRoom();
    expect(() => room.submitAction('m', { type: 'pass' })).toThrow();
    expect(room.state.ply).toBe(0);
  });
});

describe('RoomCore — kết thúc ván: resign & claim_timeout', () => {
  it('resign ghi result riêng (winner = đối thủ), state engine KHÔNG bị giả mạo', () => {
    const { room } = makeFullRoom();
    room.resign('o');
    const snap = room.snapshotFor('m');
    expect(snap.result).toEqual({ winner: 'm', reason: 'resign' });
    expect(snap.state.winner).toBeNull();
    // Ván đã kết thúc theo phòng: nộp hành động nữa bị từ chối.
    const legal = legalActions(room.state);
    expect(() => room.submitAction('m', legal[0]!)).toThrow(/kết thúc/);
    expect(() => room.resign('m')).toThrow(/kết thúc/);
  });

  it('claim_timeout: đối thủ còn kết nối → từ chối; chưa đủ 60s → từ chối; đủ 60s → nhận thắng', () => {
    const { room } = makeFullRoom();
    const t0 = 1_000_000;
    // Đang kết nối → không claim được.
    room.setConnected('o', true, t0);
    expect(() => room.claimTimeout('m', t0 + DISCONNECT_TIMEOUT_MS + 1)).toThrow(/đang kết nối/);
    // Mất kết nối nhưng chưa đủ lâu.
    room.setConnected('o', false, t0);
    expect(() => room.claimTimeout('m', t0 + DISCONNECT_TIMEOUT_MS - 1)).toThrow(/chưa.*60 giây/i);
    expect(() => room.claimTimeout('m', t0 + DISCONNECT_TIMEOUT_MS)).toThrow(/chưa.*60 giây/i);
    // Quá 60 giây → thắng.
    room.claimTimeout('m', t0 + DISCONNECT_TIMEOUT_MS + 1);
    expect(room.snapshotFor('m').result).toEqual({ winner: 'm', reason: 'timeout' });
  });
});

describe('RoomCore — rematch', () => {
  it('chưa kết thúc thì không mời đánh lại được', () => {
    const { room } = makeFullRoom();
    expect(() => room.rematch('m')).toThrow(/chưa kết thúc/);
  });

  it('một bên mời = chờ; hai bên mời → reset ván mới, giữ nguyên màu, xoá result', () => {
    const { room, hostToken, guestToken } = makeFullRoom();
    const legal = legalActions(room.state);
    room.submitAction('m', legal[0]!);
    room.resign('m'); // Xanh đầu hàng → Đỏ thắng
    expect(room.snapshotFor('m').result).toEqual({ winner: 'o', reason: 'resign' });

    expect(room.rematch('o')).toBe(false);
    expect(room.snapshotFor('m').rematchOffer).toEqual({ m: false, o: true });
    expect(room.snapshotFor('m').result).not.toBeNull();

    expect(room.rematch('m')).toBe(true);
    const snap = room.snapshotFor('m');
    expect(snap.result).toBeNull();
    expect(snap.state.ply).toBe(0);
    expect(snap.state.turn).toBe('m');
    expect(snap.lastAction).toBeNull();
    expect(snap.reset).toBe(true);
    expect(snap.rematchOffer).toEqual({ m: false, o: false });
    // Giữ nguyên màu: token cũ vẫn ứng với đúng ghế cũ.
    expect(room.claimSeat(hostToken, 'Chủ').side).toBe('m');
    expect(room.claimSeat(guestToken, 'Khách').side).toBe('o');
    // Ván mới đi được ngay.
    const legal2 = legalActions(room.state);
    room.submitAction('m', legal2[0]!);
    expect(room.state.ply).toBe(1);
  });
});

describe('RoomCore — serialize/restore (DO storage)', () => {
  it('khôi phục nguyên vẹn: snapshot sau restore bằng snapshot trước lưu', () => {
    const { room } = makeFullRoom();
    const legal = legalActions(room.state);
    room.submitAction('m', legal[0]!);
    room.setConnected('m', true, 42);
    const before = room.snapshotFor('m');
    const restored = RoomCore.restore(room.serialize(), seqTokens());
    expect(restored.snapshotFor('m')).toEqual(before);
    // Và phòng khôi phục vẫn chơi tiếp được.
    const legal2 = legalActions(restored.state);
    restored.submitAction('o', legal2[0]!);
    expect(restored.state.ply).toBe(2);
  });
});

describe('actionEquals', () => {
  it('so khớp theo nội dung, bỏ qua field undefined và thứ tự khóa', () => {
    const a: Action = { type: 'move', from: { c: 1, r: 2 }, to: { c: 1, r: 3 } };
    const b = JSON.parse(
      '{"to":{"r":3,"c":1},"from":{"r":2,"c":1},"type":"move"}',
    ) as Action;
    expect(actionEquals(a, b)).toBe(true);
    expect(actionEquals(a, { type: 'move', from: { c: 1, r: 2 }, to: { c: 1, r: 4 } })).toBe(false);
  });

  it('phân biệt path của chuỗi ăn T-Rex và revive của Phượng', () => {
    const chain1: Action = {
      type: 'move',
      from: { c: 0, r: 0 },
      to: { c: 2, r: 0 },
      path: [
        { c: 1, r: 0 },
        { c: 2, r: 0 },
      ],
    };
    const chain2: Action = {
      type: 'move',
      from: { c: 0, r: 0 },
      to: { c: 2, r: 0 },
      path: [{ c: 2, r: 0 }],
    };
    expect(actionEquals(chain1, chain2)).toBe(false);
    const s1: SummonAction = {
      type: 'summon',
      species: 'phuong-hoang',
      at: { c: 4, r: 8 },
      revive: { species: 'meo', at: { c: 0, r: 9 } },
    };
    const s2: SummonAction = {
      type: 'summon',
      species: 'phuong-hoang',
      at: { c: 4, r: 8 },
    };
    expect(actionEquals(s1, s2)).toBe(false);
    expect(actionEquals(s1, { ...s1 })).toBe(true);
  });
});
