// ============================================================
// v0.9.0 — ĐỢT THẦN THÚ 3: HỒ LY CHÍN ĐUÔI + ĐỊA LONG
// (hồ sơ Nguyen KHÓA 2026-12-09)
// - Hồ Ly 20🔮/6: đi thẳng/ngang 2 + chéo 1 xuyên quân; HOÁN ĐỔI
//   toàn bàn cùng môi trường trừ quân trong hang, xuyên bảo vệ
//   tuyệt đối; ĐUÔI THẾ MẠNG thoát chết tối đa 3 lần; ngoại lệ
//   duy nhất: quân thường cấp ≥4 ăn được nó.
// - Địa Long (v0.9.0: 15🔮/8 bò 1 ô; v0.10.9 thiết kế lại 18🔮/7
//   đi 3 ô xuyên quân, đào đích toàn bàn, chờ một lượt rồi chui):
//   cả hai phe chui được, hang theo mạng của nó.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  burrowMouthCells,
  canCapture,
  createInitialState,
  legalActions,
  movesForPiece,
  spawnCells,
  swapTargets,
  transformMovesForPiece,
  type Action,
  type GameState,
  type PieceState,
  type Side,
  type SkillAction,
  type SummonAction,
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
const skillsOf = (s: GameState, skill: string): SkillAction[] =>
  legalActions(s).filter(
    (a): a is SkillAction => a.type === 'skill' && a.skill === skill,
  );
const findPiece = (s: GameState, slug: string, side?: Side) =>
  s.pieces.find((p) => p.slug === slug && (!side || p.side === side));

describe('v0.9.0 — roster + giá + tầng', () => {
  it('Cổ điển không có triệu hồi; Beastmorph + Thần Thoại có cả hai, không bị khóa cổ thần', () => {
    const classic = createInitialState('classic');
    expect(legalActions(classic).some((a) => a.type === 'summon')).toBe(false);

    const rich = { spirit: { m: 30, o: 30 } };
    const s = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], rich);
    expect(summonsOf(s, 'ho-ly').length).toBeGreaterThan(0);
    expect(summonsOf(s, 'dia-long').length).toBeGreaterThan(0);

    const t = mythic([P('voi', 'm', 0, 12), P('voi', 'o', 0, 0)], rich);
    expect(t.escalated).toBe(false);
    expect(spawnCells(t, 'm', 'rong')).toHaveLength(0); // cổ thần vẫn khóa
    expect(spawnCells(t, 'm', 'ho-ly').length).toBeGreaterThan(0);
    expect(spawnCells(t, 'm', 'dia-long').length).toBeGreaterThan(0);
  });

  it('triệu hồi trừ đúng giá + thời gian sống; Hồ Ly xuất hiện đủ 3 đuôi', () => {
    const s = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      spirit: { m: 30, o: 0 },
    });
    const afterFox = applyAction(s, summonsOf(s, 'ho-ly')[0]!);
    expect(afterFox.spirit.m).toBe(10);
    const fox = findPiece(afterFox, 'ho-ly')!;
    expect(fox.lifetimeLeft).toBe(6);
    expect(fox.tailsLeft).toBe(3);

    const afterWorm = applyAction(s, summonsOf(s, 'dia-long')[0]!);
    expect(afterWorm.spirit.m).toBe(12); // v0.10.9: giá 18🔮
    expect(findPiece(afterWorm, 'dia-long')!.lifetimeLeft).toBe(7);
  });
});

