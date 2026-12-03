// Test engine GĐ3 — Bá chủ (GDD §6): triệu hồi, luật chung, đấu khắc chế (§6.4)
// và kỹ năng từng loài (§6.5). Mọi số (giá, tồn tại, ăn tối đa, Uy lực) từ rules.json.
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  canCapture,
  createInitialState,
  duelOutcome,
  effectiveRank,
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

/** Hai quân "dự phòng" xa nhau để ván không kết thúc sớm vì hết quân/hết nước. */
const SPARE: P[] = [
  ['voi', 'm', 0, 10],
  ['voi', 'o', 8, 0],
];

// ============================================================
// Triệu hồi (GDD §5.2)
// ============================================================

describe('triệu hồi — điều kiện và giới hạn', () => {
  it('ô xuất hiện mặc định là 2 tế đàn trống của mình; Thương long ở ô sông; Rùa thêm ô kề hang', () => {
    const s = lstate(SPARE, [], 'm', SPIRIT(30));
    expect(spawnCells(s, 'm', 'rong').map((p) => `${p.c},${p.r}`).sort()).toEqual([
      '1,9',
      '7,9',
    ]);
    expect(spawnCells(s, 'm', 'thuong-long')).toHaveLength(12); // 2 nhánh × 6 ô
    expect(spawnCells(s, 'm', 'rua-co-dai').map((p) => `${p.c},${p.r}`).sort()).toEqual([
      '1,9',
      '3,10',
      '4,9',
      '5,10',
      '7,9',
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
    expect(spawnCells(s, 'o', 'rong').length).toBeGreaterThan(0); // 2 phe gọi cùng loài được
  });

  it('tối đa 1 bá chủ/phe trên bàn: đang có bá chủ thì không gọi thêm', () => {
    const s = lstate(SPARE, [['rua-co-dai', 'm', 1, 9]], 'm', SPIRIT(30, 30));
    expect(spawnCells(s, 'm', 'rong')).toEqual([]);
    expect(spawnCells(s, 'o', 'rong').length).toBeGreaterThan(0);
  });

  it('triệu hồi tốn trọn 1 lượt và bá chủ KHÔNG bị trừ tồn tại ở lượt triệu hồi', () => {
    const s = lstate(SPARE, [], 'm', SPIRIT(30));
    const s2 = applyAction(s, { type: 'summon', species: 't-rex', at: { c: 1, r: 9 } });
    const rex = piece(s2, 1, 9);
    expect(rex.kind).toBe('legend');
    expect(rex.lifetimeLeft).toBe(legendDef('t-rex')!.lifetime); // 3, chưa trừ
    expect(s2.turn).toBe('o');
    expect(s2.summonedSpecies.m).toContain('t-rex');
  });
});

// ============================================================
// Luật chung của bá chủ (GDD §6.2–§6.3)
// ============================================================

describe('bá chủ — luật chung', () => {
  it('quân thường tuyệt đối không ăn được bá chủ (cả đi thường lẫn biến hình)', () => {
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
    // Biến hình Xe cũng không ăn được bá chủ
    expect(
      transformMovesForPiece(s, ho, 'xe').map((p) => `${p.c},${p.r}`),
    ).not.toContain('4,3');
  });

  it('bá chủ ăn quân thường bất kể cấp; mỗi lần ăn −1 tồn tại, cộng thêm lần trừ cuối lượt', () => {
    const s = lstate(
      [...SPARE, ['voi', 'o', 4, 4]],
      [['rong', 'm', 4, 5]],
      'm',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 4 } });
    expect(pieceAt(s2, 4, 4)?.slug).toBe('rong');
    const rong = piece(s2, 4, 4);
    expect(rong.capturesUsed).toBe(1);
    expect(rong.lifetimeLeft).toBe(3 - 1 - 1); // ăn −1, cuối lượt của chủ −1
    expect(s2.spirit.m).toBe(3); // ăn Voi cấp 8 ≥ 5 → +3🔮
  });

  it('tồn tại trừ cuối mỗi lượt của chủ; về 0 thì biến mất', () => {
    const s = lstate(SPARE, [['t-rex', 'm', 4, 8, { lifetimeLeft: 2 }]], 'm');
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 7 } });
    expect(piece(s2, 4, 7).lifetimeLeft).toBe(1);
    const s3 = applyAction(s2, { type: 'move', from: { c: 8, r: 0 }, to: { c: 8, r: 1 } });
    const s4 = applyAction(s3, { type: 'move', from: { c: 4, r: 7 }, to: { c: 4, r: 8 } });
    expect(s4.pieces.some((p) => p.slug === 't-rex')).toBe(false); // hết tồn tại
  });

  it('ăn tối đa: đạt maxCaptures thì không ăn thêm (vẫn đi thường được)', () => {
    const s = lstate(
      [...SPARE, ['meo', 'o', 4, 4]],
      [['ma-mut-bang', 'm', 4, 5, { capturesUsed: 1 }]], // Ma mút maxCaptures = 1
      'm',
    );
    expect(targets(s, 4, 5)).not.toContain('4,4');
    expect(targets(s, 4, 5)).toContain('3,5');
  });

  it('không vào hang, núi, sông (trừ Thương long); Ma mút đi được trên băng', () => {
    const s = lstate(SPARE, [['t-rex', 'm', 4, 9]], 'm');
    expect(targets(s, 4, 9)).not.toContain('4,10'); // hang mình
    const s2 = lstate(SPARE, [['t-rex', 'm', 3, 2]], 'm');
    expect(targets(s2, 3, 2)).not.toContain('3,3'); // núi
    const s3 = lstate(SPARE, [['t-rex', 'm', 0, 4]], 'm');
    expect(targets(s3, 0, 4)).not.toContain('1,4'); // sông
    const s4 = lstate(SPARE, [['ma-mut-bang', 'm', 0, 4]], 'm', {
      frozen: { L: true, R: false },
    });
    expect(targets(s4, 0, 4)).toContain('1,4'); // băng = đất
  });

  it('vào bẫy địch → trói: lượt kế của chủ không đi/không kỹ năng, qua lượt đó thì hết trói', () => {
    // Bẫy Đỏ ở (3,0),(5,0),(4,1). T-Rex Xanh bước lên (3,0).
    const s = lstate(
      [...SPARE, ['cho', 'm', 0, 8], ['meo', 'o', 8, 2]],
      [['t-rex', 'm', 3, 1]],
      'm',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 3, r: 1 }, to: { c: 3, r: 0 } });
    expect(s2.rooted).toContain(piece(s2, 3, 0).id);
    const s3 = applyAction(s2, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    // Lượt Xanh: T-Rex bị trói — không có hành động move/skill nào từ (3,0)
    expect(
      legalActions(s3).filter(
        (a) => 'from' in a && a.from.c === 3 && a.from.r === 0,
      ),
    ).toHaveLength(0);
    expect(skillsFrom(s3, 3, 0)).toHaveLength(0);
    // Xanh đi quân khác → trói được dọn sau lượt đó
    const s4 = applyAction(s3, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } });
    expect(s4.rooted).not.toContain(piece(s4, 3, 0).id);
    const s5 = applyAction(s4, { type: 'move', from: { c: 8, r: 3 }, to: { c: 8, r: 2 } });
    expect(targets(s5, 3, 0).length).toBeGreaterThan(0); // đi lại được
  });

  it('Phượng không ăn quân cấp ≥ 6 nhưng ăn được cấp 5', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 3], ['bao', 'o', 5, 4]],
      [['phuong-hoang', 'm', 4, 4]],
      'm',
    );
    expect(targets(s, 4, 4)).not.toContain('4,3'); // Hổ cấp 6
    expect(targets(s, 4, 4)).toContain('5,4'); // Báo cấp 5
  });
});

