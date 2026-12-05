// Test engine GĐ2 — Năng lượng ⚡ + Biến hình (GDD §4): từng hình dạng, từng ràng buộc,
// trần năng lượng, kiệt sức. Mọi số (mốc 6/9, trần +3, trần thanh 12) đọc từ rules.json.
// v0.2: roster 7 hình (bỏ Mã cờ tướng; thêm Tốt ⚡4, Kim ⚡5, Đam ⚡5) + rào cản
// môi trường nước/đất A2 (Pháo là ngoại lệ duy nhất bay qua sông) + bỏ núi.
// v0.5: roster 12 hình (thêm Sĩ/Alfil ⚡5, Vua ⚡7, Tượng tướng ⚡8, Hương Xa
// ⚡11; Mã lên ⚡10; Kim rút khỏi roster — khối test Kim bên dưới nay kiểm luật
// LEGACY của Kim qua transformMovesForPiece) + A1 bẫy chặn quân trượt (test
// riêng ở tests/v050.test.ts).
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  legalActions,
  pieceAt,
  transformMovesForPiece,
  type Action,
  type GameState,
  type PieceState,
  type Side,
  type TransformAction,
} from '../src/engine';

type P = [slug: string, side: Side, c: number, r: number];

/** Dựng state Beastmorph tùy ý: thế quân cho trước + ghi đè thêm (năng lượng, kiệt sức…). */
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

function piece(state: GameState, c: number, r: number): PieceState {
  const p = pieceAt(state, c, r);
  if (!p) throw new Error(`Không có quân ở (${c},${r})`);
  return p;
}

/** Ô đích biến hình của quân ở (c, r) với hình `form`, dạng "c,r". */
function tfTargets(state: GameState, c: number, r: number, form: string): string[] {
  return transformMovesForPiece(state, piece(state, c, r), form).map((p) => `${p.c},${p.r}`);
}

function tfActionsFrom(state: GameState, c: number, r: number): TransformAction[] {
  return legalActions(state).filter(
    (a): a is TransformAction =>
      a.type === 'transform' && a.from.c === c && a.from.r === r,
  );
}

const ENER = (m: number, o = 0): Partial<GameState> => ({ energy: { m, o } });

describe('năng lượng — nguồn và trần (GDD §4.1)', () => {
  it('đi thường +1', () => {
    const s = createInitialState('beastmorph');
    const s2 = applyAction(s, { type: 'move', from: { c: 1, r: 10 }, to: { c: 1, r: 9 } });
    expect(s2.energy.m).toBe(1);
    expect(s2.energyGainedThisTurn).toBe(1);
    expect(s2.energy.o).toBe(0);
  });

  it('ăn Voi: khoản ăn là +4 nhưng bị trần +3/lượt chặn lại; phe mất quân được đền +1', () => {
    const s = tstate([
      ['chuot', 'm', 4, 3],
      ['voi', 'o', 4, 2],
    ]);
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s2.energy.m).toBe(3); // min(ceil(8/2), 3)
    expect(s2.energyGainedThisTurn).toBe(3);
    expect(s2.energy.o).toBe(1); // đền mất quân, cộng ngay trong lượt đối thủ
  });

  it('ăn Chuột: khoản ăn = ceil(1/2) = +1 (thay khoản đi thường, không cộng dồn)', () => {
    const s = tstate([
      ['ho', 'm', 4, 3],
      ['chuot', 'o', 4, 2],
    ]);
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s2.energy.m).toBe(1);
    expect(s2.energy.o).toBe(1); // Đỏ mất Chuột → đền +1
  });

  it('ăn Báo: +ceil(5/2) = +3', () => {
    const s = tstate([
      ['su-tu', 'm', 4, 3],
      ['bao', 'o', 4, 2],
    ]);
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s2.energy.m).toBe(3);
  });

  it('mất quân được +1 ngay trong lượt đối thủ', () => {
    const s = tstate(
      [
        ['ho', 'o', 4, 2],
        ['meo', 'm', 4, 3],
      ],
      'o',
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 2 }, to: { c: 4, r: 3 } });
    expect(s2.energy.o).toBe(1); // Hổ Đỏ ăn Mèo: +ceil(2/2)
    expect(s2.energy.m).toBe(1); // Xanh mất Mèo: đền +1
  });

  // v0.3: trần thanh năng lượng nâng 9 → 12 để các hình giá ⚡12 (Tượng/Xe/
  // Pháo) tới được — trần cũ giữ nguyên số 9 sẽ khóa chết 3 hình đó.
  it('trần thanh 12 (v0.3): đầy rồi thì không tràn; 11 + ăn Voi cũng chỉ lên 12', () => {
    const full = tstate(
      [
        ['ho', 'm', 1, 10],
        ['meo', 'o', 0, 0],
      ],
      'm',
      ENER(12),
    );
    const s2 = applyAction(full, { type: 'move', from: { c: 1, r: 10 }, to: { c: 1, r: 9 } });
    expect(s2.energy.m).toBe(12);
    expect(s2.energyGainedThisTurn).toBe(0);
    const almost = tstate(
      [
        ['chuot', 'm', 4, 3],
        ['voi', 'o', 4, 2],
      ],
      'm',
      ENER(11),
    );
    const s3 = applyAction(almost, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s3.energy.m).toBe(12);
  });

  it('mode Cổ điển: không tích năng lượng, không có hành động biến hình kể cả khi ép ⚡9', () => {
    const s = createInitialState('classic');
    const s2 = applyAction(s, { type: 'move', from: { c: 1, r: 10 }, to: { c: 1, r: 9 } });
    expect(s2.energy).toEqual({ m: 0, o: 0 });
    const forced: GameState = { ...s, energy: { m: 9, o: 9 } };
    expect(legalActions(forced).every((a) => a.type === 'move')).toBe(true);
    expect(() =>
      applyAction(forced, {
        type: 'transform',
        from: { c: 1, r: 10 },
        to: { c: 2, r: 8 },
        form: 'ma-co-vua',
      }),
    ).toThrow();
  });
});

