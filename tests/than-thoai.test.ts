// ============================================================
// v0.7.0 — Chế độ THẦN THOẠI (giai đoạn 1, theo docs/PLAN-v070.md):
// bàn 11×13 + đội hình 12 quân/phe, rừng tự nhiên (E1), hai đường thắng
// (F), ĐIỂM CHUYỂN (G: thần thú đầu tiên rời bàn → linh khí thụ động ×2,
// mở cổ thần, giới hạn thần thú 1→2), giới hạn 150 lượt/phe.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  boardProfile,
  canCapture,
  createInitialState,
  denCell,
  effectiveRank,
  legalActions,
  movesForPiece,
  spawnCells,
  terrainAt,
  transformMovesForPiece,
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
  return {
    id: `${side}:${slug}:${seq}`,
    slug,
    side,
    kind: 'normal',
    c,
    r,
    ...extra,
  };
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
function mythic(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  const base = createInitialState('than-thoai');
  return { ...base, pieces, ...patch };
}
const has = (cells: { c: number; r: number }[], c: number, r: number): boolean =>
  cells.some((p) => p.c === c && p.r === r);

describe('Thần Thoại — hình học bàn 13×13 (v0.13.0)', () => {
  it('kích thước + tọa độ địa hình khóa cứng theo PLAN', () => {
    const prof = boardProfile('than-thoai');
    expect(prof.cols).toBe(13);
    expect(prof.rows).toBe(13);
    const t = (c: number, r: number) => terrainAt(c, r, 'than-thoai');
    expect(t(6, 0)).toBe('hang');
    expect(t(6, 12)).toBe('hang');
    expect(denCell('o', 'than-thoai')).toEqual({ c: 6, r: 0 });
    expect(denCell('m', 'than-thoai')).toEqual({ c: 6, r: 12 });
    for (const [c, r] of [
      [5, 0],
      [7, 0],
      [6, 1],
      [5, 12],
      [7, 12],
      [6, 11],
    ])
      expect(t(c, r)).toBe('bay');
    for (const [c, r] of [
      [1, 1],
      [11, 1],
      [1, 11],
      [11, 11],
    ])
      expect(t(c, r)).toBe('te_dan');
    // Sông: 2 nhánh × 3 hàng (5–7)
    for (const [c, r] of [
      [1, 5],
      [2, 7],
      [10, 6],
      [11, 5],
    ])
      expect(t(c, r)).toBe('song');
    expect(t(1, 4)).toBe('dat_trong');
    expect(t(6, 6)).toBe('dat_trong');
    // Rừng tự nhiên: cụm A (4,5)(5,5)(4,6)(5,6) + cụm B (7,6)(8,6)(7,7)(8,7)
    for (const [c, r] of [
      [4, 5],
      [5, 5],
      [4, 6],
      [5, 6],
      [7, 6],
      [8, 6],
      [7, 7],
      [8, 7],
    ])
      expect(t(c, r)).toBe('rung');
  });

  it('bản đồ đối xứng quay 180° (địa hình + phe sở hữu bẫy/hang/tế đàn)', () => {
    for (let r = 0; r < 13; r++) {
      for (let c = 0; c < 13; c++) {
        expect(terrainAt(c, r, 'than-thoai')).toBe(
          terrainAt(12 - c, 12 - r, 'than-thoai'),
        );
      }
    }
  });

  it('đội hình khai cuộc: 12 quân/phe, id không trùng, nhân đôi nhóm yếu', () => {
    const s = createInitialState('than-thoai');
    expect(s.pieces).toHaveLength(24);
    expect(new Set(s.pieces.map((p) => p.id)).size).toBe(24);
    for (const side of ['m', 'o'] as Side[]) {
      const mine = s.pieces.filter((p) => p.side === side);
      expect(mine).toHaveLength(12);
      const count = (slug: string) => mine.filter((p) => p.slug === slug).length;
      expect(count('chuot')).toBe(2);
      expect(count('meo')).toBe(2);
      expect(count('soi')).toBe(2);
      expect(count('cho')).toBe(2);
      expect(count('bao')).toBe(1);
      expect(count('ho')).toBe(1);
      expect(count('su-tu')).toBe(1);
      expect(count('voi')).toBe(1);
    }
    // Đội hình khóa cứng theo đúng bảng PLAN mục D (cả hai phe)
    const at = (side: Side, c: number, r: number) =>
      s.pieces.find((p) => p.side === side && p.c === c && p.r === r)?.slug;
    const expectFormation = (side: Side, table: [string, number, number][]) => {
      for (const [slug, c, r] of table) expect(at(side, c, r)).toBe(slug);
    };
    expectFormation('o', [
      ['su-tu', 2, 0], ['ho', 10, 0], ['cho', 3, 1], ['meo', 9, 1],
      ['chuot', 2, 2], ['bao', 5, 2], ['soi', 7, 2], ['voi', 10, 2],
      ['chuot', 3, 3], ['soi', 6, 3], ['cho', 9, 3], ['meo', 11, 3],
    ]);
    expectFormation('m', [
      ['meo', 1, 9], ['cho', 3, 9], ['soi', 6, 9], ['chuot', 9, 9],
      ['voi', 2, 10], ['soi', 5, 10], ['bao', 7, 10], ['chuot', 10, 10],
      ['meo', 3, 11], ['cho', 9, 11], ['ho', 2, 12], ['su-tu', 10, 12],
    ]);
    expect(s.escalated).toBe(false);
    expect(Object.keys(s.forestOrigins)).toHaveLength(8);
    expect(Object.values(s.forestOrigins).every((v) => v === 'natural')).toBe(true);
    // Hai chế độ cũ không mang luật rừng ở ô 'R' rìa bàn (PLAN câu 9)
    expect(Object.keys(createInitialState('beastmorph').forestOrigins)).toHaveLength(0);
  });
});