describe('Hồ Ly — di chuyển', () => {
  it('thẳng/ngang 2 ô, chéo 1 ô, đi xuyên quân ở ô giữa', () => {
    const fox = L('ho-ly', 'm', 4, 7);
    const s = bm([
      fox,
      P('meo', 'm', 4, 6), // quân mình chắn ô giữa phía trên
      P('voi', 'o', 4, 5), // địch sau lưng quân mình — vẫn ăn được nhờ xuyên
      P('voi', 'm', 0, 10),
      P('meo', 'o', 0, 0),
    ]);
    const moves = movesForPiece(s, fox);
    expect(has(moves, 4, 5)).toBe(true); // xuyên qua (4,6) ăn Voi
    expect(has(moves, 4, 6)).toBe(false); // ô quân mình không đáp được
    expect(has(moves, 4, 9)).toBe(true); // thẳng 2 xuống
    expect(has(moves, 2, 7)).toBe(true); // ngang 2
    expect(has(moves, 6, 7)).toBe(true);
    expect(has(moves, 3, 6)).toBe(true); // chéo 1
    expect(has(moves, 2, 5)).toBe(false); // chéo 2 không được
    expect(has(moves, 4, 4)).toBe(false); // thẳng 3 không được
  });

  it('không đáp xuống sông, không vào hang; ăn được thần thú địch', () => {
    const fox = L('ho-ly', 'm', 3, 5);
    const s = bm([
      fox,
      L('rong', 'o', 3, 3),
      P('voi', 'm', 0, 10),
      P('voi', 'o', 0, 0),
    ]);
    const moves = movesForPiece(s, fox);
    expect(has(moves, 2, 5)).toBe(false); // sông
    expect(has(moves, 3, 3)).toBe(true); // ăn Rồng cách 2 ô thẳng

    const fox2 = L('ho-ly', 'm', 4, 2);
    const s2 = bm([fox2, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    expect(has(movesForPiece(s2, fox2), 4, 0)).toBe(false); // hang địch
  });
});

describe('Hồ Ly — ngoại lệ bị quân thường ăn', () => {
  const setup = (attackerSlug: string) => {
    const fox = L('ho-ly', 'o', 4, 7);
    const atk = P(attackerSlug, 'm', 4, 8);
    const s = bm([fox, atk, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    return { s, fox, atk };
  };

  it('cấp ≥4 (Chó/Báo/Hổ/Sư tử/Voi) ăn được; cấp 1–3 không', () => {
    for (const slug of ['cho', 'bao', 'ho', 'su-tu', 'voi']) {
      const { s, fox, atk } = setup(slug);
      expect(canCapture(s, atk, fox)).toBe(true);
      expect(has(movesForPiece(s, atk), 4, 7)).toBe(true);
    }
    for (const slug of ['soi', 'meo', 'chuot']) {
      const { s, fox, atk } = setup(slug);
      expect(canCapture(s, atk, fox)).toBe(false);
      expect(has(movesForPiece(s, atk), 4, 7)).toBe(false);
    }
  });

  it('v0.11.0: quân biến hình ăn được Hồ Ly; bảo vệ tuyệt đối chặn cả cấp ≥4', () => {
    const { s, atk } = setup('voi');
    const rich = { ...s, energy: { m: 12, o: 0 } };
    expect(has(transformMovesForPiece(rich, atk, 'vua'), 4, 7)).toBe(true);
    expect(has(transformMovesForPiece(rich, atk, 'xe'), 4, 7)).toBe(true);

    // Hồ Ly trong hào quang Rùa phe nó → Chó cũng không ăn được.
    const fox = L('ho-ly', 'o', 4, 7);
    const cho = P('cho', 'm', 4, 8);
    const s2 = bm([
      fox,
      cho,
      L('rua-co-dai', 'o', 3, 6),
      P('voi', 'm', 0, 10),
      P('voi', 'o', 0, 0),
    ]);
    expect(canCapture(s2, cho, fox)).toBe(false);
  });
});

describe('Hồ Ly — Đuôi Thế Mạng', () => {
  it('bị quân thường ăn: cắt đuôi thoát, kẻ tấn công đáp ô cũ không ăn được gì', () => {
    const fox = L('ho-ly', 'o', 4, 7);
    const cho = P('cho', 'm', 4, 8);
    const s = bm([fox, cho, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    const foxAfter = findPiece(after, 'ho-ly')!;
    expect(foxAfter).toBeDefined();
    expect([foxAfter.c, foxAfter.r]).toEqual([5, 7]); // hướng thoát đầu tiên [1,0]
    expect(foxAfter.tailsLeft).toBe(2);
    const choAfter = findPiece(after, 'cho')!;
    expect([choAfter.c, choAfter.r]).toEqual([4, 7]);
    expect(after.lostPieces.o).toHaveLength(0);
    expect(after.energy.m).toBe(1); // chỉ ⚡ đi thường, không ⚡ ăn quân
  });

  it('bị thần thú ăn cũng thoát; hết đuôi thì chết như thường', () => {
    const fox = L('ho-ly', 'o', 4, 7, 5, { tailsLeft: 1 });
    const trex = L('t-rex', 'm', 4, 8);
    const s = bm([fox, trex, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const path = [{ c: 4, r: 7 }];
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
      path,
    });
    expect(findPiece(after, 'ho-ly')!.tailsLeft).toBe(0);

    // Lần bị ăn tiếp theo (hết đuôi) → chết.
    const fox2 = L('ho-ly', 'o', 4, 7, 5, { tailsLeft: 0 });
    const cho = P('cho', 'm', 4, 8);
    const s2 = bm([fox2, cho, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after2 = applyAction(s2, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect(findPiece(after2, 'ho-ly')).toBeUndefined();
  });

  it('không còn ô trống kề hợp lệ thì chết dù còn đuôi', () => {
    const fox = L('ho-ly', 'o', 4, 7);
    const cho = P('cho', 'm', 4, 8);
    const fillers = [
      [5, 7], [3, 7], [4, 6], [5, 8], [3, 8], [5, 6], [3, 6],
    ].map(([c, r]) => P('meo', 'o', c!, r!));
    const s = bm([fox, cho, ...fillers, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect(findPiece(after, 'ho-ly')).toBeUndefined();
    expect([findPiece(after, 'cho')!.c, findPiece(after, 'cho')!.r]).toEqual([4, 7]);
  });

  it('lửa Rồng diện rộng cũng kích hoạt đuôi; ô thoát không nằm trong vùng lửa', () => {
    const rong = L('rong', 'm', 4, 7);
    const fox = L('ho-ly', 'o', 4, 6);
    const s = bm([rong, fox, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 7 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    const foxAfter = findPiece(after, 'ho-ly')!;
    expect([foxAfter.c, foxAfter.r]).toEqual([4, 5]); // ra khỏi vùng lửa 8 ô kề
    expect(foxAfter.tailsLeft).toBe(2);
  });

  it('đang bảo vệ tuyệt đối thì lửa không tốn đuôi', () => {
    const rong = L('rong', 'm', 4, 7);
    const fox = L('ho-ly', 'o', 4, 6);
    const rua = L('rua-co-dai', 'o', 3, 5);
    const s = bm([rong, fox, rua, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 7 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    const foxAfter = findPiece(after, 'ho-ly')!;
    expect([foxAfter.c, foxAfter.r]).toEqual([4, 6]);
    expect(foxAfter.tailsLeft).toBe(3);
  });

  it('ăn chuỗi T-Rex: Hồ Ly thoát, chuỗi vẫn ăn tiếp mắt xích sau', () => {
    const trex = L('t-rex', 'm', 4, 8);
    const fox = L('ho-ly', 'o', 4, 7);
    const meo = P('meo', 'o', 4, 6);
    const s = bm([trex, fox, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 6 },
      path: [
        { c: 4, r: 7 },
        { c: 4, r: 6 },
      ],
    });
    expect([findPiece(after, 't-rex')!.c, findPiece(after, 't-rex')!.r]).toEqual([4, 6]);
    expect([findPiece(after, 'ho-ly')!.c, findPiece(after, 'ho-ly')!.r]).toEqual([5, 7]);
    expect(after.lostPieces.o).toContain('meo');
  });

  it('đớp bờ Thương Long cũng kích hoạt đuôi', () => {
    const shark = L('thuong-long', 'm', 1, 5);
    const fox = L('ho-ly', 'o', 0, 5);
    const s = bm([shark, fox, P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)]);
    const bite = legalActions(s).find(
      (a): a is Extract<Action, { type: 'move' }> =>
        a.type === 'move' && a.to.c === 0 && a.to.r === 5 && !!a.endAt,
    )!;
    expect(bite).toBeDefined();
    const after = applyAction(s, bite);
    const foxAfter = findPiece(after, 'ho-ly')!;
    expect([foxAfter.c, foxAfter.r]).toEqual([0, 6]);
    expect(foxAfter.tailsLeft).toBe(2);
    expect([findPiece(after, 'thuong-long')!.c, findPiece(after, 'thuong-long')!.r]).toEqual([1, 5]);
  });

  it('bước vào ô cháy cũng cắt đuôi thoát; hết hạn tồn tại thì không', () => {
    const fox = L('ho-ly', 'm', 4, 8);
    const s = bm([fox, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      burning: [{ c: 4, r: 7, owner: 'o', turnsLeft: 2 }],
    });
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    const foxAfter = findPiece(after, 'ho-ly')!;
    expect([foxAfter.c, foxAfter.r]).toEqual([5, 7]);
    expect(foxAfter.tailsLeft).toBe(2);

    // Hết hạn: còn đủ đuôi vẫn rời bàn.
    const fox2 = L('ho-ly', 'm', 4, 7, 1);
    const voi = P('voi', 'm', 0, 10);
    const s2 = bm([fox2, voi, P('voi', 'o', 0, 0)]);
    const after2 = applyAction(s2, {
      type: 'move',
      from: { c: 0, r: 10 },
      to: { c: 0, r: 9 },
    });
    expect(findPiece(after2, 'ho-ly')).toBeUndefined();
  });

  it('thoát xuống bẫy địch thì bị trói lượt kế', () => {
    // Hồ Ly Đỏ ở (4,8), Chó Xanh ở (4,9) ăn lên; các ô thoát đầu bị chặn,
    // ô thoát khả thi đầu tiên là bẫy Xanh (4,9)? (4,9) là bẫy m và là ô
    // Chó đứng — bị chiếm. Dàn thế: chặn (5,8),(3,8),(4,7),(5,7)... để
    // Hồ Ly thoát chéo xuống (3,9) là tế đàn... dùng bẫy (3,10) xa quá.
    // Thế đơn giản hơn: Hồ Ly ở (4,9) ngay trên bẫy Xanh, Chó ở (5,9)
    // ăn ngang; chặn các ô thoát trừ (3,10) bẫy Xanh chéo.
    const fox = L('ho-ly', 'o', 4, 9);
    const cho = P('cho', 'm', 5, 9);
    const fillers = [
      [5, 8], [3, 9], [4, 8], [4, 10], [5, 10], [3, 8],
    ].map(([c, r]) => P('meo', 'o', c!, r!));
    // (4,10) là hang Xanh — quân thường không đứng được trong thế thật
    // nhưng state dựng tay cho phép; thay bằng chặn hướng [0,1] bằng hang:
    // bỏ filler (4,10), hang tự chặn ô thoát.
    const s = bm([
      fox,
      cho,
      ...fillers.filter((p) => !(p.c === 4 && p.r === 10)),
      P('voi', 'm', 0, 10),
      P('voi', 'o', 0, 0),
    ]);
    const after = applyAction(s, {
      type: 'move',
      from: { c: 5, r: 9 },
      to: { c: 4, r: 9 },
    });
    const foxAfter = findPiece(after, 'ho-ly')!;
    expect([foxAfter.c, foxAfter.r]).toEqual([3, 10]); // bẫy của Xanh
    expect(after.rooted).toContain(foxAfter.id);
  });
});

describe('Hồ Ly — Hoán Đổi', () => {
  it('v0.11.0: chỉ đổi chỗ với đồng minh và thần thú cùng phe; địch bị cấm', () => {
    const fox = L('ho-ly', 'm', 4, 7);
    const voiO = P('voi', 'o', 0, 0);
    const meoM = P('meo', 'm', 8, 10);
    const rongO = L('rong', 'o', 7, 3);
    const rongM = L('rong', 'm', 7, 8);
    const s = bm([fox, voiO, meoM, rongO, rongM, P('voi', 'm', 0, 10)]);
    const targetIds = swapTargets(s, fox).map((p) => p.id);
    expect(targetIds).not.toContain(voiO.id); // địch — cấm
    expect(targetIds).not.toContain(rongO.id); // thần thú địch — cấm
    expect(targetIds).toContain(meoM.id);
    expect(targetIds).toContain(rongM.id);

    const swapMeo = skillsOf(s, 'hoan-doi').find(
      (a) => a.target?.c === 8 && a.target?.r === 10,
    )!;
    const after = applyAction(s, swapMeo);
    expect([findPiece(after, 'ho-ly')!.c, findPiece(after, 'ho-ly')!.r]).toEqual([8, 10]);
    expect([findPiece(after, 'meo', 'm')!.c, findPiece(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    expect(after.turn).toBe('o'); // tốn lượt của Hồ Ly
  });

  it('không đổi với quân trong hang, không đổi khác môi trường', () => {
    const fox = L('ho-ly', 'm', 4, 7);
    const inDen = P('meo', 'm', 4, 0); // đồng minh trong hang Đỏ
    const inRiver = P('chuot', 'm', 1, 5); // đồng minh dưới sông
    const s = bm([fox, inDen, inRiver, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const targetCells = swapTargets(s, fox).map((p) => `${p.c},${p.r}`);
    expect(targetCells).not.toContain('4,0');
    expect(targetCells).not.toContain('1,5');
    expect(targetCells).toContain('0,10');
  });

  it('xuyên bảo vệ tuyệt đối: đổi chỗ được đồng minh trong hào quang Rùa', () => {
    const fox = L('ho-ly', 'm', 4, 7);
    const rua = L('rua-co-dai', 'm', 3, 5);
    const voiO = P('voi', 'm', 4, 6); // đồng minh kề Rùa → bảo vệ tuyệt đối
    const s = bm([fox, rua, voiO, P('voi', 'o', 0, 0), P('meo', 'o', 8, 0)]);
    expect(swapTargets(s, fox).some((p) => p.id === voiO.id)).toBe(true);
    const swap = skillsOf(s, 'hoan-doi').find(
      (a) => a.target?.c === 4 && a.target?.r === 6,
    )!;
    const after = applyAction(s, swap);
    expect([findPiece(after, 'ho-ly')!.c, findPiece(after, 'ho-ly')!.r]).toEqual([4, 6]);
    expect([findPiece(after, 'voi', 'm')!.c, findPiece(after, 'voi', 'm')!.r]).toEqual([4, 7]);
  });

  it('đổi chỗ xuống ô cháy: quân thường bị thiêu, Hồ Ly xét đuôi', () => {
    // Đồng minh đích đáp xuống ô cháy của Hồ Ly → chết.
    const fox = L('ho-ly', 'm', 4, 7);
    const meoM = P('meo', 'm', 0, 0);
    const s = bm([fox, meoM, P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)], {
      burning: [{ c: 4, r: 7, owner: 'o', turnsLeft: 2 }],
    });
    const after = applyAction(
      s,
      skillsOf(s, 'hoan-doi').find((a) => a.target?.c === 0 && a.target?.r === 0)!,
    );
    expect(findPiece(after, 'meo', 'm')).toBeUndefined();
    expect(after.lostPieces.m).toContain('meo');

    // Hồ Ly đáp xuống ô cháy của đồng minh đích → cắt đuôi thoát.
    const fox2 = L('ho-ly', 'm', 4, 7);
    const voiM = P('voi', 'm', 0, 0);
    const s2 = bm([fox2, voiM, P('meo', 'm', 0, 10), P('meo', 'o', 8, 0)], {
      burning: [{ c: 0, r: 0, owner: 'o', turnsLeft: 2 }],
    });
    const after2 = applyAction(
      s2,
      skillsOf(s2, 'hoan-doi').find((a) => a.target?.c === 0 && a.target?.r === 0)!,
    );
    const foxAfter = findPiece(after2, 'ho-ly')!;
    expect([foxAfter.c, foxAfter.r]).toEqual([1, 0]);
    expect(foxAfter.tailsLeft).toBe(2);
  });

  it('thần thú đồng minh bị đổi chỗ đáp vào bẫy địch thì bị trói', () => {
    const fox = L('ho-ly', 'm', 4, 1); // bẫy của Đỏ
    const rong = L('rong', 'm', 7, 3);
    const s = bm([fox, rong, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(
      s,
      skillsOf(s, 'hoan-doi').find((a) => a.target?.c === 7 && a.target?.r === 3)!,
    );
    expect(after.rooted).toContain(findPiece(after, 'rong')!.id);
  });
});

describe('Địa Long — di chuyển + đào hang', () => {
  it('v0.10.9: đi tối đa 3 ô thẳng/chéo xuyên quân, không băng sông, ăn như thần thú', () => {
    const worm = L('dia-long', 'm', 3, 5);
    const s = bm([worm, P('voi', 'o', 3, 4), P('voi', 'm', 0, 10), P('meo', 'o', 0, 0)]);
    const moves = movesForPiece(s, worm);
    expect(has(moves, 3, 4)).toBe(true); // ăn Voi
    expect(has(moves, 3, 2)).toBe(true); // thẳng 3 xuyên qua Voi
    expect(has(moves, 4, 6)).toBe(true); // chéo
    expect(has(moves, 2, 5)).toBe(false); // sông
    expect(has(moves, 0, 5)).toBe(false); // sau sông — không băng qua
    expect(has(moves, 3, 1)).toBe(false); // thẳng 4 — quá tầm
  });

  it('v0.10.9: miệng đích bất kỳ ô đất toàn bàn, trừ bẫy/hang/sông; ô có quân vẫn đào được', () => {
    const worm = L('dia-long', 'm', 4, 7);
    const s = bm([worm, P('meo', 'o', 4, 3), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const cells = burrowMouthCells(s, worm);
    expect(has(cells, 4, 2)).toBe(true);
    expect(has(cells, 0, 2)).toBe(true); // xa toàn bàn
    expect(has(cells, 0, 0)).toBe(true); // góc xa, đang có quân
    expect(has(cells, 4, 10)).toBe(false); // hang Xanh
    expect(has(cells, 4, 9)).toBe(false); // bẫy Xanh — v0.10.9 trừ bẫy
    expect(has(cells, 4, 1)).toBe(false); // bẫy Đỏ
    expect(has(cells, 2, 5)).toBe(false); // sông
    expect(has(cells, 4, 3)).toBe(true); // đang có quân — vẫn đào được
    expect(has(cells, 4, 7)).toBe(false); // chính miệng vào
  });

  it('đào hang tạo cặp A/B; đào lại cặp cũ sập; chết/hết hạn hang sập', () => {
    const worm = L('dia-long', 'm', 4, 7);
    const s = bm([worm, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const dig = skillsOf(s, 'dao-hang').find(
      (a) => a.entry?.c === 0 && a.entry?.r === 7 && a.target?.c === 4 && a.target?.r === 2,
    )!;
    const after = applyAction(s, dig);
    expect(after.burrows).toHaveLength(1);
    expect(after.burrows[0]!.a).toEqual({ c: 0, r: 7 }); // miệng vào tự chọn
    expect(after.burrows[0]!.b).toEqual({ c: 4, r: 2 });
    expect(after.burrows[0]!.side).toBe('m');

    // Đào lại (lượt Xanh sau khi Đỏ đi một nước) → chỉ còn cặp mới.
    const s2: GameState = { ...after, turn: 'm' };
    const dig2 = skillsOf(s2, 'dao-hang').find(
      (a) => a.entry?.c === 8 && a.entry?.r === 7 && a.target?.c === 0 && a.target?.r === 7,
    )!;
    const after2 = applyAction(s2, dig2);
    expect(after2.burrows).toHaveLength(1);
    expect(after2.burrows[0]!.a).toEqual({ c: 8, r: 7 });
    expect(after2.burrows[0]!.b).toEqual({ c: 0, r: 7 });

    // Địa Long bị hạ → hang sập.
    const worm3 = L('dia-long', 'm', 4, 7);
    const rong = L('rong', 'o', 4, 8);
    const s3 = bm([worm3, rong, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      turn: 'o',
      burrows: [{ legendId: worm3.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
    });
    const after3 = applyAction(s3, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect(after3.burrows).toHaveLength(0);

    // Hết hạn → hang sập.
    const worm4 = L('dia-long', 'm', 4, 7, 1);
    const voi = P('voi', 'm', 0, 10);
    const s4 = bm([worm4, voi, P('voi', 'o', 0, 0)], {
      burrows: [{ legendId: worm4.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
    });
    const after4 = applyAction(s4, {
      type: 'move',
      from: { c: 0, r: 10 },
      to: { c: 0, r: 9 },
    });
    expect(after4.burrows).toHaveLength(0);
  });

  it('một ô chỉ là miệng của một cặp: không đào trùng miệng hang khác', () => {
    const worm = L('dia-long', 'm', 4, 7);
    const foeWorm = L('dia-long', 'o', 0, 2);
    const s = bm([worm, foeWorm, P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)], {
      burrows: [{ legendId: foeWorm.id, side: 'o', a: { c: 0, r: 2 }, b: { c: 4, r: 2 } }],
    });
    expect(has(burrowMouthCells(s, worm), 4, 2)).toBe(false);

    // v0.11.0: đang đứng trên miệng hang của đối phương vẫn đào được
    // (miệng vào không còn tại ô nó đứng) — chỉ cấm chọn trùng miệng kia
    // và trùng ô nó đang đứng.
    const worm2 = L('dia-long', 'm', 4, 2);
    const s2 = bm([worm2, foeWorm, P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)], {
      burrows: [{ legendId: foeWorm.id, side: 'o', a: { c: 0, r: 2 }, b: { c: 4, r: 2 } }],
    });
    expect(has(burrowMouthCells(s2, worm2), 4, 2)).toBe(false); // ô nó đứng + miệng địch
    expect(has(burrowMouthCells(s2, worm2), 0, 2)).toBe(false); // miệng địch
    expect(skillsOf(s2, 'dao-hang').length).toBeGreaterThan(0);
  });
});

describe('Địa Long — luật chui hang', () => {
  const withBurrow = (
    pieces: PieceState[],
    patch: Partial<GameState> = {},
  ): GameState => {
    const worm = pieces.find((p) => p.slug === 'dia-long')!;
    return bm(pieces, {
      burrows: [{ legendId: worm.id, side: worm.side, a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
      ...patch,
    });
  };

  it('v0.10.9: quân thường vào miệng hang ĐỨNG CHỜ, lượt sau chui sang — cả hai phe', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 4, 8);
    const s = withBurrow([worm, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    // Đứng chờ tại miệng vào, chưa chui ngay.
    expect([findPiece(after, 'meo', 'm')!.c, findPiece(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    expect(after.burrowWaiting.map((w) => w.pieceId)).toEqual([meo.id]);
    const afterBurrow = applyAction(
      { ...after, turn: 'm' },
      { type: 'burrow', from: { c: 4, r: 7 }, to: { c: 4, r: 2 } },
    );
    expect([findPiece(afterBurrow, 'meo', 'm')!.c, findPiece(afterBurrow, 'meo', 'm')!.r]).toEqual([4, 2]);

    // Phe Đỏ dùng hang của Xanh (chui nhờ chiều ngược).
    const worm2 = L('dia-long', 'm', 0, 9);
    const meoO = P('meo', 'o', 4, 1);
    const s2 = withBurrow([worm2, meoO, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      turn: 'o',
    });
    const after2 = applyAction(s2, {
      type: 'move',
      from: { c: 4, r: 1 },
      to: { c: 4, r: 2 },
    });
    expect([findPiece(after2, 'meo', 'o')!.c, findPiece(after2, 'meo', 'o')!.r]).toEqual([4, 2]);
    const after2Burrow = applyAction(
      { ...after2, turn: 'o' },
      { type: 'burrow', from: { c: 4, r: 2 }, to: { c: 4, r: 7 } },
    );
    expect([findPiece(after2Burrow, 'meo', 'o')!.c, findPiece(after2Burrow, 'meo', 'o')!.r]).toEqual([4, 7]);
  });

  it('nước ăn quân đáp lên miệng hang và trượt Xe biến hình vào miệng hang đều đứng chờ', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const cho = P('cho', 'm', 4, 8);
    const meoO = P('meo', 'o', 4, 7);
    const s = withBurrow([worm, cho, meoO, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect([findPiece(after, 'cho')!.c, findPiece(after, 'cho')!.r]).toEqual([4, 7]);
    expect(after.burrowWaiting.map((w) => w.pieceId)).toEqual([cho.id]);
    expect(after.lostPieces.o).toContain('meo');

    const worm2 = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 0, 7);
    const s2 = withBurrow([worm2, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      energy: { m: 12, o: 0 },
    });
    const after2 = applyAction(s2, {
      type: 'transform',
      from: { c: 0, r: 7 },
      to: { c: 4, r: 7 },
      form: 'xe',
    });
    const meoAfter = findPiece(after2, 'meo', 'm')!;
    expect([meoAfter.c, meoAfter.r]).toEqual([4, 7]); // chờ tại miệng, chưa chui
    expect(after2.burrowWaiting[0]).toMatchObject({ pieceId: meo.id, transformed: true });
    expect(after2.exhausted).toContain(meoAfter.id);
  });

  it('chặn miệng đích theo cấp; thần thú không chui lọt kể cả Địa Long (v0.11.0)', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 4, 8);
    const blocker = P('meo', 'o', 4, 2);
    const s = withBurrow([worm, meo, blocker, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect([findPiece(after, 'meo', 'm')!.c, findPiece(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    // Mèo chặn cấp bằng (2 = 2) → chui sang ăn luôn quân chặn.
    const afterBurrow = applyAction(
      { ...after, turn: 'm' },
      { type: 'burrow', from: { c: 4, r: 7 }, to: { c: 4, r: 2 } },
    );
    expect(findPiece(afterBurrow, 'meo', 'o')).toBeUndefined();
    expect([findPiece(afterBurrow, 'meo', 'm')!.c, findPiece(afterBurrow, 'meo', 'm')!.r]).toEqual([4, 2]);

    const worm2 = L('dia-long', 'm', 0, 9);
    const rong = L('rong', 'm', 4, 8);
    const s2 = withBurrow([worm2, rong, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after2 = applyAction(s2, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect([findPiece(after2, 'rong')!.c, findPiece(after2, 'rong')!.r]).toEqual([4, 7]);
    expect(after2.burrowWaiting).toHaveLength(0); // thần thú khác không chờ/chui

    const worm3 = L('dia-long', 'm', 4, 8);
    const s3 = withBurrow([worm3, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const after3 = applyAction(s3, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    // v0.11.0: Địa Long vào miệng hang của mình KHÔNG đứng chờ, không
    // có hành động chui hang cho nó.
    expect([findPiece(after3, 'dia-long')!.c, findPiece(after3, 'dia-long')!.r]).toEqual([4, 7]);
    expect(after3.burrowWaiting).toHaveLength(0);
    expect(
      legalActions({ ...after3, turn: 'm' }).some((a) => a.type === 'burrow'),
    ).toBe(false);
  });

  it('miệng hang bị nước dâng phủ thì tạm không chui được (chờ vẫn ghi)', () => {
    // Miệng ra bị ngập.
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 4, 8);
    const s = withBurrow([worm, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      floods: [{ legendId: 'o:legend:thuong-long', cells: ['4,2'] }],
    });
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect([findPiece(after, 'meo', 'm')!.c, findPiece(after, 'meo', 'm')!.r]).toEqual([4, 7]);

    // Miệng vào bị ngập: Chuột bơi vào miệng hang ngập nước không chui.
    const worm2 = L('dia-long', 'm', 0, 9);
    const chuot = P('chuot', 'm', 3, 7);
    const s2 = withBurrow([worm2, chuot, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      floods: [{ legendId: 'o:legend:thuong-long', cells: ['4,7'] }],
    });
    const after2 = applyAction(s2, {
      type: 'move',
      from: { c: 3, r: 7 },
      to: { c: 4, r: 7 },
    });
    expect([findPiece(after2, 'chuot')!.c, findPiece(after2, 'chuot')!.r]).toEqual([4, 7]);
  });

  it('miệng vào đang cháy: chết khi vào; miệng đích đang cháy: chui sang bị thiêu', () => {
    const worm = L('dia-long', 'm', 0, 9);
    const meo = P('meo', 'm', 4, 8);
    const s = withBurrow([worm, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      burning: [{ c: 4, r: 7, owner: 'o', turnsLeft: 2 }],
    });
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect(findPiece(after, 'meo', 'm')).toBeUndefined();

    const worm2 = L('dia-long', 'm', 0, 9);
    const meo2 = P('meo', 'm', 4, 8);
    const s2 = withBurrow([worm2, meo2, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      burning: [{ c: 4, r: 2, owner: 'o', turnsLeft: 2 }],
    });
    const waited2 = applyAction(s2, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect(findPiece(waited2, 'meo', 'm')).toBeDefined(); // chờ tại miệng vào
    const after2 = applyAction(
      { ...waited2, turn: 'm' },
      { type: 'burrow', from: { c: 4, r: 7 }, to: { c: 4, r: 2 } },
    );
    expect(findPiece(after2, 'meo', 'm')).toBeUndefined();
    expect(after2.lostPieces.m).toContain('meo');
  });

  it('hoán đổi/dịch chuyển đặt quân lên miệng hang KHÔNG kích hoạt chờ chui', () => {
    // Hồ Ly đứng trên miệng A, hoán đổi với Mèo đồng minh → Mèo ở lại miệng A.
    const worm = L('dia-long', 'm', 0, 9);
    const fox = L('ho-ly', 'm', 4, 7);
    const meoM = P('meo', 'm', 0, 0);
    const s = withBurrow([worm, fox, meoM, P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)]);
    const after = applyAction(
      s,
      skillsOf(s, 'hoan-doi').find((a) => a.target?.c === 0 && a.target?.r === 0)!,
    );
    expect([findPiece(after, 'meo', 'm')!.c, findPiece(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    expect(after.burrowWaiting).toHaveLength(0);

    // Chim Lạc dịch chuyển đồng minh đáp xuống miệng hang → ở lại miệng.
    const worm2 = L('dia-long', 'm', 0, 9);
    const bird = L('chim-lac-viet', 'm', 7, 7);
    const meo = P('meo', 'm', 3, 8);
    const s2 = withBurrow([worm2, bird, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const tele = skillsOf(s2, 'dich-chuyen').find(
      (a) => a.passenger?.c === 3 && a.passenger?.r === 8 && a.target?.c === 4 && a.target?.r === 7,
    )!;
    const after2 = applyAction(s2, tele);
    expect([findPiece(after2, 'meo', 'm')!.c, findPiece(after2, 'meo', 'm')!.r]).toEqual([4, 7]);
    expect(after2.burrowWaiting).toHaveLength(0);
  });

  it('Hồ Ly thoát đuôi xuống miệng đích chặn cứng nước chui của kẻ tấn công', () => {
    // Cặp hang A(4,7) ↔ B(3,6) kề nhau; Hồ Ly ở miệng A bị Chó ăn,
    // mọi ô thoát bị chặn trừ miệng B → thoát xuống miệng B, Chó đáp
    // miệng A đứng chờ nhưng miệng đích có thần thú Hồ Ly → chặn cứng.
    const worm = L('dia-long', 'm', 0, 9);
    const fox = L('ho-ly', 'o', 4, 7);
    const cho = P('cho', 'm', 4, 8);
    const fillers = [
      [5, 7], [3, 7], [4, 6], [5, 8], [3, 8], [5, 6],
    ].map(([c, r]) => P('meo', 'o', c!, r!));
    const s = bm([worm, fox, cho, ...fillers, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      burrows: [{ legendId: worm.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 3, r: 6 } }],
    });
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect([findPiece(after, 'ho-ly')!.c, findPiece(after, 'ho-ly')!.r]).toEqual([3, 6]);
    expect([findPiece(after, 'cho')!.c, findPiece(after, 'cho')!.r]).toEqual([4, 7]);
    expect(after.burrowWaiting.map((w) => w.pieceId)).toEqual([cho.id]);
    expect(() =>
      applyAction(
        { ...after, turn: 'm' },
        { type: 'burrow', from: { c: 4, r: 7 }, to: { c: 3, r: 6 } },
      ),
    ).toThrow();
  });
});

describe('v0.9.0 — Thần Thoại + bot', () => {
  it('chờ + chui hang hoạt động trên bàn Thần Thoại; miệng đích đặt được lên rừng tự nhiên', () => {
    const worm = L('dia-long', 'm', 0, 11);
    const s2 = mythic(
      [worm, P('meo', 'm', 5, 10), P('voi', 'm', 0, 12), P('voi', 'o', 0, 0)],
      { burrows: [{ legendId: worm.id, side: 'm', a: { c: 5, r: 9 }, b: { c: 5, r: 3 } }] },
    );
    const after = applyAction(s2, {
      type: 'move',
      from: { c: 5, r: 10 },
      to: { c: 5, r: 9 },
    });
    expect([findPiece(after, 'meo', 'm')!.c, findPiece(after, 'meo', 'm')!.r]).toEqual([5, 9]);
    const afterBurrow = applyAction(
      { ...after, turn: 'm' },
      { type: 'burrow', from: { c: 5, r: 9 }, to: { c: 5, r: 3 } },
    );
    expect([findPiece(afterBurrow, 'meo', 'm')!.c, findPiece(afterBurrow, 'meo', 'm')!.r]).toEqual([5, 3]);

    // Đào miệng B lên ô rừng tự nhiên (3,5) được phép.
    const worm2 = L('dia-long', 'm', 5, 7);
    const s3 = mythic([worm2, P('voi', 'm', 0, 12), P('voi', 'o', 0, 0)]);
    expect(has(burrowMouthCells(s3, worm2), 3, 5)).toBe(true);
  });

  it('bot không crash và đi nước hợp lệ khi Hồ Ly + Địa Long trên bàn', () => {
    const fox = L('ho-ly', 'o', 4, 3);
    const worm = L('dia-long', 'm', 4, 7);
    const s = bm(
      [
        fox,
        worm,
        P('voi', 'm', 0, 10),
        P('cho', 'm', 3, 8),
        P('voi', 'o', 0, 0),
        P('meo', 'o', 4, 2),
      ],
      {
        turn: 'o',
        spirit: { m: 20, o: 20 },
        energy: { m: 6, o: 6 },
        burrows: [{ legendId: worm.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
      },
    );
    const plan = chooseBotTurn(s, 'kho', { maxThinkMs: 400, randomness: 0 });
    expect(plan).not.toBeNull();
    const legal = legalActions(s);
    const ok =
      plan!.action.type === 'pass' ||
      legal.some(
        (a) => JSON.stringify(a) === JSON.stringify(plan!.action),
      );
    expect(ok).toBe(true);
  });
});