describe('biến hình — điều kiện năng lượng theo mốc (GDD §4.2)', () => {
  const setup = (energy: number) =>
    tstate(
      [
        ['ho', 'm', 4, 8],
        ['meo', 'o', 0, 0],
      ],
      'm',
      ENER(energy),
    );

  it('⚡4: chưa có hình nào (v0.3: hình rẻ nhất là Tốt vua / Tốt tướng ⚡5); gọi biến hình thì applyAction ném lỗi', () => {
    const s = setup(4);
    expect(tfActionsFrom(s, 4, 8)).toHaveLength(0);
    expect(() =>
      applyAction(s, {
        type: 'transform',
        from: { c: 4, r: 8 },
        to: { c: 4, r: 7 },
        form: 'tot',
      }),
    ).toThrow();
  });

  // v0.5 — bảng giá MỚI: tot-vua 5 · tot 5 · si 5 · alfil 5 · dam 6 · vua 7 ·
  // tuong-tuong 8 · ma-vua 10 (tăng từ 8) · huong-xa 11 · tuong 12 · xe 12 ·
  // phao 12. Kim Tướng ĐÃ RÚT khỏi roster (B3) — không bao giờ xuất hiện ở đây.
  it('⚡5: có Tốt vua + Tốt tướng + Sĩ + Alfil; ⚡6: thêm Đam; ⚡7: thêm Vua', () => {
    expect(new Set(tfActionsFrom(setup(5), 4, 8).map((a) => a.form))).toEqual(
      new Set(['tot-vua', 'tot', 'si', 'alfil']),
    );
    expect(new Set(tfActionsFrom(setup(6), 4, 8).map((a) => a.form))).toEqual(
      new Set(['tot-vua', 'tot', 'si', 'alfil', 'dam']),
    );
    expect(new Set(tfActionsFrom(setup(7), 4, 8).map((a) => a.form))).toEqual(
      new Set(['tot-vua', 'tot', 'si', 'alfil', 'dam', 'vua']),
    );
  });

  it('⚡8: thêm Tượng tướng — Mã chưa tới (⚡10 từ v0.5); KHÔNG còn Kim, KHÔNG còn Mã cờ tướng', () => {
    const forms = new Set(tfActionsFrom(setup(8), 4, 8).map((a) => a.form));
    expect(forms).toEqual(
      new Set(['tot-vua', 'tot', 'si', 'alfil', 'dam', 'vua', 'tuong-tuong']),
    );
    expect(forms.has('ma-co-vua')).toBe(false); // Mã lên ⚡10 ở v0.5
    expect(forms.has('kim')).toBe(false); // B3: Kim rút khỏi roster
    expect(forms.has('ma-co-tuong')).toBe(false);
    expect(forms.has('tuong_CONFIRM')).toBe(false);
  });

  it('⚡10: thêm Mã; ⚡11: thêm Hương Xa; ⚡12: đủ cả 12 hình dạng', () => {
    expect(new Set(tfActionsFrom(setup(10), 4, 8).map((a) => a.form))).toEqual(
      new Set(['tot-vua', 'tot', 'si', 'alfil', 'dam', 'vua', 'tuong-tuong', 'ma-co-vua']),
    );
    expect(new Set(tfActionsFrom(setup(11), 4, 8).map((a) => a.form))).toEqual(
      new Set(['tot-vua', 'tot', 'si', 'alfil', 'dam', 'vua', 'tuong-tuong', 'ma-co-vua', 'huong-xa']),
    );
    const forms = new Set(tfActionsFrom(setup(12), 4, 8).map((a) => a.form));
    expect(forms).toEqual(
      new Set([
        'tot-vua', 'tot', 'si', 'alfil', 'dam', 'vua', 'tuong-tuong',
        'ma-co-vua', 'huong-xa', 'tuong_CONFIRM', 'xe', 'phao',
      ]),
    );
    expect(forms.has('kim')).toBe(false);
  });

  it('hình dạng không tồn tại thì ném lỗi', () => {
    const s = setup(9);
    expect(() =>
      applyAction(s, {
        type: 'transform',
        from: { c: 4, r: 8 },
        to: { c: 5, r: 6 },
        form: 'hau',
      }),
    ).toThrow();
  });
});