// ============================================================
// Đấu bá chủ (GDD §6.4)
// ============================================================

describe('đấu bá chủ — vòng khắc chế', () => {
  const mk = (slug: string, side: Side): PieceState => ({
    id: `${side}:legend:${slug}`,
    slug,
    side,
    kind: 'legend',
    c: 0,
    r: 0,
  });

  it('khắc hệ → thắng bất kể Uy lực (Phượng Lửa 2 hạ Ma mút Băng 2; Rồng Lửa hạ Băng)', () => {
    expect(duelOutcome(mk('phuong-hoang', 'm'), mk('ma-mut-bang', 'o'))).toBe('attacker-wins');
    expect(duelOutcome(mk('rong', 'm'), mk('ma-mut-bang', 'o'))).toBe('attacker-wins');
  });

  it('bị khắc → nước đi không hợp lệ (Đất khắc Lửa: Rồng không đánh được T-Rex)', () => {
    expect(duelOutcome(mk('rong', 'm'), mk('t-rex', 'o'))).toBe('illegal');
    const s = lstate(SPARE, [['rong', 'm', 4, 5], ['t-rex', 'o', 4, 4]], 'm');
    expect(targets(s, 4, 5)).not.toContain('4,4');
  });

  it('không liên quan → so Uy lực: cao thắng; thấp hơn thì kẻ tấn công biến mất', () => {
    // Ma mút (Băng 2) vs Rùa (Đất 1): Băng–Đất không liên quan, 2 > 1 → thắng
    expect(duelOutcome(mk('ma-mut-bang', 'm'), mk('rua-co-dai', 'o'))).toBe('attacker-wins');
    // Ma mút (Băng 2) vs T-Rex (Đất 3): 2 < 3 → tấn công tự biến mất [MẶC ĐỊNH]
    expect(duelOutcome(mk('ma-mut-bang', 'm'), mk('t-rex', 'o'))).toBe('attacker-dies');
    const s = lstate(
      [...SPARE],
      [['ma-mut-bang', 'm', 4, 5], ['t-rex', 'o', 4, 4]],
      'm',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 4 } });
    expect(s2.pieces.some((p) => p.slug === 'ma-mut-bang')).toBe(false);
    expect(piece(s2, 4, 4).slug).toBe('t-rex'); // T-Rex ở nguyên
  });

  it('cùng/khác hệ mà Uy lực bằng nhau → cả hai cùng biến mất', () => {
    // Thương long (Nước 2) vs Phượng (Lửa 2): Lửa–Nước không liên quan, Uy lực bằng
    expect(duelOutcome(mk('thuong-long', 'm'), mk('phuong-hoang', 'o'))).toBe('both-die');
  });

  it('đấu thắng: chiếm ô, KHÔNG tính ăn tối đa và KHÔNG trừ tồn tại vì ăn', () => {
    const s = lstate(
      SPARE,
      [['rong', 'm', 4, 5], ['ma-mut-bang', 'o', 4, 4]],
      'm',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 4 } });
    const rong = piece(s2, 4, 4);
    expect(rong.capturesUsed).toBe(0); // đấu không tính ăn tối đa
    expect(rong.lifetimeLeft).toBe(3 - 1); // chỉ trừ cuối lượt, không trừ vì ăn
    expect(s2.pieces.some((p) => p.slug === 'ma-mut-bang')).toBe(false);
  });
});

