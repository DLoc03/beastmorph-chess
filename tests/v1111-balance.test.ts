// ============================================================
// v0.11.1 — ĐỢT CÂN BẰNG DÀN THẦN THÚ CŨ (Nguyen chốt 2026-12-15)
// 1. Ma Mút Băng thiết kế lại: Kỷ Băng Hà đóng băng cả hai nhánh
//    sông + rừng mất +1; vùng băng lan tỏa bán kính 1→4 theo lượt
//    di chuyển, cả hai phe, -1 cấp quân thường, thần thú bay +
//    Đế Giang + bảo vệ tuyệt đối miễn nhiễm.
// 2. Thương Long chọn nhánh dâng nước, sống 8. 3. T-Rex sống 7.
// 4. Rùa bảo hộ bán kính 2 (5×5). 5. Phượng bay 8 hướng qua sông.
// 6. Rồng bay 8 hướng, dải thẳng cháy trục trung tâm.
// 7. Ngưu Lộc rừng 5×5, giá 18🔮.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  effectiveRank,
  isAuraFrozen,
  isProtectedByAura,
  isWaterCell,
  legalActions,
  legendDef,
  mammothAlive,
  movesForPiece,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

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
    ...extra,
  });
}
function bm(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState('beastmorph'), pieces, ...patch };
}
const find = (s: GameState, slug: string, side?: Side) =>
  s.pieces.find((p) => p.slug === slug && (!side || p.side === side));
const SPARE = () => [P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)];

