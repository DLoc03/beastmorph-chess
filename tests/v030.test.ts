// ============================================================
// v0.3.0 — Test cho bản cân bằng mới:
//  A. Rùa thiết kế lại (đẩy chỉ quân địch + hào quang BẢO VỆ TUYỆT ĐỐI,
//     thống nhất chuẩn với bảo hộ Phượng — kể cả miễn nhiễm aura băng).
//  B. Tự động BỎ QUA LƯỢT khi bí nước + hòa sau 6 pass liên tiếp.
//  C. Hình mới TỐT VUA (cờ vua) + bảng giá biến hình mới.
//  D. Lửa Rồng KÉO DÀI: ô cháy 2 ply, bước vào bị thiêu, Thương Long dập lửa,
//     bot không tự đi vào ô cháy (cảnh báo 2 lần bấm ở phần UI dưới).
//  E/F. Hiệu ứng Rùa/Phượng + panel đếm ngược thần thú (phần UI dưới).
// ============================================================
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyAction,
  canCapture,
  createInitialState,
  isAbsolutelyProtected,
  isAuraFrozen,
  isProtectedByAura,
  legendDef,
  legalActions,
  movesForPiece,
  pieceAt,
  transformMovesForPiece,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';
import { chooseBotTurn } from '../src/bot';
import { buildBoard, type BoardView } from '../src/ui/board';
import { createGame, type GameController } from '../src/ui/game';

type P = [slug: string, side: Side, c: number, r: number, extra?: Partial<PieceState>];
type LP = [slug: string, side: Side, c: number, r: number, extra?: Partial<PieceState>];

/** Dựng state Beastmorph cho test v0.3 (quân thường + thần thú + ghi đè). */
function vstate(
  normals: P[],
  legends: LP[],
  turn: Side = 'm',
  extra?: Partial<GameState>,
): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = [
    ...normals.map(([slug, side, c, r, ex], i) => ({
      id: `${side}:${slug}:${i}`,
      slug,
      side,
      kind: 'normal' as const,
      c,
      r,
      ...ex,
    })),
    ...legends.map(([slug, side, c, r, ex]) => ({
      id: `${side}:legend:${slug}`,
      slug,
      side,
      kind: 'legend' as const,
      c,
      r,
      lifetimeLeft: legendDef(slug)!.lifetime,
      capturesUsed: 0,
      skillsUsed: {},
      summonedPly: -1,
      ...ex,
    })),
  ];
  return { ...base, turn, pieces, spirit: { m: 0, o: 0 }, ...extra };
}

function piece(state: GameState, c: number, r: number): PieceState {
  const p = pieceAt(state, c, r);
  if (!p) throw new Error(`Không có quân ở (${c},${r})`);
  return p;
}

function targets(state: GameState, c: number, r: number): string[] {
  return movesForPiece(state, piece(state, c, r)).map((p) => `${p.c},${p.r}`);
}

const tfTargets = (s: GameState, c: number, r: number, form: string): string[] =>
  transformMovesForPiece(s, piece(s, c, r), form).map((p) => `${p.c},${p.r}`);

// ============================================================
// B — Bỏ qua lượt khi bí nước + hòa 6 pass
// ============================================================

