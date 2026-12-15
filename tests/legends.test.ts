// Test engine GĐ3 + v0.2 — Thần thú (bá chủ): triệu hồi, luật chung mới, kỹ năng
// từng loài theo THIẾT KẾ LẠI v0.2 (chốt chơi thử 2026-12-04):
// bỏ Uy lực / khắc chế hệ / đấu / maxCaptures / trừ tồn tại khi ăn; thần thú ăn
// nhau bằng cách đáp lên ô; Rồng phun lửa diệt 8 ô; Phượng hồi sinh kèm triệu
// hồi + bảo hộ; Thương Long bất động + vùng diệt + dâng nước; Ma Mút trượt 2 +
// đóng băng sông diệt quân + aura băng; Rùa đẩy lùi dây chuyền khi xuất hiện;
// T-Rex trượt 8 hướng ≤2 + ĂN CHUỖI. Mọi số (giá, tồn tại) đọc từ rules.json.
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  BOARD_MAP,
  canCapture,
  createInitialState,
  isPhoenixGuarded,
  isWaterCell,
  legendDef,
  legalActions,
  movesForPiece,
  pieceAt,
  spawnCells,
  transformMovesForPiece,
  type GameState,
  type PieceState,
  type Side,
  type SkillAction,
  type SummonAction,
} from '../src/engine';

type P = [slug: string, side: Side, c: number, r: number];
type LP = [
  slug: string,
  side: Side,
  c: number,
  r: number,
  extra?: Partial<PieceState>,
];

/** Dựng state Beastmorph: quân thường + bá chủ cho trước + ghi đè thêm. */
function lstate(
  normals: P[],
  legends: LP[],
  turn: Side = 'm',
  extra?: Partial<GameState>,
): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = [
    ...normals.map(([slug, side, c, r], i) => ({
      id: `${side}:${slug}:${i}`,
      slug,
      side,
      kind: 'normal' as const,
      c,
      r,
    })),
    ...legends.map(([slug, side, c, r, lex]) => ({
      id: `${side}:legend:${slug}`,
      slug,
      side,
      kind: 'legend' as const,
      c,
      r,
      lifetimeLeft: legendDef(slug)!.lifetime,
      capturesUsed: 0,
      skillsUsed: {},
      summonedPly: -1, // coi như đã xuất hiện từ lâu — trừ tồn tại bình thường
      ...lex,
    })),
  ];
  return { ...base, turn, pieces, spirit: { m: 0, o: 0 }, ...extra };
}

const SPIRIT = (m: number, o = 0): Partial<GameState> => ({ spirit: { m, o } });

function piece(state: GameState, c: number, r: number): PieceState {
  const p = pieceAt(state, c, r);
  if (!p) throw new Error(`Không có quân ở (${c},${r})`);
  return p;
}

function targets(state: GameState, c: number, r: number): string[] {
  return movesForPiece(state, piece(state, c, r)).map((p) => `${p.c},${p.r}`);
}

function skillsFrom(state: GameState, c: number, r: number): SkillAction[] {
  return legalActions(state).filter(
    (a): a is SkillAction => a.type === 'skill' && a.at.c === c && a.at.r === r,
  );
}

/** Các hành động 'move' (kèm path nếu có) của quân ở (c, r). */
function movesFrom(state: GameState, c: number, r: number) {
  return legalActions(state).filter(
    (a) => a.type === 'move' && a.from.c === c && a.from.r === r,
  );
}

/** Hai quân "dự phòng" xa nhau để ván không kết thúc sớm vì hết quân/hết nước. */
const SPARE: P[] = [
  ['voi', 'm', 0, 10],
  ['voi', 'o', 8, 0],
];

// ============================================================
// Cấu hình v0.2 trong rules.json
// ============================================================

describe('cấu hình thần thú v0.2 (rules.json)', () => {
  it('tồn tại v0.11.1: Rùa 8, Ma Mút 6, Thương Long 8, Phượng 5, T-Rex 7, Rồng 5', () => {
    expect(legendDef('rua-co-dai')).toMatchObject({ cost: 12, lifetime: 8 });
    expect(legendDef('ma-mut-bang')).toMatchObject({ cost: 15, lifetime: 6 });
    expect(legendDef('thuong-long')).toMatchObject({ cost: 16, lifetime: 8 });
    expect(legendDef('phuong-hoang')).toMatchObject({ cost: 18, lifetime: 5 });
    expect(legendDef('t-rex')).toMatchObject({ cost: 20, lifetime: 7 });
    expect(legendDef('rong')).toMatchObject({ cost: 25, lifetime: 5 });
  });

  it('đã bỏ Uy lực (power) và ăn tối đa (maxCaptures) khỏi định nghĩa thần thú', () => {
    for (const slug of Object.keys({
      'rua-co-dai': 1, 'ma-mut-bang': 1, 'thuong-long': 1,
      'phuong-hoang': 1, 't-rex': 1, rong: 1,
    })) {
      const def = legendDef(slug)!;
      expect((def as unknown as Record<string, unknown>).power).toBeUndefined();
      expect((def as unknown as Record<string, unknown>).maxCaptures).toBeUndefined();
    }
  });

  it('bản đồ không còn ô núi N (mục C)', () => {
    expect(BOARD_MAP.every((row) => !row.includes('N'))).toBe(true);
  });
});

// ============================================================
// Triệu hồi (GDD §5.2 + v0.2)
// ============================================================

describe('triệu hồi — điều kiện và giới hạn', () => {
  it('ô xuất hiện: 2 tế đàn trống của mình; Thương long chỉ ở 4 ô GIỮA sông; Rùa thêm ô kề hang', () => {
    const s = lstate(SPARE, [], 'm', SPIRIT(30));
    expect(spawnCells(s, 'm', 'rong').map((p) => `${p.c},${p.r}`).sort()).toEqual([
      '1,9',
      '7,9',
    ]);
    expect(spawnCells(s, 'm', 'thuong-long').map((p) => `${p.c},${p.r}`).sort()).toEqual([
      '1,5',
      '2,5',
      '6,5',
      '7,5',
    ]);
    expect(spawnCells(s, 'm', 'rua-co-dai').map((p) => `${p.c},${p.r}`).sort()).toEqual([
      '1,9',
      '3,10',
      '4,9',
      '5,10',
      '7,9',
    ]);
  });

  it('Thương long: nhánh đã đóng băng thì không xuất hiện ở nhánh đó được', () => {
    const s = lstate(SPARE, [], 'm', {
      ...SPIRIT(30),
      frozen: { L: true, R: false },
    });
    expect(spawnCells(s, 'm', 'thuong-long').map((p) => `${p.c},${p.r}`).sort()).toEqual([
      '6,5',
      '7,5',
    ]);
  });

  it('không đủ linh khí → không có ô xuất hiện, applyAction ném lỗi', () => {
    const s = lstate(SPARE, [], 'm', SPIRIT(10));
    expect(spawnCells(s, 'm', 'rong')).toEqual([]);
    expect(() =>
      applyAction(s, { type: 'summon', species: 'rong', at: { c: 1, r: 9 } }),
    ).toThrow();
  });

  it('tế đàn bị chiếm thì không gọi ở đó được (ô còn lại vẫn được)', () => {
    const s = lstate([...SPARE, ['cho', 'm', 1, 9]], [], 'm', SPIRIT(30));
    expect(spawnCells(s, 'm', 'rong').map((p) => `${p.c},${p.r}`)).toEqual(['7,9']);
  });

  it('mỗi loài 1 lần/người: đã gọi Rồng thì dù Rồng rời bàn cũng không gọi lại; phe kia vẫn gọi được', () => {
    const s = lstate(SPARE, [], 'm', {
      ...SPIRIT(30, 30),
      summonedSpecies: { m: ['rong'], o: [] },
    });
    expect(spawnCells(s, 'm', 'rong')).toEqual([]);
    expect(spawnCells(s, 'm', 't-rex').length).toBeGreaterThan(0);
    expect(spawnCells(s, 'o', 'rong').length).toBeGreaterThan(0);
  });

  it('tối đa 1 thần thú/phe trên bàn: đang có thần thú thì không gọi thêm', () => {
    const s = lstate(SPARE, [['rua-co-dai', 'm', 1, 9]], 'm', SPIRIT(30, 30));
    expect(spawnCells(s, 'm', 'rong')).toEqual([]);
    expect(spawnCells(s, 'o', 'rong').length).toBeGreaterThan(0);
  });

  it('triệu hồi tốn trọn 1 lượt và thần thú KHÔNG bị trừ tồn tại ở lượt triệu hồi', () => {
    const s = lstate(SPARE, [], 'm', SPIRIT(30));
    const s2 = applyAction(s, { type: 'summon', species: 't-rex', at: { c: 1, r: 9 } });
    const rex = piece(s2, 1, 9);
    expect(rex.kind).toBe('legend');
    expect(rex.lifetimeLeft).toBe(legendDef('t-rex')!.lifetime); // 5, chưa trừ
    expect(s2.turn).toBe('o');
    expect(s2.summonedSpecies.m).toContain('t-rex');
  });
});

