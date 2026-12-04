// Test engine Cờ Thú cổ điển (GĐ1) — mỗi luật GDD §2–§3, §8 ít nhất 1 test.
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  BOARD_MAP,
  canCapture,
  createInitialState,
  getWinner,
  legalActions,
  movesForPiece,
  pieceAt,
  type GameState,
  type MoveAction,
  type PieceState,
  type Side,
} from '../src/engine';

type P = [slug: string, side: Side, c: number, r: number];

/** Dựng state tùy ý từ thế khai cuộc, thay toàn bộ quân bằng danh sách cho trước. */
function stateWith(pieces: P[], turn: Side = 'm', extra?: Partial<GameState>): GameState {
  const base = createInitialState();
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

function targetsOf(state: GameState, c: number, r: number): string[] {
  const piece = pieceAt(state, c, r);
  if (!piece) throw new Error(`Không có quân ở (${c},${r})`);
  return movesForPiece(state, piece).map((p) => `${p.c},${p.r}`);
}

function piece(state: GameState, c: number, r: number): PieceState {
  const p = pieceAt(state, c, r);
  if (!p) throw new Error(`Không có quân ở (${c},${r})`);
  return p;
}

describe('thế khai cuộc', () => {
  it('đủ 16 quân, Xanh (m) đi trước, chưa có người thắng, có 30 nước hợp lệ', () => {
    const s = createInitialState();
    expect(s.pieces).toHaveLength(16);
    expect(s.turn).toBe('m');
    expect(s.winner).toBeNull();
    expect(getWinner(s)).toBeNull();
    // Đếm tay theo startPosition_CONFIRM: Sư tử 3, Hổ 3, Chó 4, Mèo 4,
    // Chuột 4, Báo 4, Sói 4, Voi 4 → 30. (v0.1 là 28 — Báo/Sói mỗi quân mất 1
    // nước vì núi ở hàng 7; v0.2 bỏ núi nên mỗi quân thêm lại 1 nước.)
    expect(legalActions(s)).toHaveLength(30);
  });

  it('đi chéo hoặc đi 2 ô đều bị cấm', () => {
    const s = createInitialState();
    expect(() =>
      applyAction(s, { type: 'move', from: { c: 1, r: 10 }, to: { c: 2, r: 9 } }),
    ).toThrow();
    expect(() =>
      applyAction(s, { type: 'move', from: { c: 1, r: 10 }, to: { c: 1, r: 8 } }),
    ).toThrow();
    // Đi 1 ô thẳng hợp lệ thì được
    const s2 = applyAction(s, { type: 'move', from: { c: 1, r: 10 }, to: { c: 1, r: 9 } });
    expect(piece(s2, 1, 9).slug).toBe('ho');
    expect(s2.turn).toBe('o');
  });
});

describe('luật ăn quân theo cấp', () => {
  it('ăn được quân cấp thấp hơn hoặc bằng; cấm ăn quân cấp cao hơn', () => {
    const s = stateWith([
      ['bao', 'm', 4, 3],
      ['meo', 'o', 4, 2],
      ['su-tu', 'o', 3, 3],
    ]);
    const t = targetsOf(s, 4, 3);
    expect(t).toContain('4,2'); // Báo (5) ăn Mèo (2)
    expect(t).not.toContain('3,3'); // Báo (5) không ăn được Sư tử (7)
    expect(() =>
      applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 3, r: 3 } }),
    ).toThrow();
  });

  it('Chuột ăn được Voi (luật đặc biệt theo loài)', () => {
    const s = stateWith([
      ['chuot', 'm', 4, 3],
      ['voi', 'o', 4, 2],
    ]);
    expect(targetsOf(s, 4, 3)).toContain('4,2');
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s2.pieces).toHaveLength(1);
    expect(piece(s2, 4, 2).slug).toBe('chuot');
  });

  it('Voi KHÔNG ăn được Chuột', () => {
    const s = stateWith([
      ['voi', 'm', 4, 3],
      ['chuot', 'o', 4, 2],
    ]);
    expect(targetsOf(s, 4, 3)).not.toContain('4,2');
    expect(canCapture(s, piece(s, 4, 3), piece(s, 4, 2))).toBe(false);
  });
});

describe('bẫy', () => {
  it('quân địch đứng trên bẫy của mình bị tính cấp 0 — Chuột cũng ăn được Mèo trên bẫy', () => {
    // (4,9) là bẫy của phe Xanh; Mèo Đỏ đứng trên đó → cấp 0
    const s = stateWith([
      ['chuot', 'm', 4, 8],
      ['meo', 'o', 4, 9],
    ]);
    expect(targetsOf(s, 4, 8)).toContain('4,9');
  });

  it('bẫy của mình KHÔNG ảnh hưởng quân mình: Mèo Xanh trên bẫy Xanh vẫn cấp 2, Chuột Đỏ không ăn được', () => {
    const s = stateWith(
      [
        ['meo', 'm', 4, 9],
        ['chuot', 'o', 4, 8],
      ],
      'o',
    );
    expect(targetsOf(s, 4, 8)).not.toContain('4,9');
  });
});