describe('B — bỏ qua lượt khi bí nước (v0.3)', () => {
  it('thế bí nước đúng ví dụ brief: chỉ còn Rùa + quân vừa biến hình đang kiệt sức, 0⚡/0🔮 → pass chạy đủ xử lý cuối lượt', () => {
    const s = vstate(
      [
        ['ho', 'm', 4, 8], // vừa biến hình ở lượt trước → đang kiệt sức
        ['meo', 'o', 0, 2],
      ],
      [['rua-co-dai', 'm', 1, 9]],
      'm',
      { exhausted: ['m:ho:0'] },
    );
    // Hổ kiệt sức, Rùa bất động không kỹ năng, không đủ tài nguyên triệu hồi
    expect(legalActions(s)).toHaveLength(0);
    const s2 = applyAction(s, { type: 'pass' });
    expect(s2.turn).toBe('o'); // lượt chuyển đi
    expect(s2.consecutivePasses).toBe(1); // bộ đếm pass liên tiếp tăng
    // Xử lý cuối lượt vẫn chạy: Rùa của phe vừa pass bị trừ 1 lượt tồn tại (8 → 7)
    expect(piece(s2, 1, 9).lifetimeLeft).toBe(7);
    expect(s2.winner).toBeNull();
  });

  it('pass khi VẪN còn nước đi hợp lệ → applyAction ném lỗi', () => {
    const s = createInitialState('beastmorph');
    expect(legalActions(s).length).toBeGreaterThan(0);
    expect(() => applyAction(s, { type: 'pass' })).toThrow();
  });

  it('bất kỳ hành động thật nào cũng reset bộ đếm pass liên tiếp về 0', () => {
    const s = vstate(
      [
        ['ho', 'm', 4, 8],
        ['meo', 'o', 0, 2],
      ],
      [['rua-co-dai', 'm', 1, 9]],
      'm',
      { exhausted: ['m:ho:0'] },
    );
    const s2 = applyAction(s, { type: 'pass' });
    expect(s2.consecutivePasses).toBe(1);
    // Đỏ đi thật 1 nước → bộ đếm reset
    const s3 = applyAction(s2, { type: 'move', from: { c: 0, r: 2 }, to: { c: 0, r: 3 } });
    expect(s3.consecutivePasses).toBe(0);
  });

  it('6 pass LIÊN TIẾP (hai bên cùng bí — hai Ma Mút địch đóng băng lẫn nhau + quân kề bị aura giữ chân) → HÒA pass-draw', () => {
    // Ma Mút Xanh (4,6) và Ma Mút Đỏ (4,7) kề nhau → aura băng giữ chân LẪN
    // NHAU vĩnh viễn; Mèo Xanh (4,8) bị Ma Mút Đỏ giữ, Chó Đỏ (4,5) bị Ma
    // Mút Xanh giữ. Không phe nào có bất kỳ hành động nào, và thế đứng yên
    // vĩnh viễn (aura theo vị trí, không có đếm ngược nào gỡ được).
    const s = vstate(
      [
        ['meo', 'm', 4, 8],
        ['cho', 'o', 4, 5],
      ],
      [
        ['ma-mut-bang', 'm', 4, 6],
        ['ma-mut-bang', 'o', 4, 7],
      ],
      'm',
    );
    expect(legalActions(s)).toHaveLength(0);
    let cur = s;
    for (let i = 0; i < 5; i++) {
      cur = applyAction(cur, { type: 'pass' });
      expect(cur.winner).toBeNull();
      expect(legalActions(cur)).toHaveLength(0); // phe kia cũng bí y hệt
    }
    expect(cur.consecutivePasses).toBe(5);
    cur = applyAction(cur, { type: 'pass' }); // pass thứ 6 liên tiếp
    expect(cur.consecutivePasses).toBe(6);
    expect(cur.winner).toEqual({ winner: 'draw', reason: 'pass-draw' });
  });
});

// ============================================================
// C — Tốt vua (cờ vua)
// ============================================================

describe('C — Tốt vua: đi thẳng vào ô trống, ăn chéo trước (v0.3)', () => {
  it('Xanh: tiến 1 ô thẳng (hàng giảm); không lùi, không ngang; chéo trống không đi được', () => {
    const s = vstate(
      [
        ['cho', 'm', 4, 5],
        ['voi', 'o', 8, 0],
      ],
      [],
      'm',
    );
    const t = tfTargets(s, 4, 5, 'tot-vua');
    expect(t).toContain('4,4'); // thẳng về phía địch
    expect(t).not.toContain('4,6'); // lùi — không
    expect(t).not.toContain('3,5'); // ngang — không
    expect(t).not.toContain('3,4'); // chéo TRỐNG — không (chỉ ăn chéo)
    expect(t).not.toContain('4,3'); // không đi 2 ô
  });

  it('ăn CHÉO trước 1 ô; KHÔNG ăn thẳng (địch chắn thẳng thì ô thẳng mất cả đi lẫn ăn)', () => {
    const s = vstate(
      [
        ['cho', 'm', 4, 5],
        ['meo', 'o', 3, 4], // chéo trước — ăn được
        ['ho', 'o', 4, 4], // thẳng trước — KHÔNG ăn được, chắn luôn đường tiến
        ['bao', 'm', 5, 4], // chéo trước nhưng là quân MÌNH — không đi
      ],
      [],
      'm',
    );
    const t = tfTargets(s, 4, 5, 'tot-vua');
    expect(t).toContain('3,4');
    expect(t).not.toContain('4,4');
    expect(t).not.toContain('5,4');
  });

  it('Đỏ: hướng tiến ngược lại (hàng tăng)', () => {
    const s = vstate(
      [
        ['cho', 'o', 4, 5],
        ['voi', 'm', 8, 10],
      ],
      [],
      'o',
    );
    const t = tfTargets(s, 4, 5, 'tot-vua');
    expect(t).toContain('4,6');
    expect(t).not.toContain('4,4');
  });

  it('biến hình thật qua applyAction với giá ⚡5: ⚡ về 0, quân mang hình tot-vua', () => {
    const s = vstate(
      [
        ['cho', 'm', 4, 8],
        ['meo', 'o', 0, 2],
      ],
      [],
      'm',
      { energy: { m: 5, o: 0 } },
    );
    const s2 = applyAction(s, {
      type: 'transform',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
      form: 'tot-vua',
    });
    // Theo thiết kế engine hiện hành: biến hình là NƯỚC ĐI đặc biệt theo luật
    // của hình (không lưu form lên quân — quân giữ loài gốc ở các lượt sau).
    expect(piece(s2, 4, 7).slug).toBe('cho');
    expect(s2.energy.m).toBe(0);
    expect(s2.exhausted).toContain('m:cho:0'); // kiệt sức sau biến hình
  });
});