// ============================================================
// Luật chung của thần thú (v0.2)
// ============================================================

describe('thần thú — luật chung v0.2', () => {
  it('quân thường tuyệt đối không ăn được thần thú (cả đi thường lẫn biến hình)', () => {
    const s = lstate(
      [...SPARE, ['ho', 'm', 4, 4]],
      [['rong', 'o', 4, 3]],
      'm',
      { energy: { m: 9, o: 0 } },
    );
    const ho = piece(s, 4, 4);
    const rong = piece(s, 4, 3);
    expect(canCapture(s, ho, rong)).toBe(false);
    expect(targets(s, 4, 4)).not.toContain('4,3');
    expect(
      transformMovesForPiece(s, ho, 'xe').map((p) => `${p.c},${p.r}`),
    ).not.toContain('4,3');
  });

  it('thần thú ăn quân thường bất kể cấp; ăn KHÔNG trừ tồn tại (chỉ trừ cuối lượt của chủ)', () => {
    const s = lstate(
      [...SPARE, ['voi', 'o', 4, 4]],
      [['rong', 'm', 4, 5]],
      'm',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 4 } });
    expect(pieceAt(s2, 4, 4)?.slug).toBe('rong');
    const rong = piece(s2, 4, 4);
    expect(rong.lifetimeLeft).toBe(5 - 1); // chỉ trừ cuối lượt, KHÔNG trừ vì ăn
    expect(s2.spirit.m).toBe(3); // ăn Voi cấp 8 ≥ 5 → +3🔮
    expect(s2.lostPieces.o).toContain('voi');
  });

  it('thần thú ăn LẪN NHAU bằng cách đáp lên ô — không đấu, không phân cấp (Ma Mút hạ được Rồng)', () => {
    const s = lstate(
      SPARE,
      [
        ['ma-mut-bang', 'm', 4, 5],
        ['rong', 'o', 4, 4],
      ],
      'm',
    );
    expect(targets(s, 4, 5)).toContain('4,4');
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 4 } });
    expect(piece(s2, 4, 4).slug).toBe('ma-mut-bang'); // kẻ tấn công chiếm ô, sống sót
    expect(s2.pieces.some((p) => p.slug === 'rong')).toBe(false);
  });

  it('không còn giới hạn số quân ăn được: Ma Mút ăn liên tiếp nhiều lượt vẫn ăn tiếp', () => {
    const s = lstate(
      [...SPARE, ['meo', 'o', 4, 4], ['cho', 'o', 4, 2], ['meo', 'm', 0, 8]],
      [['ma-mut-bang', 'm', 4, 5]],
      'm',
    );
    let cur = applyAction(s, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 4 } });
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 0 }, to: { c: 8, r: 1 } }); // Đỏ
    cur = applyAction(cur, { type: 'move', from: { c: 4, r: 4 }, to: { c: 4, r: 3 } });
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 1 }, to: { c: 8, r: 0 } }); // Đỏ
    // Lượt Xanh thứ 3 của Ma Mút: vẫn ăn được Chó ở (4,2)
    expect(targets(cur, 4, 3)).toContain('4,2');
  });

  it('tồn tại trừ cuối mỗi lượt của chủ; về 0 thì biến mất', () => {
    const s = lstate(SPARE, [['t-rex', 'm', 4, 8, { lifetimeLeft: 2 }]], 'm');
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 7 } });
    expect(piece(s2, 4, 7).lifetimeLeft).toBe(1);
    const s3 = applyAction(s2, { type: 'move', from: { c: 8, r: 0 }, to: { c: 8, r: 1 } });
    const s4 = applyAction(s3, { type: 'move', from: { c: 4, r: 7 }, to: { c: 4, r: 8 } });
    expect(s4.pieces.some((p) => p.slug === 't-rex')).toBe(false); // hết tồn tại
  });

  it('không vào hang, không đáp xuống sông; Ma Mút trượt được trên băng', () => {
    const s = lstate(SPARE, [['t-rex', 'm', 4, 9]], 'm');
    expect(targets(s, 4, 9)).not.toContain('4,10'); // hang mình
    const s3 = lstate(SPARE, [['t-rex', 'm', 0, 4]], 'm');
    expect(targets(s3, 0, 4)).not.toContain('1,4'); // sông
    const s4 = lstate(SPARE, [['ma-mut-bang', 'm', 0, 4]], 'm', {
      frozen: { L: true, R: false },
    });
    expect(targets(s4, 0, 4)).toContain('1,4'); // băng = đất
    expect(targets(s4, 0, 4)).toContain('2,4'); // trượt 2 ô trên băng
  });

  it('vào bẫy địch → trói: lượt kế của chủ không đi/không kỹ năng, qua lượt đó thì hết trói', () => {
    const s = lstate(
      [...SPARE, ['cho', 'm', 0, 8], ['meo', 'o', 8, 2]],
      [['t-rex', 'm', 3, 1]],
      'm',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 3, r: 1 }, to: { c: 3, r: 0 } });
    expect(s2.rooted).toContain(piece(s2, 3, 0).id);
    const s3 = applyAction(s2, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    expect(
      legalActions(s3).filter(
        (a) => 'from' in a && a.from.c === 3 && a.from.r === 0,
      ),
    ).toHaveLength(0);
    expect(skillsFrom(s3, 3, 0)).toHaveLength(0);
    const s4 = applyAction(s3, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } });
    expect(s4.rooted).not.toContain(piece(s4, 3, 0).id);
    const s5 = applyAction(s4, { type: 'move', from: { c: 8, r: 3 }, to: { c: 8, r: 2 } });
    expect(targets(s5, 3, 0).length).toBeGreaterThan(0);
  });

  it('Phượng nay ăn được mọi cấp (bỏ giới hạn không ăn cấp ≥ 6)', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 3], ['bao', 'o', 5, 4]],
      [['phuong-hoang', 'm', 4, 4]],
      'm',
    );
    expect(targets(s, 4, 4)).toContain('4,3'); // Hổ cấp 6 — nay ăn được
    expect(targets(s, 4, 4)).toContain('5,4'); // Báo cấp 5
  });
});

// ============================================================
// A1 — hồi quy: thần thú ăn quân ở lượt tồn tại cuối, quân bị ăn KHÔNG sống lại
// ============================================================

describe('A1 — hồi quy bug T-Rex ăn Hổ ở lượt tồn tại cuối', () => {
  it('T-Rex (tồn tại 1) ăn Hổ → T-Rex biến mất đúng, Hổ vào lostPieces VĨNH VIỄN', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 4], ['meo', 'm', 0, 8], ['meo', 'o', 8, 2]],
      [['t-rex', 'm', 4, 5, { lifetimeLeft: 1 }]],
      'm',
    );
    // Nước ăn của T-Rex luôn mang path (ăn đơn = path 1 ô)
    const eat = movesFrom(s, 4, 5).find(
      (a) => a.type === 'move' && a.to.c === 4 && a.to.r === 4,
    );
    expect(eat?.type === 'move' ? eat.path : undefined).toEqual([{ c: 4, r: 4 }]);
    let cur = applyAction(s, eat!);
    expect(cur.pieces.some((p) => p.slug === 't-rex')).toBe(false); // hết tồn tại
    expect(cur.pieces.some((p) => p.slug === 'ho')).toBe(false); // Hổ không sống lại
    expect(cur.lostPieces.o).toContain('ho');
    // Chơi thêm 2 ply: Hổ vẫn không xuất hiện lại ở bất kỳ đâu
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } });
    expect(cur.pieces.some((p) => p.slug === 'ho')).toBe(false);
    expect(cur.lostPieces.o).toContain('ho');
  });

  it('Rồng (tồn tại 1) ăn Hổ → Hổ ở yên trong lostPieces sau khi Rồng biến mất', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 4], ['meo', 'm', 0, 8], ['meo', 'o', 8, 2]],
      [['rong', 'm', 4, 5, { lifetimeLeft: 1 }]],
      'm',
    );
    let cur = applyAction(s, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 4 } });
    expect(cur.pieces.some((p) => p.slug === 'rong')).toBe(false);
    expect(cur.pieces.some((p) => p.slug === 'ho')).toBe(false);
    expect(cur.lostPieces.o).toContain('ho');
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } });
    expect(cur.pieces.some((p) => p.slug === 'ho')).toBe(false);
  });

  it('T-Rex (tồn tại 1) ĂN CHUỖI 2 quân → cả hai quân ở yên trong lostPieces', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 6], ['bao', 'o', 5, 5], ['meo', 'm', 0, 8], ['meo', 'o', 8, 2]],
      [['t-rex', 'm', 4, 8, { lifetimeLeft: 1 }]],
      'm',
    );
    const chain = movesFrom(s, 4, 8).find(
      (a) => a.type === 'move' && (a.path?.length ?? 0) === 2,
    );
    expect(chain).toBeDefined();
    let cur = applyAction(s, chain!);
    expect(cur.pieces.some((p) => p.slug === 't-rex')).toBe(false);
    expect(cur.lostPieces.o).toEqual(expect.arrayContaining(['ho', 'bao']));
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } });
    expect(cur.pieces.some((p) => p.slug === 'ho' || p.slug === 'bao')).toBe(false);
  });
});

