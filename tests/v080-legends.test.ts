// ============================================================
// v0.8.0 — ĐỢT THẦN THÚ 2: NGƯU LỘC + CHIM LẠC VIỆT
// (hồ sơ Nguyen KHÓA 2026-12-14)
// - Ngưu Lộc 16🔮/7, bất động, tạo rừng 3×3 một lần khi triệu hồi
//   (tâm rừng toàn bàn từ v0.10.5), rừng theo mạng, lửa đốt rừng tạo,
//   đồng minh trong rừng/kề nó +1 không cộng dồn, bẫy thắng rừng,
//   biến hình bị chặn bởi rừng tạo.
// - Chim Lạc Việt 22🔮/4, bay ≤3 ô 8 hướng không ăn quân, dịch
//   chuyển 1 đồng minh (mọi ràng buộc) rồi biến mất; biến mất là
//   thần thú đầu tiên rời bàn ở Thần Thoại → ĐIỂM CHUYỂN.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  canCapture,
  createInitialState,
  effectiveRank,
  isAnyForest,
  isCreatedForest,
  isNaturalForest,
  legalActions,
  movesForPiece,
  spawnCells,
  transformMovesForPiece,
  type Action,
  type GameState,
  type PieceState,
  type Side,
  type SkillAction,
  type SummonAction,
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
): PieceState {
  return P(slug, side, c, r, {
    kind: 'legend',
    lifetimeLeft,
    summonedPly: -99,
    skillsUsed: {},
  });
}
function bm(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  const base = createInitialState('beastmorph');
  return { ...base, pieces, ...patch };
}
function mythic(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  const base = createInitialState('than-thoai');
  return { ...base, pieces, ...patch };
}
const has = (cells: { c: number; r: number }[], c: number, r: number): boolean =>
  cells.some((p) => p.c === c && p.r === r);
const summonsOf = (s: GameState, species: string): SummonAction[] =>
  legalActions(s).filter(
    (a): a is SummonAction => a.type === 'summon' && a.species === species,
  );
const teleportsOf = (s: GameState): SkillAction[] =>
  legalActions(s).filter(
    (a): a is SkillAction => a.type === 'skill' && a.skill === 'dich-chuyen',
  );

describe('v0.8.0 — roster + giá + tầng', () => {
  it('Cổ điển không có triệu hồi; Beastmorph + Thần Thoại có cả hai, không bị khóa cổ thần', () => {
    const classic = createInitialState('classic');
    expect(legalActions(classic).some((a) => a.type === 'summon')).toBe(false);

    const rich = { spirit: { m: 30, o: 30 } };
    const s = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], rich);
    expect(summonsOf(s, 'nguu-loc').length).toBeGreaterThan(0);
    expect(summonsOf(s, 'chim-lac-viet').length).toBeGreaterThan(0);

    // Thần Thoại TRƯỚC điểm chuyển: cổ thần (Rồng) bị khóa, 2 loài mới thì không.
    const t = mythic([P('voi', 'm', 0, 12), P('voi', 'o', 0, 0)], rich);
    expect(t.escalated).toBe(false);
    expect(spawnCells(t, 'm', 'rong')).toHaveLength(0);
    expect(spawnCells(t, 'm', 'nguu-loc').length).toBeGreaterThan(0);
    expect(spawnCells(t, 'm', 'chim-lac-viet').length).toBeGreaterThan(0);
    expect(summonsOf(t, 'nguu-loc').length).toBeGreaterThan(0);
    expect(summonsOf(t, 'chim-lac-viet').length).toBeGreaterThan(0);
  });

  it('triệu hồi trừ đúng giá + đặt đúng thời gian sống (18🔮/7 v0.11.1 và 22🔮/4)', () => {
    const s = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      spirit: { m: 30, o: 0 },
    });
    const nguu = summonsOf(s, 'nguu-loc').find(
      (a) => a.at.c === 1 && a.at.r === 9 && a.forestCenter?.c === 4 && a.forestCenter?.r === 7,
    )!;
    const afterNguu = applyAction(s, nguu);
    expect(afterNguu.spirit.m).toBe(12);
    const deer = afterNguu.pieces.find((p) => p.slug === 'nguu-loc')!;
    expect(deer.lifetimeLeft).toBe(7);

    const chim = summonsOf(s, 'chim-lac-viet')[0]!;
    const afterChim = applyAction(s, chim);
    expect(afterChim.spirit.m).toBe(8);
    expect(afterChim.pieces.find((p) => p.slug === 'chim-lac-viet')!.lifetimeLeft).toBe(4);
  });
});

