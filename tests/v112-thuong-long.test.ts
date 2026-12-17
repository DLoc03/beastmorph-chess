// ============================================================
// v0.11.2 — THƯƠNG LONG BÀNH TRƯỚNG VÙNG NƯỚC DẦN
// (Nguyen đính chính 2026-12-15, thay cơ chế chọn nhánh v0.11.1):
// mỗi lượt dâng đúng 1 ô kề vùng nước của nó, bất kỳ phía nào kể cả
// lấn sân đối thủ; chỉ ô BẪY bất khả xâm phạm; rừng nguyên thủy ngập
// thì biến mất, nước rút thì trở về; Ma Mút Băng xuất hiện tiêu diệt
// mọi Thương Long + vùng nước bành trướng biến mất theo.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  effectiveRank,
  floodExpandCells,
  isNaturalForest,
  isWaterCell,
  legalActions,
  movesForPiece,
  spawnCells,
  terrainAt,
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
function L(
  slug: string,
  side: Side,
  c: number,
  r: number,
  lifetimeLeft = 8,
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
function floodAction(s: GameState, c: number, r: number, dir: 'ngang' | 'doc' = 'ngang'): Action {
  const a = legalActions(s).find(
    (x) =>
      x.type === 'skill' &&
      x.skill === 'dang-nuoc' &&
      x.target?.c === c &&
      x.target?.r === r &&
      x.dir === dir,
  );
  if (!a) throw new Error(`Không có nước dâng (${c},${r})`);
  return a;
}

describe('v0.11.2 — Thương Long bành trướng vùng nước dần', () => {
  it('v0.11.3 đoạn bờ 3 ô: nhiều lượt lấn dần sang sân đối thủ', () => {
    // Thương Long Xanh ở sông trái (1,5); dâng đoạn ngang tâm (1,3)
    // ngập (0,3)(1,3)(2,3), rồi đoạn dọc tâm (1,2)... lấn sâu sân Đỏ.
    let s = bm([...SPARE(), L('thuong-long', 'm', 1, 5), P('meo', 'o', 8, 2)]);
    s = applyAction(s, floodAction(s, 1, 3, 'ngang'));
    expect(isWaterCell(s, 0, 3)).toBe(true);
    expect(isWaterCell(s, 1, 3)).toBe(true);
    expect(isWaterCell(s, 2, 3)).toBe(true);
    expect(isWaterCell(s, 1, 2)).toBe(false); // chưa lấn tới hàng 2
    expect(s.floods).toHaveLength(1);
    expect([...s.floods[0]!.cells].sort()).toEqual(['0,3', '1,3', '2,3']);
    s = applyAction(s, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    s = applyAction(s, floodAction(s, 1, 2, 'ngang'));
    expect(isWaterCell(s, 1, 2)).toBe(true);
    s = applyAction(s, { type: 'move', from: { c: 8, r: 3 }, to: { c: 8, r: 2 } });
    s = applyAction(s, floodAction(s, 1, 1, 'ngang'));
    expect(isWaterCell(s, 1, 1)).toBe(true);
    // Sự kiện thông báo mỗi lần dâng thủy triều
    expect(s.legendEvents!.some((e) => e.kind === 'mosasaur-flood')).toBe(true);
    // Thương Long bơi xuyên lãnh hải vào vệt nước đã dâng
    const targets = movesForPiece(s, find(s, 'thuong-long')!).map(
      (p) => `${p.c},${p.r}`,
    );
    expect(targets).toContain('1,1');
    expect(targets).toContain('2,4');
  });

  it('chỉ ô bẫy bất khả xâm phạm: không dâng lên bẫy được', () => {
    // Vệt nước đã lấn tới (4,2) — ô bẫy Đỏ (4,1) kề vùng nước nhưng cấm dâng.
    expect(terrainAt(4, 1, 'beastmorph')).toBe('bay');
    const tl = L('thuong-long', 'm', 1, 5);
    const s = bm([...SPARE(), tl], {
      floods: [{ legendId: tl.id, cells: ['3,3', '4,2', '3,1'] }],
    });
    const cells = floodExpandCells(s, tl).map((p) => `${p.c},${p.r}`);
    expect(cells).not.toContain('4,1'); // bẫy
    expect(cells).toContain('4,0'); // hang Đỏ dâng được
    expect(() =>
      applyAction(s, {
        type: 'skill',
        at: { c: 1, r: 5 },
        skill: 'dang-nuoc',
        target: { c: 4, r: 1 },
      }),
    ).toThrow();
  });

  it('hang ngập thành nước: Chuột vào hang địch ngập chết đuối, không tính thắng; Thương Long không bơi lên hang ngập', () => {
    const tl = L('thuong-long', 'm', 1, 5);
    const s = bm([...SPARE(), tl, P('chuot', 'm', 4, 1)], {
      floods: [{ legendId: tl.id, cells: ['4,0', '3,1'] }],
      turn: 'm',
    });
    expect(isWaterCell(s, 4, 0)).toBe(true); // hang Đỏ đã ngập
    // Thương Long không có nước bơi đáp lên ô hang ngập
    const tlTargets = movesForPiece(s, find(s, 'thuong-long')!).map(
      (p) => `${p.c},${p.r}`,
    );
    expect(tlTargets).not.toContain('4,0');
    // Chuột Xanh bơi vào hang Đỏ ngập → chết trong vùng diệt, chưa thắng
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 1 }, to: { c: 4, r: 0 } });
    expect(find(s2, 'chuot', 'm')).toBeUndefined();
    expect(s2.winner).toBeNull();
  });

  it('rừng nguyên thủy ngập thì biến mất (+1 mất), nước rút thì trở về', () => {
    // Thần Thoại: rừng tự nhiên (4,5) kề sông trái (cột 1-2, hàng 5-7).
    const base = createInitialState('than-thoai');
    expect(isNaturalForest(base, 4, 5)).toBe(true);
    const tl = L('thuong-long', 'm', 2, 6);
    const bao = P('bao', 'm', 4, 5);
    const s: GameState = {
      ...base,
      pieces: [P('voi', 'm', 0, 12), P('voi', 'o', 12, 0), tl, bao],
      turn: 'm',
    };
    expect(effectiveRank(s, bao)).toBe(6); // Báo 5 + rừng 1
    // Dâng ô rừng (4,5): Báo nhà chết đuối (hai lưỡi), rừng biến mất
    const s2 = applyAction(s, floodAction(s, 3, 5)); // đoạn ngang tâm (3,5) ngập tới rừng (4,5)
    expect(isWaterCell(s2, 4, 5)).toBe(true);
    expect(find(s2, 'bao', 'm')).toBeUndefined();
    // Quân đứng trên ô rừng ngập không còn +1
    const bao2 = P('bao', 'o', 4, 5);
    const s3: GameState = { ...s2, pieces: [...s2.pieces, bao2] };
    expect(effectiveRank(s3, bao2)).toBe(5);
    // Thương Long hết hạn → nước rút → rừng nguyên thủy trở về (+1 lại)
    const tlDying = { ...find(s2, 'thuong-long')!, lifetimeLeft: 1 };
    const s4: GameState = {
      ...s2,
      pieces: s2.pieces.map((p) => (p.slug === 'thuong-long' ? tlDying : p)),
      turn: 'm',
    };
    const s5 = applyAction(s4, { type: 'move', from: { c: 0, r: 12 }, to: { c: 0, r: 11 } });
    expect(find(s5, 'thuong-long')).toBeUndefined();
    expect(isWaterCell(s5, 4, 5)).toBe(false);
    const bao3 = P('bao', 'o', 4, 5);
    const s6: GameState = { ...s5, pieces: [...s5.pieces, bao3] };
    expect(effectiveRank(s6, bao3)).toBe(6);
  });

  it('Ma Mút xuất hiện tiêu diệt mọi Thương Long hai phe + vùng nước biến mất', () => {
    // Thần Thoại sau điểm chuyển: mỗi phe 2 thần thú — Đỏ gọi Ma Mút
    // khi chính Đỏ cũng đang có Thương Long trên bàn.
    const tlM = L('thuong-long', 'm', 1, 6);
    const tlO = L('thuong-long', 'o', 8, 6);
    const s: GameState = {
      ...createInitialState('than-thoai'),
      pieces: [P('voi', 'm', 0, 12), P('voi', 'o', 10, 0), tlM, tlO],
      floods: [
        { legendId: tlM.id, cells: ['1,4', '1,3'] },
        { legendId: tlO.id, cells: ['8,4'] },
      ],
      turn: 'o',
      spirit: { m: 0, o: 15 },
      escalated: true,
      escalatedPly: 10,
    };
    const summon = legalActions(s).find(
      (a) => a.type === 'summon' && a.species === 'ma-mut-bang',
    )!;
    const s2 = applyAction(s, summon);
    expect(find(s2, 'thuong-long')).toBeUndefined();
    expect(s2.floods).toHaveLength(0);
    expect(isWaterCell(s2, 1, 4)).toBe(false);
    expect(s2.frozen).toEqual({ L: true, R: true });
    const ev = s2.legendEvents!.find((e) => e.kind === 'mammoth-kills-mosasaur');
    expect(ev).toBeDefined();
    expect(ev!.lines.join(' ')).toContain('Thương long Xanh');
    expect(ev!.lines.join(' ')).toContain('Thương long Đỏ');
  });

  it('bảo vệ tuyệt đối sống sót: quân trên ô dâng và Thương Long trước Ma Mút', () => {
    // Hổ Xanh trong hào quang Rùa (bán kính 2) đứng ô sắp dâng → sống
    const s = bm([
      ...SPARE(),
      L('thuong-long', 'm', 1, 5),
      L('rua-co-dai', 'm', 0, 6),
      P('ho', 'm', 0, 4),
    ]);
    const s2 = applyAction(s, floodAction(s, 0, 4));
    expect(find(s2, 'ho', 'm')).toBeDefined();
    expect(isWaterCell(s2, 0, 4)).toBe(true);
    const ev = s2.legendEvents!.find((e) => e.kind === 'mosasaur-flood');
    expect(ev!.lines.join(' ')).toContain('bảo vệ tuyệt đối');

    // Thương Long Xanh được Rùa bảo vệ (cách 2) → Ma Mút Đỏ xuất hiện
    // không diệt được nó, vùng nước của nó còn nguyên.
    const tl = L('thuong-long', 'm', 1, 5);
    const s3 = bm([...SPARE(), tl, L('rua-co-dai', 'm', 1, 7)], {
      floods: [{ legendId: tl.id, cells: ['1,3'] }],
      turn: 'o',
      spirit: { m: 0, o: 15 },
    });
    const summon = legalActions(s3).find(
      (a) => a.type === 'summon' && a.species === 'ma-mut-bang',
    )!;
    const s4 = applyAction(s3, summon);
    expect(find(s4, 'thuong-long', 'm')).toBeDefined();
    expect(isWaterCell(s4, 1, 3)).toBe(true);
    const ev2 = s4.legendEvents!.find((e) => e.kind === 'mammoth-kills-mosasaur');
    expect(ev2!.lines.join(' ')).toContain('bảo vệ tuyệt đối');
  });

  it('Ma Mút đang sống thì Thương Long không triệu hồi được (sông đóng băng)', () => {
    const s = bm([...SPARE(), L('ma-mut-bang', 'o', 4, 2, 6)], {
      turn: 'm',
      spirit: { m: 30, o: 0 },
      frozen: { L: true, R: true },
      frozenBy: { L: 'o:legend:ma-mut-bang', R: 'o:legend:ma-mut-bang' },
    });
    expect(spawnCells(s, 'm', 'thuong-long')).toEqual([]);
    expect(
      legalActions(s).some(
        (a) => a.type === 'summon' && a.species === 'thuong-long',
      ),
    ).toBe(false);
  });
});