describe('Thần Thoại — luật rừng tự nhiên (PLAN mục E1)', () => {
  it('+1 cấp hiệu dụng hai chiều; Chuột trong rừng vẫn ăn Voi, Voi không ăn lại', () => {
    const dog = P('cho', 'm', 4, 5); // trong rừng — cấp gốc 4 → 5
    const wolf = P('soi', 'o', 4, 4);
    const catInForest = P('meo', 'o', 7, 6); // cấp gốc 2 → 3
    const ratInForest = P('chuot', 'm', 5, 6); // cấp gốc 1 → 2
    const elephant = P('voi', 'o', 5, 7);
    const greenWolf = P('soi', 'm', 7, 4); // mục tiêu khác phe cho Mèo trong rừng
    const s = mythic([dog, wolf, catInForest, ratInForest, elephant, greenWolf]);
    expect(effectiveRank(s, dog)).toBe(5);
    expect(effectiveRank(s, catInForest)).toBe(3);
    expect(effectiveRank(s, ratInForest)).toBe(2);
    // Sói (3) không ăn được Mèo trong rừng (hiệu dụng 3 → ăn được vì >=; dùng
    // cặp lệch rõ: Sói 3 < Chó trong rừng 5 → không ăn được)
    expect(canCapture(s, wolf, dog)).toBe(false);
    // Chó trong rừng (5) ăn Sói (3)
    expect(canCapture(s, dog, wolf)).toBe(true);
    // Mèo trong rừng (hiệu dụng 3) ăn được Sói Xanh (3) — ngoài rừng Mèo (2) không ăn nổi
    expect(canCapture(s, catInForest, greenWolf)).toBe(true);
  });

  it('Chuột trong rừng ăn Voi; Voi không ăn Chuột trong rừng (luật loài theo slug)', () => {
    const rat = P('chuot', 'm', 4, 6);
    const elephant = P('voi', 'o', 5, 7);
    const s = mythic([rat, elephant]);
    expect(canCapture(s, rat, elephant)).toBe(true);
    expect(canCapture(s, elephant, rat)).toBe(false);
  });

  it('quân thường vẫn ĐI VÀO và ĂN trong rừng như đất thường', () => {
    const dog = P('cho', 'm', 4, 4);
    const wolfInForest = P('soi', 'o', 4, 5); // hiệu dụng 3+1=4, Chó 4 ăn được
    const s = mythic([dog, wolfInForest]);
    expect(has(movesForPiece(s, dog), 4, 5)).toBe(true);
  });

  it('biến hình KHÔNG vào ô rừng, KHÔNG ăn quân trong rừng, KHÔNG trượt qua rừng', () => {
    const dog = P('cho', 'm', 2, 5);
    const wolfInForest = P('soi', 'o', 3, 5);
    const s = mythic([dog, wolfInForest]);
    const xe = transformMovesForPiece(s, dog, 'xe');
    expect(has(xe, 3, 5)).toBe(false); // không ăn quân trong rừng
    expect(has(xe, 4, 5)).toBe(false); // không trượt qua ô rừng
    expect(has(xe, 2, 6)).toBe(true); // hướng khác vẫn đi bình thường
    // Ô rừng TRỐNG cũng không vào được bằng biến hình
    const s2 = mythic([P('cho', 'm', 2, 5)]);
    expect(has(transformMovesForPiece(s2, s2.pieces[0]!, 'xe'), 3, 5)).toBe(false);
  });

  it('Đam không nhảy ăn quân đang đứng trong rừng', () => {
    const atk = P('cho', 'm', 2, 6);
    const midInForest = P('soi', 'o', 3, 5); // ô giữa nằm trong rừng
    const s = mythic([atk, midInForest]);
    expect(has(transformMovesForPiece(s, atk, 'dam'), 4, 4)).toBe(false);
    // Đối chứng: quân giữa KHÔNG trong rừng thì nhảy ăn bình thường
    const atk2 = P('cho', 'm', 2, 2);
    const midPlain = P('soi', 'o', 3, 3);
    const s2 = mythic([atk2, midPlain]);
    expect(has(transformMovesForPiece(s2, atk2, 'dam'), 4, 4)).toBe(true);
  });

  it('Sư tử nhảy sông trên bàn mới; có Chuột trong sông thì bị chặn', () => {
    const lion = P('su-tu', 'm', 0, 5);
    const s = mythic([lion]);
    expect(has(movesForPiece(s, lion), 3, 5)).toBe(true); // đáp vào rừng — quân thường được vào
    const lion2 = P('su-tu', 'm', 1, 4);
    const s2 = mythic([lion2]);
    expect(has(movesForPiece(s2, lion2), 1, 8)).toBe(true); // nhảy dọc qua 3 ô sông
    const rat = P('chuot', 'o', 1, 6);
    const s3 = mythic([P('su-tu', 'm', 1, 4), rat]);
    expect(has(movesForPiece(s3, s3.pieces[0]!), 1, 8)).toBe(false);
  });

  it('Sĩ / Tượng tướng giữ nửa bàn mình trên bàn 13 hàng (hàng giữa 6 không thuộc phe nào)', () => {
    const siM = P('cho', 'm', 4, 8);
    const s = mythic([siM]);
    const siTargets = transformMovesForPiece(s, siM, 'si');
    expect(siTargets.length).toBeGreaterThan(0);
    expect(siTargets.every((t) => t.r >= 7)).toBe(true);
    const siO = P('cho', 'o', 4, 3);
    const s2 = mythic([siO]);
    const siTargetsO = transformMovesForPiece(s2, siO, 'si');
    expect(siTargetsO.every((t) => t.r <= 5)).toBe(true);
    const elM = P('cho', 'm', 4, 10);
    const s3 = mythic([elM]);
    const elTargets = transformMovesForPiece(s3, elM, 'tuong-tuong');
    expect(has(elTargets, 2, 8)).toBe(true);
    expect(elTargets.every((t) => t.r >= 7)).toBe(true);
  });
});