describe('hang', () => {
  it('vào hang ĐỐI PHƯƠNG thì thắng ngay', () => {
    const s = stateWith([
      ['ho', 'm', 4, 1],
      ['meo', 'o', 0, 0],
    ]);
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 1 }, to: { c: 4, r: 0 } });
    expect(s2.winner).toEqual({ winner: 'm', reason: 'den' });
    expect(getWinner(s2)).toEqual({ winner: 'm', reason: 'den' });
    expect(legalActions(s2)).toHaveLength(0);
  });

  it('cấm vào hang của mình', () => {
    const s = stateWith([
      ['cho', 'm', 3, 10],
      ['meo', 'o', 0, 0],
    ]);
    expect(targetsOf(s, 3, 10)).not.toContain('4,10');
  });
});

describe('bỏ địa hình núi (v0.2 — mục C)', () => {
  it('bản đồ trong rules.json không còn ô N nào', () => {
    expect(BOARD_MAP.every((row) => !row.includes('N'))).toBe(true);
  });

  it('các ô từng là núi nay là đất thường: Báo/Sói khai cuộc đi lên được', () => {
    const s = createInitialState();
    expect(targetsOf(s, 5, 8)).toContain('5,7'); // ô núi cũ
    expect(targetsOf(s, 3, 8)).toContain('3,7'); // ô núi cũ
  });
});

describe('sông và Chuột bơi', () => {
  it('chỉ Chuột xuống nước được; quân khác bị chặn ở bờ', () => {
    const s = stateWith([
      ['chuot', 'm', 1, 3],
      ['cho', 'm', 6, 3],
      ['meo', 'o', 0, 0],
    ]);
    expect(targetsOf(s, 1, 3)).toContain('1,4'); // Chuột xuống sông
    expect(targetsOf(s, 6, 3)).not.toContain('6,4'); // Chó không xuống nước được
  });

  it('quân dưới nước và quân trên bờ không ăn được nhau (cả hai chiều)', () => {
    const s = stateWith(
      [
        ['chuot', 'm', 1, 4], // Chuột Xanh dưới nước
        ['meo', 'o', 1, 3], // Mèo Đỏ trên bờ
      ],
      'm',
    );
    expect(targetsOf(s, 1, 4)).not.toContain('1,3'); // Chuột dưới nước không ăn quân trên bờ
    const s2 = { ...s, turn: 'o' as Side };
    expect(targetsOf(s2, 1, 3)).not.toContain('1,4'); // Mèo trên bờ không ăn Chuột dưới nước
  });

  it('hai Chuột cùng ở dưới nước thì ăn được nhau', () => {
    const s = stateWith([
      ['chuot', 'm', 1, 4],
      ['chuot', 'o', 2, 4],
    ]);
    expect(targetsOf(s, 1, 4)).toContain('2,4');
  });
});

describe('Sư tử/Hổ nhảy sông', () => {
  it('nhảy dọc qua 3 ô nước (hàng 3 → hàng 7)', () => {
    const s = stateWith([
      ['su-tu', 'm', 1, 3],
      ['meo', 'o', 0, 0],
    ]);
    expect(targetsOf(s, 1, 3)).toContain('1,7');
  });

  it('nhảy dọc bị Chuột địch nằm giữa đường chặn', () => {
    const s = stateWith([
      ['su-tu', 'm', 1, 3],
      ['chuot', 'o', 1, 5],
    ]);
    expect(targetsOf(s, 1, 3)).not.toContain('1,7');
  });

  it('nhảy dọc cũng bị Chuột của phe mình chặn', () => {
    const s = stateWith([
      ['ho', 'm', 2, 3],
      ['chuot', 'm', 2, 4],
      ['meo', 'o', 0, 0],
    ]);
    expect(targetsOf(s, 2, 3)).not.toContain('2,7');
  });

  it('nhảy ngang qua 2 ô nước (cột 0 → cột 3); bị Chuột chặn thì mất nước nhảy', () => {
    const ok = stateWith([
      ['su-tu', 'm', 0, 5],
      ['meo', 'o', 8, 0],
    ]);
    expect(targetsOf(ok, 0, 5)).toContain('3,5');
    const blocked = stateWith([
      ['su-tu', 'm', 0, 5],
      ['chuot', 'o', 2, 5],
    ]);
    expect(targetsOf(blocked, 0, 5)).not.toContain('3,5');
  });

  it('ô đáp sau nhảy vẫn theo luật ăn: ăn được quân yếu hơn, không ăn được quân mạnh hơn', () => {
    const weak = stateWith([
      ['su-tu', 'm', 1, 3],
      ['meo', 'o', 1, 7],
    ]);
    expect(targetsOf(weak, 1, 3)).toContain('1,7');
    const strong = stateWith([
      ['ho', 'm', 1, 3],
      ['voi', 'o', 1, 7],
    ]);
    expect(targetsOf(strong, 1, 3)).not.toContain('1,7'); // Hổ (6) không ăn được Voi (8)
  });
});