// ============================================================
// D1 — Rồng: bay 3 + Phun lửa thiêu diệt 8 ô
// ============================================================

describe('D1 — Rồng', () => {
  it('bay thẳng tối đa 3 ô, bay QUA quân cản và QUA sông; chỉ đáp ô đất', () => {
    const s = lstate(
      [...SPARE, ['cho', 'm', 4, 7]],
      [['rong', 'm', 4, 8]],
      'm',
    );
    const t = targets(s, 4, 8);
    expect(t).toContain('4,5'); // bay 3 ô qua đầu Chó ở (4,7)
    expect(t).not.toContain('4,4'); // 4 ô — quá tầm bay
    const s2 = lstate(SPARE, [['rong', 'm', 1, 3]], 'm');
    const t2 = targets(s2, 1, 3);
    expect(t2).not.toContain('1,4'); // sông — không đáp
    expect(t2).not.toContain('1,6'); // sông — bay qua nhưng không đáp
    expect(t2).toContain('4,3'); // đất phía ngang
  });

  it('phun lửa: TIÊU DIỆT ngay mọi quân trong 8 ô xung quanh — cả hai phe, gồm thần thú, trừ chính Rồng', () => {
    const s = lstate(
      [
        ...SPARE,
        ['voi', 'o', 4, 4], // địch kề
        ['meo', 'm', 3, 4], // quân MÌNH kề — cũng bị thiêu
        ['cho', 'o', 5, 6], // địch kề
        ['ho', 'o', 4, 2], // xa hơn 1 ô — an toàn
      ],
      [
        ['rong', 'm', 4, 5],
        ['t-rex', 'o', 3, 5], // thần thú địch kề — cũng bị thiêu
      ],
      'm',
    );
    const s2 = applyAction(s, { type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua', mode: 'vung-quanh' });
    expect(piece(s2, 4, 5).slug).toBe('rong'); // Rồng không sao
    expect(pieceAt(s2, 4, 4)).toBeUndefined(); // Voi địch kề bị thiêu (SPARE còn Voi ở xa)
    expect(s2.pieces.some((p) => p.slug === 'meo' && p.side === 'm')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 't-rex')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(true); // ngoài vùng lửa
    expect(s2.lostPieces.o).toEqual(expect.arrayContaining(['voi', 'cho']));
    expect(s2.lostPieces.m).toContain('meo');
    // v0.3 (mục D): các ô ĐẤT trúng lửa TIẾP TỤC CHÁY 2 ply — 8 ô quanh (4,5)
    // đều là đất nên cả 8 ô cháy với turnsLeft = 2 (v0.2 khẳng định burning rỗng).
    expect(s2.burning).toHaveLength(8);
    expect(s2.burning.every((b) => b.turnsLeft === 2)).toBe(true);
    expect(s2.burning.some((b) => b.c === 4 && b.r === 4)).toBe(true);
  });

  it('phun lửa phá băng: ô sông đóng băng trong 8 ô → tan cả nhánh, quân không bơi trên băng bị loại', () => {
    const s = lstate(
      [...SPARE, ['cho', 'm', 2, 6], ['chuot', 'm', 1, 6]],
      [['rong', 'o', 1, 3], ['ma-mut-bang', 'o', 8, 2]],
      'o',
      {
        frozen: { L: true, R: false },
        frozenBy: { L: 'o:legend:ma-mut-bang', R: null },
      },
    );
    // Rồng Đỏ ở (1,3): 8 ô xung quanh có (1,4),(2,4) là băng nhánh L → tan cả nhánh L.
    // Chó Xanh đứng trên băng ở (2,6) (ngoài vùng lửa nhưng thuộc nhánh) → bị loại khi tan;
    // Chuột ở (1,6) bơi được → sống.
    const s2 = applyAction(s, { type: 'skill', at: { c: 1, r: 3 }, skill: 'phun-lua', mode: 'vung-quanh' });
    expect(s2.frozen.L).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'chuot')).toBe(true);
  });

  it('phun lửa CHỈ 1 lần mỗi lần triệu hồi (v0.6.1 — khóa chéo 3 lựa chọn): đã dùng 1 lần là hết cả ba lựa chọn', () => {
    const fresh = lstate(SPARE, [['rong', 'm', 4, 5]], 'm');
    expect(
      skillsFrom(fresh, 4, 5).filter((a) => a.skill === 'phun-lua'),
    ).toHaveLength(3); // đốt xung quanh + đường thẳng dọc + đường thẳng ngang
    const used1 = lstate(
      SPARE,
      [['rong', 'm', 4, 5, { skillsUsed: { 'phun-lua': 1 } }]],
      'm',
    );
    expect(skillsFrom(used1, 4, 5).some((a) => a.skill === 'phun-lua')).toBe(false);
  });
});

// ============================================================
// D1b — Phun lửa 3 LỰA CHỌN (v0.6.1): Đốt xung quanh / Đường thẳng DỌC /
// Đường thẳng NGANG — khóa chéo: mỗi lần triệu hồi chỉ 1 lần phun duy nhất.
// v0.6.0 làm SAI thành THẬP TỰ (cả hai dải cùng lúc); Nguyen đính chính:
// đòn là ĐƯỜNG THẲNG — MỘT dải duy nhất, người chơi CHỌN HƯỚNG (dọc 11×3
// theo cột của Rồng, ngang 3×9 theo hàng của Rồng).
// ============================================================

