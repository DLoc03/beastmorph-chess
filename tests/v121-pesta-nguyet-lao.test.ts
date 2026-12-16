// ============================================================
// v0.12.1 — Vá luật Pesta + Nguyệt Lão (Nguyen đính chính 2026-12-16):
// Pesta gieo bệnh ĐÚNG 1 lần duy nhất, sau đó chỉ di chuyển;
// Pesta và Nguyệt Lão KHÔNG ăn quân được (thường lẫn thần thú).
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  legalActions,
  type Action,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

let seq = 0;
function P(slug: string, side: Side, c: number, r: number, extra: Partial<PieceState> = {}): PieceState {
  seq += 1;
  return { id: `${side}:${slug}:${seq}`, slug, side, kind: 'normal', c, r, ...extra };
}
function L(slug: string, side: Side, c: number, r: number, lifetimeLeft = 6): PieceState {
  return P(slug, side, c, r, { kind: 'legend', lifetimeLeft, summonedPly: -99, skillsUsed: {} });
}
function S(pieces: PieceState[], extra: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState('beastmorph', 12345),
    pieces,
    turn: 'm',
    spirit: { m: 30, o: 30 },
    energy: { m: 6, o: 6 },
    ...extra,
  };
}
const movesFrom = (s: GameState, c: number, r: number) =>
  legalActions(s).filter(
    (a): a is Extract<Action, { type: 'move' }> =>
      a.type === 'move' && a.from.c === c && a.from.r === r,
  );
const gieoActions = (s: GameState) =>
  legalActions(s).filter((a) => a.type === 'skill' && a.skill === 'gieo-benh');

describe('v0.12.1 Pesta gieo bệnh 1 lần duy nhất', () => {
  it('gieo lần đầu được, lượt sau không còn hành động gieo bệnh và gieo lại bị ném lỗi', () => {
    const pesta = L('pesta', 'm', 4, 8);
    const host = P('ho', 'o', 4, 3);
    const other = P('bao', 'o', 3, 3);
    const guard = P('voi', 'm', 4, 10);
    let s = S([pesta, host, other, guard]);
    const first = gieoActions(s).find(
      (a) => a.type === 'skill' && a.target?.c === 4 && a.target?.r === 3,
    );
    expect(first).toBeTruthy();
    s = applyAction(s, first!);
    expect(s.plagues).toHaveLength(1);
    // Đỏ đi một nước thường, quay lại lượt Xanh.
    const redMove = legalActions(s).find((a) => a.type === 'move');
    expect(redMove).toBeTruthy();
    s = applyAction(s, redMove!);
    expect(s.turn).toBe('m');
    expect(gieoActions(s)).toHaveLength(0);
    const pNow = s.pieces.find((p) => p.slug === 'pesta')!;
    expect(() =>
      applyAction(s, {
        type: 'skill',
        at: { c: pNow.c, r: pNow.r },
        skill: 'gieo-benh',
        target: { c: other.c, r: other.r },
      }),
    ).toThrow();
    // Pesta vẫn di chuyển được sau khi gieo.
    expect(movesFrom(s, pNow.c, pNow.r).length).toBeGreaterThan(0);
  });
});

describe('v0.12.1 Pesta + Nguyệt Lão không ăn quân', () => {
  it('Pesta: ô quân địch thường/thần thú kề bên không phải ô đích, vẫn đi ô trống', () => {
    const pesta = L('pesta', 'm', 4, 8);
    const enemyNormal = P('ho', 'o', 4, 7);
    const enemyLegend = L('t-rex', 'o', 5, 8);
    const guard = P('voi', 'm', 0, 10);
    const s = S([pesta, enemyNormal, enemyLegend, guard]);
    const dests = movesFrom(s, 4, 8).map((a) => `${a.to.c},${a.to.r}`);
    expect(dests).not.toContain('4,7');
    expect(dests).not.toContain('5,8');
    expect(dests).not.toContain('4,6'); // bị quân địch chặn tia
    expect(dests.length).toBeGreaterThan(0);
  });

  it('Nguyệt Lão: ô quân địch thường/thần thú kề bên không phải ô đích, vẫn đi ô trống', () => {
    const lao = L('nguyet-lao', 'm', 4, 8);
    const enemyNormal = P('ho', 'o', 4, 7);
    const enemyLegend = L('t-rex', 'o', 3, 7);
    const guard = P('voi', 'm', 0, 10);
    const s = S([lao, enemyNormal, enemyLegend, guard]);
    const dests = movesFrom(s, 4, 8).map((a) => `${a.to.c},${a.to.r}`);
    expect(dests).not.toContain('4,7');
    expect(dests).not.toContain('3,7');
    expect(dests.length).toBeGreaterThan(0);
  });
});