// ============================================================
// Kỹ năng (GDD §6.5)
// ============================================================

describe('kỹ năng — Rồng: Phun lửa', () => {
  it('đốt 3 ô phía trước: cấm bước vào, quân địch trong lửa −2 cấp hiệu lực', () => {
    const s = lstate(
      [...SPARE, ['meo', 'o', 4, 4], ['cho', 'm', 3, 3]],
      [['rong', 'm', 4, 5]],
      'm',
    );
    const s2 = applyAction(s, { type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua' });
    expect(s2.burning.map((b) => `${b.c},${b.r}`).sort()).toEqual(['3,4', '4,4', '5,4']);
    expect(s2.burning[0]!.turnsLeft).toBe(2);
    // Mèo Đỏ (cấp 2) đứng trong lửa → cấp hiệu lực 0
    expect(effectiveRank(s2, piece(s2, 4, 4))).toBe(0);
    // Ô cháy cấm bước vào: Chó Xanh ở (3,3) không vào được ô cháy (3,4)… đang là lượt Đỏ,
    // kiểm tra qua nước đi của quân Đỏ kề ô cháy: Voi Đỏ (8,0) không liên quan —
    // dùng quân Đỏ khác: mèo trong lửa đi ra được, nhưng quân ngoài không vào được.
    const s3 = lstate(
      [...SPARE, ['su-tu', 'o', 3, 3]],
      [['rong', 'm', 4, 5]],
      'o',
      { burning: [{ c: 3, r: 4, owner: 'm', turnsLeft: 2 }] },
    );
    expect(targets(s3, 3, 3)).not.toContain('3,4');
  });

  it('lửa cháy trong 2 lượt của đối thủ rồi tắt', () => {
    const s = lstate(
      [...SPARE, ['meo', 'o', 0, 2], ['cho', 'm', 0, 8]],
      [['rong', 'm', 4, 5]],
      'm',
    );
    let cur = applyAction(s, { type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua' });
    expect(cur.burning).toHaveLength(3);
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 2 }, to: { c: 0, r: 3 } }); // Đỏ 1
    expect(cur.burning[0]!.turnsLeft).toBe(1);
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } }); // Xanh
    expect(cur.burning[0]!.turnsLeft).toBe(1); // lượt chủ lửa không đếm
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 3 }, to: { c: 0, r: 2 } }); // Đỏ 2
    expect(cur.burning).toHaveLength(0); // tắt
  });

  it('lửa trúng ô băng → phá băng cả nhánh, quân không bơi trên băng bị loại', () => {
    const s = lstate(
      [...SPARE, ['cho', 'm', 1, 5], ['chuot', 'm', 2, 5]],
      [['rong', 'o', 1, 3], ['ma-mut-bang', 'o', 8, 2]],
      'o',
      {
        frozen: { L: true, R: false },
        frozenBy: { L: 'o:legend:ma-mut-bang', R: null },
      },
    );
    // Rồng Đỏ phun lửa xuống hàng 4: ô (1,4),(2,4) là băng nhánh L
    const s2 = applyAction(s, { type: 'skill', at: { c: 1, r: 3 }, skill: 'phun-lua' });
    expect(s2.frozen.L).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false); // Chó không bơi → bị loại
    expect(s2.pieces.some((p) => p.slug === 'chuot')).toBe(true); // Chuột bơi được → sống
  });

  it('phun lửa chỉ dùng 1 lần', () => {
    const s = lstate(
      SPARE,
      [['rong', 'm', 4, 5, { skillsUsed: { 'phun-lua': 1 } }]],
      'm',
    );
    expect(skillsFrom(s, 4, 5).some((a) => a.skill === 'phun-lua')).toBe(false);
  });
});