describe('D1b — Phun lửa đường thẳng chọn hướng (v0.6.1)', () => {
  it('legalActions sinh đúng 3 hành động phun: đốt xung quanh + thẳng dọc + thẳng ngang', () => {
    const s = lstate(SPARE, [['rong', 'm', 4, 8]], 'm');
    const fires = skillsFrom(s, 4, 8).filter((a) => a.skill === 'phun-lua');
    expect(fires).toHaveLength(3);
    expect(fires.filter((a) => a.mode === 'vung-quanh')).toHaveLength(1);
    expect(
      fires.filter((a) => a.mode === 'duong-thang' && a.dir === 'doc'),
    ).toHaveLength(1);
    expect(
      fires.filter((a) => a.mode === 'duong-thang' && a.dir === 'ngang'),
    ).toHaveLength(1);
    // Rồng ở góc bàn vẫn sinh đủ 3 lựa chọn (dải tự cắt ở mép)
    const corner = lstate(SPARE, [['rong', 'm', 0, 3]], 'm');
    expect(
      skillsFrom(corner, 0, 3).filter((a) => a.skill === 'phun-lua'),
    ).toHaveLength(3);
  });

  it('thẳng DỌC: chỉ quét dải 3 cột × 11 hàng — cả hai phe, gồm thần thú; quân chỉ thuộc dải ngang SỐNG; ô cháy chỉ ở trục trung tâm (v0.11.1)', () => {
    const s = lstate(
      [
        ...SPARE,
        ['meo', 'o', 4, 0], // đầu cột trên — trong dải dọc (cột 3–5)
        ['cho', 'm', 3, 10], // cuối cột dưới — quân MÌNH cũng bị quét
        ['voi', 'o', 0, 5], // đầu hàng trái — chỉ thuộc dải NGANG (hàng 4–6) → SỐNG khi bắn dọc
        ['ho', 'o', 8, 6], // cuối hàng phải — chỉ thuộc dải ngang → SỐNG
        ['soi', 'o', 2, 3], // cột 2 / hàng 3 — ngoài cả hai dải, an toàn
        ['bao', 'o', 6, 7], // cột 6 / hàng 7 — ngoài cả hai dải, an toàn
      ],
      [
        ['rong', 'm', 4, 5],
        ['t-rex', 'o', 5, 2], // thần thú địch trong dải dọc — cũng bị quét
      ],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'doc',
    });
    expect(s2.pieces.some((p) => p.slug === 'rong')).toBe(true); // tâm dải — chính Rồng không sao
    expect(pieceAt(s2, 4, 0)).toBeUndefined();
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 't-rex')).toBe(false);
    // KHÓA ĐÍNH CHÍNH: quân chỉ nằm trong dải ngang KHÔNG chết khi bắn dọc
    expect(pieceAt(s2, 0, 5)).not.toBeUndefined();
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'soi')).toBe(true); // ngoài dải
    expect(s2.pieces.some((p) => p.slug === 'bao')).toBe(true); // ngoài dải
    // v0.11.1: ô cháy chỉ ở cột trung tâm c=4 (trừ ô Rồng + hang)
    expect(s2.burning.every((b) => b.c === 4)).toBe(true);
    expect(s2.burning).toHaveLength(8);
    // Đã dùng lần phun DUY NHẤT — skillsUsed = 1 (khóa chéo kiểm riêng ở D1)
    expect(piece(s2, 4, 5).skillsUsed?.['phun-lua']).toBe(1);
  });

  it('thẳng NGANG: chỉ quét dải 3 hàng × 9 cột — quân chỉ thuộc dải dọc SỐNG; ô cháy chỉ ở trục trung tâm (v0.11.1)', () => {
    const s = lstate(
      [
        ...SPARE,
        ['voi', 'o', 0, 5], // đầu hàng trái — trong dải ngang (hàng 4–6); SPARE còn Voi m ở (0,10)
        ['ho', 'o', 8, 6], // cuối hàng phải — trong dải ngang
        ['cho', 'm', 3, 10], // cuối cột dưới — chỉ thuộc dải DỌC (cột 3–5) → SỐNG khi bắn ngang
        ['meo', 'o', 4, 0], // đầu cột trên — chỉ thuộc dải dọc → SỐNG
        ['soi', 'o', 2, 3], // ngoài cả hai dải, an toàn
        ['bao', 'o', 6, 7], // ngoài cả hai dải, an toàn
      ],
      [
        ['rong', 'm', 4, 5],
        ['t-rex', 'o', 5, 2], // thần thú địch ở hàng 2 — ngoài dải ngang → SỐNG
      ],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'ngang',
    });
    expect(s2.pieces.some((p) => p.slug === 'rong')).toBe(true);
    expect(pieceAt(s2, 0, 5)).toBeUndefined();
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(false);
    // KHÓA ĐÍNH CHÍNH: quân chỉ nằm trong dải dọc KHÔNG chết khi bắn ngang
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'meo')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 't-rex')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'soi')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'bao')).toBe(true);
    // v0.11.1: ô cháy chỉ ở hàng trung tâm r=5, ô đất (trừ sông + ô Rồng)
    expect(s2.burning.every((b) => b.r === 5)).toBe(true);
    expect(s2.burning.map((b) => b.c).sort()).toEqual([0, 3, 5, 8]);
    expect(piece(s2, 4, 5).skillsUsed?.['phun-lua']).toBe(1);
  });

  it('thẳng DỌC cắt ở mép bàn: Rồng ở cột 0 → dải chỉ còn cột 0–1 (rộng 2)', () => {
    const s = lstate(
      [
        ...SPARE,
        ['meo', 'o', 1, 0], // cột 1 — trong dải dọc đã cắt
        ['ho', 'o', 2, 0], // cột 2 — ngoài dải (Rồng ở cột 0), an toàn
        ['bao', 'o', 8, 4], // hàng 4 — chỉ thuộc dải ngang → SỐNG khi bắn dọc
      ],
      [['rong', 'm', 0, 4]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 0, r: 4 },
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'doc',
    });
    expect(s2.pieces.some((p) => p.slug === 'meo')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'bao')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'rong')).toBe(true);
  });

  it('thẳng NGANG cắt ở mép bàn: Rồng ở hàng 0 → dải chỉ còn hàng 0–1 (cao 2)', () => {
    const s = lstate(
      [
        ...SPARE,
        ['meo', 'o', 8, 1], // hàng 1 — trong dải ngang đã cắt
        ['ho', 'o', 8, 2], // hàng 2 — ngoài dải (Rồng ở hàng 0), an toàn
        ['bao', 'o', 4, 8], // cột 4 — chỉ thuộc dải dọc → SỐNG khi bắn ngang
      ],
      [['rong', 'm', 4, 0]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 0 },
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'ngang',
    });
    expect(s2.pieces.some((p) => p.slug === 'meo')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'bao')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'rong')).toBe(true);
  });

  it('thẳng DỌC vẫn phá băng khi dải lửa phủ ô sông đóng băng; hệ quả tan băng áp như thường', () => {
    const s = lstate(
      [...SPARE, ['cho', 'm', 2, 6], ['chuot', 'm', 2, 5]],
      [
        ['rong', 'o', 0, 8],
        ['ma-mut-bang', 'o', 8, 2],
      ],
      'o',
      {
        frozen: { L: true, R: false },
        frozenBy: { L: 'o:legend:ma-mut-bang', R: null },
      },
    );
    // Rồng Đỏ (0,8) bắn DỌC: dải cột 0–1 phủ các ô băng (1,4),(1,5),(1,6)
    // của nhánh L → tan cả nhánh. Chó (2,6) và Chuột (2,5) đứng trên băng ở
    // cột 2 — NGOÀI dải dọc nên chỉ chịu hệ quả TAN BĂNG: Chó không biết
    // bơi → bị loại; Chuột bơi được → sống.
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 0, r: 8 },
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'doc',
    });
    expect(s2.frozen.L).toBe(false); // băng tan cả nhánh
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'chuot')).toBe(true);
  });

  it('thẳng DỌC: quân được BẢO VỆ TUYỆT ĐỐI trong dải lửa thì SỐNG (hào quang Rùa + bảo hộ Phượng)', () => {
    const s = lstate(
      [
        ...SPARE,
        ['soi', 'm', 4, 9], // trong dải dọc — được bảo hộ Phượng
        ['meo', 'm', 4, 2], // trong dải dọc — kề Rùa mình → hào quang bảo vệ
        ['bao', 'o', 4, 0], // trong dải dọc — không bảo vệ → bị quét
      ],
      [
        ['rong', 'o', 4, 5],
        ['phuong-hoang', 'm', 0, 0],
        ['rua-co-dai', 'm', 4, 3],
      ],
      'o',
    );
    const soi = piece(s, 4, 9);
    const guarded: GameState = {
      ...s,
      pieces: s.pieces.map((p) =>
        p.id === soi.id ? { ...p, guardedById: 'm:legend:phuong-hoang' } : p,
      ),
    };
    const s2 = applyAction(guarded, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'doc',
    });
    expect(s2.pieces.some((p) => p.slug === 'soi')).toBe(true); // bảo hộ Phượng → sống
    expect(s2.pieces.some((p) => p.slug === 'meo')).toBe(true); // hào quang Rùa → sống
    expect(s2.pieces.some((p) => p.slug === 'bao')).toBe(false); // không bảo vệ → bị quét
    expect(s2.pieces.some((p) => p.slug === 'rong')).toBe(true);
  });

  it('action phun lửa thiếu mode/thiếu hướng bị chặn; mode thập tự của v0.6.0 không còn hợp lệ', () => {
    const s = lstate(SPARE, [['rong', 'm', 4, 5]], 'm');
    expect(() =>
      applyAction(s, { type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua' }),
    ).toThrow();
    // Đường thẳng mà thiếu hướng → không khớp hành động hợp lệ nào
    expect(() =>
      applyAction(s, {
        type: 'skill',
        at: { c: 4, r: 5 },
        skill: 'phun-lua',
        mode: 'duong-thang',
      }),
    ).toThrow();
    // Đốt xung quanh mà gắn hướng → cũng không hợp lệ (hướng chỉ thuộc đường thẳng)
    expect(() =>
      applyAction(s, {
        type: 'skill',
        at: { c: 4, r: 5 },
        skill: 'phun-lua',
        mode: 'vung-quanh',
        dir: 'doc',
      }),
    ).toThrow();
    expect(() =>
      applyAction(s, {
        type: 'skill',
        at: { c: 4, r: 5 },
        skill: 'phun-lua',
        // @ts-expect-error mode thập tự của v0.6.0 — engine v0.6.1 không còn sinh/chấp nhận
        mode: 'thap-tu',
      }),
    ).toThrow();
  });
});


