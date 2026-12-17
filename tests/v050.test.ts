// ============================================================
// v0.5.0 — Test engine cho đợt v0.5:
//  A1: bẫy địch chặn hình trượt vô hạn (đáp + băng qua, cả hai phe; Pháo đi
//      thường bị chặn nhưng ĐƯỜNG ĂN của Pháo không đổi; quân bước/nhảy
//      không chịu A1).
//  B1: Rồng phun lửa (v0.5: tia 8 hướng/5 ô/2 lần — v0.6 thay bằng đòn
//      diện rộng + khóa chéo 1 lần; v0.6.1 đính chính thành ĐƯỜNG THẲNG
//      chọn hướng, xem khối B1 → v0.6.1 ở dưới).
//  B3: Kim rút khỏi roster nhưng luật Kim (legacy) vẫn sinh + áp được.
//  C1–C4: Vua / Tượng tướng (chặn điểm + biên nửa bàn) / Sĩ (biên nửa bàn) /
//      Hương Xa (hướng tiến hai phe + A1) / Alfil (nhảy qua quân).
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  TRANSFORM_TIERS,
  applyAction,
  createInitialState,
  legalActions,
  pieceAt,
  skillActionsFor,
  transformMovesForPiece,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

type P = [slug: string, side: Side, c: number, r: number];
type LP = [slug: string, side: Side, c: number, r: number, extra?: Partial<PieceState>];

function tstate(pieces: P[], turn: Side = 'm', extra?: Partial<GameState>): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    turn,
    pieces: pieces.map(([slug, side, c, r], i) => ({
      id: `${side}:${slug}:${i}`,
      slug,
      side,
      kind: 'normal' as const,
      c,
      r,
    })),
    ...extra,
  };
}

function lstate(normals: P[], legends: LP[], turn: Side = 'm', extra?: Partial<GameState>): GameState {
  const base = createInitialState('beastmorph');
  const np: PieceState[] = normals.map(([slug, side, c, r], i) => ({
    id: `${side}:${slug}:${i}`,
    slug,
    side,
    kind: 'normal' as const,
    c,
    r,
  }));
  const lp: PieceState[] = legends.map(([slug, side, c, r, ex], i) => ({
    id: `${side}:legend:${slug}:${i}`,
    slug,
    side,
    kind: 'legend' as const,
    c,
    r,
    lifetimeLeft: 5,
    ...ex,
  }));
  return { ...base, turn, pieces: [...np, ...lp], ...extra };
}

function piece(state: GameState, c: number, r: number): PieceState {
  const p = pieceAt(state, c, r);
  if (!p) throw new Error(`Không có quân ở (${c},${r})`);
  return p;
}

function tfTargets(state: GameState, c: number, r: number, form: string): string[] {
  return transformMovesForPiece(state, piece(state, c, r), form).map((p) => `${p.c},${p.r}`);
}

const ENER = (m: number, o = 0): Partial<GameState> => ({ energy: { m, o } });
const SPARE: P[] = [
  ['voi', 'm', 0, 10],
  ['voi', 'o', 8, 0],
];