// ============================================================
// A — Hào quang Rùa BẢO VỆ TUYỆT ĐỐI + chuẩn chung với Phượng
// ============================================================

describe('A — bảo vệ tuyệt đối (Rùa + Phượng cùng một chuẩn, v0.3)', () => {
  it('miễn nhiễm AURA BĂNG Ma Mút: quân kề Rùa mình vẫn đi được dù đứng kề Ma Mút địch; không có Rùa thì bị giữ chân', () => {
    const withTurtle = vstate(
      [
        ['cho', 'm', 4, 5],
        ['voi', 'o', 8, 0],
      ],
      [
        ['ma-mut-bang', 'o', 4, 4],
        ['rua-co-dai', 'm', 4, 6],
      ],
      'm',
    );
    const dog = piece(withTurtle, 4, 5);
    expect(isProtectedByAura(withTurtle, dog)).toBe(true);
    expect(isAuraFrozen(withTurtle, dog)).toBe(false);
    expect(
      legalActions(withTurtle).some(
        (a) => 'from' in a && a.from.c === 4 && a.from.r === 5,
      ),
    ).toBe(true);

    const noTurtle = vstate(
      [
        ['cho', 'm', 4, 5],
        ['voi', 'o', 8, 0],
      ],
      [['ma-mut-bang', 'o', 4, 4]],
      'm',
    );
    expect(isAuraFrozen(noTurtle, piece(noTurtle, 4, 5))).toBe(true);
    expect(
      legalActions(noTurtle).filter(
        (a) => 'from' in a && a.from.c === 4 && a.from.r === 5,
      ),
    ).toHaveLength(0);
  });

  it('quân có BẢO HỘ PHƯỢNG cũng miễn nhiễm aura băng Ma Mút (chuẩn tuyệt đối thống nhất)', () => {
    const s = vstate(
      [
        ['ho', 'm', 4, 5, { guardedById: 'm:legend:phuong-hoang' }],
        ['voi', 'o', 8, 0],
      ],
      [
        ['phuong-hoang', 'm', 0, 10],
        ['ma-mut-bang', 'o', 4, 4],
      ],
      'm',
    );
    const ho = piece(s, 4, 5);
    expect(isAbsolutelyProtected(s, ho)).toBe(true);
    expect(isAuraFrozen(s, ho)).toBe(false);
    expect(
      legalActions(s).some((a) => 'from' in a && a.from.c === 4 && a.from.r === 5),
    ).toBe(true);
  });

  it('vùng diệt Thương Long KHÔNG giết được quân trong hào quang Rùa (kể cả khi xử lý sau hành động của địch)', () => {
    const s = vstate(
      [
        ['chuot', 'm', 2, 5], // trong sông L — thuộc vùng diệt của Thương Long Đỏ
        ['meo', 'o', 8, 0],
      ],
      [
        ['thuong-long', 'o', 1, 5],
        ['rua-co-dai', 'm', 3, 5], // bờ kề Chuột — hào quang phủ tới (2,5)
      ],
      'o',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 8, r: 0 }, to: { c: 8, r: 1 } });
    expect(s2.pieces.some((p) => p.slug === 'chuot')).toBe(true);
    // Đối chứng: bỏ Rùa đi thì Chuột chết bởi vùng diệt sau cùng hành động đó
    const bare = vstate(
      [
        ['chuot', 'm', 2, 5],
        ['meo', 'o', 8, 0],
      ],
      [['thuong-long', 'o', 1, 5]],
      'o',
    );
    const b2 = applyAction(bare, { type: 'move', from: { c: 8, r: 0 }, to: { c: 8, r: 1 } });
    expect(b2.pieces.some((p) => p.slug === 'chuot')).toBe(false);
  });

  it('Ma Mút xuất hiện đóng băng cả hai nhánh, quân trên sông sống; quân được bảo vệ miễn vùng băng (v0.11.1)', () => {
    const s = vstate(
      [['chuot', 'm', 1, 5], ['voi', 'm', 0, 10], ['voi', 'o', 8, 0]],
      [['rua-co-dai', 'm', 0, 5]],
      'o',
      { spirit: { m: 0, o: 15 } },
    );
    const summon = legalActions(s).find(
      (a) => a.type === 'summon' && a.species === 'ma-mut-bang',
    )!;
    const s2 = applyAction(s, summon);
    expect(s2.frozen.L).toBe(true);
    expect(s2.frozen.R).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'chuot')).toBe(true);
  });

  it('tan băng KHÔNG loại quân không biết bơi đang trong hào quang Rùa; không có Rùa thì bị loại', () => {
    const mk = (withTurtle: boolean) =>
      vstate(
        [['cho', 'm', 1, 5]], // Chó đứng trên BĂNG nhánh L (không biết bơi)
        [
          ...(withTurtle ? [['rua-co-dai', 'm', 0, 5] as LP] : []),
          ['rong', 'o', 1, 3], // lửa của Rồng Đỏ làm tan nhánh L
          ['ma-mut-bang', 'o', 8, 2],
        ],
        'o',
        {
          frozen: { L: true, R: false },
          frozenBy: { L: 'o:legend:ma-mut-bang', R: null },
        },
      );
    const s2 = applyAction(mk(true), {
      type: 'skill',
      at: { c: 1, r: 3 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    expect(s2.frozen.L).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(true);
    const b2 = applyAction(mk(false), {
      type: 'skill',
      at: { c: 1, r: 3 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    expect(b2.pieces.some((p) => p.slug === 'cho')).toBe(false);
  });

  it('thần thú ĐỒNG MINH trong hào quang cũng được bảo vệ: T-Rex địch không ăn được Rồng kề Rùa mình', () => {
    const s = vstate(
      [['voi', 'o', 8, 0]],
      [
        ['rua-co-dai', 'm', 4, 9],
        ['rong', 'm', 4, 8],
        ['t-rex', 'o', 4, 6],
      ],
      'o',
    );
    expect(isAbsolutelyProtected(s, piece(s, 4, 8))).toBe(true);
    expect(targets(s, 4, 6)).not.toContain('4,8');
  });

  it('Rùa rời bàn (hết tồn tại) → bảo vệ mất NGAY: quân từng được phủ hào quang lại ăn được', () => {
    const s = vstate(
      [
        ['cho', 'm', 4, 8],
        ['ho', 'o', 4, 7],
        ['meo', 'm', 0, 10],
      ],
      [['rua-co-dai', 'm', 4, 9, { lifetimeLeft: 1 }]],
      'm',
    );
    expect(isProtectedByAura(s, piece(s, 4, 8))).toBe(true);
    expect(canCapture(s, piece(s, 4, 7), piece(s, 4, 8))).toBe(false);
    // Xanh đi quân khác → cuối lượt Rùa hết tồn tại và rời bàn
    const s2 = applyAction(s, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } });
    expect(s2.pieces.some((p) => p.slug === 'rua-co-dai')).toBe(false);
    expect(isProtectedByAura(s2, piece(s2, 4, 8))).toBe(false);
    expect(canCapture(s2, piece(s2, 4, 7), piece(s2, 4, 8))).toBe(true);
  });
});

// ============================================================
// D — Ô cháy kéo dài
// ============================================================

describe('D — lửa Rồng kéo dài: ô cháy 2 ply (v0.3)', () => {
  it('vòng đời ô cháy: phun xong cháy 2 — sau 1 ply còn 1 — sau ply nữa thì TẮT', () => {
    const s = vstate(
      [
        ['meo', 'o', 0, 0],
        ['voi', 'm', 8, 10],
      ],
      [['rong', 'm', 4, 5]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    expect(s2.burning).toHaveLength(8);
    expect(s2.burning.every((b) => b.turnsLeft === 2)).toBe(true);
    // Đỏ đi 1 nước ở xa → ô cháy còn 1 ply
    const s3 = applyAction(s2, { type: 'move', from: { c: 0, r: 0 }, to: { c: 0, r: 1 } });
    expect(s3.burning).toHaveLength(8);
    expect(s3.burning.every((b) => b.turnsLeft === 1)).toBe(true);
    // Xanh cho Rồng bay tới ô KHÔNG cháy (4,2) → lửa tắt hẳn
    const s4 = applyAction(s3, { type: 'move', from: { c: 4, r: 5 }, to: { c: 4, r: 2 } });
    expect(s4.burning).toHaveLength(0);
    expect(s4.pieces.some((p) => p.slug === 'rong')).toBe(true);
  });

  it('quân BƯỚC VÀO ô đang cháy bị tiêu diệt ngay — kể cả THẦN THÚ', () => {
    const s = vstate(
      [
        ['ho', 'o', 4, 3],
        ['voi', 'm', 8, 10],
      ],
      [['t-rex', 'o', 5, 3]],
      'o',
      { burning: [{ c: 4, r: 4, owner: 'm', turnsLeft: 2 }] },
    );
    // Hổ Đỏ đi thường vào ô cháy (4,4) → chết ngay khi vào
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 4 } });
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(false);
    expect(s2.lostPieces.o).toContain('ho');
    // T-Rex Đỏ cũng vậy — thần thú không ngoại lệ
    const t = vstate(
      [['voi', 'm', 8, 10]],
      [['t-rex', 'o', 5, 4]],
      'o',
      { burning: [{ c: 4, r: 4, owner: 'm', turnsLeft: 2 }] },
    );
    const t2 = applyAction(t, { type: 'move', from: { c: 5, r: 4 }, to: { c: 4, r: 4 } });
    expect(t2.pieces.some((p) => p.slug === 't-rex')).toBe(false);
  });

  it('quân được BẢO VỆ TUYỆT ĐỐI bước vào ô cháy thì đứng yên vô sự', () => {
    const s = vstate(
      [['ho', 'm', 4, 3, { guardedById: 'm:legend:phuong-hoang' }]],
      [['phuong-hoang', 'm', 0, 10]],
      'm',
      { burning: [{ c: 4, r: 4, owner: 'm', turnsLeft: 2 }] },
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 4 } });
    expect(piece(s2, 4, 4).slug).toBe('ho');
  });

  it('thần thú vừa TRIỆU HỒI đáp xuống ô cháy cũng bị thiêu ngay (trừ Rồng miễn nhiễm v0.11.3)', () => {
    const s = vstate(
      [['voi', 'm', 8, 10]],
      [],
      'm',
      {
        spirit: { m: 30, o: 0 },
        burning: [{ c: 1, r: 9, owner: 'o', turnsLeft: 2 }], // tế đàn Xanh đang cháy
      },
    );
    const s2 = applyAction(s, { type: 'summon', species: 't-rex', at: { c: 1, r: 9 } });
    expect(s2.pieces.some((p) => p.slug === 't-rex')).toBe(false);
    expect(s2.spirit.m).toBeLessThan(30); // 🔮 đã bị trừ như thường
    // Rồng triệu hồi đáp ô cháy thì sống (miễn nhiễm lửa cháy nền)
    const s3 = applyAction(s, { type: 'summon', species: 'rong', at: { c: 1, r: 9 } });
    expect(s3.pieces.some((p) => p.slug === 'rong')).toBe(true);
  });

  it('bị ĐẨY vào ô cháy (đẩy của Rùa) cũng bị thiêu — quân địch bị đẩy chết, Rùa vô sự', () => {
    const s = vstate(
      [
        ['cho', 'o', 2, 9],
        ['voi', 'm', 8, 10],
      ],
      [],
      'm',
      {
        spirit: { m: 30, o: 0 },
        burning: [{ c: 3, r: 9, owner: 'o', turnsLeft: 2 }],
      },
    );
    const s2 = applyAction(s, { type: 'summon', species: 'rua-co-dai', at: { c: 1, r: 9 } });
    expect(s2.pieces.some((p) => p.slug === 'rua-co-dai')).toBe(true);
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(false); // bị đẩy vào (3,9) đang cháy
  });

  it('dâng nước Thương Long DẬP TẮT ô cháy trong phạm vi dâng (quân trên ô đó vẫn chết vì vùng nước)', () => {
    const s = vstate(
      [
        ['meo', 'm', 0, 4], // ô đất kề sông L — sẽ bị dâng nước + đang cháy
        ['voi', 'm', 8, 10],
        ['voi', 'o', 8, 0],
      ],
      [['thuong-long', 'o', 1, 5]],
      'o',
      {
        burning: [
          { c: 0, r: 4, owner: 'm', turnsLeft: 2 }, // trong phạm vi dâng → bị dập
          { c: 5, r: 5, owner: 'm', turnsLeft: 2 }, // ngoài phạm vi → vẫn cháy
        ],
      },
    );
    const s2 = applyAction(s, {
      type: 'skill', at: { c: 1, r: 5 }, skill: 'dang-nuoc', target: { c: 0, r: 4 }, dir: 'ngang',
    });
    expect(s2.burning.some((b) => b.c === 0 && b.r === 4)).toBe(false); // đã dập
    expect(s2.burning.some((b) => b.c === 5 && b.r === 5)).toBe(true); // ngoài vùng — còn cháy
    expect(s2.pieces.some((p) => p.slug === 'meo')).toBe(false); // chết vì vùng nước dâng
  });

  it('bot KHÔNG tự đi vào ô cháy: nước ăn Voi ngon nhất bị loại vì ô đích đang cháy', () => {
    // Chuột Đỏ ăn được Voi (luật Chuột > Voi) — nước ăn giá trị nhất của Đỏ,
    // nhưng ô đích (4,5) đang cháy nên bot phải tự loại nó.
    const s = vstate(
      [
        ['chuot', 'o', 4, 4],
        ['cho', 'o', 0, 10],
        ['voi', 'm', 4, 5], // Voi đứng trên ô đang cháy (thế dựng sẵn)
        ['chuot', 'm', 7, 8],
      ],
      [],
      'o',
      { burning: [{ c: 4, r: 5, owner: 'm', turnsLeft: 2 }] },
    );
    // Engine vẫn cho Chuột ăn Voi ở (4,5) — chỉ BOT mới tự loại nước tự thiêu này
    expect(
      legalActions(s).some(
        (a) => a.type === 'move' && a.to.c === 4 && a.to.r === 5,
      ),
    ).toBe(true);
    const plan = chooseBotTurn(s, 'kho');
    expect(plan).not.toBeNull();
    expect(
      plan!.action.type === 'move' && plan!.action.to.c === 4 && plan!.action.to.r === 5,
    ).toBe(false);
    const after = applyAction(s, plan!.action);
    expect(after.pieces.some((p) => p.slug === 'chuot' && p.side === 'o')).toBe(true);
  });
});