describe('Thần Thoại — ĐIỂM CHUYỂN (PLAN mục G)', () => {
  it('kích hoạt khi thần thú HẾT HẠN; linh khí thụ động của phe kế tiếp được ×2 ngay', () => {
    const turtle = L('rua-co-dai', 'm', 1, 11, 1); // còn 1 lượt tồn tại
    const dog = P('cho', 'm', 0, 9);
    const red = P('cho', 'o', 0, 2);
    const s = mythic([turtle, dog, red], {
      turn: 'm',
      spirit: { m: 0, o: 0 },
    });
    const move = legalActions(s).find(
      (a): a is Extract<Action, { type: 'move' }> =>
        a.type === 'move' && a.from.c === 0 && a.from.r === 9,
    );
    expect(move).toBeDefined();
    const next = applyAction(s, move!);
    expect(next.pieces.some((p) => p.kind === 'legend')).toBe(false);
    expect(next.escalated).toBe(true);
    expect(next.escalatedPly).not.toBeNull();
    // Đỏ nhận linh khí thụ động đầu lượt: 1 × 2 = 2 (cờ đặt trong chính
    // hành động này, khoản cộng NGAY SAU đã nhân đôi)
    expect(next.spirit.o).toBe(2);
  });

  it('kích hoạt khi thần thú bị HẠ bởi thần thú khác', () => {
    const trex = L('t-rex', 'm', 4, 3, 8);
    const foeTurtle = L('rua-co-dai', 'o', 4, 4, 8);
    const filler = P('cho', 'o', 0, 2);
    const greenDog = P('cho', 'm', 0, 9); // phe Xanh phải còn quân thường, không thì ván đã kết thúc
    const s = mythic([trex, foeTurtle, filler, greenDog], { turn: 'm' });
    const cap = legalActions(s).find(
      (a) => a.type === 'move' && a.to.c === 4 && a.to.r === 4,
    );
    expect(cap).toBeDefined();
    const next = applyAction(s, cap!);
    expect(next.escalated).toBe(true);
    expect(
      next.pieces.filter((p) => p.kind === 'legend' && p.side === 'o'),
    ).toHaveLength(0);
  });

  it('chỉ kích hoạt MỘT lần: thần thú thứ hai rời bàn không đổi escalatedPly', () => {
    const t1 = L('rua-co-dai', 'm', 1, 11, 1);
    const dog = P('cho', 'm', 0, 9);
    const red = P('cho', 'o', 0, 2);
    const s = mythic([t1, dog, red], { turn: 'm', spirit: { m: 0, o: 0 } });
    const move = legalActions(s).find((a) => a.type === 'move')!;
    const s1 = applyAction(s, move);
    expect(s1.escalated).toBe(true);
    const ply1 = s1.escalatedPly;
    // Thêm một thần thú Đỏ sắp hết hạn rồi cho Đỏ đi 1 nước → nó rời bàn
    const t2 = L('ma-mut-bang', 'o', 9, 1, 1);
    const s2: GameState = {
      ...s1,
      pieces: [...s1.pieces, t2],
      turn: 'o',
    };
    const move2 = legalActions(s2).find(
      (a) => a.type === 'move' && a.from.c === 0 && a.from.r === 2,
    )!;
    const s3 = applyAction(s2, move2);
    expect(s3.escalated).toBe(true);
    expect(s3.escalatedPly).toBe(ply1);
  });

  it('nguồn linh khí CHỦ ĐỘNG không nhân đôi: hiến tế vẫn cộng đúng cấp quân', () => {
    const dog = P('cho', 'm', 1, 11); // đứng trên Tế Đàn phe mình, cấp 4
    const red = P('cho', 'o', 0, 2);
    const s = mythic([dog, red], {
      turn: 'm',
      escalated: true,
      escalatedPly: 3,
      spirit: { m: 0, o: 0 },
    });
    const sac = legalActions(s).find((a) => a.type === 'sacrifice');
    expect(sac).toBeDefined();
    const next = applyAction(s, sac!);
    expect(next.spirit.m).toBe(4); // cấp 4 — KHÔNG ×2
  });

  it('CỔ THẦN bị khóa trước điểm chuyển, mở sau; T-Rex (tầng thường) gọi được ngay', () => {
    const s = mythic([P('cho', 'm', 0, 9), P('cho', 'o', 0, 2)], {
      spirit: { m: 30, o: 30 },
    });
    expect(spawnCells(s, 'm', 'rong')).toHaveLength(0);
    expect(
      legalActions(s).some((a) => a.type === 'summon' && a.species === 'rong'),
    ).toBe(false);
    expect(spawnCells(s, 'm', 't-rex').length).toBeGreaterThan(0);
    const s2: GameState = { ...s, escalated: true, escalatedPly: 1 };
    expect(spawnCells(s2, 'm', 'rong').length).toBeGreaterThan(0);
    // Beastmorph không có khóa cổ thần
    const bm = createInitialState('beastmorph');
    const bmFull: GameState = { ...bm, spirit: { m: 30, o: 30 } };
    expect(spawnCells(bmFull, 'm', 'rong').length).toBeGreaterThan(0);
  });

  it('giới hạn thần thú 1 → 2 sau điểm chuyển; con thứ ba vẫn bị chặn', () => {
    const turtle = L('rua-co-dai', 'm', 1, 11, 8);
    const base = [turtle, P('cho', 'm', 0, 9), P('cho', 'o', 0, 2)];
    const before = mythic(base, { spirit: { m: 30, o: 0 } });
    expect(spawnCells(before, 'm', 'ma-mut-bang')).toHaveLength(0);
    const after = mythic(base, {
      spirit: { m: 30, o: 0 },
      escalated: true,
      escalatedPly: 2,
    });
    const cells = spawnCells(after, 'm', 'ma-mut-bang');
    expect(cells.length).toBeGreaterThan(0);
    const summoned = applyAction(after, {
      type: 'summon',
      species: 'ma-mut-bang',
      at: cells[0]!,
    });
    expect(
      summoned.pieces.filter((p) => p.kind === 'legend' && p.side === 'm'),
    ).toHaveLength(2);
    const s3: GameState = { ...summoned, turn: 'm', spirit: { m: 30, o: 0 } };
    expect(spawnCells(s3, 'm', 't-rex')).toHaveLength(0);
  });

  it('sau điểm chuyển CẢ HAI thần thú cùng đếm ngược tồn tại và cùng sinh được kỹ năng', () => {
    const mammoth = L('rong', 'm', 3, 4, 5); // v0.11.1 Ma Mút không còn kỹ năng chủ động
    const mosasaur = L('thuong-long', 'm', 1, 5, 5);
    const dog = P('cho', 'm', 0, 9);
    const red = P('cho', 'o', 0, 2);
    const s = mythic([mammoth, mosasaur, dog, red], {
      turn: 'm',
      escalated: true,
      escalatedPly: 2,
    });
    const skills = legalActions(s).filter((a) => a.type === 'skill');
    // SkillAction định danh thần thú bằng `at` = ô thần thú đang đứng
    expect(skills.some((a) => a.type === 'skill' && a.at.c === 3 && a.at.r === 4)).toBe(true);
    expect(skills.some((a) => a.type === 'skill' && a.at.c === 1 && a.at.r === 5)).toBe(true);
    const move = legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 0 && a.from.r === 9,
    )!;
    const next = applyAction(s, move);
    const legends = next.pieces.filter((p) => p.kind === 'legend');
    expect(legends).toHaveLength(2);
    expect(legends.every((p) => p.lifetimeLeft === 4)).toBe(true);
  });
});