// ============================================================
// A1 — Bẫy địch chặn quân trượt vô hạn
// Bẫy Đỏ (địch của Xanh): (3,0), (5,0), (4,1). Bẫy Xanh: (3,10), (5,10), (4,9).
// ============================================================
describe('A1 — bẫy chặn quân trượt (v0.5)', () => {
  it('Xe: không ĐÁP vào bẫy địch, đường trượt dừng ở ô ngay trước bẫy', () => {
    const s = tstate([['bao', 'm', 4, 3], ['meo', 'o', 0, 0]], 'm', ENER(12));
    const t = tfTargets(s, 4, 3, 'xe');
    expect(t).toContain('4,2');
    expect(t).not.toContain('4,1'); // bẫy Đỏ
  });

  it('Xe: không TRƯỢT QUA bẫy địch (ô sau bẫy cũng không tới được)', () => {
    const s = tstate([['bao', 'm', 1, 1], ['meo', 'o', 0, 10]], 'm', ENER(12));
    const t = tfTargets(s, 1, 1, 'xe');
    expect(t).toContain('3,1');
    expect(t).not.toContain('4,1'); // bẫy Đỏ
    expect(t).not.toContain('5,1'); // sau bẫy — bị chặn băng qua
    expect(t).not.toContain('7,1'); // tế đàn Đỏ phía sau bẫy cũng không tới
  });

  it('Xe: không ăn được quân địch đang đứng TRÊN bẫy địch', () => {
    const s = tstate(
      [
        ['bao', 'm', 4, 3],
        ['meo', 'o', 4, 1], // Mèo Đỏ đứng trên bẫy của chính Đỏ
      ],
      'm',
      ENER(12),
    );
    const t = tfTargets(s, 4, 3, 'xe');
    expect(t).toContain('4,2');
    expect(t).not.toContain('4,1');
  });

  it('Xe: bẫy PHE MÌNH không chặn — đáp vào và trượt qua bình thường', () => {
    const s = tstate([['bao', 'm', 3, 7], ['meo', 'o', 0, 0]], 'm', ENER(12));
    const t = tfTargets(s, 3, 7, 'xe');
    expect(t).toContain('3,9');
    expect(t).toContain('3,10'); // bẫy Xanh — đáp được
  });

  it('Xe Đỏ: bị bẫy XANH chặn (chiều ngược lại)', () => {
    const s = tstate([['bao', 'o', 4, 7], ['meo', 'm', 0, 10]], 'o', ENER(0, 12));
    const t = tfTargets(s, 4, 7, 'xe');
    expect(t).toContain('4,8');
    expect(t).not.toContain('4,9'); // bẫy Xanh = bẫy địch của Đỏ
    expect(t).not.toContain('4,10');
  });

  it('Tượng vua: đường chéo cũng dừng trước bẫy địch', () => {
    const s = tstate([['bao', 'm', 6, 3], ['meo', 'o', 0, 0]], 'm', ENER(12));
    const t = tfTargets(s, 6, 3, 'tuong_CONFIRM');
    expect(t).toContain('5,2');
    expect(t).not.toContain('4,1'); // bẫy Đỏ trên đường chéo
    expect(t).not.toContain('3,0'); // bẫy Đỏ khác sau đó
  });

  it('Pháo đi thường: ô bẫy địch trống chặn pha trượt như địa hình cấm', () => {
    const s = tstate([['bao', 'm', 4, 3], ['meo', 'o', 0, 0]], 'm', ENER(12));
    const t = tfTargets(s, 4, 3, 'phao');
    expect(t).toContain('4,2');
    expect(t).not.toContain('4,1');
  });

  it('Pháo ĐƯỜNG ĂN không đổi: nhảy qua ngòi vẫn ăn được quân đứng trên bẫy địch', () => {
    const s = tstate(
      [
        ['bao', 'm', 4, 5],
        ['meo', 'o', 4, 3], // ngòi
        ['voi', 'o', 4, 1], // địch đứng trên bẫy của chính nó — vẫn ăn được qua ngòi
      ],
      'm',
      ENER(12),
    );
    const t = tfTargets(s, 4, 5, 'phao');
    expect(t).toContain('4,1');
  });

  it('Hương Xa (quân trượt mới) cũng chịu A1', () => {
    const s = tstate([['bao', 'm', 4, 3], ['meo', 'o', 0, 0]], 'm', ENER(12));
    const t = tfTargets(s, 4, 3, 'huong-xa');
    expect(t).toContain('4,2');
    expect(t).not.toContain('4,1');
  });

  it('Quân BƯỚC/NHẢY không chịu A1: Mã nhảy vào bẫy địch, Vua bước vào bẫy địch', () => {
    const s = tstate([['bao', 'm', 3, 3], ['meo', 'o', 0, 0]], 'm', ENER(12));
    expect(tfTargets(s, 3, 3, 'ma-co-vua')).toContain('4,1'); // nhảy L — không phải trượt
    const s2 = tstate([['bao', 'm', 4, 2], ['meo', 'o', 0, 0]], 'm', ENER(12));
    expect(tfTargets(s2, 4, 2, 'vua')).toContain('4,1'); // bước 1 ô — không phải trượt
  });
});