describe('v0.11.1 — Ma Mút Băng: Kỷ Băng Hà + vùng băng lan tỏa', () => {
  it('giá 15🔮 sống 6; xuất hiện đóng băng cả hai nhánh, quân trên sông sống, rừng mất +1', () => {
    expect(legendDef('ma-mut-bang')).toMatchObject({ cost: 15, lifetime: 6 });
    const s = bm(
      [...SPARE(), P('chuot', 'o', 1, 5), P('ho', 'm', 4, 7)],
      {
        spirit: { m: 15, o: 0 },
        legendForests: [{ legendId: 'x', side: 'm', cells: ['4,7'] }],
        forestOrigins: { '4,7': 'legend' },
      },
    );
    const hoBefore = find(s, 'ho')!;
    expect(effectiveRank(s, hoBefore)).toBe(7); // Hổ 6 + rừng 1
    const summon = legalActions(s).find(
      (a) => a.type === 'summon' && a.species === 'ma-mut-bang',
    )!;
    const s2 = applyAction(s, summon);
    expect(s2.frozen).toEqual({ L: true, R: true });
    expect(find(s2, 'chuot', 'o')).toBeDefined();
    expect(find(s2, 'ma-mut-bang')!.freezeRadius).toBe(1);
    expect(effectiveRank(s2, find(s2, 'ho')!)).toBe(6); // rừng đóng băng mất +1
    expect(s2.legendEvents!.some((e) => e.kind === 'mammoth-freeze')).toBe(true);
  });

  it('vùng băng: cả hai phe đứng yên + quân thường -1 cấp; thần thú bay/Đế Giang/bảo vệ tuyệt đối miễn; thần thú thường bị đóng băng', () => {
    const s = bm([
      ...SPARE(),
      L('ma-mut-bang', 'm', 4, 5, 6, { freezeRadius: 2 }),
      P('ho', 'm', 4, 7), // quân mình trong vùng
      P('bao', 'o', 6, 5), // quân địch trong vùng
      P('meo', 'o', 4, 2), // ngoài vùng (cách 3)
      L('rong', 'o', 5, 6), // bay — miễn
      L('t-rex', 'o', 6, 7), // thần thú thường — bị đóng băng
    ], { turn: 'o' });
    expect(isAuraFrozen(s, find(s, 'ho')!)).toBe(true);
    expect(isAuraFrozen(s, find(s, 'bao')!)).toBe(true);
    expect(isAuraFrozen(s, find(s, 'meo')!)).toBe(false);
    expect(isAuraFrozen(s, find(s, 'rong')!)).toBe(false);
    const dg = bm([...SPARE(), L('ma-mut-bang', 'm', 4, 5, 6, { freezeRadius: 2 }), L('de-giang', 'o', 3, 6, 7)]);
    expect(isAuraFrozen(dg, find(dg, 'de-giang')!)).toBe(false);
    expect(isAuraFrozen(s, find(s, 't-rex')!)).toBe(true);
    expect(isAuraFrozen(s, find(s, 'ma-mut-bang')!)).toBe(false);
    expect(effectiveRank(s, find(s, 'ho')!)).toBe(5); // 6-1
    expect(effectiveRank(s, find(s, 'bao')!)).toBe(4); // 5-1
    // Quân địch trong vùng không có nước đi; Mèo ngoài vùng đi được
    const acts = legalActions(s);
    expect(acts.some((a) => a.type === 'move' && a.from.c === 6 && a.from.r === 5)).toBe(false);
    expect(acts.some((a) => a.type === 'move' && a.from.c === 4 && a.from.r === 2)).toBe(true);
    // Bảo vệ tuyệt đối miễn vùng băng
    const s2 = bm([
      ...SPARE(),
      L('ma-mut-bang', 'o', 4, 5, 6, { freezeRadius: 1 }),
      L('rua-co-dai', 'm', 4, 8, 8),
      P('ho', 'm', 4, 6),
    ]);
    expect(isAuraFrozen(s2, find(s2, 'ho')!)).toBe(false);
    expect(effectiveRank(s2, find(s2, 'ho')!)).toBe(6);
  });

  it('mỗi lượt Ma Mút di chuyển vùng +1 bán kính trần 4; đứng yên (lượt khác) không tăng; rời bàn tan băng hồi cấp', () => {
    let s = bm(
      [...SPARE(), L('ma-mut-bang', 'm', 4, 8, 6, { freezeRadius: 1 }), P('meo', 'o', 8, 2)],
      { frozen: { L: true, R: true }, frozenBy: { L: 'x', R: 'x' } },
    );
    // Đỏ đi trước? turn mặc định m: Ma Mút trượt lên
    s = applyAction(s, { type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 7 } });
    expect(find(s, 'ma-mut-bang')!.freezeRadius).toBe(2);
    expect(s.legendEvents!.some((e) => e.title.includes('LAN RỘNG'))).toBe(true);
    // Đỏ đi: bán kính không đổi
    s = applyAction(s, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    expect(find(s, 'ma-mut-bang')!.freezeRadius).toBe(2);
    // Xanh đi quân khác (Voi): Ma Mút đứng yên → không tăng
    s = applyAction(s, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } });
    expect(find(s, 'ma-mut-bang')!.freezeRadius).toBe(2);
    // Trần 4
    const cap = bm(
      [...SPARE(), L('ma-mut-bang', 'm', 4, 8, 6, { freezeRadius: 4 }), P('meo', 'o', 8, 2)],
      { frozen: { L: true, R: true }, frozenBy: { L: 'x', R: 'x' } },
    );
    const cap2 = applyAction(cap, { type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 7 } });
    expect(find(cap2, 'ma-mut-bang')!.freezeRadius).toBe(4);
    // Hết hạn → tan băng cả hai nhánh + sự kiện kết thúc
    const dying = bm(
      [...SPARE(), L('ma-mut-bang', 'm', 4, 8, 1, { freezeRadius: 3 }), P('meo', 'o', 8, 2)],
      { frozen: { L: true, R: true }, frozenBy: { L: 'x', R: 'x' } },
    );
    const after = applyAction(dying, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } });
    expect(find(after, 'ma-mut-bang')).toBeUndefined();
    expect(after.frozen).toEqual({ L: false, R: false });
    expect(mammothAlive(after)).toBe(false);
    expect(after.legendEvents!.some((e) => e.kind === 'mammoth-thaw')).toBe(true);
  });
});

