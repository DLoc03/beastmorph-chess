// ============================================================
// v0.10.9 — ĐỊA LONG THIẾT KẾ LẠI + MA MÚT BĂNG SỐNG 8
// (Nguyen chốt 2026-12-15)
// - Địa Long 18🔮/sống 7: đi tối đa 3 ô thẳng/chéo XUYÊN mọi quân
//   trên đất, không băng sông/nước dâng, không vào hang chính.
// - Đào hang: mỗi lượt chọn đào cặp mới (miệng vào tại ô nó đứng,
//   miệng đích BẤT KỲ ô đất nào trừ bẫy/hang chính/sông) hoặc giữ
//   cặp cũ. Quân vào miệng hang ĐỨNG CHỜ một lượt (bị ăn được),
//   lượt sau của chủ chọn chui sang (ăn luôn quân chặn cấp hiệu
//   dụng bằng/thấp hơn) hoặc đi bình thường. Địch chui nhờ, hai
//   chiều đối xứng, Địa Long tự chui cùng luật chờ.
// - Ma Mút Băng sống 6 → 8 lượt, giá giữ 15🔮.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  burrowMouthCells,
  burrowTeleportInfo,
  createInitialState,
  legalActions,
  legendDef,
  movesForPiece,
  type BurrowAction,
  type GameState,
  type PieceState,
  type Side,
  type SkillAction,
} from '../src/engine';
import { chooseBotTurn } from '../src/bot';

let seq = 0;
function P(
  slug: string,
  side: Side,
  c: number,
  r: number,
  extra: Partial<PieceState> = {},
): PieceState {
  seq += 1;
  return { id: `${side}:${slug}:${seq}`, slug, side, kind: 'normal', c, r, ...extra };
}
function L(
  slug: string,
  side: Side,
  c: number,
  r: number,
  lifetimeLeft = 5,
  extra: Partial<PieceState> = {},
): PieceState {
  return P(slug, side, c, r, {
    kind: 'legend',
    lifetimeLeft,
    summonedPly: -99,
    skillsUsed: {},
    ...(slug === 'ho-ly' ? { tailsLeft: 3 } : {}),
    ...extra,
  });
}
function bm(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState('beastmorph'), pieces, ...patch };
}
const has = (cells: { c: number; r: number }[], c: number, r: number): boolean =>
  cells.some((p) => p.c === c && p.r === r);
const find = (s: GameState, slug: string, side?: Side) =>
  s.pieces.find((p) => p.slug === slug && (!side || p.side === side));
const burrowActions = (s: GameState): BurrowAction[] =>
  legalActions(s).filter((a): a is BurrowAction => a.type === 'burrow');
const digActions = (s: GameState): SkillAction[] =>
  legalActions(s).filter(
    (a): a is SkillAction => a.type === 'skill' && a.skill === 'dao-hang',
  );