// ============================================================
// B1 — Rồng phun lửa: v0.5 là gói A+B (tia 8 hướng / 5 ô / 2 lần);
// v0.6 THAY BẰNG đòn diện rộng suốt bàn + khóa chéo 1 lần (chốt Nguyen
// 2026-12-08); v0.6.1 ĐÍNH CHÍNH: đòn là ĐƯỜNG THẲNG chọn hướng (dọc
// 11×3 / ngang 3×9), KHÔNG phải thập tự như v0.6.0.
// ============================================================
describe('B1 → v0.6.1 — Rồng: đường thẳng chọn hướng + khóa chéo', () => {
  it('tia chéo cũ KHÔNG còn bị thiêu trọn: bắn DỌC chỉ ô lọt vào dải dọc mới chết', () => {
    const s = lstate(
      [
        ...SPARE,
        ['meo', 'o', 4, 5], // trong dải dọc của Rồng (3,6): cột 2–4 → chết
        ['cho', 'o', 5, 4], // trên đường chéo cũ nhưng NGOÀI dải → sống
        ['voi', 'o', 6, 3], // ngoài dải → sống (SPARE còn Voi m ở (0,10))
        ['bao', 'o', 8, 1], // ngoài dải → sống
        ['soi', 'o', 4, 6], // trong dải dọc (cột 4) → chết
      ],
      [['rong', 'm', 3, 6]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 3, r: 6 },
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'doc',
    });
    expect(pieceAt(s2, 4, 5)).toBeUndefined();
    expect(pieceAt(s2, 4, 6)).toBeUndefined();
    expect(s2.pieces.some((p) => p.slug === 'cho')).toBe(true);
    expect(pieceAt(s2, 6, 3)).not.toBeUndefined();
    expect(s2.pieces.some((p) => p.slug === 'bao')).toBe(true);
    // Đường thẳng không để ô cháy (đốt xung quanh mới có)
    expect(new Set(s2.burning.map((b) => b.c))).toEqual(new Set([2, 3, 4])); // v0.13.0 toàn bề ngang
  });

  it('khóa chéo: dùng 1 lần (bất kỳ chế độ nào) là hết lửa — không còn lần 2 như v0.5', () => {
    const s = lstate(SPARE, [['rong', 'm', 4, 5]], 'm');
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    const rong = piece(s2, 4, 5);
    expect(rong.skillsUsed?.['phun-lua']).toBe(1);
    expect(skillActionsFor(s2, rong).some((a) => a.skill === 'phun-lua')).toBe(false);
  });
});

// ============================================================
// C1 — Vua (cờ vua) ⚡7
// ============================================================
describe('C1 — Vua (v0.5)', () => {
  it('đi đủ 8 hướng 1 ô; ăn địch, bị quân mình chặn', () => {
    const s = tstate(
      [
        ['ho', 'm', 4, 5],
        ['meo', 'o', 5, 4], // địch chéo trước — ăn được
        ['cho', 'm', 3, 4], // quân mình — chặn
      ],
      'm',
      ENER(7),
    );
    const t = tfTargets(s, 4, 5, 'vua');
    expect(t).toHaveLength(7);
    expect(t).toContain('5,4');
    expect(t).not.toContain('3,4');
    expect(t).toContain('4,4');
    expect(t).toContain('3,6');
  });

  it('không ăn thần thú, không vào hang (ràng buộc chung)', () => {
    const s = lstate(
      [['ho', 'm', 4, 5]],
      [['rong', 'o', 5, 5]],
      'm',
      ENER(7),
    );
    expect(tfTargets(s, 4, 5, 'vua')).not.toContain('5,5');
  });
});