// ============================================================
// D2 — Phượng hoàng: bay 3 + triệu hồi kèm hồi sinh + bảo hộ Phượng
// ============================================================

describe('D2 — Phượng hoàng', () => {
  it('bay thẳng 3 ô như Rồng (v0.1 chỉ bay 2)', () => {
    const s = lstate(SPARE, [['phuong-hoang', 'm', 4, 8]], 'm');
    expect(targets(s, 4, 8)).toContain('4,5');
  });

  it('triệu hồi kèm hồi sinh: quân đã mất về ô trống bất kỳ thuộc nửa bàn mình (trừ sông), nhận bảo hộ', () => {
    const s = lstate(SPARE, [], 'm', {
      ...SPIRIT(30),
      lostPieces: { m: ['cho'], o: [] },
    });
    const acts = legalActions(s).filter(
      (a): a is SummonAction => a.type === 'summon' && a.species === 'phuong-hoang',
    );
    expect(acts.some((a) => a.revive?.species === 'cho' && a.revive.at.c === 4 && a.revive.at.r === 9)).toBe(true);
    expect(acts.some((a) => a.revive === undefined)).toBe(true); // gọi không hồi sinh vẫn được
    const s2 = applyAction(s, {
      type: 'summon',
      species: 'phuong-hoang',
      at: { c: 1, r: 9 },
      revive: { species: 'cho', at: { c: 4, r: 9 } },
    });
    expect(piece(s2, 1, 9).slug).toBe('phuong-hoang');
    const cho = piece(s2, 4, 9);
    expect(cho.slug).toBe('cho');
    expect(cho.guardedById).toBe('m:legend:phuong-hoang'); // v0.2.1: bảo hộ gắn với chính con Phượng này
    expect(s2.lostPieces.m).not.toContain('cho');
    expect(s2.spirit.m).toBe(30 - 18);
  });

  it('hồi sinh KHÔNG được trùng ô Phượng đáp (2 quân không chung 1 ô) — hồi quy bug chồng ô làm bot crash ở selfplay', () => {
    const s = lstate(SPARE, [], 'm', {
      ...SPIRIT(30),
      lostPieces: { m: ['cho'], o: [] },
    });
    // legalActions không sinh combo hồi sinh trùng ô triệu hồi
    const acts = legalActions(s).filter(
      (a): a is SummonAction => a.type === 'summon' && a.species === 'phuong-hoang' && !!a.revive,
    );
    expect(acts.length).toBeGreaterThan(0);
    expect(acts.every((a) => !(a.revive!.at.c === a.at.c && a.revive!.at.r === a.at.r))).toBe(true);
    // applyAction cũng chặn
    expect(() =>
      applyAction(s, {
        type: 'summon',
        species: 'phuong-hoang',
        at: { c: 1, r: 9 },
        revive: { species: 'cho', at: { c: 1, r: 9 } },
      }),
    ).toThrow();
  });

  it('hồi sinh sai ô đều bị chặn: ô sông, nửa bàn địch, ô đã có quân, quân chưa mất', () => {
    const s = lstate([...SPARE, ['meo', 'm', 4, 9]], [], 'm', {
      ...SPIRIT(30),
      lostPieces: { m: ['cho'], o: [] },
    });
    const bad = (revive: { species: string; at: { c: number; r: number } }) => () =>
      applyAction(s, { type: 'summon', species: 'phuong-hoang', at: { c: 1, r: 9 }, revive });
    expect(bad({ species: 'cho', at: { c: 1, r: 5 } })).toThrow(); // ô sông
    expect(bad({ species: 'cho', at: { c: 4, r: 2 } })).toThrow(); // nửa bàn địch
    expect(bad({ species: 'cho', at: { c: 4, r: 9 } })).toThrow(); // ô đã có Mèo
    expect(bad({ species: 'ho', at: { c: 3, r: 9 } })).toThrow(); // Hổ chưa mất
  });

  it('bảo hộ Phượng (v0.2.1): còn chừng nào Phượng còn trên bàn — qua bao nhiêu lượt cũng không hết', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 8], ['meo', 'o', 8, 2], ['cho', 'm', 0, 8]],
      [],
      'm',
      { ...SPIRIT(30), lostPieces: { m: ['soi'], o: [] } },
    );
    // Xanh triệu hồi Phượng + hồi sinh Sói ở (4,9) — Hổ Đỏ đang kề ở (4,8)
    let cur = applyAction(s, {
      type: 'summon',
      species: 'phuong-hoang',
      at: { c: 1, r: 9 },
      revive: { species: 'soi', at: { c: 4, r: 9 } },
    });
    // Lượt Đỏ (ngay sau hồi sinh): Hổ KHÔNG ăn được Sói đang được bảo hộ
    expect(canCapture(cur, piece(cur, 4, 8), piece(cur, 4, 9))).toBe(false);
    expect(targets(cur, 4, 8)).not.toContain('4,9');
    // Đi qua NHIỀU vòng lượt (hơn hẳn thời hạn 2 ply của v0.2): bảo hộ VẪN còn
    // vì Phượng còn trên bàn.
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } }); // Đỏ
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } }); // Xanh
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 3 }, to: { c: 8, r: 2 } }); // Đỏ
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 9 }, to: { c: 0, r: 8 } }); // Xanh
    expect(cur.turn).toBe('o');
    expect(isPhoenixGuarded(cur, piece(cur, 4, 9))).toBe(true);
    expect(canCapture(cur, piece(cur, 4, 8), piece(cur, 4, 9))).toBe(false);
    expect(targets(cur, 4, 8)).not.toContain('4,9');
  });

  it('bảo hộ Phượng (v0.2.1): Phượng bị TIÊU DIỆT (lửa Rồng địch) → bảo hộ mất ngay, ăn được', () => {
    // Phượng Xanh ở (1,9) hồi sinh Sói (4,9); Rồng ĐỎ đậu kề Phượng ở (1,8).
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 8], ['soi', 'm', 4, 9]],
      [
        ['phuong-hoang', 'm', 1, 9],
        ['rong', 'o', 1, 8],
      ],
      'o',
    );
    const soi = piece(s, 4, 9);
    const guarded: GameState = {
      ...s,
      pieces: s.pieces.map((p) =>
        p.id === soi.id ? { ...p, guardedById: 'm:legend:phuong-hoang' } : p,
      ),
    };
    expect(isPhoenixGuarded(guarded, piece(guarded, 4, 9))).toBe(true);
    // Đỏ phun lửa vây quanh: Phượng ở (1,9) kề Rồng (1,8) → bị thiêu; Sói ở xa → không sao.
    const s2 = applyAction(guarded, {
      type: 'skill',
      at: { c: 1, r: 8 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    expect(s2.pieces.some((p) => p.slug === 'phuong-hoang')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'soi')).toBe(true); // Sói còn sống…
    expect(isPhoenixGuarded(s2, piece(s2, 4, 9))).toBe(false); // …nhưng bảo hộ đã mất
    // Lượt Xanh đi quân khác, tới lượt Đỏ: Hổ ăn được Sói như thường.
    const s3 = applyAction(s2, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } });
    expect(canCapture(s3, piece(s3, 4, 8), piece(s3, 4, 9))).toBe(true);
    const done = applyAction(s3, { type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 9 } });
    expect(done.pieces.some((p) => p.slug === 'soi')).toBe(false);
  });

  it('bảo hộ Phượng (v0.2.1): Phượng HẾT TỒN TẠI → bảo hộ mất ngay', () => {
    // Phượng Xanh chỉ còn 1 lượt tồn tại (đã xuất hiện từ lâu: summonedPly -1).
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 8], ['cho', 'm', 0, 8]],
      [['phuong-hoang', 'm', 1, 9, { lifetimeLeft: 1 }]],
      'm',
    );
    const withGuard: GameState = {
      ...s,
      pieces: [
        ...s.pieces,
        {
          id: 'm:soi',
          slug: 'soi',
          side: 'm' as const,
          kind: 'normal' as const,
          c: 4,
          r: 9,
          guardedById: 'm:legend:phuong-hoang',
        },
      ],
    };
    expect(isPhoenixGuarded(withGuard, piece(withGuard, 4, 9))).toBe(true);
    // Xanh đi Chó — cuối lượt Xanh, Phượng hết tồn tại và rời bàn.
    const s2 = applyAction(withGuard, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } });
    expect(s2.pieces.some((p) => p.slug === 'phuong-hoang')).toBe(false);
    expect(isPhoenixGuarded(s2, piece(s2, 4, 9))).toBe(false);
    // Lượt Đỏ: Hổ ăn được Sói.
    expect(canCapture(s2, piece(s2, 4, 8), piece(s2, 4, 9))).toBe(true);
  });

  it('bảo hộ Phượng chống cả tiêu diệt diện rộng (lửa Rồng)', () => {
    const s = lstate(
      [...SPARE, ['soi', 'm', 4, 4], ['meo', 'o', 3, 4]],
      [
        ['rong', 'o', 4, 5],
        ['phuong-hoang', 'm', 0, 0],
      ],
      'o',
    );
    const soi = piece(s, 4, 4);
    const guarded: GameState = {
      ...s,
      pieces: s.pieces.map((p) =>
        p.id === soi.id ? { ...p, guardedById: 'm:legend:phuong-hoang' } : p,
      ),
    };
    const s2 = applyAction(guarded, { type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua', mode: 'vung-quanh' });
    expect(s2.pieces.some((p) => p.slug === 'soi')).toBe(true); // được bảo hộ (Phượng còn) → sống
    expect(s2.pieces.some((p) => p.slug === 'meo')).toBe(false); // quân thường kề khác vẫn bị thiêu
  });
});