/** Cặp hang A(4,7) ↔ B(4,2) của Địa Long Xanh đứng ngoài miệng. */
function withPair(
  pieces: PieceState[],
  patch: Partial<GameState> = {},
): GameState {
  const worm = pieces.find((p) => p.slug === 'dia-long')!;
  return bm(pieces, {
    burrows: [{ legendId: worm.id, side: worm.side, a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
    ...patch,
  });
}
/** Quân chờ sẵn tại miệng A(4,7) → đích B(4,2), tới lượt chủ quân. */
function waitingState(
  waiter: PieceState,
  extra: PieceState[] = [],
  patch: Partial<GameState> = {},
): GameState {
  const worm = L('dia-long', 'm', 0, 9);
  return bm([worm, waiter, ...extra, P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)], {
    turn: waiter.side,
    burrows: [{ legendId: worm.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
    burrowWaiting: [
      { pieceId: waiter.id, legendId: worm.id, entry: { c: 4, r: 7 }, exit: { c: 4, r: 2 } },
    ],
    ...patch,
  });
}

describe('v0.10.9 — giá + thời gian sống', () => {
  it('Địa Long 21🔮/sống 7 (v0.12.3, trên T-Rex 20🔮); Ma Mút Băng 15🔮/sống 6 (đọc từ config)', () => {
    expect(legendDef('dia-long')).toMatchObject({ cost: 21, lifetime: 7 });
    expect(legendDef('ma-mut-bang')).toMatchObject({ cost: 15, lifetime: 6 });
  });

  it('triệu hồi Ma Mút trừ 15🔮, sống 6; Địa Long trừ 21🔮, sống 7', () => {
    const s = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      spirit: { m: 30, o: 0 },
    });
    const mammoth = legalActions(s).find(
      (a) => a.type === 'summon' && a.species === 'ma-mut-bang',
    )!;
    const afterM = applyAction(s, mammoth);
    expect(afterM.spirit.m).toBe(15);
    expect(find(afterM, 'ma-mut-bang')!.lifetimeLeft).toBe(6);

    const worm = legalActions(s).find(
      (a) => a.type === 'summon' && a.species === 'dia-long',
    )!;
    const afterW = applyAction(s, worm);
    expect(afterW.spirit.m).toBe(9);
    expect(find(afterW, 'dia-long')!.lifetimeLeft).toBe(7);
  });
});

describe('Địa Long — di chuyển 3 ô xuyên quân', () => {
  it('đi tối đa 3 ô thẳng/chéo, xuyên qua quân mình lẫn quân địch bảo vệ', () => {
    const worm = L('dia-long', 'm', 4, 7);
    const s = bm([
      worm,
      P('meo', 'm', 4, 6), // quân mình chắn ô giữa
      P('voi', 'o', 4, 4), // địch cách 3 ô thẳng — ăn được nhờ xuyên
      P('cho', 'o', 6, 9), // địch chéo 2 ô phía dưới
      P('voi', 'm', 0, 10),
      P('meo', 'o', 0, 0),
    ]);
    const moves = movesForPiece(s, worm);
    expect(has(moves, 4, 5)).toBe(true);
    expect(has(moves, 4, 4)).toBe(true); // xuyên (4,6) ăn Voi
    expect(has(moves, 4, 6)).toBe(false); // ô quân mình không đáp
    expect(has(moves, 6, 9)).toBe(true); // chéo 2 ăn Chó
    expect(has(moves, 7, 10)).toBe(true); // chéo 3 xuyên qua Chó
    expect(has(moves, 4, 3)).toBe(false); // thẳng 4 ô — quá tầm
    expect(has(moves, 1, 7)).toBe(true); // ngang 3
    expect(has(moves, 0, 7)).toBe(false); // ngang 4
  });

  it('không băng sông/nước dâng (ô trung gian cũng phải là đất), không vào hang', () => {
    // Đứng (3,5) kề sông trái: tia ngang trái gặp sông (2,5) → dừng,
    // không tới được (0,5) bên kia sông.
    const worm = L('dia-long', 'm', 3, 5);
    const s = bm([worm, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const moves = movesForPiece(s, worm);
    expect(has(moves, 2, 5)).toBe(false); // sông
    expect(has(moves, 1, 5)).toBe(false); // sau sông
    expect(has(moves, 0, 5)).toBe(false);
    expect(has(moves, 3, 2)).toBe(true); // thẳng 3 trên đất

    // Nước dâng chặn tia như sông.
    const worm2 = L('dia-long', 'm', 4, 7);
    const s2 = bm([worm2, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      floods: [{ legendId: 'o:legend:thuong-long', cells: ['4,6'] }],
    });
    const moves2 = movesForPiece(s2, worm2);
    expect(has(moves2, 4, 6)).toBe(false); // nước dâng
    expect(has(moves2, 4, 5)).toBe(false); // sau nước dâng
    expect(has(moves2, 4, 4)).toBe(false);

    // Hang chính chặn tia: từ (4,7) xuống (4,10) là hang Xanh.
    const worm3 = L('dia-long', 'm', 4, 7);
    const s3 = bm([worm3, P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)]);
    const moves3 = movesForPiece(s3, worm3);
    expect(has(moves3, 4, 9)).toBe(true); // bẫy nhà đáp được
    expect(has(moves3, 4, 10)).toBe(false); // hang — không vào
  });

  it('băng sông tính như đất: đi xuyên qua nhánh đã đóng băng được', () => {
    const worm = L('dia-long', 'm', 3, 5);
    const s = bm([worm, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      frozen: { L: true, R: false },
    });
    const moves = movesForPiece(s, worm);
    expect(has(moves, 2, 5)).toBe(true); // băng
    expect(has(moves, 0, 5)).toBe(true); // xuyên băng 3 ô
  });
});

describe('Địa Long — đào hang đích toàn bàn, giữ cặp cũ được', () => {
  it('miệng đích bất kỳ ô đất trừ bẫy/hang/sông; ô có quân vẫn đào được', () => {
    const worm = L('dia-long', 'm', 4, 8);
    const s = bm([
      worm,
      P('voi', 'o', 3, 1), // địch đứng ô đích xa — vẫn đào được
      P('voi', 'm', 0, 10),
      P('meo', 'o', 0, 0),
    ]);
    const cells = burrowMouthCells(s, worm);
    expect(has(cells, 3, 1)).toBe(true); // xa + có quân địch
    expect(has(cells, 0, 0)).toBe(true); // góc bàn xa nhất
    expect(has(cells, 4, 9)).toBe(false); // bẫy Xanh — trừ
    expect(has(cells, 3, 10)).toBe(false); // bẫy
    expect(has(cells, 4, 10)).toBe(false); // hang Xanh
    expect(has(cells, 4, 0)).toBe(false); // hang Đỏ
    expect(has(cells, 1, 5)).toBe(false); // sông
    expect(has(cells, 4, 8)).toBe(false); // chính miệng vào
    expect(has(cells, 4, 2)).toBe(true);
  });

  it('v0.11.0: đào chọn cả hai miệng; Địa Long không chờ/không tự chui', () => {
    const worm = L('dia-long', 'm', 4, 8);
    const s = bm([worm, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const dig = digActions(s).find(
      (a) => a.entry?.c === 0 && a.entry?.r === 8 && a.target?.c === 3 && a.target?.r === 1,
    )!;
    const after = applyAction(s, dig);
    expect(after.burrows[0]).toMatchObject({ a: { c: 0, r: 8 }, b: { c: 3, r: 1 } });
    expect(after.burrowWaiting).toHaveLength(0); // Địa Long không tự chờ chui
    expect(after.turn).toBe('o'); // đào tốn lượt
    const ev = (after.legendEvents ?? []).find((e) => e.kind === 'dia-long-dig');
    expect(ev).toBeDefined();
    // Không miệng nào trùng ô Địa Long đứng, hai miệng khác nhau.
    for (const a of digActions(s)) {
      expect(a.entry).not.toEqual({ c: 4, r: 8 });
      expect(a.target).not.toEqual({ c: 4, r: 8 });
      expect(a.entry).not.toEqual(a.target);
    }
  });

  it('giữ cặp cũ: Địa Long đi việc khác, cặp hang và quân chờ vẫn nguyên', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 4, 7);
    const s = withPair([worm, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      burrowWaiting: [
        { pieceId: meo.id, legendId: worm.id, entry: { c: 4, r: 7 }, exit: { c: 4, r: 2 } },
      ],
    });
    // Địa Long di chuyển thay vì đào lại.
    const after = applyAction(s, { type: 'move', from: { c: 0, r: 9 }, to: { c: 0, r: 8 } });
    expect(after.burrows).toHaveLength(1);
    expect(after.burrows[0]).toMatchObject({ a: { c: 4, r: 7 }, b: { c: 4, r: 2 } });
    expect(after.burrowWaiting.map((w) => w.pieceId)).toContain(meo.id);
  });

  it('đào cặp mới: cặp cũ sập, quân đang chờ mất trạng thái chờ ở nguyên ô', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 4, 7);
    const s = withPair([worm, meo, P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)], {
      burrowWaiting: [
        { pieceId: meo.id, legendId: worm.id, entry: { c: 4, r: 7 }, exit: { c: 4, r: 2 } },
      ],
    });
    const dig = digActions(s).find(
      (a) => a.entry?.c === 8 && a.entry?.r === 9 && a.target?.c === 8 && a.target?.r === 2,
    )!;
    const after = applyAction(s, dig);
    expect(after.burrows).toHaveLength(1);
    expect(after.burrows[0]).toMatchObject({ a: { c: 8, r: 9 }, b: { c: 8, r: 2 } });
    // Mèo ở nguyên (4,7), không còn chờ; Địa Long cũng không chờ.
    expect([find(after, 'meo', 'm')!.c, find(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    expect(after.burrowWaiting).toHaveLength(0);
    const ev = (after.legendEvents ?? []).find((e) => e.kind === 'dia-long-dig')!;
    expect(ev.lines.join(' ')).toContain('sập');
    expect(ev.lines.join(' ')).toContain('mất trạng thái chờ');
  });

  it('Địa Long hết hạn: hang sập, quân chờ mất trạng thái chờ + thông báo', () => {
    const worm = L('dia-long', 'm', 0, 8, 1);
    const meo = P('meo', 'm', 4, 7);
    const s = withPair([worm, meo, P('cho', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      burrowWaiting: [
        { pieceId: meo.id, legendId: worm.id, entry: { c: 4, r: 7 }, exit: { c: 4, r: 2 } },
      ],
    });
    const after = applyAction(s, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } });
    expect(find(after, 'dia-long')).toBeUndefined();
    expect(after.burrows).toHaveLength(0);
    expect(after.burrowWaiting).toHaveLength(0);
    expect([find(after, 'meo', 'm')!.c, find(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    const ev = (after.legendEvents ?? []).find((e) => e.kind === 'burrow-collapse')!;
    expect(ev.lines.join(' ')).toContain('mất trạng thái chờ');
  });
});

describe('chờ một lượt + chui sang', () => {
  it('vào miệng hang đứng chờ (không chui ngay), lượt sau chui sang; đi thường cũng được', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 4, 8);
    const s = withPair([worm, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, { type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 7 } });
    expect([find(after, 'meo', 'm')!.c, find(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    expect(after.burrowWaiting.map((w) => w.pieceId)).toEqual([meo.id]);
    expect((after.legendEvents ?? []).some((e) => e.kind === 'burrow-wait')).toBe(true);
    // Chưa tới lượt chủ — không có hành động chui cho Xanh ở lượt Đỏ.
    expect(burrowActions(after)).toHaveLength(0);

    const s2 = applyAction(after, { type: 'move', from: { c: 0, r: 0 }, to: { c: 0, r: 1 } });
    expect(burrowActions(s2)).toHaveLength(1);
    const after2 = applyAction(s2, burrowActions(s2)[0]!);
    expect([find(after2, 'meo', 'm')!.c, find(after2, 'meo', 'm')!.r]).toEqual([4, 2]);
    expect(after2.burrowWaiting).toHaveLength(0);
    expect((after2.legendEvents ?? []).some((e) => e.kind === 'burrow-transit')).toBe(true);

    // Đường khác: đi bình thường từ miệng vào thay vì chui.
    const after3 = applyAction(s2, { type: 'move', from: { c: 4, r: 7 }, to: { c: 4, r: 8 } });
    expect([find(after3, 'meo', 'm')!.c, find(after3, 'meo', 'm')!.r]).toEqual([4, 8]);
    expect(after3.burrowWaiting).toHaveLength(0);
  });

  it('quân chờ bị ăn được như thường trong lượt đối thủ', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 4, 7);
    const choO = P('cho', 'o', 4, 6);
    const s = withPair([worm, meo, choO, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      turn: 'o',
      burrowWaiting: [
        { pieceId: meo.id, legendId: worm.id, entry: { c: 4, r: 7 }, exit: { c: 4, r: 2 } },
      ],
    });
    const after = applyAction(s, { type: 'move', from: { c: 4, r: 6 }, to: { c: 4, r: 7 } });
    expect(find(after, 'meo', 'm')).toBeUndefined();
    // Chó Đỏ đáp miệng hang → chính nó thành quân chờ chiều ngược.
    expect(after.burrowWaiting.map((w) => w.pieceId)).toEqual([choO.id]);
    expect(after.burrowWaiting[0]!.exit).toEqual({ c: 4, r: 2 });
  });

  it('địch chui nhờ hai chiều: vào miệng B chờ, chui sang miệng A', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meoO = P('meo', 'o', 4, 1);
    const s = withPair([worm, meoO, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      turn: 'o',
    });
    const after = applyAction(s, { type: 'move', from: { c: 4, r: 1 }, to: { c: 4, r: 2 } });
    expect([find(after, 'meo', 'o')!.c, find(after, 'meo', 'o')!.r]).toEqual([4, 2]);
    expect(burrowActions(after)).toHaveLength(0); // lượt Xanh, quân chờ là của Đỏ
    const s2 = applyAction(after, { type: 'move', from: { c: 0, r: 10 }, to: { c: 1, r: 10 } });
    const after3 = applyAction(s2, burrowActions(s2)[0]!);
    expect([find(after3, 'meo', 'o')!.c, find(after3, 'meo', 'o')!.r]).toEqual([4, 7]);
  });

  it('quân biến hình vào hang chờ, kiệt sức lượt kế, hết kiệt sức mới chui (cấp gốc loài)', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 0, 7);
    const s = withPair([worm, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      energy: { m: 12, o: 0 },
    });
    const after = applyAction(s, {
      type: 'transform', from: { c: 0, r: 7 }, to: { c: 4, r: 7 }, form: 'xe',
    });
    expect([find(after, 'meo', 'm')!.c, find(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    expect(after.burrowWaiting[0]).toMatchObject({ pieceId: meo.id, transformed: true });
    expect(after.exhausted).toContain(meo.id);

    // Lượt Xanh kế: Mèo kiệt sức — không chui được, chờ vẫn giữ.
    const s2 = applyAction(after, { type: 'move', from: { c: 0, r: 0 }, to: { c: 0, r: 1 } });
    expect(burrowActions(s2)).toHaveLength(0);
    expect(s2.burrowWaiting.map((w) => w.pieceId)).toEqual([meo.id]);
    // Xanh đi quân khác, Đỏ đi, Xanh chui được.
    const s3 = applyAction(s2, { type: 'move', from: { c: 0, r: 10 }, to: { c: 1, r: 10 } });
    const s4 = applyAction(s3, { type: 'move', from: { c: 0, r: 1 }, to: { c: 0, r: 2 } });
    expect(burrowActions(s4)).toHaveLength(1);
    const after4 = applyAction(s4, burrowActions(s4)[0]!);
    expect([find(after4, 'meo', 'm')!.c, find(after4, 'meo', 'm')!.r]).toEqual([4, 2]);
  });

  it('thần thú khác vào miệng hang không chờ/không chui', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const rong = L('rong', 'm', 4, 8);
    const s = withPair([worm, rong, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, { type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 7 } });
    expect([find(after, 'rong')!.c, find(after, 'rong')!.r]).toEqual([4, 7]);
    expect(after.burrowWaiting).toHaveLength(0);
  });

  it('nước dâng phủ miệng: chờ vẫn ghi nhưng chui bị khóa tới khi nước rút', () => {
    const meo = P('meo', 'm', 4, 7);
    const s = waitingState(meo, [], {
      floods: [{ legendId: 'o:legend:thuong-long', cells: ['4,2'] }],
    });
    expect(burrowTeleportInfo(s, meo)).toMatchObject({ can: false, reason: 'flooded' });
    expect(burrowActions(s)).toHaveLength(0);
    const drained: GameState = { ...s, floods: [] };
    expect(burrowActions(drained)).toHaveLength(1);
  });
});

describe('chặn miệng đích', () => {
  it('quân chặn cấp bằng/thấp hơn bị ăn luôn khi chui sang', () => {
    const cho = P('cho', 'm', 4, 7); // cấp 4
    const meoO = P('meo', 'o', 4, 2); // cấp 2 chặn
    const s = waitingState(cho, [meoO]);
    expect(burrowTeleportInfo(s, cho)).toMatchObject({ can: true, waiterRank: 4, blockerRank: 2 });
    const after = applyAction(s, burrowActions(s)[0]!);
    expect(find(after, 'meo', 'o')).toBeUndefined();
    expect(after.lostPieces.o).toContain('meo');
    expect([find(after, 'cho')!.c, find(after, 'cho')!.r]).toEqual([4, 2]);
    const ev = (after.legendEvents ?? []).find((e) => e.kind === 'burrow-transit')!;
    expect(ev.lines.join(' ')).toContain('ăn luôn quân chặn');

    // Bằng cấp cũng ăn được.
    const meo = P('meo', 'm', 4, 7);
    const meoO2 = P('meo', 'o', 4, 2);
    const s2 = waitingState(meo, [meoO2]);
    expect(burrowActions(s2)).toHaveLength(1);
    const after2 = applyAction(s2, burrowActions(s2)[0]!);
    expect(find(after2, 'meo', 'o')).toBeUndefined();
  });

  it('quân chặn cấp cao hơn chặn cứng; rừng +1 tại đích tính vào so cấp', () => {
    const meo = P('meo', 'm', 4, 7); // cấp 2
    const choO = P('cho', 'o', 4, 2); // cấp 4
    const s = waitingState(meo, [choO]);
    expect(burrowTeleportInfo(s, meo)).toMatchObject({ can: false, reason: 'stronger' });
    expect(burrowActions(s)).toHaveLength(0);
    expect(() =>
      applyAction(s, { type: 'burrow', from: { c: 4, r: 7 }, to: { c: 4, r: 2 } }),
    ).toThrow();

    // Chó chờ (4) vs Mèo chặn (2) trong rừng tạo của Đỏ tại đích → Mèo
    // hiệu dụng 3, vẫn thấp hơn 4 → ăn được; Báo chặn (5) trong rừng
    // của Xanh: Báo không hưởng rừng Xanh, Chó hưởng +1 → 5 = 5 ăn được.
    const cho = P('cho', 'm', 4, 7);
    const baoO = P('bao', 'o', 4, 2);
    const s2 = waitingState(cho, [baoO], {
      legendForests: [{ legendId: 'nguu-m', side: 'm', cells: ['4,2'] }],
    });
    expect(burrowTeleportInfo(s2, cho)).toMatchObject({
      can: true, waiterRank: 5, blockerRank: 5,
    });
    // Không có rừng: Báo 5 > Chó 4 chặn cứng.
    const s3 = waitingState(cho, [baoO]);
    expect(burrowTeleportInfo(s3, cho)).toMatchObject({ can: false, reason: 'stronger' });
  });

  it('thần thú chặn, bảo vệ tuyệt đối chặn, quân nhà chặn — đều không chui qua', () => {
    const voi = P('voi', 'm', 4, 7);
    const rong = L('rong', 'o', 4, 2);
    const s = waitingState(voi, [rong]);
    expect(burrowTeleportInfo(s, voi)).toMatchObject({ can: false, reason: 'legend' });
    expect(burrowActions(s)).toHaveLength(0);

    // Quân địch cấp thấp nhưng được Rùa bảo vệ tuyệt đối.
    const cho = P('cho', 'm', 4, 7);
    const meoO = P('meo', 'o', 4, 2);
    const rua = L('rua-co-dai', 'o', 4, 1);
    const s2 = waitingState(cho, [meoO, rua]);
    expect(burrowTeleportInfo(s2, cho)).toMatchObject({ can: false, reason: 'protected' });

    // Quân nhà đứng miệng đích.
    const cho2 = P('cho', 'm', 4, 7);
    const meoM = P('meo', 'm', 4, 2);
    const s3 = waitingState(cho2, [meoM]);
    expect(burrowTeleportInfo(s3, cho2)).toMatchObject({ can: false, reason: 'ally' });
    expect(burrowActions(s3)).toHaveLength(0);
  });

  it('Địa Long chờ chui ăn quân thường chặn bất kể cấp; thần thú chặn thì không', () => {
    const worm = L('dia-long', 'm', 4, 7);
    const voiO = P('voi', 'o', 4, 2);
    const s = bm([worm, voiO, P('voi', 'm', 0, 10), P('meo', 'o', 0, 0)], {
      burrows: [{ legendId: worm.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
      burrowWaiting: [
        { pieceId: worm.id, legendId: worm.id, entry: { c: 4, r: 7 }, exit: { c: 4, r: 2 } },
      ],
    });
    const after = applyAction(s, burrowActions(s)[0]!);
    expect(find(after, 'voi', 'o')).toBeUndefined();
    expect([find(after, 'dia-long')!.c, find(after, 'dia-long')!.r]).toEqual([4, 2]);
  });
});

describe('bot với luật Địa Long mới', () => {
  it('bot Khó đi nước hợp lệ, không vượt ngân sách nghĩ khi đào hang toàn bàn khả dụng', () => {
    const worm = L('dia-long', 'o', 4, 3);
    const s = bm(
      [
        worm,
        P('voi', 'm', 0, 10), P('cho', 'm', 3, 8), P('bao', 'm', 5, 8),
        P('voi', 'o', 0, 0), P('meo', 'o', 4, 2), P('ho', 'o', 6, 2),
      ],
      { turn: 'o', spirit: { m: 20, o: 20 }, energy: { m: 6, o: 6 } },
    );
    const t0 = Date.now();
    const plan = chooseBotTurn(s, 'kho', { maxThinkMs: 1500, randomness: 0 });
    const elapsed = Date.now() - t0;
    expect(plan).not.toBeNull();
    expect(elapsed).toBeLessThan(2600); // ngân sách 1500ms + biên độ máy test
    const legal = legalActions(s);
    expect(
      plan!.action.type === 'pass' ||
        legal.some((a) => JSON.stringify(a) === JSON.stringify(plan!.action)),
    ).toBe(true);
  });
});

describe('v0.10.9 — UI đào hang / chờ / chui hang', () => {
  it('chọn Địa Long → Đào hang hiện đích toàn bàn; quân chờ hiện nút Chui hang + chỉ dẫn', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    window.eval(
      readFileSync(resolve(process.cwd(), 'public/reference/spectral-piece.js'), 'utf8'),
    );
    const { buildBoard } = await import('../src/ui/board');
    const { createGame } = await import('../src/ui/game');
    document.body.innerHTML =
      '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span></div>' +
      '<div id="energyPanel" hidden>' +
      '<div class="erow o"><span class="elab">⚡ Đỏ</span><div class="ebar" id="ebarO"></div><span class="enum" id="enumO"></span></div>' +
      '<div class="erow o"><span class="elab">🔮 Đỏ</span><div class="sbar"><i id="sfillO"></i></div><span class="enum" id="snumO"></span></div>' +
      '<div class="erow m"><span class="elab">⚡ Xanh</span><div class="ebar" id="ebarM"></div><span class="enum" id="enumM"></span></div>' +
      '<div class="erow m"><span class="elab">🔮 Xanh</span><div class="sbar"><i id="sfillM"></i></div><span class="enum" id="snumM"></span></div>' +
      '</div>' +
      '<div id="legendPanel" hidden><div class="lgt" id="legendTitle"></div><div id="legendSlots"></div></div>' +
      '<div id="logpanel"><button id="logToggle" aria-expanded="true">Nhật ký nước đi</button><ol id="movelog"></ol></div>' +
      '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
      '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
      '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
      '</div></div></div>' +
      '<canvas id="fx"></canvas><div id="flash"></div>' +
      '<div id="sbanner"><div class="k">TRIỆU HỒI BÁ CHỦ</div><div class="n" id="sbName"></div><div class="d" id="sbInfo"></div></div>' +
      '<div id="banner" hidden><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
      '<div id="ngdlg" hidden><button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>' +
      '<div id="tfmenu" hidden></div><div id="skillbar" hidden></div><div id="summonbar" hidden></div>' +
      '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
      '<button id="tfBtn">Biến hình</button><button id="convertBtn">⚡2 → 🔮1</button>' +
      '<button id="skipBtn">Bỏ qua hiệu ứng</button><button id="slowBtn" aria-pressed="false">Quay chậm</button>' +
      '<button id="sndBtn" aria-pressed="true">Âm thanh: bật</button></div>';
    const view = buildBoard(document.getElementById('board')!);
    const game = createGame(view);
    const tick = () => new Promise((r) => setTimeout(r, 30));
    const tokAt = (r: number, c: number): HTMLElement =>
      view.cells[r]![c]!.querySelector('.tok') as HTMLElement;

    // Địa Long Xanh (4,8) chưa đào: chỉ dẫn chọn cả hai miệng (v0.11.0).
    const worm = L('dia-long', 'm', 4, 8);
    game.loadState(bm([worm, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]));
    await tick();
    tokAt(8, 4).click();
    const bar = document.getElementById('skillbar')!;
    expect(bar.textContent).toContain('chọn cả miệng vào lẫn miệng đích');
    const digBtn = bar.querySelector(
      'button[data-skill="dao-hang"]',
    ) as HTMLButtonElement;
    expect(digBtn).not.toBeNull();
    digBtn.click();
    await tick();
    // Bước 2/3: chọn miệng VÀO — ô Địa Long đứng (4,8) và ô bẫy (4,9)
    // không sáng; ô xa (0,8) sáng.
    expect(bar.textContent).toContain('Chọn miệng hang VÀO');
    expect(bar.textContent).toContain('Bước 2/3');
    expect(view.cells[8]![0]!.classList.contains('tgt')).toBe(true);
    expect(view.cells[8]![4]!.classList.contains('tgt')).toBe(false);
    expect(view.cells[9]![4]!.classList.contains('tgt')).toBe(false);
    (view.cells[8]![0] as HTMLElement).click();
    await tick();
    // Bước 3/3: chọn miệng ĐÍCH — ô đích xa (3,1) sáng, miệng vào không.
    expect(bar.textContent).toContain('Chọn miệng hang ĐÍCH');
    expect(bar.textContent).toContain('Bước 3/3');
    expect(view.cells[1]![3]!.classList.contains('tgt')).toBe(true);
    expect(view.cells[8]![0]!.classList.contains('tgt')).toBe(false);
    (view.cells[1]![3] as HTMLElement).click();
    await tick();
    let s = game.getState();
    expect(s.burrows[0]).toMatchObject({ a: { c: 0, r: 8 }, b: { c: 3, r: 1 } });
    expect(s.burrowWaiting).toHaveLength(0); // Địa Long không tự chui
    expect(document.getElementById('movelog')!.textContent).toContain('Đào hang');

    // Quân thường đang chờ: chọn nó ở lượt chủ → nút Chui hang + chỉ dẫn.
    const meo = P('meo', 'm', 4, 7);
    const worm2 = L('dia-long', 'm', 0, 9);
    game.loadState(
      bm([worm2, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
        burrows: [
          { legendId: worm2.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } },
        ],
        burrowWaiting: [
          {
            pieceId: meo.id,
            legendId: worm2.id,
            entry: { c: 4, r: 7 },
            exit: { c: 4, r: 2 },
          },
        ],
      }),
    );
    await tick();
    // Nhãn CHỜ CHUI trên miệng vào.
    expect(view.element.textContent).toContain('CHỜ CHUI');
    tokAt(7, 4).click();
    expect(bar.textContent).toContain('đang chờ tại miệng hang');
    expect(bar.textContent).toContain('đi bình thường');
    const burrowBtn = bar.querySelector(
      'button[data-skill="chui-hang"]',
    ) as HTMLButtonElement;
    expect(burrowBtn).not.toBeNull();
    expect(burrowBtn.textContent).toContain('Chui hang sang (4,2)');
    burrowBtn.click();
    await tick();
    s = game.getState();
    expect([find(s, 'meo', 'm')!.c, find(s, 'meo', 'm')!.r]).toEqual([4, 2]);
    expect(document.getElementById('movelog')!.textContent).toContain('chui hang');
  });
});