describe('Ngưu Lộc — tạo rừng khi triệu hồi', () => {
  const base = () =>
    bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], { spirit: { m: 30, o: 0 } });

  it('rừng 5×5 quanh tâm đã chọn (v0.11.1), gắn với chủ rừng + phe', () => {
    const s = base();
    const a = summonsOf(s, 'nguu-loc').find(
      (x) => x.at.c === 1 && x.at.r === 9 && x.forestCenter?.c === 4 && x.forestCenter?.r === 7,
    )!;
    const after = applyAction(s, a);
    expect(after.legendForests).toHaveLength(1);
    expect(after.legendForests[0]!.side).toBe('m');
    expect(after.legendForests[0]!.cells).toHaveLength(21); // 25 - 4 ô sông
    for (let c = 3; c <= 5; c++)
      for (let r = 6; r <= 8; r++) expect(isCreatedForest(after, c, r)).toBe(true);
    expect(isCreatedForest(after, 2, 7)).toBe(true);
    expect(isCreatedForest(after, 6, 9)).toBe(true);
    expect(isCreatedForest(after, 2, 5)).toBe(false); // sông
    expect(after.forestOrigins['4,7']).toBe('legend');
  });

  it('ô chồng sông không thành rừng; ô hang không thành rừng; phủ ô bẫy được', () => {
    const s = base();
    // Tâm (2,5): khối 0..4 × 3..7 — ô sông (cột 1–2, hàng 4–6) bị loại.
    const river = summonsOf(s, 'nguu-loc').find(
      (x) => x.at.c === 1 && x.at.r === 9 && x.forestCenter?.c === 2 && x.forestCenter?.r === 5,
    )!;
    const afterRiver = applyAction(s, river);
    expect([...afterRiver.legendForests[0]!.cells].sort()).toEqual([
      '0,3', '0,4', '0,5', '0,6', '0,7', '1,3', '1,7', '2,3', '2,7',
      '3,3', '3,4', '3,5', '3,6', '3,7', '4,3', '4,4', '4,5', '4,6', '4,7',
    ]);

    // Tâm (4,9): khối 2..6 × 7..10 — hang Xanh (4,10) bị loại, ô bẫy được phủ.
    const trap = summonsOf(s, 'nguu-loc').find(
      (x) => x.at.c === 1 && x.at.r === 9 && x.forestCenter?.c === 4 && x.forestCenter?.r === 9,
    )!;
    const afterTrap = applyAction(s, trap);
    expect(isCreatedForest(afterTrap, 4, 10)).toBe(false); // hang
    expect(isCreatedForest(afterTrap, 3, 10)).toBe(true); // bẫy
    expect(isCreatedForest(afterTrap, 5, 10)).toBe(true); // bẫy
    expect(isCreatedForest(afterTrap, 4, 9)).toBe(true); // bẫy
    expect(afterTrap.legendForests[0]!.cells).toHaveLength(19);
  });

  it('v0.10.5: tâm rừng xa Ngưu Lộc vẫn hợp lệ; thiếu tâm vẫn ném lỗi', () => {
    const s = base();
    // Từ tế đàn (1,9), tâm (4,4) cách Chebyshev 5 — trước v0.10.5 bị cấm.
    expect(
      summonsOf(s, 'nguu-loc').some(
        (x) => x.at.c === 1 && x.at.r === 9 && x.forestCenter?.c === 4 && x.forestCenter?.r === 4,
      ),
    ).toBe(true);
    const after = applyAction(s, {
      type: 'summon',
      species: 'nguu-loc',
      at: { c: 1, r: 9 },
      forestCenter: { c: 4, r: 4 },
    });
    expect(after.legendForests[0]?.cells.length).toBeGreaterThan(0);
    expect(() =>
      applyAction(s, { type: 'summon', species: 'nguu-loc', at: { c: 1, r: 9 } }),
    ).toThrow();
    // Loài khác kèm tâm rừng cũng bị chặn.
    expect(() =>
      applyAction(s, {
        type: 'summon',
        species: 'rua-co-dai',
        at: { c: 1, r: 9 },
        forestCenter: { c: 4, r: 7 },
      }),
    ).toThrow();
  });

  it('Ngưu Lộc không có nước đi', () => {
    const deer = L('nguu-loc', 'm', 1, 9, 7);
    const s = bm([deer, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      summonedSpecies: { m: ['nguu-loc'], o: [] },
    });
    expect(movesForPiece(s, deer)).toHaveLength(0);
    expect(
      legalActions(s).some((a) => a.type === 'move' && a.from.c === 1 && a.from.r === 9),
    ).toBe(false);
  });
});