// ============================================================
// C2 — Tượng (cờ tướng) ⚡8: đúng 2 ô chéo, chặn điểm, nửa bàn mình
// ============================================================
describe('C2 — Tượng tướng (v0.5)', () => {
  it('đi đúng 2 ô chéo trong nửa bàn mình', () => {
    const s = tstate([['ho', 'm', 4, 8], ['meo', 'o', 0, 0]], 'm', ENER(8));
    // (2,6)/(6,6) là SÔNG → rào môi trường loại; còn (2,10),(6,10)
    expect(tfTargets(s, 4, 8, 'tuong-tuong').sort()).toEqual(['2,10', '6,10']);
  });

  it('bị chặn khi ô giữa có quân (điểm tượng)', () => {
    const s = tstate(
      [
        ['ho', 'm', 4, 8],
        ['meo', 'm', 3, 9], // chặn điểm tới (2,10)
      ],
      'm',
      ENER(8),
    );
    const t = tfTargets(s, 4, 8, 'tuong-tuong');
    expect(t).not.toContain('2,10');
    expect(t).toContain('6,10');
  });

  it('biên nửa bàn: từ hàng 6 (mép nhà Xanh) không qua được hàng 4', () => {
    const s = tstate([['ho', 'm', 4, 6], ['meo', 'o', 0, 0]], 'm', ENER(8));
    const t = tfTargets(s, 4, 6, 'tuong-tuong');
    expect(t.sort()).toEqual(['2,8', '6,8']);
    expect(t).not.toContain('2,4');
    expect(t).not.toContain('6,4');
  });

  it('phía Đỏ: nửa bàn là hàng 0–4; đích xuống hàng 6 bị loại', () => {
    const s = tstate([['ho', 'o', 4, 4], ['meo', 'm', 0, 10]], 'o', ENER(0, 8));
    const t = tfTargets(s, 4, 4, 'tuong-tuong');
    expect(t.sort()).toEqual(['2,2', '6,2']);
    expect(t).not.toContain('2,6');
  });
});

// ============================================================
// C3 — Sĩ (cờ tướng) ⚡5: 1 ô chéo mọi hướng, nửa bàn mình
// ============================================================
describe('C3 — Sĩ (v0.5)', () => {
  it('đi 4 hướng chéo gồm chéo lùi (ăn được quân địch ở chéo lùi)', () => {
    const s = tstate(
      [
        ['ho', 'm', 4, 8],
        ['meo', 'o', 5, 9], // chéo LÙI của Xanh (hàng lớn hơn) — Sĩ ăn được, Tốt thì không
      ],
      'm',
      ENER(5),
    );
    const t = tfTargets(s, 4, 8, 'si');
    expect(t.sort()).toEqual(['3,7', '3,9', '5,7', '5,9']);
  });

  it('biên nửa bàn: hàng giữa 5 không thuộc nửa nào', () => {
    const s = tstate([['ho', 'm', 4, 6], ['meo', 'o', 0, 0]], 'm', ENER(5));
    expect(tfTargets(s, 4, 6, 'si').sort()).toEqual(['3,7', '5,7']);
    const s2 = tstate([['ho', 'o', 4, 4], ['meo', 'm', 0, 10]], 'o', ENER(0, 5));
    expect(tfTargets(s2, 4, 4, 'si').sort()).toEqual(['3,3', '5,3']);
  });
});

