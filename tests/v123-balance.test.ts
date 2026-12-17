// ============================================================
// v0.12.3 — Cân bằng Địa Long + Pesta (Nguyen phán quyết 2026-12-17):
// - Địa Long 18→21🔮 (cao hơn T-Rex 20🔮 một chút), khả năng giữ nguyên.
// - Pesta: vùng nhiễm trần bán kính 1 (vùng bao quanh 3×3), vật chủ
//   chết sau 2 lượt của chủ Pesta; độc CHỈ tác dụng quân thường —
//   vật chủ chỉ chọn quân thường, thần thú trong vùng không chết,
//   không nhiễm, không giảm cấp.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  isPlagueInfected,
  legalActions,
  legendDef,
  type Action,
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
function L(slug: string, side: Side, c: number, r: number, lifetimeLeft = 6): PieceState {
  return P(slug, side, c, r, {
    kind: 'legend',
    lifetimeLeft,
    summonedPly: -99,
    skillsUsed: {},
  });
}
function S(pieces: PieceState[], extra: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState('beastmorph', 12345),
    pieces,
    turn: 'm',
    spirit: { m: 30, o: 30 },
    energy: { m: 6, o: 6 },
    ...extra,
  };
}
const find = (s: GameState, slug: string, side?: Side) =>
  s.pieces.find((p) => p.slug === slug && (side === undefined || p.side === side));
const moveFrom = (s: GameState, c: number, r: number, tc?: number, tr?: number) =>
  legalActions(s).find(
    (a): a is Extract<Action, { type: 'move' }> =>
      a.type === 'move' &&
      a.from.c === c &&
      a.from.r === r &&
      (tc === undefined || (a.to.c === tc && a.to.r === tr)),
  );
const gieoActions = (s: GameState) =>
  legalActions(s).filter(
    (a): a is Extract<Action, { type: 'skill' }> =>
      a.type === 'skill' && a.skill === 'gieo-benh',
  );

describe('v0.12.3 Địa Long 21🔮', () => {
  it('giá 21🔮, cao hơn T-Rex 20🔮 một chút, sống 7 giữ nguyên', () => {
    expect(legendDef('dia-long')).toMatchObject({ cost: 21, lifetime: 7 });
    expect(legendDef('t-rex')?.cost).toBe(20);
    expect(legendDef('dia-long')!.cost).toBe(legendDef('t-rex')!.cost + 1);
  });

  it('20🔮 chưa gọi được Địa Long; 21🔮 gọi được và trừ hết 21', () => {
    const pieces = [P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)];
    const poor = S(pieces, { spirit: { m: 20, o: 0 } });
    expect(
      legalActions(poor).some(
        (a) => a.type === 'summon' && a.species === 'dia-long',
      ),
    ).toBe(false);
    const rich = S(pieces, { spirit: { m: 21, o: 0 } });
    const summon = legalActions(rich).find(
      (a) => a.type === 'summon' && a.species === 'dia-long',
    )!;
    const after = applyAction(rich, summon);
    expect(after.spirit.m).toBe(0);
    expect(find(after, 'dia-long', 'm')!.lifetimeLeft).toBe(7);
  });
});

describe('v0.12.3 Pesta vùng 3×3, vật chủ 2 lượt, độc chỉ quân thường', () => {
  const base = () =>
    S([
      L('pesta', 'm', 4, 8),
      P('voi', 'm', 0, 10),
      P('meo', 'm', 4, 2), // quân thường nhà cách vật chủ 1 — chết cả hai phe
      P('ho', 'o', 4, 3), // vật chủ
      P('bao', 'o', 5, 3), // quân thường địch cách 1 — trong vùng 3×3
      L('t-rex', 'o', 3, 3, 7), // thần thú địch cách 1 — miễn độc
      P('chuot', 'o', 6, 3), // quân thường cách 2 — ngoài vùng
    ]);

  it('vật chủ chỉ chọn quân thường: thần thú địch không có hành động gieo, gieo thẳng bị ném lỗi', () => {
    const s = base();
    const targets = gieoActions(s).map((a) => `${a.target?.c},${a.target?.r}`);
    expect(targets).toContain('4,3');
    expect(targets).not.toContain('3,3');
    expect(() =>
      applyAction(s, {
        type: 'skill',
        at: { c: 4, r: 8 },
        skill: 'gieo-benh',
        target: { c: 3, r: 3 },
      }),
    ).toThrow(/không hợp lệ/);
  });

  it('bán kính trần 1: quân thường trong 3×3 chết cả hai phe, thần thú trong vùng an toàn không nhiễm, quân cách 2 sống, vật chủ chết sau 2 lượt chủ Pesta', () => {
    let s = base();
    const seed = gieoActions(s).find(
      (a) => a.target?.c === 4 && a.target?.r === 3,
    )!;
    s = applyAction(s, seed);
    expect(s.plagues?.[0]).toMatchObject({ radius: 0, turnsLeft: 2 });

    // Đỏ đi Chuột ra xa (6,3)→(7,3); Xanh đi Voi — cuối lượt chủ Pesta
    // thứ nhất: bán kính 1, còn 1 lượt.
    s = applyAction(s, moveFrom(s, 6, 3, 7, 3)!);
    s = applyAction(s, moveFrom(s, 0, 10)!);
    expect(s.plagues?.[0]).toMatchObject({ radius: 1, turnsLeft: 1 });
    expect(find(s, 'bao', 'o')).toBeUndefined(); // trong vùng 3×3
    expect(find(s, 'meo', 'm')).toBeUndefined(); // cả hai phe
    const trex = find(s, 't-rex', 'o');
    expect(trex).toBeDefined(); // thần thú trong vùng không chết
    expect(isPlagueInfected(s, trex!)).toBe(false); // không nhiễm/giảm cấp
    expect(find(s, 'chuot', 'o')).toBeDefined(); // ngoài vùng (cách ≥2)
    expect(find(s, 'ho', 'o')).toBeDefined(); // vật chủ chưa chết

    // Đỏ đi Chuột tiếp, Xanh đi Voi — cuối lượt chủ Pesta thứ hai:
    // đếm về 0, vật chủ chết, vùng tan, bán kính không vượt 1.
    const rat = find(s, 'chuot', 'o')!;
    s = applyAction(s, moveFrom(s, rat.c, rat.r)!);
    const voi = find(s, 'voi', 'm')!;
    s = applyAction(s, moveFrom(s, voi.c, voi.r)!);
    expect(find(s, 'ho', 'o')).toBeUndefined();
    expect(s.plagues).toEqual([]);
    expect(find(s, 't-rex', 'o')).toBeDefined();
    expect(find(s, 'chuot', 'o')).toBeDefined();
  });
});