describe('kỹ năng — Phượng hoàng: Hồi sinh + Tái sinh', () => {
  it('hồi sinh: đưa 1 quân thường đã mất về ô trống kề hang mình', () => {
    const s = lstate(SPARE, [['phuong-hoang', 'm', 4, 5]], 'm', {
      lostPieces: { m: ['cho'], o: [] },
    });
    const acts = skillsFrom(s, 4, 5).filter((a) => a.skill === 'hoi-sinh');
    expect(acts.length).toBeGreaterThan(0);
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'hoi-sinh',
      species: 'cho',
      target: { c: 4, r: 9 },
    });
    expect(piece(s2, 4, 9).slug).toBe('cho');
    expect(s2.lostPieces.m).not.toContain('cho');
  });

  it('tái sinh: bị bá chủ hạ → chờ 2 lượt của chủ → về tế đàn với 2 lượt tồn tại, vẫn chiếm suất bá chủ', () => {
    // Rồng Đỏ (Lửa 3) đấu Phượng Xanh (Lửa 2): cùng hệ, Uy lực cao hơn → Phượng bị hạ
    const s = lstate(
      [...SPARE, ['cho', 'm', 0, 8], ['meo', 'o', 8, 2]],
      [['phuong-hoang', 'm', 4, 5], ['rong', 'o', 4, 4]],
      'o',
      SPIRIT(0, 30),
    );
    let cur = applyAction(s, { type: 'move', from: { c: 4, r: 4 }, to: { c: 4, r: 5 } });
    expect(cur.pieces.some((p) => p.slug === 'phuong-hoang')).toBe(false);
    expect(cur.pendingRebirths).toHaveLength(1);
    // Trong lúc chờ: Xanh không triệu hồi được con khác (vẫn chiếm suất)
    const curM = { ...cur, spirit: { m: 30, o: 0 } };
    expect(spawnCells(curM, 'm', 't-rex')).toEqual([]);
    // Xanh đi 2 lượt (Phượng vắng mặt), Đỏ đi xen kẽ
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } }); // Xanh 1
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } }); // Đỏ
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 9 }, to: { c: 0, r: 8 } }); // Xanh 2
    expect(cur.pieces.some((p) => p.slug === 'phuong-hoang')).toBe(false);
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 3 }, to: { c: 8, r: 2 } }); // Đỏ
    // Đầu lượt Xanh thứ 3: Phượng tái sinh ở tế đàn trống với 2 lượt tồn tại
    const ph = cur.pieces.find((p) => p.slug === 'phuong-hoang');
    expect(ph).toBeDefined();
    expect(ph!.lifetimeLeft).toBe(2);
    expect(['1,9', '7,9']).toContain(`${ph!.c},${ph!.r}`);
    expect(cur.pendingRebirths).toHaveLength(0);
  });

  it('phượng đáp xuống ô băng → phá băng nhánh đó', () => {
    const s = lstate(
      SPARE,
      [['phuong-hoang', 'm', 1, 3]],
      'm',
      { frozen: { L: true, R: false } },
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 1, r: 3 }, to: { c: 1, r: 4 } });
    expect(piece(s2, 1, 4).slug).toBe('phuong-hoang'); // Phượng bay → không bị tan băng loại
    expect(s2.frozen.L).toBe(false);
  });
});