describe('v0.12.1 Nguyệt Lão buộc chỉ 1 lần + tự sát hai cách', () => {
  const buocActions = (s: GameState) =>
    legalActions(s).filter((a) => a.type === 'skill' && a.skill === 'buoc-chi-do');

  it('buộc lần đầu được, cặp đứt rồi cũng không buộc lại được', () => {
    const lao = L('nguyet-lao', 'm', 4, 9);
    const ally = P('meo', 'm', 3, 8);
    const enemy = P('voi', 'o', 4, 2);
    const enemy2 = P('ho', 'o', 3, 2);
    const ally2 = P('cho', 'm', 5, 8);
    let s = S([lao, ally, ally2, enemy, enemy2]);
    const first = buocActions(s)[0];
    expect(first).toBeTruthy();
    s = applyAction(s, first!);
    expect(s.fateLinks).toHaveLength(1);
    // Đỏ đi, Xanh đi quân khác, quay lại lượt Xanh: không còn buộc chỉ.
    s = applyAction(s, legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 3 && a.from.r === 2,
    )!);
    s = applyAction(s, legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 5 && a.from.r === 8,
    )!);
    s = applyAction(s, legalActions(s).find((a) => a.type === 'move')!); // Đỏ đi tiếp
    expect(s.turn).toBe('m');
    expect(buocActions(s)).toHaveLength(0);
    const laoNow = s.pieces.find((p) => p.slug === 'nguyet-lao')!;
    expect(() =>
      applyAction(s, {
        type: 'skill',
        at: { c: laoNow.c, r: laoNow.r },
        skill: 'buoc-chi-do',
        target: { c: ally2.c, r: ally2.r },
        passenger: { c: enemy2.c, r: enemy2.r },
      }),
    ).toThrow();
  });

  it('quân bị buộc (kể cả Chuột) lao đầu vào thần thú địch kề bên tự sát, địch bị buộc chết theo, thần thú không hề hấn', () => {
    const lao = L('nguyet-lao', 'm', 0, 9);
    const rat = P('chuot', 'm', 4, 8);
    const enemy = P('voi', 'o', 4, 2);
    const enemyLegend = L('t-rex', 'o', 4, 7);
    let s = S([lao, rat, enemy, enemyLegend]);
    const link = buocActions(s).find(
      (a) => a.type === 'skill' && a.target?.c === 4 && a.target?.r === 8,
    );
    expect(link).toBeTruthy();
    s = applyAction(s, link!);
    s = applyAction(s, legalActions(s).find((a) => a.type === 'move')!); // Đỏ đi
    const suicide = legalActions(s).find(
      (a) => a.type === 'skill' && a.skill === 'lao-vao-than-thu',
    );
    expect(suicide).toBeTruthy();
    s = applyAction(s, suicide!);
    expect(s.pieces.find((p) => p.slug === 'chuot' && p.side === 'm')).toBeUndefined();
    expect(s.pieces.find((p) => p.slug === 'voi' && p.side === 'o')).toBeUndefined();
    expect(s.pieces.find((p) => p.slug === 't-rex' && p.side === 'o')).toBeTruthy();
  });

  it('quân bị buộc lao xuống sông tự sát vẫn kéo địch chết cùng; quân không bị buộc không có nước tự sát', () => {
    const lao = L('nguyet-lao', 'm', 0, 9);
    const cat = P('meo', 'm', 3, 4); // kề sông cột 2
    const enemy = P('voi', 'o', 4, 2);
    const free = P('cho', 'm', 3, 5); // kề sông nhưng không bị buộc
    let s = S([lao, cat, free, enemy]);
    const link = buocActions(s).find(
      (a) => a.type === 'skill' && a.target?.c === 3 && a.target?.r === 4,
    );
    s = applyAction(s, link!);
    s = applyAction(s, legalActions(s).find((a) => a.type === 'move')!);
    const suicides = legalActions(s).filter(
      (a) => a.type === 'skill' && a.skill === 'lao-xuong-song',
    );
    expect(suicides.length).toBeGreaterThan(0);
    expect(suicides.every((a) => a.type === 'skill' && a.at.c === 3 && a.at.r === 4)).toBe(true);
    s = applyAction(s, suicides[0]!);
    expect(s.pieces.find((p) => p.slug === 'meo' && p.side === 'm')).toBeUndefined();
    expect(s.pieces.find((p) => p.slug === 'voi' && p.side === 'o')).toBeUndefined();
  });
});