describe('Mã cờ vua (Mã cờ tướng đã bị xóa ở v0.2)', () => {
  it('Mã cờ vua nhảy qua quân cản kề bên; không đáp xuống nước (quân không biết bơi)', () => {
    const s = tstate(
      [
        ['bao', 'm', 0, 3],
        ['cho', 'm', 1, 3],
        ['meo', 'o', 0, 2],
        ['soi', 'o', 0, 4],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 0, 3, 'ma-co-vua');
    expect(t).toContain('1,1'); // nhảy qua Mèo ở (0,2)
    expect(t).toContain('2,2'); // nhảy qua Chó ở (1,3)
    expect(t).not.toContain('2,4'); // (2,4) là sông — khác môi trường với Báo trên bờ
  });

  it('hình ma-co-tuong không còn tồn tại: không sinh nước, applyAction ném lỗi', () => {
    const s = tstate(
      [
        ['bao', 'm', 0, 3],
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(9),
    );
    expect(tfTargets(s, 0, 3, 'ma-co-tuong')).toEqual([]);
    expect(
      tfActionsFrom(s, 0, 3).some((a) => a.form === 'ma-co-tuong'),
    ).toBe(false);
    expect(() =>
      applyAction(s, {
        type: 'transform',
        from: { c: 0, r: 3 },
        to: { c: 2, r: 2 },
        form: 'ma-co-tuong',
      }),
    ).toThrow();
  });

  it('Chuột Ở SÔNG biến hình Mã: mọi ô đáp của Mã đều là đất → không nhảy đi đâu được; Chuột trên bờ không đáp xuống nước (A2)', () => {
    const inRiver = tstate(
      [
        ['chuot', 'm', 1, 5], // giữa sông (cột 1–2 là nước)
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(9),
    );
    // Từ (1,5), 6 ô đáp chữ L đều nằm trên đất (hàng 3/7 hoặc cột 3) → rào cản A2 chặn hết.
    expect(tfTargets(inRiver, 1, 5, 'ma-co-vua')).toEqual([]);
    const onBank = tstate(
      [
        ['chuot', 'm', 0, 5], // bờ sông (cột 0 là đất)
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(onBank, 0, 5, 'ma-co-vua');
    expect(t).toContain('1,3'); // đất
    expect(t).toContain('1,7'); // đất
    expect(t).not.toContain('2,4'); // sông — khác môi trường
    expect(t).not.toContain('2,6'); // sông — khác môi trường
  });
});

describe('Tượng (trượt chéo)', () => {
  it('trượt chéo không giới hạn (v0.2: bỏ núi — (3,7)/(5,7) là đất thường); sông vẫn chặn hướng xuống', () => {
    const s = tstate(
      [
        ['bao', 'm', 4, 8],
        ['meo', 'o', 0, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 4, 8, 'tuong_CONFIRM');
    // Lên-trái: (3,7) rồi (2,6) là sông → dừng. Lên-phải: (5,7) rồi (6,6) sông → dừng.
    // Xuống hai hướng đi hết tới mép bàn.
    expect(t.sort()).toEqual(['3,7', '5,7', '3,9', '5,9', '2,10', '6,10'].sort());
  });

  it('bị quân mình chặn thì dừng trước nó; gặp địch thì ăn được và dừng', () => {
    const own = tstate(
      [
        ['bao', 'm', 4, 8],
        ['cho', 'm', 3, 9],
        ['meo', 'o', 5, 9],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(own, 4, 8, 'tuong_CONFIRM');
    expect(t).not.toContain('3,9'); // quân mình — không đáp
    expect(t).not.toContain('2,10'); // phía sau quân mình — không qua
    expect(t).toContain('5,9'); // ăn Mèo địch
    expect(t).not.toContain('6,10'); // ăn xong thì dừng
  });

  it('không trượt qua sông: dừng trước ô nước, không tới ô phía sau sông', () => {
    const s = tstate(
      [
        ['bao', 'm', 0, 3],
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 0, 3, 'tuong_CONFIRM');
    expect(t).not.toContain('1,4'); // ô nước đầu tiên theo hướng chéo xuống-phải
    expect(t).not.toContain('2,5'); // ô nước phía sau
    expect(t).toContain('1,2'); // hướng chéo lên-phải vẫn đi được
  });
});

describe('Xe (trượt thẳng)', () => {
  it('trượt ngang/dọc không giới hạn; KHÔNG vào hang địch lẫn hang mình', () => {
    const s = tstate(
      [
        ['bao', 'm', 4, 8],
        ['meo', 'o', 0, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 4, 8, 'xe');
    // v0.5 (A1): ô bẫy Đỏ (4,1) KHÔNG còn vào được bằng quân trượt — đường
    // trượt dừng ở (4,2), ngay trước bẫy. (Trước v0.5 Xe đáp được ô bẫy này.)
    expect(t).not.toContain('4,1');
    expect(t).toContain('4,2');
    expect(t).not.toContain('4,0'); // hang ĐỐI PHƯƠNG — biến hình không vào (khác nước thường)
    expect(t).not.toContain('4,10'); // hang của mình
    expect(t).toContain('0,8');
    expect(t).toContain('8,8');
    expect(() =>
      applyAction(s, { type: 'transform', from: { c: 4, r: 8 }, to: { c: 4, r: 0 }, form: 'xe' }),
    ).toThrow();
  });

  it('gặp địch đầu tiên thì ăn được và dừng; quân mình thì chặn hẳn', () => {
    const vsEnemy = tstate(
      [
        ['bao', 'm', 4, 8],
        ['meo', 'o', 4, 5],
      ],
      'm',
      ENER(9),
    );
    const t1 = tfTargets(vsEnemy, 4, 8, 'xe');
    expect(t1).toContain('4,5');
    expect(t1).not.toContain('4,4');
    const vsOwn = tstate(
      [
        ['bao', 'm', 4, 8],
        ['cho', 'm', 4, 6],
      ],
      'm',
      ENER(9),
    );
    const t2 = tfTargets(vsOwn, 4, 8, 'xe');
    expect(t2).toContain('4,7');
    expect(t2).not.toContain('4,6');
    expect(t2).not.toContain('4,5');
  });

  it('Hổ biến hình Xe: không đáp xuống sông và không trượt qua sông', () => {
    const s = tstate(
      [
        ['ho', 'm', 1, 3],
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 1, 3, 'xe');
    expect(t).not.toContain('1,4'); // ô nước
    expect(t).not.toContain('1,7'); // bờ bên kia sông — không qua được
    expect(t).toContain('2,3'); // hướng ngang trên đất vẫn đi được
  });

  it('Chuột Ở SÔNG biến hình Xe: trượt được trong nước nhưng KHÔNG lên bờ, KHÔNG ăn quân trên bờ (A2)', () => {
    const s = tstate(
      [
        ['chuot', 'm', 1, 5], // giữa sông
        ['voi', 'o', 3, 5], // Voi trên bờ bên kia
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 1, 5, 'xe');
    expect(t.sort()).toEqual(['1,4', '1,6', '2,5'].sort()); // chỉ các ô nước kề/trượt trong nhánh
    expect(t).not.toContain('3,5'); // Voi trên BỜ — khác môi trường, không ăn được
    expect(t).not.toContain('0,5'); // bờ bên trái
    expect(t).not.toContain('1,3'); // bờ phía trên (sau ô nước 1,4)
    expect(() =>
      applyAction(s, {
        type: 'transform',
        from: { c: 1, r: 5 },
        to: { c: 3, r: 5 },
        form: 'xe',
      }),
    ).toThrow();
  });

  it('Chuột biến hình Xe ăn quân CÙNG môi trường nước (bỏ qua cấp)', () => {
    const s = tstate(
      [
        ['chuot', 'm', 1, 5],
        ['chuot', 'o', 2, 5],
      ],
      'm',
      ENER(12),
    );
    const s2 = applyAction(s, {
      type: 'transform',
      from: { c: 1, r: 5 },
      to: { c: 2, r: 5 },
      form: 'xe',
    });
    expect(pieceAt(s2, 2, 5)?.slug).toBe('chuot');
    expect(s2.pieces.filter((p) => p.slug === 'chuot')).toHaveLength(1);
    expect(s2.energy.m).toBe(0); // dùng biến hình → về 0
    expect(s2.energy.o).toBe(1); // Đỏ mất quân → đền +1
  });
});

describe('Pháo (đi như Xe, ăn qua đúng 1 ngòi)', () => {
  const base = (extra: P[]) =>
    tstate(
      [
        ['bao', 'm', 4, 8],
        ...extra,
      ],
      'm',
      ENER(12),
    );

  it('không có ngòi thì KHÔNG ăn được quân địch trên đường thẳng', () => {
    const s = base([['voi', 'o', 4, 3]]);
    const t = tfTargets(s, 4, 8, 'phao');
    expect(t).toContain('4,4'); // trượt không ăn tới trước Voi
    expect(t).not.toContain('4,3'); // 0 ngòi — không ăn
  });

  it('đúng 1 ngòi (quân bất kỳ) thì ăn được — kể cả Voi vì bỏ qua cấp; không nhảy bừa khi không ăn', () => {
    const s = base([
      ['meo', 'm', 4, 5], // ngòi là quân mình cũng được
      ['voi', 'o', 4, 3],
    ]);
    const t = tfTargets(s, 4, 8, 'phao');
    expect(t).toContain('4,3'); // ăn Voi qua ngòi Mèo
    expect(t).toContain('4,6'); // trượt không ăn dừng trước ngòi
    expect(t).not.toContain('4,4'); // ô trống sau ngòi — không ăn thì không nhảy qua
  });

  it('2 ngòi thì không ăn được quân ở xa; quân địch ngay sau ngòi đầu vẫn ăn được', () => {
    const s = base([
      ['cho', 'm', 4, 5],
      ['soi', 'm', 4, 4],
      ['voi', 'o', 4, 3],
    ]);
    const t = tfTargets(s, 4, 8, 'phao');
    expect(t).not.toContain('4,3'); // 2 ngòi giữa Pháo và Voi
    expect(t).not.toContain('4,4'); // quân mình sau ngòi — không ăn
    const s2 = base([
      ['cho', 'm', 4, 5],
      ['meo', 'o', 4, 4],
      ['voi', 'o', 4, 3],
    ]);
    const t2 = tfTargets(s2, 4, 8, 'phao');
    expect(t2).toContain('4,4'); // đúng 1 ngòi (Chó) tới Mèo
    expect(t2).not.toContain('4,3'); // Voi có 2 ngòi (Chó + Mèo)
  });
});

describe('A2 — rào cản môi trường nước/đất (v0.2)', () => {
  it('Chuột ở sông → Tượng: không ăn được quân trên bờ, không lên bờ; chỉ trượt trong nước', () => {
    const s = tstate(
      [
        ['chuot', 'm', 1, 5],
        ['voi', 'o', 0, 4], // Voi trên bờ, chéo kề Chuột
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 1, 5, 'tuong_CONFIRM');
    expect(t.sort()).toEqual(['2,4', '2,6'].sort()); // chỉ 2 ô nước chéo
    expect(t).not.toContain('0,4'); // ô của Voi trên bờ — không ăn được
    expect(t).not.toContain('0,6'); // bờ phía dưới
    expect(() =>
      applyAction(s, {
        type: 'transform',
        from: { c: 1, r: 5 },
        to: { c: 0, r: 4 },
        form: 'tuong_CONFIRM',
      }),
    ).toThrow();
  });

  it('quân trên bờ → Xe: đường trượt bị sông chặn, không xuống sông, không cắt qua bờ bên kia', () => {
    const s = tstate(
      [
        ['ho', 'm', 3, 5],
        ['meo', 'o', 0, 5], // Mèo ở bờ bên kia sông (cùng hàng)
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 3, 5, 'xe');
    expect(t).not.toContain('2,5'); // ô nước đầu tiên
    expect(t).not.toContain('1,5'); // ô nước
    expect(t).not.toContain('0,5'); // Mèo bên kia sông — không cắt qua được
    expect(t).toContain('4,5'); // hướng đất ngược lại vẫn đi được
  });

  it('Pháo là NGOẠI LỆ: từ bờ ăn được quân bên kia sông qua đúng 1 ngòi', () => {
    const s = tstate(
      [
        ['bao', 'm', 3, 5],
        ['chuot', 'o', 2, 5], // ngòi: Chuột địch đang ở giữa sông
        ['voi', 'o', 0, 5], // Voi ở bờ bên kia
      ],
      'm',
      ENER(12),
    );
    const t = tfTargets(s, 3, 5, 'phao');
    expect(t).toContain('0,5'); // ăn Voi qua ngòi, bay qua ô nước (1,5)
    const s2 = applyAction(s, {
      type: 'transform',
      from: { c: 3, r: 5 },
      to: { c: 0, r: 5 },
      form: 'phao',
    });
    expect(pieceAt(s2, 0, 5)?.slug).toBe('bao');
    expect(s2.pieces.some((p) => p.slug === 'voi')).toBe(false);
    expect(pieceAt(s2, 2, 5)?.slug).toBe('chuot'); // ngòi không bị ăn
  });

  it('Pháo đi thường cũng qua sông được: trượt qua ô nước, đáp ở bất kỳ môi trường nào', () => {
    const s = tstate(
      [
        ['bao', 'm', 3, 5],
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(12),
    );
    const t = tfTargets(s, 3, 5, 'phao');
    expect(t).toContain('2,5'); // ô nước — Pháo trượt vào được khi không ăn
    expect(t).toContain('1,5'); // ô nước
    expect(t).toContain('0,5'); // bờ bên kia
    const s2 = applyAction(s, {
      type: 'transform',
      from: { c: 3, r: 5 },
      to: { c: 1, r: 5 },
      form: 'phao',
    });
    expect(pieceAt(s2, 1, 5)?.slug).toBe('bao'); // Báo đáp xuống giữa sông bằng Pháo
  });
});

describe('Tốt (cờ tướng) ⚡5 — v0.2, giá v0.3', () => {
  it('ở nửa bàn mình: chỉ đi 1 ô thẳng về phía địch; không đi ngang, không lùi, không ăn chéo', () => {
    const s = tstate(
      [
        ['cho', 'm', 4, 8],
        ['meo', 'o', 3, 7], // địch chéo trước — Tốt không ăn chéo
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 4, 8, 'tot');
    expect(t).toEqual(['4,7']);
  });

  it('sang nửa bàn địch: thêm 2 ô ngang; ăn bằng chính bước đi (thẳng/ngang), vẫn không ăn chéo', () => {
    const s = tstate(
      [
        ['cho', 'm', 4, 3], // hàng 3 thuộc nửa bàn Đỏ = nửa bàn địch của Xanh
        ['bao', 'o', 4, 2], // địch phía trước — ăn được bằng bước thẳng
        ['meo', 'o', 3, 3], // địch bên ngang — ăn được bằng bước ngang
        ['soi', 'o', 5, 2], // địch chéo — KHÔNG ăn được
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 4, 3, 'tot');
    expect(t.sort()).toEqual(['3,3', '4,2', '5,3'].sort());
    expect(t).not.toContain('5,2');
  });

  it('Đỏ đi xuống: ở nửa bàn mình chỉ tiến xuống; sang nửa Xanh thì thêm ngang', () => {
    const own = tstate(
      [
        ['cho', 'o', 4, 2],
        ['meo', 'm', 8, 10],
      ],
      'o',
      ENER(0, 9),
    );
    expect(tfTargets(own, 4, 2, 'tot')).toEqual(['4,3']);
    const crossed = tstate(
      [
        ['cho', 'o', 4, 8], // hàng 8 thuộc nửa bàn Xanh
        ['meo', 'm', 0, 10],
      ],
      'o',
      ENER(0, 9),
    );
    expect(tfTargets(crossed, 4, 8, 'tot').sort()).toEqual(['3,8', '4,9', '5,8'].sort());
  });
});

describe('Kim Tướng (Shogi) ⚡5 — v0.2', () => {
  it('Xanh: đúng 6 hướng — tiến, 2 chéo trước, 2 ngang, lùi thẳng; KHÔNG có 2 chéo sau', () => {
    const s = tstate(
      [
        ['cho', 'm', 4, 8],
        ['meo', 'o', 0, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 4, 8, 'kim');
    expect(t.sort()).toEqual(['3,7', '4,7', '5,7', '3,8', '5,8', '4,9'].sort());
    expect(t).not.toContain('3,9'); // chéo sau trái
    expect(t).not.toContain('5,9'); // chéo sau phải
  });

  it('Đỏ: 6 hướng lật theo hướng Đỏ (tiến = xuống)', () => {
    const s = tstate(
      [
        ['cho', 'o', 4, 2],
        ['meo', 'm', 0, 10],
      ],
      'o',
      ENER(0, 9),
    );
    const t = tfTargets(s, 4, 2, 'kim');
    expect(t.sort()).toEqual(['3,3', '4,3', '5,3', '3,2', '5,2', '4,1'].sort());
    expect(t).not.toContain('3,1');
    expect(t).not.toContain('5,1');
  });

  it('Kim ăn bằng bước của mình, bỏ qua cấp như mọi hình biến hình', () => {
    const s = tstate(
      [
        ['meo', 'm', 4, 8],
        ['voi', 'o', 4, 7],
      ],
      'm',
      ENER(9),
    );
    expect(tfTargets(s, 4, 8, 'kim')).toContain('4,7');
    const s2 = applyAction(s, {
      type: 'transform',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
      form: 'kim',
    });
    expect(s2.pieces.some((p) => p.slug === 'voi')).toBe(false);
    expect(s2.energy.m).toBe(0);
  });
});

describe('Đam (cờ đam) ⚡5 — v0.2', () => {
  it('đi thường: bước 1 ô chéo tới ô trống (4 hướng)', () => {
    const s = tstate(
      [
        ['cho', 'm', 4, 8],
        ['meo', 'o', 0, 0],
      ],
      'm',
      ENER(9),
    );
    expect(tfTargets(s, 4, 8, 'dam').sort()).toEqual(
      ['3,7', '5,7', '3,9', '5,9'].sort(),
    );
  });

  it('KHÔNG ăn bằng cách bước lên quân địch — chỉ ăn bằng NHẢY qua đầu', () => {
    const s = tstate(
      [
        ['cho', 'm', 4, 8],
        ['meo', 'o', 3, 7], // địch chéo kề nhưng ô đáp sau nó (2,6) là SÔNG → nhảy không được
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 4, 8, 'dam');
    expect(t).not.toContain('3,7'); // không bước ăn trực tiếp
    expect(t).not.toContain('2,6'); // ô đáp là nước — rào cản A2
  });

  it('nhảy ăn: qua đầu địch chéo kề, đáp ô trống ngay sau; quân bị nhảy bị ăn, ⚡ về 0 + kiệt sức', () => {
    const s = tstate(
      [
        ['cho', 'm', 4, 8],
        ['meo', 'o', 3, 9],
        ['soi', 'o', 0, 0],
      ],
      'm',
      ENER(9),
    );
    expect(tfTargets(s, 4, 8, 'dam')).toContain('2,10'); // ô đáp sau Mèo
    const choId = piece(s, 4, 8).id;
    const s2 = applyAction(s, {
      type: 'transform',
      from: { c: 4, r: 8 },
      to: { c: 2, r: 10 },
      form: 'dam',
    });
    expect(pieceAt(s2, 2, 10)?.slug).toBe('cho');
    expect(s2.pieces.some((p) => p.slug === 'meo')).toBe(false); // Mèo bị nhảy qua → bị ăn
    expect(s2.lostPieces.o).toContain('meo');
    expect(s2.energy.m).toBe(0);
    expect(s2.exhausted).toContain(choId);
  });

  it('ô đáp sau địch bị chiếm (quân mình hoặc địch khác) thì không nhảy được', () => {
    const s = tstate(
      [
        ['cho', 'm', 4, 8],
        ['meo', 'o', 3, 9],
        ['soi', 'm', 2, 10], // ô đáp bị quân mình chiếm
      ],
      'm',
      ENER(9),
    );
    expect(tfTargets(s, 4, 8, 'dam')).not.toContain('2,10');
  });

  it('Chuột ở sông biến hình Đam: bước chéo chỉ trong nước; nhảy ăn cũng chỉ đáp ô nước', () => {
    const s = tstate(
      [
        ['chuot', 'm', 1, 5],
        ['chuot', 'o', 2, 4], // địch trong nước, ô đáp sau nó (3,3) là ĐẤT → không nhảy
        ['meo', 'o', 8, 0],
      ],
      'm',
      ENER(9),
    );
    const t = tfTargets(s, 1, 5, 'dam');
    expect(t.sort()).toEqual(['2,6'].sort()); // (2,4) có địch (không bước ăn), (0,*) là bờ
    expect(t).not.toContain('3,3');
  });
});

describe('kiệt sức (GDD §4.2)', () => {
  it('quân vừa biến hình: lượt kế tiếp của chủ không đi được (cả thường lẫn biến hình), sau 1 lượt thì hết', () => {
    let s = tstate(
      [
        ['ho', 'm', 4, 8],
        ['cho', 'm', 0, 8],
        ['meo', 'o', 0, 2],
      ],
      'm',
      ENER(10), // v0.5: Mã giá ⚡10 (trước ⚡8)
    );
    const hoId = piece(s, 4, 8).id;
    s = applyAction(s, {
      type: 'transform',
      from: { c: 4, r: 8 },
      to: { c: 5, r: 6 },
      form: 'ma-co-vua',
    });
    expect(s.energy.m).toBe(0); // dùng biến hình → ⚡ về 0
    expect(s.exhausted).toContain(hoId);
    // Đỏ đi 1 nước
    s = applyAction(s, { type: 'move', from: { c: 0, r: 2 }, to: { c: 0, r: 3 } });
    // Lượt Xanh: Hổ kiệt sức — không có hành động nào từ (5,6); quân khác vẫn đi được
    expect(
      legalActions(s).filter((a) => 'from' in a && a.from.c === 5 && a.from.r === 6),
    ).toHaveLength(0);
    expect(legalActions(s).some((a) => 'from' in a && a.from.c === 0 && a.from.r === 8)).toBe(true);
    expect(() =>
      applyAction(s, { type: 'move', from: { c: 5, r: 6 }, to: { c: 5, r: 5 } }),
    ).toThrow();
    // Xanh đi quân khác → kiệt sức của Hổ được dọn
    s = applyAction(s, { type: 'move', from: { c: 0, r: 8 }, to: { c: 0, r: 9 } });
    expect(s.exhausted).not.toContain(hoId);
    // Đỏ đi tiếp, rồi tới lượt Xanh: Hổ đi lại bình thường
    s = applyAction(s, { type: 'move', from: { c: 0, r: 3 }, to: { c: 0, r: 4 } });
    expect(legalActions(s).some((a) => 'from' in a && a.from.c === 5 && a.from.r === 6)).toBe(true);
  });

  it('quân kiệt sức vẫn bị ăn bình thường', () => {
    const s = tstate(
      [
        ['ho', 'm', 4, 4],
        ['su-tu', 'o', 4, 3],
      ],
      'o',
      { exhausted: ['m:ho:0'] },
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 4 } });
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(false);
    expect(s2.winner).toEqual({ winner: 'o', reason: 'no-pieces' });
  });
});

describe('bất biến + serialize với biến hình', () => {
  it('applyAction (transform) không mutate state cũ; JSON round-trip giữ nguyên legalActions', () => {
    const s0 = tstate(
      [
        ['ho', 'm', 4, 8],
        ['cho', 'm', 0, 8],
        ['meo', 'o', 0, 2],
      ],
      'm',
      ENER(10), // v0.5: Mã giá ⚡10 (trước ⚡8)
    );
    const snapshot = JSON.stringify(s0);
    let s = applyAction(s0, {
      type: 'transform',
      from: { c: 4, r: 8 },
      to: { c: 6, r: 7 },
      form: 'ma-co-vua',
    });
    expect(JSON.stringify(s0)).toBe(snapshot); // state cũ nguyên vẹn
    expect(pieceAt(s, 6, 7)?.slug).toBe('ho');
    s = applyAction(s, { type: 'move', from: { c: 0, r: 2 }, to: { c: 0, r: 3 } });
    const revived = JSON.parse(JSON.stringify(s)) as GameState;
    const keys = (st: GameState) =>
      legalActions(st)
        .map((a: Action) => {
          if (a.type === 'transform') {
            return `T:${a.form}:${a.from.c},${a.from.r}>${a.to.c},${a.to.r}`;
          }
          if (a.type === 'move') return `M:${a.from.c},${a.from.r}>${a.to.c},${a.to.r}`;
          return `X:${a.type}`;
        })
        .sort();
    expect(keys(revived)).toEqual(keys(s));
    expect(revived).toEqual(s);
  });
});