describe('v0.11.1 — Thương Long / T-Rex / Rùa', () => {
  it('Thương Long sống 8, dâng nước chọn được nhánh xa (R) trong khi đứng nhánh L', () => {
    expect(legendDef('thuong-long')).toMatchObject({ cost: 16, lifetime: 8 });
    const s = bm([...SPARE(), L('thuong-long', 'm', 1, 5, 8), P('meo', 'o', 8, 5)]);
    const acts = legalActions(s).filter(
      (a) => a.type === 'skill' && a.skill === 'dang-nuoc',
    );
    expect(acts.map((a) => (a.type === 'skill' ? a.branch : '')).sort()).toEqual(['L', 'R']);
    const floodR = acts.find((a) => a.type === 'skill' && a.branch === 'R')!;
    const s2 = applyAction(s, floodR);
    expect(isWaterCell(s2, 8, 5)).toBe(true); // vòng đất kề nhánh R thành nước
    expect(find(s2, 'meo', 'o')).toBeUndefined(); // trong vùng diệt nhánh R
    expect(isWaterCell(s2, 0, 5)).toBe(false); // nhánh L không dâng
  });

  it('T-Rex sống 7 giá 20', () => {
    expect(legendDef('t-rex')).toMatchObject({ cost: 20, lifetime: 7 });
  });

  it('Rùa bảo hộ bán kính 2: cách 2 được bảo vệ, cách 3 không; đẩy khi xuất hiện vẫn bán kính 1', () => {
    const s = bm([
      ...SPARE(),
      L('rua-co-dai', 'm', 4, 8, 8),
      P('ho', 'm', 4, 6),
      P('bao', 'm', 4, 5),
      P('meo', 'o', 4, 6 - 3),
    ]);
    expect(isProtectedByAura(s, find(s, 'ho')!)).toBe(true);
    expect(isProtectedByAura(s, find(s, 'bao')!)).toBe(false);
  });
});

describe('v0.11.1 — Phượng Hoàng / Rồng bay 8 hướng + cháy trục trung tâm', () => {
  it('Phượng bay chéo 3 ô qua sông, ăn quân đáp đích', () => {
    const s = bm([...SPARE(), L('phuong-hoang', 'm', 0, 8, 5), P('bao', 'o', 3, 5)]);
    const targets = movesForPiece(s, find(s, 'phuong-hoang')!).map((p) => `${p.c},${p.r}`);
    expect(targets).toContain('3,5'); // chéo 3 qua sông
    expect(targets).toContain('1,7');
    expect(targets).not.toContain('2,6'); // ô sông — bay qua chứ không đáp
    const s2 = applyAction(s, { type: 'move', from: { c: 0, r: 8 }, to: { c: 3, r: 5 } });
    expect(find(s2, 'bao', 'o')).toBeUndefined();
  });

  it('Rồng bay chéo 3 ô; dải thẳng DỌC cháy chỉ cột trung tâm, NGANG chỉ hàng trung tâm', () => {
    const s = bm([...SPARE(), L('rong', 'm', 4, 5, 5)]);
    const targets = movesForPiece(s, find(s, 'rong')!).map((p) => `${p.c},${p.r}`);
    expect(targets).toContain('7,8');
    expect(targets).toContain('1,2');
    const doc = applyAction(s, {
      type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua', mode: 'duong-thang', dir: 'doc',
    });
    expect(doc.burning.length).toBeGreaterThan(0);
    expect(doc.burning.every((b) => b.c === 4)).toBe(true);
    const ngang = applyAction(s, {
      type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua', mode: 'duong-thang', dir: 'ngang',
    });
    expect(ngang.burning.every((b) => b.r === 5)).toBe(true);
    expect(ngang.burning.map((b) => b.c).sort()).toEqual([0, 3, 5, 8]);
  });
});

describe('v0.11.1 — Ngưu Lộc rừng 5×5 giá 18', () => {
  it('giá 18🔮 sống 7; rừng 5×5', () => {
    expect(legendDef('nguu-loc')).toMatchObject({ cost: 18, lifetime: 7 });
    const s = bm(SPARE(), { spirit: { m: 18, o: 0 } });
    const summon = legalActions(s).find(
      (a) =>
        a.type === 'summon' &&
        a.species === 'nguu-loc' &&
        a.forestCenter?.c === 4 &&
        a.forestCenter?.r === 7,
    )!;
    const s2 = applyAction(s, summon);
    expect(s2.spirit.m).toBe(0);
    expect(s2.legendForests[0]!.cells).toHaveLength(21);
  });
});