// ============================================================
// UI — E (hiệu ứng), F (tracker thần thú), D (cảnh báo 2 lần bấm), B (auto-pass)
// ============================================================

beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

function buildFreshGame(): { view: BoardView; game: GameController } {
  document.body.innerHTML =
    '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span></div>' +
    '<div id="energyPanel" hidden>' +
    '<div class="erow o"><span class="elab">⚡ Đỏ</span><div class="ebar" id="ebarO"></div><span class="enum" id="enumO">0/12</span></div>' +
    '<div class="erow o"><span class="elab">🔮 Đỏ</span><div class="sbar"><i id="sfillO"></i></div><span class="enum" id="snumO"></span></div>' +
    '<div class="erow m"><span class="elab">⚡ Xanh</span><div class="ebar" id="ebarM"></div><span class="enum" id="enumM">0/12</span></div>' +
    '<div class="erow m"><span class="elab">🔮 Xanh</span><div class="sbar"><i id="sfillM"></i></div><span class="enum" id="snumM"></span></div>' +
    '</div>' +
    '<div id="legendPanel" hidden><div class="lgt" id="legendTitle"></div><div id="legendSlots"></div></div>' +
    '<div id="tfHints" hidden><div class="tfh-title">GỢI Ý BIẾN HÌNH — LƯỢT <span id="tfHintSide"></span></div><div id="tfHintList"></div></div>' +
    '<div id="legendTracker" hidden><div class="lgt-title">THẦN THÚ TRÊN BÀN</div><div id="legendTrackerList"></div></div>' +
    '<div id="toast" hidden><span id="toastText"></span></div>' +
    '<div id="logpanel"><button id="logToggle" aria-expanded="true">Nhật ký nước đi</button><ol id="movelog"></ol></div>' +
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>' +
    '<div id="tfmenu" hidden></div><div id="skillbar" hidden></div>' +
    '<div id="banner" hidden><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
    '<div id="ngdlg" hidden><button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>' +
    '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
    '<button id="tfBtn">Biến hình</button><button id="convertBtn">⚡2 → 🔮1</button>' +
    '<button id="infoBtn">Thông tin</button>' +
    '<button id="sndBtn" aria-pressed="true">Âm thanh: bật</button></div>';
  const board = document.getElementById('board')!;
  const view = buildBoard(board);
  const game = createGame(view);
  return { view, game };
}