describe('Thần Thoại — hai đường thắng + giới hạn lượt (PLAN mục F)', () => {
  it('DIỆT SẠCH QUÂN THƯỜNG: phe mất quân thường cuối cùng thua NGAY dù còn thần thú', () => {
    const dragon = L('rong', 'm', 4, 5, 5);
    const lastRat = P('chuot', 'o', 4, 4);
    const redLegend = L('rua-co-dai', 'o', 9, 1, 8);
    const greenDog = P('cho', 'm', 0, 9);
    const s = mythic([dragon, lastRat, redLegend, greenDog], { turn: 'm' });
    const fire = legalActions(s).find(
      (a) => a.type === 'skill' && a.skill === 'phun-lua' && a.mode === 'vung-quanh',
    );
    expect(fire).toBeDefined();
    const next = applyAction(s, fire!);
    expect(next.winner).toEqual({ winner: 'm', reason: 'no-pieces' });
    // Thần thú Đỏ vẫn còn trên bàn — vẫn thua vì hết quân thường
    expect(next.pieces.some((p) => p.kind === 'legend' && p.side === 'o')).toBe(true);
  });

  it('giới hạn 150 lượt/phe: hết giới hạn thì so tổng cấp quân thường', () => {
    const elephant = P('voi', 'm', 8, 10);
    const rat = P('chuot', 'o', 0, 2);
    const s = mythic([elephant, rat], {
      turn: 'o',
      turnsPlayed: { m: 150, o: 149 },
    });
    const move = legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 0 && a.from.r === 2,
    )!;
    const next = applyAction(s, move);
    expect(next.winner).toEqual({ winner: 'm', reason: 'turn-limit' });
  });
});