describe('kỹ năng — T-Rex: Lao + Gầm', () => {
  it('lao: đẩy quân địch đầu tiên thêm 1 ô cùng hướng, T-Rex chiếm ô của nó', () => {
    const s = lstate(
      [...SPARE, ['cho', 'o', 4, 5]],
      [['t-rex', 'm', 3, 5]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 3, r: 5 },
      skill: 'lao',
      target: { c: 4, r: 5 },
    });
    expect(piece(s2, 5, 5).slug).toBe('cho'); // Chó bị đẩy (4,5) → (5,5)
    expect(piece(s2, 4, 5).slug).toBe('t-rex');
    expect(piece(s2, 4, 5).capturesUsed).toBe(0); // đẩy được thì không tính ăn
  });

  it('lao: không đẩy được (có quân chặn sau) → quân đó bị ăn, tính vào ăn tối đa', () => {
    const s = lstate(
      [...SPARE, ['cho', 'o', 4, 5], ['meo', 'o', 5, 5]],
      [['t-rex', 'm', 3, 5]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 3, r: 5 },
      skill: 'lao',
      target: { c: 4, r: 5 },
    });
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false);
    expect(piece(s2, 4, 5).slug).toBe('t-rex');
    expect(piece(s2, 4, 5).capturesUsed).toBe(1);
  });

  it('gầm khi xuất hiện: quân thường địch cấp ≤ 4 ở 8 ô kề bị đóng băng 1 lượt của chủ nó', () => {
    const s = lstate(
      [
        ['voi', 'm', 8, 10],
        ['meo', 'o', 2, 9], // cấp 2, kề tế đàn (1,9)
        ['cho', 'o', 0, 9], // cấp 4, kề
        ['voi', 'o', 2, 8], // cấp 8 → không bị
        ['su-tu', 'o', 8, 0],
      ],
      [],
      'm',
      SPIRIT(30),
    );
    const s2 = applyAction(s, { type: 'summon', species: 't-rex', at: { c: 1, r: 9 } });
    const meo = piece(s2, 2, 9);
    const cho = piece(s2, 0, 9);
    const voi = piece(s2, 2, 8);
    expect(s2.frozenTurns[meo.id]).toBe(1);
    expect(s2.frozenTurns[cho.id]).toBe(1);
    expect(s2.frozenTurns[voi.id]).toBeUndefined();
    // Lượt Đỏ: Mèo không đi được; Đỏ đi Voi, hết lượt thì băng của Mèo tan
    expect(
      legalActions(s2).filter((a) => 'from' in a && a.from.c === 2 && a.from.r === 9),
    ).toHaveLength(0);
    const s3 = applyAction(s2, { type: 'move', from: { c: 2, r: 8 }, to: { c: 2, r: 7 } });
    expect(s3.frozenTurns[meo.id]).toBeUndefined();
  });
});