// ============================================================
// C4a — Hương Xa (Shogi) ⚡11: trượt thẳng về trước
// ============================================================
describe('C4a — Hương Xa (v0.5)', () => {
  it('Xanh: chỉ trượt về phía trước (hàng giảm), không ngang/lùi', () => {
    const s = tstate([['ho', 'm', 4, 8], ['meo', 'o', 0, 0]], 'm', ENER(11));
    const t = tfTargets(s, 4, 8, 'huong-xa');
    expect(t.sort()).toEqual(['4,2', '4,3', '4,4', '4,5', '4,6', '4,7']); // dừng trước bẫy (4,1) — A1
    expect(t).not.toContain('4,9');
    expect(t).not.toContain('3,8');
  });

  it('Đỏ: hướng tiến là hàng tăng; bị vật cản chặn, ăn được quân đầu tiên', () => {
    const s = tstate(
      [
        ['ho', 'o', 4, 2],
        ['meo', 'm', 4, 5], // địch trên đường — ăn được và dừng
        ['voi', 'm', 4, 7], // sau vật cản — không tới
      ],
      'o',
      ENER(0, 11),
    );
    const t = tfTargets(s, 4, 2, 'huong-xa');
    expect(t.sort()).toEqual(['4,3', '4,4', '4,5']);
    expect(t).not.toContain('4,1');
    expect(t).not.toContain('4,7');
  });
});

// ============================================================
// C4b — Alfil ⚡5 (tạm thêm): nhảy đúng 2 ô chéo, không chặn điểm
// ============================================================
describe('C4b — Alfil (v0.5)', () => {
  it('nhảy đúng 2 ô chéo; ô giữa có quân vẫn nhảy qua (khác Tượng tướng)', () => {
    const s = tstate(
      [
        ['ho', 'm', 4, 5],
        ['meo', 'm', 3, 4], // ô giữa tới (2,3) — Alfil nhảy qua, Tượng tướng bị chặn
      ],
      'm',
      ENER(5),
    );
    const t = tfTargets(s, 4, 5, 'alfil');
    expect(t.sort()).toEqual(['2,3', '2,7', '6,3', '6,7']);
    expect(tfTargets(s, 4, 5, 'tuong-tuong')).not.toContain('2,3');
  });

  it('ô đích vẫn chịu rào môi trường: không đáp xuống sông', () => {
    const s = tstate([['ho', 'm', 4, 8], ['meo', 'o', 0, 0]], 'm', ENER(5));
    // (2,6)/(6,6) là sông → loại; (2,10)/(6,10) đất → được
    expect(tfTargets(s, 4, 8, 'alfil').sort()).toEqual(['2,10', '6,10']);
  });
});

// ============================================================
// B3 — Kim rút khỏi roster, luật Kim legacy vẫn còn
// ============================================================
describe('B3 — Kim Tướng legacy (v0.5)', () => {
  it('Kim không còn trong tiers và không bao giờ xuất hiện trong legalActions', () => {
    expect(TRANSFORM_TIERS['kim']).toBeUndefined();
    const s = tstate([['ho', 'm', 4, 8], ['meo', 'o', 0, 0]], 'm', ENER(12));
    const forms = new Set(
      legalActions(s)
        .filter((a) => a.type === 'transform')
        .map((a) => (a.type === 'transform' ? a.form : '')),
    );
    expect(forms.has('kim')).toBe(false);
    expect(forms.size).toBe(12);
  });

  it('quân đang dạng Kim vẫn ĐI ĐƯỢC: luật Kim vẫn sinh đủ 6 hướng', () => {
    const s = tstate([['ho', 'm', 4, 8], ['meo', 'o', 0, 0]], 'm', ENER(6));
    const t = tfTargets(s, 4, 8, 'kim');
    expect(t.sort()).toEqual(['3,7', '3,8', '4,7', '4,9', '5,7', '5,8']);
  });

  it('nước biến hình Kim vẫn ÁP được (giá legacy ⚡6) — ván đang dở không vỡ', () => {
    const s = tstate([['ho', 'm', 4, 8], ['meo', 'o', 0, 0]], 'm', ENER(6));
    const s2 = applyAction(s, {
      type: 'transform',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
      form: 'kim',
    });
    expect(pieceAt(s2, 4, 7)?.slug).toBe('ho');
    expect(s2.energy.m).toBe(0);
  });
});