const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const $ = (id: string) => document.getElementById(id);

function tokAt(view: BoardView, row: number, col: number): HTMLElement {
  const tok = view.cells[row]![col]!.querySelector('.tok');
  if (!tok) throw new Error(`Không có quân ở hàng ${row}, cột ${col}`);
  return tok as HTMLElement;
}

describe('F — panel đếm ngược THẦN THÚ TRÊN BÀN (v0.3)', () => {
  it('liệt kê thần thú CẢ HAI phe với màu phe + badge ⏳; bấm mục như bấm quân trên bàn (drawer không tự mở, ⓘ mở đúng thần thú); không có thần thú → ẩn panel', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      vstate(
        [
          ['voi', 'm', 8, 10],
          ['voi', 'o', 8, 0],
        ],
        [
          ['rong', 'm', 4, 5, { lifetimeLeft: 5 }],
          ['t-rex', 'o', 5, 3, { lifetimeLeft: 3 }],
        ],
        'm',
      ),
    );
    await tick();
    const panel = $('legendTracker')!;
    expect(panel.hidden).toBe(false);
    const items = [...document.querySelectorAll('#legendTrackerList .lgtrk-item')];
    expect(items).toHaveLength(2);
    const rongItem = items.find((b) => b.textContent?.includes('Rồng'))!;
    const trexItem = items.find((b) => b.textContent?.includes('T-Rex'))!;
    expect(rongItem.classList.contains('m')).toBe(true);
    expect(rongItem.textContent).toContain('5'); // badge đếm ngược tồn tại
    expect(trexItem.classList.contains('o')).toBe(true);
    expect(trexItem.textContent).toContain('3');
    // Bấm mục T-Rex (quân địch, không phải lượt nó) = bấm vào quân trên bàn:
    // v0.10.1 drawer KHÔNG tự mở; nút ⓘ mở đúng thông tin T-Rex
    (trexItem as HTMLButtonElement).click();
    await tick();
    expect(view.drawer.isOpen).toBe(false);
    ($('infoBtn') as HTMLButtonElement).click();
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('t-rex');
    // Ván không thần thú → panel ẩn hẳn
    game.loadState(vstate([['voi', 'm', 8, 10]], [], 'm'));
    await tick();
    expect($('legendTracker')!.hidden).toBe(true);
  });

  it('badge đếm ngược cập nhật sau mỗi nước đi (thần thú của phe vừa đi bị trừ 1)', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      vstate(
        [
          ['meo', 'm', 0, 8],
          ['meo', 'o', 0, 2],
        ],
        [['rong', 'm', 4, 5, { lifetimeLeft: 5 }]],
        'm',
      ),
    );
    await tick();
    expect($('legendTrackerList')!.textContent).toContain('⏳ 5');
    tokAt(view, 8, 0).click(); // chọn Mèo Xanh (0,8)
    (view.cells[9]![0] as HTMLElement).click(); // đi (0,9) — kết thúc lượt Xanh
    await tick();
    expect($('legendTrackerList')!.textContent).toContain('⏳ 4');
  });
});