describe('Ngưu Lộc — +1 cấp, không cộng dồn, bẫy thắng rừng', () => {
  function forestState(pieces: PieceState[], cells: string[]): GameState {
    return bm(pieces, {
      legendForests: [{ legendId: 'deer-1', side: 'm', cells }],
      forestOrigins: Object.fromEntries(cells.map((k) => [k, 'legend' as const])),
      summonedSpecies: { m: ['nguu-loc'], o: [] },
    });
  }

  it('đồng minh trong rừng +1; kề Ngưu Lộc +1; cả hai vẫn chỉ +1; địch trong rừng không được gì', () => {
    const deer = L('nguu-loc', 'm', 1, 9, 7);
    deer.id = 'deer-1';
    const inForest = P('meo', 'm', 4, 7); // trong rừng, xa Ngưu Lộc
    const adjacent = P('meo', 'm', 2, 9); // kề Ngưu Lộc, ngoài rừng
    const both = P('meo', 'm', 2, 8); // kề Ngưu Lộc + trong rừng (rừng phủ 2,8)
    const foeInForest = P('meo', 'o', 5, 7); // địch đứng trong rừng của Xanh
    const s = forestState(
      [deer, inForest, adjacent, both, foeInForest, P('voi', 'o', 0, 0)],
      ['4,7', '2,8', '5,7'],
    );
    expect(effectiveRank(s, inForest)).toBe(3);
    expect(effectiveRank(s, adjacent)).toBe(3);
    expect(effectiveRank(s, both)).toBe(3); // KHÔNG cộng dồn thành 4
    expect(effectiveRank(s, foeInForest)).toBe(2);
  });

  it('rừng tự nhiên + rừng tạo chồng nhau vẫn chỉ +1 (Thần Thoại)', () => {
    const deer = L('nguu-loc', 'm', 1, 11, 7);
    deer.id = 'deer-1';
    const cat = P('meo', 'm', 3, 5); // ô rừng tự nhiên cụm A
    const base = mythic([deer, cat, P('voi', 'o', 0, 0)], {
      legendForests: [{ legendId: 'deer-1', side: 'm', cells: ['3,5'] }],
      summonedSpecies: { m: ['nguu-loc'], o: [] },
    });
    expect(isNaturalForest(base, 3, 5)).toBe(true);
    expect(isCreatedForest(base, 3, 5)).toBe(true);
    expect(effectiveRank(base, cat)).toBe(3); // 2 + 1, không phải 2 + 2
  });

  it('BẪY THẮNG RỪNG: quân trên ô vừa bẫy địch vừa rừng thì cấp hiệu dụng 0', () => {
    const deer = L('nguu-loc', 'm', 1, 9, 7);
    deer.id = 'deer-1';
    const cat = P('meo', 'm', 3, 0); // bẫy Đỏ + rừng tạo của Xanh
    const s = forestState([deer, cat, P('voi', 'o', 0, 0)], ['3,0']);
    expect(effectiveRank(s, cat)).toBe(0);
  });

  it('+1 đổi kết quả ăn quân; Chuột trong rừng vẫn ăn Voi', () => {
    const deer = L('nguu-loc', 'm', 1, 9, 7);
    deer.id = 'deer-1';
    const cat = P('meo', 'm', 4, 7);
    const wolf = P('soi', 'o', 4, 6);
    const rat = P('chuot', 'm', 5, 7);
    const elephant = P('voi', 'o', 5, 6);
    const s = forestState([deer, cat, wolf, rat, elephant], ['4,7', '5,7']);
    expect(canCapture(s, cat, wolf)).toBe(true); // Mèo 2+1 ≥ Sói 3
    expect(canCapture(s, rat, elephant)).toBe(true); // luật loài
    const noForest = bm([cat, wolf]);
    expect(canCapture(noForest, cat, wolf)).toBe(false); // 2 < 3 khi không rừng
  });

  it('biến hình không vào/ăn/trượt qua rừng tạo', () => {
    const deer = L('nguu-loc', 'm', 1, 9, 7);
    deer.id = 'deer-1';
    const dog = P('cho', 'm', 4, 9);
    const foeInForest = P('meo', 'o', 4, 7);
    const s = forestState([deer, dog, foeInForest, P('voi', 'o', 0, 0)], [
      '3,7', '4,7', '5,7', '3,8', '4,8', '5,8',
    ]);
    const xe = transformMovesForPiece(s, dog, 'xe');
    expect(has(xe, 4, 8)).toBe(false); // không vào rừng
    expect(has(xe, 4, 7)).toBe(false); // không ăn quân trong rừng
    expect(has(xe, 4, 6)).toBe(false); // không trượt xuyên rừng
    expect(has(xe, 3, 9)).toBe(true); // hướng khác vẫn đi được
  });
});

