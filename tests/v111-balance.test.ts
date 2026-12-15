// ============================================================
// v0.11.0 — BẢN VÁ CÂN BẰNG (Nguyen chốt 2026-12-15)
// - ĐỊA LONG đào hang: chọn CẢ miệng vào LẪN miệng đích (mỗi miệng
//   bất kỳ ô đất nào trừ bẫy/hang chính/sông-nước dâng, không trùng
//   ô Địa Long đứng, hai miệng khác nhau); Địa Long KHÔNG tự chui
//   qua hang của mình — chỉ quân thường/biến hình hai phe.
// - HỒ LY: Hoán Đổi CHỈ với đồng minh; quân biến hình mọi hình ăn
//   được Hồ Ly khi đáp xuống ô nó, đuôi thế mạng vẫn kích hoạt.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  burrowMouthCells,
  createInitialState,
  legalActions,
  swapTargets,
  transformMovesForPiece,
  type GameState,
  type PieceState,
  type Side,
  type SkillAction,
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
  return { ...createInitialState('beastmorph'), pieces, ...patch };
}
const find = (s: GameState, slug: string, side?: Side) =>
  s.pieces.find((p) => p.slug === slug && (!side || p.side === side));
const skills = (s: GameState, skill: string): SkillAction[] =>
  legalActions(s).filter(
    (a): a is SkillAction => a.type === 'skill' && a.skill === skill,
  );

describe('v0.11.0 Địa Long — chọn cả hai miệng, không tự chui', () => {
  it('miệng vào chọn tự do toàn bàn; cấm trùng ô Địa Long và trùng nhau', () => {
    const worm = L('dia-long', 'm', 4, 8);
    const s = bm([worm, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const cells = burrowMouthCells(s, worm);
    expect(cells.some((p) => p.c === 4 && p.r === 8)).toBe(false);
    const digs = skills(s, 'dao-hang');
    expect(digs.length).toBe(cells.length * (cells.length - 1));
    // Cặp miệng xa nhau cả hai đầu đều chọn được.
    expect(
      digs.some(
        (a) => a.entry?.c === 0 && a.entry?.r === 2 && a.target?.c === 8 && a.target?.r === 8,
      ),
    ).toBe(true);
    for (const a of digs) {
      expect(a.entry).not.toEqual({ c: 4, r: 8 });
      expect(a.target).not.toEqual({ c: 4, r: 8 });
      expect(a.entry).not.toEqual(a.target);
    }
    // Đào cặp tự chọn: hang đúng hai miệng đã chọn, Địa Long không chờ.
    const dig = digs.find(
      (a) => a.entry?.c === 0 && a.entry?.r === 2 && a.target?.c === 8 && a.target?.r === 8,
    )!;
    const after = applyAction(s, dig);
    expect(after.burrows[0]).toMatchObject({ a: { c: 0, r: 2 }, b: { c: 8, r: 8 } });
    expect(after.burrowWaiting).toHaveLength(0);
    expect([find(after, 'dia-long')!.c, find(after, 'dia-long')!.r]).toEqual([4, 8]);
  });

  it('Địa Long bước lên miệng hang của mình không chờ, không có nước chui', () => {
    const worm = L('dia-long', 'm', 4, 8);
    const s = bm([worm, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      burrows: [{ legendId: worm.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
    });
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
    });
    expect(after.burrowWaiting).toHaveLength(0);
    expect(
      legalActions({ ...after, turn: 'm' }).some((a) => a.type === 'burrow'),
    ).toBe(false);
  });

  it('bot có Địa Long trên bàn vẫn nghĩ trong ngân sách (cặp miệng cắt tỉa)', () => {
    const worm = L('dia-long', 'm', 4, 8);
    const s = bm(
      [
        worm,
        P('voi', 'm', 0, 10),
        P('su-tu', 'm', 6, 9),
        P('voi', 'o', 0, 0),
        P('su-tu', 'o', 6, 1),
        P('ho', 'o', 2, 2),
      ],
      { energy: { m: 12, o: 12 }, spirit: { m: 20, o: 20 } },
    );
    const t0 = Date.now();
    const plan = chooseBotTurn(s, 'kho');
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeLessThan(3200); // ngân sách Khó 2500ms + biên
    expect(plan).not.toBeNull();
  });
});

describe('v0.11.0 Hồ Ly — hoán đổi chỉ đồng minh, biến hình ăn được', () => {
  it('hoán đổi địch bị cấm ở mọi dạng, đồng minh được', () => {
    const fox = L('ho-ly', 'm', 4, 7);
    const s = bm([
      fox,
      P('voi', 'o', 4, 3), // quân canh hang địch — không bốc được nữa
      L('rong', 'o', 7, 3),
      P('meo', 'm', 8, 10),
      P('voi', 'm', 0, 10),
    ]);
    const targets = swapTargets(s, fox);
    expect(targets.every((p) => p.side === 'm')).toBe(true);
    expect(targets.map((p) => p.slug).sort()).toEqual(['meo', 'voi']);
    expect(skills(s, 'hoan-doi')).toHaveLength(2);
  });

  it('biến hình đáp xuống ô Hồ Ly ăn được nó và đuôi kích hoạt', () => {
    const fox = L('ho-ly', 'o', 4, 7);
    const meo = P('meo', 'm', 4, 8);
    const s = bm([fox, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      energy: { m: 12, o: 0 },
    });
    // Mèo cấp 2 biến hình Vua bước lên ô Hồ Ly — hợp lệ từ v0.11.0.
    expect(
      transformMovesForPiece(s, meo, 'vua').some((p) => p.c === 4 && p.r === 7),
    ).toBe(true);
    const after = applyAction(s, {
      type: 'transform',
      from: { c: 4, r: 8 },
      to: { c: 4, r: 7 },
      form: 'vua',
    });
    const foxAfter = find(after, 'ho-ly')!;
    expect(foxAfter).toBeDefined(); // cắt đuôi thoát, chưa chết
    expect(foxAfter.tailsLeft).toBe(2);
    expect([foxAfter.c, foxAfter.r]).not.toEqual([4, 7]);
    expect([find(after, 'meo', 'm')!.c, find(after, 'meo', 'm')!.r]).toEqual([4, 7]);
    expect(after.lostPieces.o).not.toContain('ho-ly');
  });

  it('biến hình ăn Hồ Ly hết đuôi thì nó chết thật, không vào lostPieces', () => {
    const fox = L('ho-ly', 'o', 4, 7, 5, { tailsLeft: 0 });
    const meo = P('meo', 'm', 0, 7);
    const s = bm([fox, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      energy: { m: 12, o: 0 },
    });
    const after = applyAction(s, {
      type: 'transform',
      from: { c: 0, r: 7 },
      to: { c: 4, r: 7 },
      form: 'xe',
    });
    expect(find(after, 'ho-ly')).toBeUndefined();
    expect(after.lostPieces.o).not.toContain('ho-ly');
    expect([find(after, 'meo', 'm')!.c, find(after, 'meo', 'm')!.r]).toEqual([4, 7]);
  });

  it('biến hình vẫn không ăn được thần thú khác', () => {
    const rong = L('rong', 'o', 4, 7);
    const meo = P('meo', 'm', 4, 8);
    const s = bm([rong, meo, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      energy: { m: 12, o: 0 },
    });
    expect(
      transformMovesForPiece(s, meo, 'vua').some((p) => p.c === 4 && p.r === 7),
    ).toBe(false);
  });
});