describe('E — hiệu ứng hào quang Rùa + khiên Phượng lớn (v0.3)', () => {
  it('ô hào quang hiện quầng sáng theo phe; quân được bảo vệ có vòng sáng; quân hồi sinh có khiên vàng trên token', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      vstate(
        [
          ['cho', 'm', 4, 8], // kề Rùa — được bảo vệ
          ['ho', 'm', 7, 8, { guardedById: 'm:legend:phuong-hoang' }], // bảo hộ Phượng
          ['voi', 'o', 8, 0],
        ],
        [
          ['rua-co-dai', 'm', 4, 9],
          ['phuong-hoang', 'm', 0, 10],
        ],
        'm',
      ),
    );
    await tick();
    // Quầng sáng phủ các ô quanh Rùa, mang class phe Xanh
    const auraCells = view.element.querySelectorAll('.auraov.m');
    expect(auraCells.length).toBeGreaterThanOrEqual(8);
    // Chó được bảo vệ: vòng sáng dưới token + class aura-prot
    const dogTok = tokAt(view, 8, 4);
    expect(dogTok.classList.contains('aura-prot')).toBe(true);
    expect(dogTok.querySelector('.auraring')).not.toBeNull();
    // Hổ hồi sinh: khiên bảo hộ hiện trên token
    const hoTok = tokAt(view, 8, 7);
    expect(hoTok.classList.contains('guarded')).toBe(true);
    expect(hoTok.querySelector('.grd')).not.toBeNull();
  });
});