describe('kỹ năng — Rùa cổ đại: Hào quang', () => {
  it('quân mình ở 8 ô kề Rùa không bị ăn — cả ăn thường lẫn bá chủ ăn', () => {
    const s = lstate(
      [...SPARE, ['cho', 'm', 4, 8], ['ho', 'o', 4, 7], ['cho', 'm', 0, 8], ['ho', 'o', 0, 7]],
      [['rua-co-dai', 'm', 4, 9], ['t-rex', 'o', 5, 8]],
      'o',
    );
    // Hổ Đỏ không ăn được Chó Xanh (4,8) cạnh Rùa…
    expect(canCapture(s, piece(s, 4, 7), piece(s, 4, 8))).toBe(false);
    expect(targets(s, 4, 7)).not.toContain('4,8');
    // …nhưng ăn được Chó Xanh (0,8) ở xa Rùa
    expect(targets(s, 0, 7)).toContain('0,8');
    // T-Rex Đỏ cũng không ăn được quân được hào quang bảo vệ
    expect(targets(s, 5, 8)).not.toContain('4,8');
  });

  it('rùa bất động: không có nước đi nào', () => {
    const s = lstate(SPARE, [['rua-co-dai', 'm', 4, 9]], 'm');
    expect(targets(s, 4, 9)).toEqual([]);
  });
});

describe('kỹ năng — Thương long: nước, Đớp, Dâng nước, chết khi nhánh đóng băng', () => {
  it('chỉ bơi trong nước ≤ 2 ô, không lên bờ', () => {
    const s = lstate(SPARE, [['thuong-long', 'm', 1, 4]], 'm');
    const t = targets(s, 1, 4);
    expect(t.length).toBeGreaterThan(0);
    expect(t).not.toContain('1,3'); // bờ
    expect(t).not.toContain('0,4'); // bờ
    for (const key of t) {
      const [c, r] = key.split(',').map(Number) as [number, number];
      expect(isWaterCell(s, c, r)).toBe(true);
    }
  });

  it('đớp: ăn quân thường địch ở ô đất kề, Thương long ở yên', () => {
    const s = lstate(
      [...SPARE, ['cho', 'o', 0, 4]],
      [['thuong-long', 'm', 1, 4]],
      'm',
    );
    const acts = skillsFrom(s, 1, 4).filter((a) => a.skill === 'dop');
    expect(acts.map((a) => `${a.target!.c},${a.target!.r}`)).toContain('0,4');
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 1, r: 4 },
      skill: 'dop',
      target: { c: 0, r: 4 },
    });
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false);
    expect(piece(s2, 1, 4).slug).toBe('thuong-long'); // ở yên dưới nước
    expect(piece(s2, 1, 4).capturesUsed).toBe(1);
  });

  it('dâng nước: 2 ô đất trên nhánh thành nước (Chuột ở đó vẫn ở yên), Thương long bơi vào được', () => {
    const s = lstate(
      [...SPARE, ['chuot', 'm', 1, 3]],
      [['thuong-long', 'm', 1, 4]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 1, r: 4 },
      skill: 'dang-nuoc',
      branch: 'L',
      target: { c: 1, r: 3 },
    });
    expect(isWaterCell(s2, 1, 3)).toBe(true);
    expect(isWaterCell(s2, 2, 3)).toBe(true);
    expect(piece(s2, 1, 3).slug).toBe('chuot'); // Chuột vẫn ở yên, đang ở nước
    expect(targets(s2, 1, 4)).toContain('2,3'); // bơi lên ô nước dâng được
  });

  it('dâng nước rút khi Thương long rời bàn', () => {
    const s = lstate(
      SPARE,
      [['thuong-long', 'm', 1, 4, { lifetimeLeft: 1 }]],
      'm',
      {
        floods: [{ legendId: 'm:legend:thuong-long', cells: ['1,3', '2,3'] }],
      },
    );
    expect(isWaterCell(s, 1, 3)).toBe(true);
    const s2 = applyAction(s, { type: 'move', from: { c: 1, r: 4 }, to: { c: 2, r: 4 } });
    // Sau nước đi, cuối lượt tồn tại về 0 → Thương long biến mất → nước rút
    expect(s2.pieces.some((p) => p.slug === 'thuong-long')).toBe(false);
    expect(isWaterCell(s2, 1, 3)).toBe(false);
  });

  it('nhánh nó đang ở bị đóng băng → Thương long bị hạ', () => {
    const s = lstate(
      SPARE,
      [['thuong-long', 'm', 1, 4], ['ma-mut-bang', 'o', 8, 2]],
      'o',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 8, r: 2 },
      skill: 'dong-bang-song',
      branch: 'L',
    });
    expect(s2.frozen.L).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'thuong-long')).toBe(false);
  });
});