// ============================================================
// D3 — Thương Long: vùng diệt, dâng nước (v0.6 thêm di chuyển — xem v060.test.ts)
// ============================================================

describe('D3 — Thương Long', () => {
  it('v0.6: có nước di chuyển — trượt chéo trong nước (chi tiết ở v060.test.ts)', () => {
    const s = lstate(SPARE, [['thuong-long', 'm', 1, 5]], 'm');
    // Từ ô giữa nhánh L (1,5): chéo tới (2,4) và (2,6); các hướng chéo còn
    // lại đáp đất nên không có.
    expect(targets(s, 1, 5).sort()).toEqual(['2,4', '2,6']);
    expect(movesFrom(s, 1, 5).length).toBeGreaterThan(0);
  });

  it('vùng diệt: ngay khi xuất hiện, MỌI quân khác trên nhánh sông của nó bị tiêu diệt (cả hai phe, gồm thần thú)', () => {
    const s = lstate(
      [
        ...SPARE,
        ['chuot', 'o', 2, 4], // địch trong nhánh L
        ['chuot', 'm', 2, 6], // quân MÌNH trong nhánh L — cũng bị diệt
        ['chuot', 'o', 6, 5], // nhánh R — an toàn
      ],
      [['ma-mut-bang', 'o', 1, 4]], // thần thú địch đang (giả lập) đứng trong nhánh L
      'm',
      SPIRIT(30),
    );
    const s2 = applyAction(s, { type: 'summon', species: 'thuong-long', at: { c: 1, r: 5 } });
    expect(piece(s2, 1, 5).slug).toBe('thuong-long');
    expect(s2.pieces.filter((p) => p.slug === 'chuot')).toHaveLength(1); // chỉ còn Chuột nhánh R
    expect(s2.pieces.some((p) => p.slug === 'ma-mut-bang')).toBe(false);
    expect(s2.lostPieces.o).toContain('chuot');
    expect(s2.lostPieces.m).toContain('chuot');
  });

  it('vùng diệt áp dụng sau MỌI hành động: quân bước xuống nhánh sông của nó là bị diệt ngay khi nước đi hoàn tất', () => {
    const s = lstate(
      [...SPARE, ['chuot', 'm', 1, 3], ['meo', 'o', 8, 2]],
      [['thuong-long', 'o', 1, 5]],
      'm',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 1, r: 3 }, to: { c: 1, r: 4 } });
    expect(s2.pieces.some((p) => p.slug === 'chuot' && p.side === 'm')).toBe(false);
    expect(s2.lostPieces.m).toContain('chuot');
    expect(piece(s2, 1, 5).slug).toBe('thuong-long'); // chính nó không sao
  });

  it('dâng nước bành trướng 1 ô/lượt (v0.11.2): ô kề vùng nước thành nước, quân trên ô chết đuối; nước rút khi nó rời bàn', () => {
    const s = lstate(
      [
        ...SPARE,
        ['chuot', 'o', 0, 5], // đất kề sông nhánh L — dâng ô này thì Chuột chết đuối
        ['ho', 'm', 1, 3], // đất kề sông, quân mình — dâng ô này cũng chết
        ['meo', 'o', 8, 2],
      ],
      [['thuong-long', 'm', 1, 5, { lifetimeLeft: 2 }]],
      'm',
    );
    expect(isWaterCell(s, 0, 5)).toBe(false);
    const acts = skillsFrom(s, 1, 5).filter((a) => a.skill === 'dang-nuoc');
    // Mỗi ô kề vùng nước (trừ bẫy) là một hành động dâng riêng
    expect(acts.length).toBeGreaterThan(2);
    expect(acts.every((a) => a.target)).toBe(true);
    const flood05 = acts.find((a) => a.target?.c === 0 && a.target?.r === 5)!;
    let cur = applyAction(s, flood05);
    expect(isWaterCell(cur, 0, 5)).toBe(true);
    expect(isWaterCell(cur, 1, 3)).toBe(false); // chỉ dâng đúng 1 ô
    expect(cur.pieces.some((p) => p.slug === 'chuot' && p.side === 'o')).toBe(false);
    expect(cur.pieces.some((p) => p.slug === 'ho')).toBe(true);
    expect(cur.pieces.some((p) => p.slug === 'thuong-long')).toBe(true);
    // Đỏ đi 1 nước, Xanh đi 1 nước → cuối lượt Xanh Thương Long hết hạn → nước rút
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } });
    expect(cur.pieces.some((p) => p.slug === 'thuong-long')).toBe(false);
    expect(isWaterCell(cur, 0, 5)).toBe(false);
  });

  it('quân bước vào ô nước dâng (thuộc vùng diệt) cũng bị diệt', () => {
    const s = lstate(
      [...SPARE, ['chuot', 'o', 0, 4]],
      [['thuong-long', 'm', 1, 5]],
      'o',
      {
        floods: [{ legendId: 'm:legend:thuong-long', cells: ['0,5'] }],
      },
    );
    expect(isWaterCell(s, 0, 5)).toBe(true);
    // Chuột Đỏ bơi vào ô nước dâng (0,5) — vào vùng diệt = diệt
    const s2 = applyAction(s, { type: 'move', from: { c: 0, r: 4 }, to: { c: 0, r: 5 } });
    expect(s2.pieces.some((p) => p.slug === 'chuot' && p.side === 'o')).toBe(false);
    expect(s2.lostPieces.o).toContain('chuot');
  });

  it('Ma Mút xuất hiện: đóng băng cả hai nhánh + TIÊU DIỆT Thương Long (v0.11.2)', () => {
    const s = lstate(
      SPARE,
      [['thuong-long', 'm', 1, 5]],
      'o',
      { spirit: { m: 0, o: 15 } },
    );
    const summon = legalActions(s).find(
      (a) => a.type === 'summon' && a.species === 'ma-mut-bang',
    )!;
    const s2 = applyAction(s, summon);
    expect(s2.frozen.L).toBe(true);
    expect(s2.frozen.R).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'thuong-long')).toBe(false);
  });
});

// ============================================================
// D4 — Ma Mút Băng: trượt 2, đóng băng sông diệt quân, aura băng
// ============================================================