describe('Ngưu Lộc — rừng theo mạng + lửa đốt rừng tạo', () => {
  function deerState(extra: PieceState[] = [], patch: Partial<GameState> = {}): GameState {
    const deer = L('nguu-loc', 'm', 1, 9, 7);
    deer.id = 'deer-1';
    const cells = ['3,6', '4,6', '5,6', '3,7', '4,7', '5,7', '3,8', '4,8', '5,8'];
    return bm([deer, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0), ...extra], {
      legendForests: [{ legendId: 'deer-1', side: 'm', cells }],
      forestOrigins: Object.fromEntries(cells.map((k) => [k, 'legend' as const])),
      summonedSpecies: { m: ['nguu-loc'], o: [] },
      ...patch,
    });
  }

  it('Ngưu Lộc bị hạ → rừng tan sạch', () => {
    const dragon = L('rong', 'o', 1, 6, 5); // bay thẳng dọc 3 ô đáp lên (1,9) ăn Ngưu Lộc
    const s = deerState([dragon], {
      turn: 'o',
      summonedSpecies: { m: ['nguu-loc'], o: ['rong'] },
    });
    const kill = legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 1 && a.from.r === 6 && a.to.c === 1 && a.to.r === 9,
    )!;
    const after = applyAction(s, kill);
    expect(after.pieces.some((p) => p.slug === 'nguu-loc')).toBe(false);
    expect(after.legendForests).toHaveLength(0);
    expect(isAnyForest(after, 4, 7)).toBe(false);
    expect(after.forestOrigins['4,7']).toBeUndefined();
  });

  it('Ngưu Lộc hết hạn → rừng tan', () => {
    const s = deerState();
    s.pieces.find((p) => p.slug === 'nguu-loc')!.lifetimeLeft = 1;
    const move = legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 0 && a.from.r === 10,
    )!;
    const after = applyAction(s, move); // Xanh đi xong → Ngưu Lộc trừ lượt → hết hạn
    expect(after.pieces.some((p) => p.slug === 'nguu-loc')).toBe(false);
    expect(after.legendForests).toHaveLength(0);
  });

  it('lửa Rồng đốt mất ô rừng tạo trong vùng lửa, ô ngoài vùng còn nguyên', () => {
    const dragon = L('rong', 'o', 4, 5, 5);
    const s = deerState([dragon], {
      turn: 'o',
      summonedSpecies: { m: ['nguu-loc'], o: ['rong'] },
    });
    const fire: Action = {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    };
    const after = applyAction(s, fire);
    // 8 ô kề (4,5) phủ hàng 6 của rừng (3,6)(4,6)(5,6) → cháy mất.
    expect(isCreatedForest(after, 3, 6)).toBe(false);
    expect(isCreatedForest(after, 4, 6)).toBe(false);
    expect(isCreatedForest(after, 5, 6)).toBe(false);
    // Hàng 7–8 ngoài vùng lửa → còn.
    expect(isCreatedForest(after, 4, 7)).toBe(true);
    expect(isCreatedForest(after, 4, 8)).toBe(true);
    expect(after.legendForests[0]!.cells).toHaveLength(6);
  });

  it('lửa KHÔNG đốt rừng tự nhiên; lớp tạo phủ trên rừng tự nhiên cháy thì địa hình còn', () => {
    const deer = L('nguu-loc', 'm', 1, 11, 7);
    deer.id = 'deer-1';
    const dragon = L('rong', 'o', 4, 4, 5);
    const cells = [
      '4,4', '5,4', '6,4', '4,5', '5,5', '6,5', '4,6', '5,6', '6,6',
    ];
    const s = mythic([deer, dragon, P('voi', 'm', 0, 12), P('voi', 'o', 0, 0)], {
      turn: 'o',
      escalated: true,
      legendForests: [{ legendId: 'deer-1', side: 'm', cells }],
      summonedSpecies: { m: ['nguu-loc'], o: ['rong'] },
    });
    // (4,5) + (4,6) là rừng tự nhiên cụm A mang thêm lớp tạo.
    expect(isNaturalForest(s, 4, 5)).toBe(true);
    expect(isCreatedForest(s, 4, 5)).toBe(true);
    const after = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 4 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    // Lớp tạo trong vùng lửa (3..5 × 3..5) mất: (4,4)(5,4)(4,5)(5,5).
    expect(isCreatedForest(after, 5, 5)).toBe(false);
    expect(isCreatedForest(after, 4, 5)).toBe(false);
    // Nhưng rừng TỰ NHIÊN ở (4,5) và (3,5) còn nguyên địa hình.
    expect(isNaturalForest(after, 4, 5)).toBe(true);
    expect(isNaturalForest(after, 3, 5)).toBe(true);
    expect(after.forestOrigins['4,5']).toBe('natural');
    // Lớp tạo ngoài vùng lửa còn: (4,4) ô của chính Rồng không cháy +
    // (6,4)(6,5)(4,6)(5,6)(6,6).
    expect(isCreatedForest(after, 6, 5)).toBe(true);
    expect(isCreatedForest(after, 4, 6)).toBe(true);
    expect(after.legendForests[0]!.cells).toHaveLength(6);
  });
});