describe('sông đóng băng (trạng thái frozen trong state — nối cho GĐ3)', () => {
  it('nhánh đóng băng tính như đất: Chó đi bộ xuống được, không cần nhảy', () => {
    const s = stateWith(
      [
        ['cho', 'm', 1, 3],
        ['meo', 'o', 0, 0],
      ],
      'm',
      { frozen: { L: true, R: false } },
    );
    expect(targetsOf(s, 1, 3)).toContain('1,4');
  });

  it('trên băng thì luật ăn như trên đất (không còn luật nước/bờ)', () => {
    // Mèo Đỏ trên bờ ăn Chuột Xanh đứng trên băng: nếu ô băng còn tính là nước thì bị cấm.
    const s = stateWith(
      [
        ['chuot', 'm', 1, 4],
        ['meo', 'o', 1, 3],
      ],
      'o',
      { frozen: { L: true, R: false } },
    );
    expect(targetsOf(s, 1, 3)).toContain('1,4');
  });
});

describe('thắng / thua (GDD §8)', () => {
  it('ăn quân cuối cùng của đối thủ thì thắng (no-pieces)', () => {
    const s = stateWith([
      ['ho', 'm', 4, 3],
      ['meo', 'o', 4, 2],
    ]);
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s2.winner).toEqual({ winner: 'm', reason: 'no-pieces' });
  });

  // v0.3 (mục B): bí nước KHÔNG còn là thua — luật cũ "no-moves" bị gỡ khỏi
  // win.ts; phe bí nước TỰ ĐỘNG BỎ QUA LƯỢT (hành động 'pass' trong apply,
  // test đầy đủ ở tests/v030.test.ts), 6 pass liên tiếp mới hòa.
  it('phe tới lượt không còn nước đi hợp lệ thì CHƯA thua (v0.3: pass thay cho thua no-moves)', () => {
    // Chuột Xanh ở góc (0,10) bị Sư tử Đỏ (1,10) và Hổ Đỏ (0,9) vây — không đi đâu được
    const s = stateWith(
      [
        ['chuot', 'm', 0, 10],
        ['su-tu', 'o', 1, 10],
        ['ho', 'o', 0, 9],
      ],
      'm',
    );
    expect(legalActions(s)).toHaveLength(0);
    expect(getWinner(s)).toBeNull();
    expect(s.winner).toBeNull();
  });

  it('hết 100 lượt mỗi bên thì tính tổng cấp: cao hơn thắng, bằng nhau hòa', () => {
    const played = { turnsPlayed: { m: 100, o: 100 } };
    const sWin = stateWith(
      [
        ['voi', 'm', 0, 8],
        ['meo', 'o', 0, 2],
      ],
      'm',
      played,
    );
    expect(getWinner(sWin)).toEqual({ winner: 'm', reason: 'turn-limit' });
    const sDraw = stateWith(
      [
        ['bao', 'm', 0, 8],
        ['bao', 'o', 0, 2],
      ],
      'm',
      played,
    );
    expect(getWinner(sDraw)).toEqual({ winner: 'draw', reason: 'turn-limit' });
    // Chưa đủ 100 lượt cho cả hai thì chưa tính điểm
    const sEarly = stateWith(
      [
        ['voi', 'm', 0, 8],
        ['meo', 'o', 0, 2],
      ],
      'm',
      { turnsPlayed: { m: 100, o: 99 } },
    );
    expect(getWinner(sEarly)).toBeNull();
  });
});

describe('tính bất biến + serialize', () => {
  it('applyAction không mutate state cũ', () => {
    const s = createInitialState();
    const snapshot = JSON.stringify(s);
    const s2 = applyAction(s, { type: 'move', from: { c: 1, r: 10 }, to: { c: 1, r: 9 } });
    expect(JSON.stringify(s)).toBe(snapshot);
    expect(s2).not.toBe(s);
    expect(pieceAt(s, 1, 10)?.slug).toBe('ho');
    expect(pieceAt(s2, 1, 10)).toBeUndefined();
    expect(pieceAt(s2, 1, 9)?.slug).toBe('ho');
  });

  it('serialize/deserialize JSON giữ nguyên legalActions', () => {
    let s = createInitialState();
    s = applyAction(s, { type: 'move', from: { c: 7, r: 8 }, to: { c: 7, r: 7 } });
    s = applyAction(s, { type: 'move', from: { c: 1, r: 2 }, to: { c: 1, r: 3 } });
    const revived = JSON.parse(JSON.stringify(s)) as GameState;
    const keys = (st: GameState) =>
      legalActions(st)
        .filter((a): a is MoveAction => a.type === 'move')
        .map((a) => `${a.from.c},${a.from.r}>${a.to.c},${a.to.r}`)
        .sort();
    expect(keys(revived)).toEqual(keys(s));
    expect(revived).toEqual(s);
  });
});