describe('D4 — Ma Mút Băng', () => {
  it('trượt thẳng tối đa 2 ô, bị quân chặn đường; không qua sông chưa đóng băng', () => {
    const s = lstate(SPARE, [['ma-mut-bang', 'm', 4, 8]], 'm');
    const t = targets(s, 4, 8);
    expect(t).toContain('4,6'); // trượt 2 ô
    expect(t).toContain('2,8');
    expect(t).toContain('6,8');
    const blocked = lstate(
      [...SPARE, ['cho', 'm', 4, 7]],
      [['ma-mut-bang', 'm', 4, 8]],
      'm',
    );
    expect(targets(blocked, 4, 8)).not.toContain('4,6'); // bị Chó mình chặn
    expect(targets(blocked, 4, 8)).not.toContain('4,7');
    const river = lstate(SPARE, [['ma-mut-bang', 'm', 0, 5]], 'm');
    expect(targets(river, 0, 5)).not.toContain('1,5'); // sông chưa đóng băng
  });

  it('xuất hiện: đóng băng CẢ HAI nhánh thành cầu băng, quân trên sông đứng trên băng không bị diệt (v0.11.1)', () => {
    const s = lstate(
      [
        ...SPARE,
        ['chuot', 'm', 1, 4],
        ['chuot', 'o', 2, 6],
        ['ho', 'o', 6, 5],
      ],
      [],
      'm',
      { spirit: { m: 15, o: 0 } },
    );
    const summon = legalActions(s).find(
      (a) => a.type === 'summon' && a.species === 'ma-mut-bang',
    )!;
    const s2 = applyAction(s, summon);
    expect(s2.frozen.L).toBe(true);
    expect(s2.frozen.R).toBe(true);
    expect(s2.pieces.filter((p) => p.slug === 'chuot')).toHaveLength(2);
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(true);
    expect(
      s2.legendEvents!.some((e) => e.kind === 'mammoth-freeze'),
    ).toBe(true);
  });

  it('băng tan khi Ma Mút rời bàn: quân không bơi trên băng bị loại, Chuột thì không', () => {
    const s = lstate(
      [...SPARE, ['ho', 'm', 0, 5], ['chuot', 'm', 0, 6], ['meo', 'o', 8, 2]],
      [['ma-mut-bang', 'm', 8, 8, { lifetimeLeft: 2 }]],
      'm',
      { frozen: { L: true, R: true }, frozenBy: { L: 'm:legend:ma-mut-bang', R: 'm:legend:ma-mut-bang' } },
    );
    let cur = applyAction(s, { type: 'move', from: { c: 0, r: 5 }, to: { c: 1, r: 5 } }); // Hổ bước lên băng; cuối lượt Ma Mút còn 1
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } }); // Đỏ
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } }); // Xanh: cuối lượt Ma Mút hết hạn → tan băng
    expect(cur.pieces.some((p) => p.slug === 'ma-mut-bang')).toBe(false);
    expect(cur.frozen.L).toBe(false);
    expect(cur.frozen.R).toBe(false);
    expect(cur.pieces.some((p) => p.slug === 'ho')).toBe(false); // Hổ không bơi → bị loại
  });

  it('vùng băng: quân CẢ HAI PHE trong vùng không đi được; ngoài vùng bình thường; Rồng bay miễn nhiễm (v0.11.1)', () => {
    const s = lstate(
      [...SPARE, ['ho', 'm', 4, 5], ['ho', 'm', 4, 2]],
      [['ma-mut-bang', 'o', 4, 4]],
      'm',
      { energy: { m: 9, o: 0 } },
    );
    expect(
      legalActions(s).filter((a) => 'from' in a && a.from.c === 4 && a.from.r === 5),
    ).toHaveLength(0);
    expect(() =>
      applyAction(s, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 6 } }),
    ).toThrow();
    expect(
      legalActions(s).some((a) => 'from' in a && a.from.c === 4 && a.from.r === 2),
    ).toBe(true);
    // Quân của chính phe Ma Mút trong vùng cũng bị đóng băng
    const own = lstate(
      [...SPARE, ['cho', 'o', 5, 4]],
      [['ma-mut-bang', 'o', 4, 4]],
      'o',
    );
    expect(
      legalActions(own).some((a) => 'from' in a && a.from.c === 5 && a.from.r === 4),
    ).toBe(false);
    // Rồng (thần thú bay) trong vùng miễn nhiễm
    const legendFoe = lstate(
      SPARE,
      [
        ['ma-mut-bang', 'm', 4, 4],
        ['rong', 'o', 5, 5],
      ],
      'o',
    );
    expect(movesFrom(legendFoe, 5, 5).length).toBeGreaterThan(0);
    expect(skillsFrom(legendFoe, 5, 5).length).toBeGreaterThan(0);
  });
});

// ============================================================
// D5 — Rùa Cổ Đại: đẩy lùi dây chuyền khi xuất hiện + hào quang
// ============================================================