describe('Chim Lạc Việt — bay không ăn quân', () => {
  it('bay ≤3 ô 8 hướng, qua sông, đáp ô sông được; không đáp ô có quân/hang; quá 3 ô không được', () => {
    const bird = L('chim-lac-viet', 'm', 4, 5, 4);
    const foe = P('meo', 'o', 4, 6);
    const ally = P('meo', 'm', 5, 5);
    const s = bm([bird, foe, ally, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      summonedSpecies: { m: ['chim-lac-viet'], o: [] },
    });
    const targets = movesForPiece(s, bird);
    expect(has(targets, 7, 8)).toBe(true); // chéo 3 ô
    expect(has(targets, 4, 2)).toBe(true); // thẳng 3 ô
    expect(has(targets, 2, 5)).toBe(true); // đáp xuống sông
    expect(has(targets, 1, 5)).toBe(true); // sông xa 3 ô
    expect(has(targets, 4, 6)).toBe(false); // ô địch — KHÔNG ăn quân
    expect(has(targets, 5, 5)).toBe(false); // ô đồng minh
    expect(has(targets, 4, 9)).toBe(false); // xa 4 ô
    // Hang: chim ở (4,3) không đáp vào hang Đỏ (4,0) dù đúng 3 ô.
    const bird2 = L('chim-lac-viet', 'm', 4, 3, 4);
    const s2 = bm([bird2, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    expect(has(movesForPiece(s2, bird2), 4, 0)).toBe(false);
  });

  it('hết hạn 4 lượt thì biến mất (không dùng kỹ năng)', () => {
    const bird = L('chim-lac-viet', 'm', 4, 5, 1);
    const s = bm([bird, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      summonedSpecies: { m: ['chim-lac-viet'], o: [] },
    });
    const move = legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 0 && a.from.r === 10,
    )!;
    const after = applyAction(s, move);
    expect(after.pieces.some((p) => p.slug === 'chim-lac-viet')).toBe(false);
  });
});

describe('Chim Lạc Việt — dịch chuyển đồng minh', () => {
  function birdState(patch: Partial<GameState> = {}): GameState {
    const bird = L('chim-lac-viet', 'm', 4, 5, 4);
    const cat = P('meo', 'm', 3, 8);
    const rat = P('chuot', 'm', 1, 5); // đang ở sông
    const dog = P('cho', 'm', 5, 8);
    const foe = P('ho', 'o', 4, 2);
    return bm([bird, cat, rat, dog, foe, P('voi', 'o', 0, 0)], {
      summonedSpecies: { m: ['chim-lac-viet'], o: [] },
      ...patch,
    });
  }

  it('đích hợp lệ: trừ hang/bẫy/ô có quân, cùng môi trường; không chở thần thú', () => {
    const s = birdState();
    const acts = teleportsOf(s);
    expect(acts.length).toBeGreaterThan(0);
    // Không hành động nào chở chính Chim Lạc Việt (thần thú).
    expect(acts.some((a) => a.passenger?.c === 4 && a.passenger?.r === 5)).toBe(false);
    const catDests = acts
      .filter((a) => a.passenger?.c === 3 && a.passenger?.r === 8)
      .map((a) => a.target!);
    expect(has(catDests, 4, 0)).toBe(false); // hang Đỏ
    expect(has(catDests, 4, 10)).toBe(false); // hang Xanh
    expect(has(catDests, 4, 1)).toBe(false); // bẫy Đỏ
    expect(has(catDests, 4, 9)).toBe(false); // bẫy Xanh
    expect(has(catDests, 4, 2)).toBe(false); // ô địch đang đứng
    expect(has(catDests, 1, 5)).toBe(false); // nước — khác môi trường với Mèo trên đất
    expect(has(catDests, 4, 3)).toBe(true); // đất trống thường
    const ratDests = acts
      .filter((a) => a.passenger?.c === 1 && a.passenger?.r === 5)
      .map((a) => a.target!);
    expect(ratDests.length).toBeGreaterThan(0);
    expect(has(ratDests, 2, 6)).toBe(true); // nước → nước
    expect(has(ratDests, 3, 8)).toBe(false); // đất — khác môi trường (và đang có Mèo)
    expect(has(ratDests, 4, 3)).toBe(false); // đất trống vẫn không được
  });

  it('quân kiệt sức không thả vào rừng; quân thường thả vào rừng được', () => {
    const s0 = birdState();
    const dog = s0.pieces.find((p) => p.slug === 'cho')!;
    const s: GameState = {
      ...s0,
      exhausted: [dog.id],
      legendForests: [{ legendId: 'deer-x', side: 'm', cells: ['6,8', '6,9'] }],
      forestOrigins: { '6,8': 'legend', '6,9': 'legend' },
    };
    const acts = teleportsOf(s);
    const dogDests = acts
      .filter((a) => a.passenger?.c === 5 && a.passenger?.r === 8)
      .map((a) => a.target!);
    expect(has(dogDests, 6, 8)).toBe(false); // kiệt sức + rừng tạo → cấm
    expect(has(dogDests, 6, 7)).toBe(true); // ô đất thường vẫn được
    const catDests = acts
      .filter((a) => a.passenger?.c === 3 && a.passenger?.r === 8)
      .map((a) => a.target!);
    expect(has(catDests, 6, 8)).toBe(true); // quân thường vào rừng được
  });

  it('dùng kỹ năng: quân tới đích, Chim Lạc Việt biến mất ngay, tốn lượt', () => {
    const s = birdState();
    const act = teleportsOf(s).find(
      (a) =>
        a.passenger?.c === 3 && a.passenger?.r === 8 && a.target?.c === 4 && a.target?.r === 3,
    )!;
    const after = applyAction(s, act);
    const cat = after.pieces.find((p) => p.slug === 'meo' && p.side === 'm')!;
    expect([cat.c, cat.r]).toEqual([4, 3]);
    expect(after.pieces.some((p) => p.slug === 'chim-lac-viet')).toBe(false);
    expect(after.turn).toBe('o');
  });

  it('đích không hợp lệ bị apply chặn (hang / khác môi trường / chở thần thú)', () => {
    const s = birdState();
    const mk = (passenger: { c: number; r: number }, target: { c: number; r: number }): Action => ({
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'dich-chuyen',
      passenger,
      target,
    });
    expect(() => applyAction(s, mk({ c: 3, r: 8 }, { c: 4, r: 0 }))).toThrow(); // hang
    expect(() => applyAction(s, mk({ c: 3, r: 8 }, { c: 1, r: 4 }))).toThrow(); // đất→nước
    expect(() => applyAction(s, mk({ c: 4, r: 5 }, { c: 4, r: 3 }))).toThrow(); // chở thần thú
    expect(() => applyAction(s, mk({ c: 4, r: 2 }, { c: 4, r: 3 }))).toThrow(); // chở quân địch
  });

  it('Chim Lạc Việt bị trói (bẫy địch) thì không dùng kỹ năng được', () => {
    const s0 = birdState();
    const bird = s0.pieces.find((p) => p.slug === 'chim-lac-viet')!;
    const s: GameState = { ...s0, rooted: [bird.id] };
    expect(teleportsOf(s)).toHaveLength(0);
  });

  it('Thần Thoại: Chim Lạc biến mất là thần thú đầu tiên rời bàn → ĐIỂM CHUYỂN', () => {
    const bird = L('chim-lac-viet', 'm', 5, 8, 4);
    const cat = P('meo', 'm', 3, 10);
    const s = mythic([bird, cat, P('voi', 'm', 0, 12), P('voi', 'o', 0, 0)], {
      summonedSpecies: { m: ['chim-lac-viet'], o: [] },
    });
    expect(s.escalated).toBe(false);
    const act = teleportsOf(s).find(
      (a) => a.passenger?.c === 3 && a.passenger?.r === 10,
    )!;
    const after = applyAction(s, act);
    expect(after.pieces.some((p) => p.slug === 'chim-lac-viet')).toBe(false);
    expect(after.escalated).toBe(true);
  });
});
