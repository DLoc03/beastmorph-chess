// Test engine GĐ3 — Linh khí 🔮 (GDD §5): mọi nguồn linh khí, trần 30, trừ đúng giá,
// đổi 2⚡ → 1🔮 miễn phí. Mọi số đọc từ rules.json (trần 30, ăn +3, phản ứng +3, thụ động +1).
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  legalActions,
  pieceAt,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

type P = [slug: string, side: Side, c: number, r: number];

/** Dựng state Beastmorph tùy ý: thế quân cho trước + ghi đè thêm (linh khí, năng lượng…). */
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
    spirit: { m: 0, o: 0 },
    ...extra,
  };
}

const SPIRIT = (m: number, o = 0): Partial<GameState> => ({ spirit: { m, o } });

describe('linh khí — nguồn từ ăn quân (GDD §5.1)', () => {
  it('ăn quân thường cấp ≥ 5 → +3🔮', () => {
    const s = tstate([
      ['ho', 'm', 4, 3],
      ['bao', 'o', 4, 2], // Báo cấp 5
      ['meo', 'o', 0, 0],
    ]);
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s2.spirit.m).toBe(3);
  });

  it('ăn quân thường cấp < 5 → không cộng 🔮', () => {
    const s = tstate([
      ['ho', 'm', 4, 3],
      ['cho', 'o', 4, 2], // Chó cấp 4
      ['meo', 'o', 0, 0],
    ]);
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s2.spirit.m).toBe(0);
  });

  it('biến hình ăn quân cấp ≥ 5 vẫn +3🔮 (dù không cộng ⚡)', () => {
    // v0.3: Xe giá ⚡12 (trước ⚡9) nên ⚡ khởi điểm nâng lên 12.
    const s = tstate(
      [
        ['cho', 'm', 4, 4],
        ['bao', 'o', 4, 2],
        ['meo', 'o', 0, 0],
      ],
      'm',
      { energy: { m: 12, o: 0 } },
    );
    // Chó biến hình Xe trượt thẳng lên ăn Báo
    const s2 = applyAction(s, {
      type: 'transform',
      from: { c: 4, r: 4 },
      to: { c: 4, r: 2 },
      form: 'xe',
    });
    expect(s2.spirit.m).toBe(3);
    expect(s2.energy.m).toBe(0); // ⚡ về 0 vì dùng biến hình
  });

  it('trần linh khí 30: đang 29 ăn cấp ≥ 5 chỉ lên 30', () => {
    const s = tstate(
      [
        ['ho', 'm', 4, 3],
        ['bao', 'o', 4, 2],
        ['meo', 'o', 0, 0],
      ],
      'm',
      SPIRIT(29),
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 3 }, to: { c: 4, r: 2 } });
    expect(s2.spirit.m).toBe(30);
  });
});

describe('linh khí — hiến tế (GDD §5.1)', () => {
  it('hiến tế quân trên tế đàn mình: +🔮 bằng cấp quân, tốn trọn 1 lượt, quân vào danh sách đã mất', () => {
    const s = tstate(
      [
        ['cho', 'm', 1, 9], // Chó cấp 4 đứng trên tế đàn Xanh (1,9)
        ['voi', 'm', 0, 10],
        ['meo', 'o', 0, 0],
      ],
      'm',
      SPIRIT(0),
    );
    const acts = legalActions(s).filter((a) => a.type === 'sacrifice');
    expect(acts).toHaveLength(1);
    const s2 = applyAction(s, { type: 'sacrifice', at: { c: 1, r: 9 } });
    expect(s2.spirit.m).toBe(4);
    expect(pieceAt(s2, 1, 9)).toBeUndefined();
    expect(s2.turn).toBe('o'); // tốn trọn 1 lượt
    expect(s2.lostPieces.m).toContain('cho');
  });

  it('quân không đứng trên tế đàn mình thì không hiến tế được', () => {
    const s = tstate([
      ['cho', 'm', 1, 8],
      ['meo', 'o', 0, 0],
    ]);
    expect(legalActions(s).some((a) => a.type === 'sacrifice')).toBe(false);
    expect(() => applyAction(s, { type: 'sacrifice', at: { c: 1, r: 8 } })).toThrow();
  });
});

describe('linh khí — triệu hồi trừ giá + phản ứng (GDD §5.1–§5.2)', () => {
  it('triệu hồi trừ đúng giá; đối thủ nhận +3 phản ứng (và +1 thụ động đầu lượt của họ)', () => {
    const s = tstate(
      [
        ['cho', 'm', 0, 10],
        ['meo', 'o', 0, 0],
      ],
      'm',
      SPIRIT(30, 0),
    );
    const s2 = applyAction(s, { type: 'summon', species: 'rua-co-dai', at: { c: 1, r: 9 } });
    expect(s2.spirit.m).toBe(30 - 12); // Rùa giá 12, trừ đúng giá
    expect(s2.spirit.o).toBe(3 + 1); // phản ứng +3, cộng thụ động +1 khi tới lượt Đỏ
  });
});

describe('linh khí — đổi 2⚡ → 1🔮 (GDD §5.1)', () => {
  it('đổi không tốn lượt, làm nhiều lần; không xuất hiện trong legalActions', () => {
    const s = tstate(
      [
        ['cho', 'm', 0, 10],
        ['meo', 'o', 0, 0],
      ],
      'm',
      { energy: { m: 5, o: 0 }, spirit: { m: 0, o: 0 } },
    );
    expect(legalActions(s).some((a) => a.type === 'convert')).toBe(false);
    const s2 = applyAction(s, { type: 'convert' });
    expect(s2.energy.m).toBe(3);
    expect(s2.spirit.m).toBe(1);
    expect(s2.turn).toBe('m'); // không đổi lượt
    expect(s2.ply).toBe(s.ply); // không đếm lượt
    const s3 = applyAction(s2, { type: 'convert' });
    expect(s3.energy.m).toBe(1);
    expect(s3.spirit.m).toBe(2);
    expect(() => applyAction(s3, { type: 'convert' })).toThrow(); // ⚡ < 2
  });

  it('linh khí đầy 30 thì không đổi thêm được', () => {
    const s = tstate(
      [
        ['cho', 'm', 0, 10],
        ['meo', 'o', 0, 0],
      ],
      'm',
      { energy: { m: 9, o: 0 }, spirit: { m: 30, o: 0 } },
    );
    expect(() => applyAction(s, { type: 'convert' })).toThrow();
  });
});

describe('linh khí — thụ động đầu lượt (GDD §5.1, §7)', () => {
  it('đầu lượt của mình +1🔮; phe đi trước nhận sẵn +1 của lượt đầu khi mở ván', () => {
    const s0 = createInitialState('beastmorph');
    expect(s0.spirit.m).toBe(1); // Xanh đi trước
    expect(s0.spirit.o).toBe(0);
    const s = tstate(
      [
        ['cho', 'm', 0, 10],
        ['meo', 'o', 0, 0],
      ],
      'm',
      SPIRIT(0, 0),
    );
    const s2 = applyAction(s, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } });
    expect(s2.spirit.o).toBe(1); // tới lượt Đỏ → Đỏ +1
    expect(s2.spirit.m).toBe(0);
  });

  it('chế độ Cổ điển: không có linh khí, không có hành động triệu hồi/hiến tế', () => {
    const s = createInitialState('classic');
    expect(s.spirit).toEqual({ m: 0, o: 0 });
    expect(legalActions(s).every((a) => a.type === 'move')).toBe(true);
  });
});
