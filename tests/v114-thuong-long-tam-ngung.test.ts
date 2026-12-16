// ============================================================
// v0.11.4 — THƯƠNG LONG TẠM NGƯNG khỏi roster (Nguyen chỉ đạo
// 2026-12-16): không triệu hồi được ở mọi chế độ, bot không gọi,
// ván đang dở có nó trên bàn vẫn chơi tiếp không crash. Code/asset
// giữ nguyên chờ thảo luận thiết kế lại (legendCommon.disabled).
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  isLegendDisabled,
  legalActions,
  spawnCells,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';
import { chooseBotTurn } from '../src/bot/search';

let seq = 0;
function P(slug: string, side: Side, c: number, r: number, extra: Partial<PieceState> = {}): PieceState {
  seq += 1;
  return { id: `${side}:${slug}:${seq}`, slug, side, kind: 'normal', c, r, ...extra };
}
function L(slug: string, side: Side, c: number, r: number, lifetimeLeft = 8): PieceState {
  return P(slug, side, c, r, { kind: 'legend', lifetimeLeft, summonedPly: -99, skillsUsed: {} });
}

describe('v0.11.4 — Thương Long tạm ngưng khỏi roster', () => {
  it('config đánh dấu thuong-long là loài tạm ngưng', () => {
    expect(isLegendDisabled('thuong-long')).toBe(true);
    expect(isLegendDisabled('ma-mut-bang')).toBe(false);
  });

  it.each(['beastmorph', 'than-thoai'] as const)(
    '%s: đủ 🔮 vẫn không có ô triệu hồi Thương Long, legalActions không sinh summon của nó',
    (mode) => {
      const s: GameState = {
        ...createInitialState(mode),
        spirit: { m: 30, o: 30 },
        escalated: true,
      };
      expect(spawnCells(s, 'm', 'thuong-long')).toEqual([]);
      expect(spawnCells(s, 'o', 'thuong-long')).toEqual([]);
      const summons = legalActions(s).filter((a) => a.type === 'summon');
      expect(summons.some((a) => a.type === 'summon' && a.species === 'thuong-long')).toBe(false);
      // Các loài khác vẫn triệu hồi được bình thường.
      expect(summons.length).toBeGreaterThan(0);
    },
  );

  it('bot giàu 🔮 không bao giờ chọn triệu hồi Thương Long', () => {
    const s: GameState = {
      ...createInitialState('beastmorph'),
      spirit: { m: 30, o: 30 },
    };
    for (const level of ['de', 'vua', 'kho'] as const) {
      const plan = chooseBotTurn(s, level, { rng: () => 0.5 });
      expect(plan).not.toBeNull();
      const acts = Array.isArray(plan) ? plan : [plan];
      for (const a of acts) {
        if (a && a.type === 'summon') expect(a.species).not.toBe('thuong-long');
      }
    }
  });

  it('ván đang dở có Thương Long trên bàn: vẫn đi/dâng nước/hết hạn, không crash', () => {
    const tl = L('thuong-long', 'm', 1, 5, 1);
    let s: GameState = {
      ...createInitialState('beastmorph'),
      pieces: [P('voi', 'm', 0, 10), P('voi', 'o', 8, 0), tl],
      turn: 'm',
    };
    const acts = legalActions(s);
    // Nó vẫn sinh được nước bơi/kỹ năng như cũ.
    expect(acts.some((a) => a.type === 'skill' && a.skill === 'dang-nuoc')).toBe(true);
    const swim = acts.find(
      (a) => a.type === 'move' && a.from.c === 1 && a.from.r === 5,
    );
    expect(swim).toBeDefined();
    s = applyAction(s, swim!);
    // Địch đi một nước bất kỳ, Thương Long hết hạn rời bàn sạch sẽ.
    const reply = legalActions(s).find((a) => a.type === 'move');
    expect(reply).toBeDefined();
    s = applyAction(s, reply!);
    expect(s.pieces.some((p) => p.slug === 'thuong-long')).toBe(false);
  });
});