describe('kỹ năng — Ma mút băng: Đóng băng sông/quân, tan băng', () => {
  it('đóng băng sông: nhánh thành đất cho mọi quân (Sư tử đi bộ qua, không cần nhảy)', () => {
    const s = lstate(
      [...SPARE, ['su-tu', 'm', 0, 5]],
      [['ma-mut-bang', 'm', 8, 8]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 8, r: 8 },
      skill: 'dong-bang-song',
      branch: 'L',
    });
    expect(s2.frozen.L).toBe(true);
    expect(s2.frozenBy.L).toBe('m:legend:ma-mut-bang');
    // Tới lượt Xanh sau: Sư tử bước thường lên băng (1,5) thay vì nhảy qua sông
    const s3 = applyAction(s2, { type: 'move', from: { c: 8, r: 0 }, to: { c: 8, r: 1 } });
    expect(targets(s3, 0, 5)).toContain('1,5');
  });

  it('ma mút rời bàn (hết tồn tại) → băng tan, quân không bơi trên băng bị loại cả hai phe', () => {
    const s = lstate(
      [...SPARE, ['cho', 'm', 2, 5], ['chuot', 'm', 1, 6], ['meo', 'o', 1, 4]],
      [['ma-mut-bang', 'o', 8, 2, { lifetimeLeft: 1 }]],
      'o',
      {
        frozen: { L: true, R: false },
        frozenBy: { L: 'o:legend:ma-mut-bang', R: null },
      },
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } });
    expect(s2.pieces.some((p) => p.slug === 'ma-mut-bang')).toBe(false); // hết tồn tại
    expect(s2.frozen.L).toBe(false); // băng tan
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false); // Chó Xanh trên băng bị loại
    expect(s2.pieces.some((p) => p.slug === 'meo')).toBe(false); // Mèo Đỏ trên băng cũng bị loại
    expect(s2.pieces.some((p) => p.slug === 'chuot')).toBe(true); // Chuột bơi được
  });

  it('đóng băng quân: quân địch kề bên đứng im 2 lượt của chủ nó', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 4, 4], ['meo', 'o', 8, 2], ['cho', 'm', 0, 8]],
      [['ma-mut-bang', 'm', 4, 5]],
      'm',
    );
    let cur = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'dong-bang-quan',
      target: { c: 4, r: 4 },
    });
    const ho = piece(cur, 4, 4);
    expect(cur.frozenTurns[ho.id]).toBe(2);
    // Lượt Đỏ 1: Hổ không đi được
    expect(
      legalActions(cur).filter((a) => 'from' in a && a.from.c === 4 && a.from.r === 4),
    ).toHaveLength(0);
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 2 }, to: { c: 8, r: 3 } }); // Đỏ đi Mèo
    expect(cur.frozenTurns[ho.id]).toBe(1);
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } }); // Xanh
    // Lượt Đỏ 2: Hổ vẫn chưa đi được
    expect(
      legalActions(cur).filter((a) => 'from' in a && a.from.c === 4 && a.from.r === 4),
    ).toHaveLength(0);
    cur = applyAction(cur, { type: 'move', from: { c: 8, r: 3 }, to: { c: 8, r: 2 } }); // Đỏ đi Mèo
    expect(cur.frozenTurns[ho.id]).toBeUndefined();
    cur = applyAction(cur, { type: 'move', from: { c: 0, r: 9 }, to: { c: 0, r: 8 } }); // Xanh
    expect(targets(cur, 4, 4).length).toBeGreaterThan(0); // Hổ đi lại được
  });
});