describe('D5 — Rùa Cổ Đại', () => {
  it('bất động: không có nước đi nào', () => {
    const s = lstate(SPARE, [['rua-co-dai', 'm', 4, 9]], 'm');
    expect(targets(s, 4, 9)).toEqual([]);
  });

  // v0.3 (mục A1): đẩy khi triệu hồi CHỈ đẩy quân ĐỊCH — quân mình đứng yên.
  // (Bản v0.2 đẩy cả quân mình: Sói Xanh ở (2,8) bị đẩy ra (3,7); nay Sói là
  // quân ĐỊCH mới bị đẩy, còn Báo Xanh kề Rùa phải đứng yên tại chỗ.)
  it('xuất hiện: đẩy CHỈ quân địch trong 8 ô xung quanh ra xa 1 ô, đẩy DÂY CHUYỀN; quân mình đứng yên', () => {
    const s = lstate(
      [
        ['voi', 'm', 8, 10],
        ['voi', 'o', 8, 0],
        ['cho', 'o', 2, 9], // kề phải — bị đẩy sang (3,9)…
        ['meo', 'o', 3, 9], // …và Mèo bị đẩy tiếp sang (4,9) theo dây chuyền
        ['soi', 'o', 2, 8], // địch kề chéo — bị đẩy ra (3,7)
        ['bao', 'm', 1, 8], // quân MÌNH ngay trên tế đàn — v0.3: KHÔNG bị đẩy
      ],
      [],
      'm',
      SPIRIT(30),
    );
    const s2 = applyAction(s, { type: 'summon', species: 'rua-co-dai', at: { c: 1, r: 9 } });
    expect(piece(s2, 1, 9).slug).toBe('rua-co-dai');
    expect(piece(s2, 3, 9).slug).toBe('cho');
    expect(piece(s2, 4, 9).slug).toBe('meo');
    expect(piece(s2, 3, 7).slug).toBe('soi');
    expect(piece(s2, 1, 8).slug).toBe('bao'); // đồng minh đứng yên
  });

  it('đẩy: ô đích không hợp lệ (ngoài bàn) → quân đứng yên; thần thú cũng bị đẩy', () => {
    const s = lstate(
      [
        ['voi', 'm', 8, 10],
        ['voi', 'o', 8, 0],
        ['cho', 'o', 0, 9], // kề trái tế đàn (1,9): ô đích (-1,9) ngoài bàn → đứng yên
      ],
      [['t-rex', 'o', 2, 8]], // thần thú kề chéo: bị đẩy ra (3,7)
      'm',
      SPIRIT(30),
    );
    const s2 = applyAction(s, { type: 'summon', species: 'rua-co-dai', at: { c: 1, r: 9 } });
    expect(piece(s2, 0, 9).slug).toBe('cho');
    expect(piece(s2, 3, 7).slug).toBe('t-rex');
  });

  it('đẩy: quân đầu chuỗi không đi được (đích là sông, quân không biết bơi) → cả chuỗi phía sau dừng', () => {
    const s = lstate(
      [
        ['voi', 'm', 8, 10],
        ['voi', 'o', 8, 0],
        ['ho', 'o', 1, 8], // phía trên tế đàn (1,9), hướng đẩy (0,-1)
        ['meo', 'o', 1, 7], // đầu chuỗi — ô đích của nó là (1,6)
      ],
      [],
      'm',
      SPIRIT(30),
    );
    // Hướng (0,-1) từ (1,9): dãy [Hổ (1,8), Mèo (1,7)]. Mèo bị đẩy tới (1,6) là
    // SÔNG mà Mèo không biết bơi → Mèo đứng yên → Hổ phía sau nó cũng dừng theo.
    const s2 = applyAction(s, { type: 'summon', species: 'rua-co-dai', at: { c: 1, r: 9 } });
    expect(piece(s2, 1, 7).slug).toBe('meo');
    expect(piece(s2, 1, 8).slug).toBe('ho');
  });

  // v0.3 (mục A2): hào quang nâng thành BẢO VỆ TUYỆT ĐỐI — chặn cả ăn trực
  // tiếp LẪN tiêu diệt diện rộng (bản v0.2 chỉ chặn ăn trực tiếp, lửa Rồng
  // vẫn thiêu được Chó kề Rùa; nay Chó SỐNG qua lửa).
  it('hào quang BẢO VỆ TUYỆT ĐỐI: quân mình kề Rùa không bị ăn trực tiếp VÀ không bị diện rộng thiêu', () => {
    const s = lstate(
      [
        ...SPARE,
        ['cho', 'm', 4, 8], // kề Rùa (4,9)
        ['ho', 'o', 4, 7],
        ['bao', 'o', 4, 6],
        ['cho', 'm', 0, 8],
        ['ho', 'o', 0, 7],
      ],
      [
        ['rua-co-dai', 'm', 4, 9],
        ['t-rex', 'o', 5, 7],
      ],
      'o',
      { energy: { m: 0, o: 9 } },
    );
    // Ăn thường: Hổ Đỏ không ăn được Chó (4,8)
    expect(canCapture(s, piece(s, 4, 7), piece(s, 4, 8))).toBe(false);
    expect(targets(s, 4, 7)).not.toContain('4,8');
    // …nhưng ăn được Chó (0,8) ở xa Rùa
    expect(targets(s, 0, 7)).toContain('0,8');
    // Biến hình Xe của Hổ cũng không ăn được
    expect(
      transformMovesForPiece(s, piece(s, 4, 7), 'xe').map((p) => `${p.c},${p.r}`),
    ).not.toContain('4,8');
    // T-Rex Đỏ ở (5,7) kề Chó (4,8) theo đường chéo: hào quang chặn cả nước ăn
    // trực tiếp của T-Rex — (4,8) không nằm trong ô đích nào của nó.
    expect(targets(s, 5, 7)).not.toContain('4,8');
    // Nhảy Đam: Báo Đỏ ở (6,10) biến hình Đam — ô giữa (5,9)… dùng quân khác:
    const damState = lstate(
      [
        ...SPARE,
        ['cho', 'm', 5, 9], // kề Rùa (4,9)
        ['bao', 'o', 6, 10],
      ],
      [['rua-co-dai', 'm', 4, 9]],
      'o',
      { energy: { m: 0, o: 9 } },
    );
    // Đam từ (6,10) nhảy qua Chó (5,9) đáp (4,8): Chó được hào quang bảo vệ → không nhảy được
    expect(
      transformMovesForPiece(damState, piece(damState, 6, 10), 'dam').map(
        (p) => `${p.c},${p.r}`,
      ),
    ).not.toContain('4,8');
    // v0.3: diện rộng CŨNG bị chặn — Rồng Đỏ phun lửa, Chó kề Rùa vẫn SỐNG
    // (ô (4,8) vẫn bốc cháy kéo dài nhưng Chó đứng trên đó vô sự).
    const fireState = lstate(
      [...SPARE, ['cho', 'm', 4, 8]],
      [
        ['rua-co-dai', 'm', 4, 9],
        ['rong', 'o', 4, 7],
      ],
      'o',
    );
    const burned = applyAction(fireState, {
      type: 'skill',
      at: { c: 4, r: 7 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    expect(burned.pieces.some((p) => p.slug === 'cho')).toBe(true);
    expect(burned.burning.some((b) => b.c === 4 && b.r === 8)).toBe(true);
  });
});

// ============================================================
// D6 — T-Rex: trượt 8 hướng ≤2 + ĂN CHUỖI
// ============================================================

describe('D6 — T-Rex', () => {
  it('đi thường: trượt tối đa 2 ô theo 8 hướng (gồm chéo), bị quân chặn như slider ngắn', () => {
    const s = lstate(SPARE, [['t-rex', 'm', 4, 8]], 'm');
    const t = targets(s, 4, 8);
    expect(t).toContain('6,10'); // chéo 2 ô
    expect(t).toContain('2,10');
    expect(t).toContain('4,6'); // thẳng 2 ô
    expect(t).not.toContain('4,5'); // 3 ô — quá tầm
    const blocked = lstate(
      [...SPARE, ['cho', 'm', 5, 9]],
      [['t-rex', 'm', 4, 8]],
      'm',
    );
    expect(targets(blocked, 4, 8)).not.toContain('6,10'); // bị Chó mình chặn đường chéo
  });

  it('nước đi thường 2 ô chéo không ăn vẫn hợp lệ qua applyAction', () => {
    const s = lstate(SPARE, [['t-rex', 'm', 4, 8]], 'm');
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 8 }, to: { c: 6, r: 10 } });
    expect(piece(s2, 6, 10).slug).toBe('t-rex');
  });

  it('ĂN CHUỖI 2 và 3 quân trong 1 hành động; chuỗi dừng khi hết quân địch kề', () => {
    const s = lstate(
      [
        ...SPARE,
        ['ho', 'o', 4, 6], // mắt xích 1 (trượt thẳng 2 ô)
        ['bao', 'o', 5, 5], // mắt xích 2 (chéo kề ô đáp 1)
        ['meo', 'o', 5, 4], // mắt xích 3 (thẳng kề ô đáp 2)
        ['soi', 'o', 7, 3], // xa hẳn — ngoài chuỗi
      ],
      [['t-rex', 'm', 4, 8]],
      'm',
    );
    const acts = movesFrom(s, 4, 8);
    const chain2 = acts.find((a) => a.type === 'move' && a.path?.length === 2);
    const chain3 = acts.find((a) => a.type === 'move' && a.path?.length === 3);
    expect(chain2).toBeDefined();
    expect(chain3).toBeDefined();
    expect(chain3!.type === 'move' ? chain3!.path : undefined).toEqual([
      { c: 4, r: 6 },
      { c: 5, r: 5 },
      { c: 5, r: 4 },
    ]);
    const s2 = applyAction(s, chain3!);
    expect(piece(s2, 5, 4).slug).toBe('t-rex');
    expect(s2.lostPieces.o).toEqual(expect.arrayContaining(['ho', 'bao', 'meo']));
    expect(s2.pieces.some((p) => p.slug === 'soi')).toBe(true); // ngoài tầm chuỗi → sống
  });

  it('chuỗi không ăn quân mình; nước ăn BẮT BUỘC mang path (đi tay không path vào ô địch bị chặn)', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 6], ['cho', 'm', 5, 5]],
      [['t-rex', 'm', 4, 8]],
      'm',
    );
    const acts = movesFrom(s, 4, 8);
    // Sau khi ăn Hổ (4,6), Chó MÌNH ở (5,5) kề bên — không có chuỗi nào qua (5,5)
    expect(
      acts.every(
        (a) => a.type !== 'move' || !(a.path ?? []).some((p) => p.c === 5 && p.r === 5),
      ),
    ).toBe(true);
    expect(() =>
      applyAction(s, { type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 6 } }),
    ).toThrow(); // ăn mà không khai báo path
  });

  it('ăn chuỗi cả thần thú địch ở mắt xích sau', () => {
    // v0.3: hào quang Rùa nay bảo vệ TUYỆT ĐỐI cả THẦN THÚ đồng minh — nếu
    // mắt xích 2 là Rùa địch đứng kề ô đáp 1 thì Ma Mút (mắt xích 1) được bảo
    // vệ tuyệt đối và chuỗi gãy ngay từ đầu. Vì vậy mắt xích 2 đổi thành
    // PHƯỢNG HOÀNG (không có hào quang) để giữ nguyên ý đồ test: T-Rex ăn
    // chuỗi 2 thần thú địch liên tiếp.
    const s = lstate(
      SPARE,
      [
        ['t-rex', 'm', 4, 8],
        ['ma-mut-bang', 'o', 4, 6], // mắt xích 1 (trượt thẳng 2 ô)
        ['phuong-hoang', 'o', 5, 5], // mắt xích 2 (chéo kề ô đáp 1)
      ],
      'm',
    );
    const chain = movesFrom(s, 4, 8).find(
      (a) => a.type === 'move' && a.path?.length === 2,
    );
    expect(chain).toBeDefined();
    const s2 = applyAction(s, chain!);
    expect(s2.pieces.some((p) => p.slug === 'ma-mut-bang')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'phuong-hoang')).toBe(false);
    expect(piece(s2, 5, 5).slug).toBe('t-rex');
  });
});