describe('D — cảnh báo ô cháy 2 lần bấm ở UI (v0.3)', () => {
  it('ô đích đang cháy có class burnwarn; bấm lần 1 chỉ toast cảnh báo (quân chưa đi); bấm lần 2 mới đi vào và bị thiêu', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      vstate(
        [
          ['ho', 'm', 4, 5],
          ['meo', 'o', 0, 2],
        ],
        [],
        'm',
        { burning: [{ c: 4, r: 4, owner: 'm', turnsLeft: 2 }] },
      ),
    );
    await tick();
    tokAt(view, 5, 4).click(); // chọn Hổ (4,5)
    const burnCell = view.cells[4]![4] as HTMLElement;
    expect(burnCell.classList.contains('move')).toBe(true);
    expect(burnCell.classList.contains('burnwarn')).toBe(true);
    // BẤM LẦN 1: chỉ cảnh báo — Hổ vẫn ở (4,5), vẫn lượt Xanh
    burnCell.click();
    await tick();
    expect($('toastText')!.textContent).toContain('Ô đang cháy');
    expect(game.getState().pieces.some((p) => p.slug === 'ho')).toBe(true);
    expect(game.getState().turn).toBe('m');
    // BẤM LẦN 2 (quân đã được chọn lại sau cảnh báo): đi vào thật → Hổ bị thiêu
    (view.cells[4]![4] as HTMLElement).click();
    await tick();
    expect(game.getState().pieces.some((p) => p.slug === 'ho')).toBe(false);
    expect(game.getState().turn).toBe('o');
  });
});

describe('B — UI tự động bỏ qua lượt khi phe tới lượt bí nước (v0.3)', () => {
  it('sau nước đi của Đỏ, Xanh bí nước → tự pass (nhật ký + lượt quay lại Đỏ), ván không treo', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      vstate(
        [
          ['ho', 'm', 4, 8], // kiệt sức (vừa biến hình lượt trước) → Xanh bí
          ['meo', 'o', 0, 2],
        ],
        [['rua-co-dai', 'm', 1, 9]],
        'o',
        { exhausted: ['m:ho:0'] },
      ),
    );
    await tick();
    tokAt(view, 2, 0).click(); // chọn Mèo Đỏ (0,2)
    (view.cells[3]![0] as HTMLElement).click(); // Đỏ đi (0,3)
    await tick();
    const s = game.getState();
    // Xanh đã tự pass: lượt quay lại Đỏ, bộ đếm pass = 1, nhật ký có dòng bỏ qua
    expect(s.turn).toBe('o');
    expect(s.consecutivePasses).toBe(1);
    expect($('movelog')!.textContent).toContain('không có nước đi khả dụng — bỏ qua lượt');
    expect($('toastText')!.textContent).toContain('bỏ qua lượt');
  });
});
