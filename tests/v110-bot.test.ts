// ============================================================
// v0.11.0 — Nâng độ khó bot: mức Cao thủ mới, tìm kiếm sâu hơn
// (bảng transposition/killer/history/PVS/quiescence), sai lầm có
// kiểm soát ở mức Dễ, ngân sách nghĩ cứng theo mức.
// ============================================================
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  legalActions,
  type GameState,
} from '../src/engine';
import { botLevel, chooseBotTurn, type BotTurnPlan } from '../src/bot';

function lcg(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function applyPlan(state: GameState, plan: BotTurnPlan): GameState {
  let s = state;
  for (let i = 0; i < plan.converts; i++) s = applyAction(s, { type: 'convert' });
  return applyAction(s, plan.action);
}

/** Thế giàu tài nguyên (đầy ⚡/🔮) — nhánh nước rộng nhất, dễ vỡ deadline nhất. */
function richState(mode: 'beastmorph' | 'than-thoai'): GameState {
  const rng = lcg(999);
  let s = createInitialState(mode, 999);
  for (let i = 0; i < 50 && !s.winner; i++) {
    const plan = chooseBotTurn(s, 'vua', { rng, maxThinkMs: 40, randomness: 0 });
    if (!plan) break;
    const next = applyPlan(s, plan);
    // Máy CI chậm: nước mô phỏng có thể kết thúc ván trước 50 lượt —
    // giữ thế chưa kết thúc gần nhất để test ngân sách còn ý nghĩa.
    if (next.winner) break;
    s = next;
  }
  return { ...s, energy: { m: 12, o: 12 }, spirit: { m: 30, o: 30 } };
}

describe('v0.11.0 mức máy Cao thủ', () => {
  it('cấu hình 4 mức: độ sâu/ngân sách tăng dần, Dễ sai lầm có kiểm soát', () => {
    const de = botLevel('de');
    const vua = botLevel('vua');
    const kho = botLevel('kho');
    const caoThu = botLevel('cao-thu');
    expect(de.depth).toBeLessThan(vua.depth);
    expect(vua.depth).toBeLessThan(kho.depth);
    expect(kho.depth).toBeLessThan(caoThu.depth);
    expect(caoThu.mythicDepth).toBe(4);
    expect(kho.mythicDepth).toBe(3);
    expect(de.randomness).toBe(0);
    expect(de.blunderWindow).toBeGreaterThan(0);
    expect(kho.quiescence).toBeGreaterThan(0);
    expect(caoThu.quiescence).toBeGreaterThan(kho.quiescence!);
    expect(caoThu.maxThinkMs).toBeGreaterThan(kho.maxThinkMs!);
  });

  it('Cao thủ trả nước hợp lệ ở cả Beastmorph và Thần Thoại', () => {
    for (const mode of ['beastmorph', 'than-thoai'] as const) {
      const state = createInitialState(mode, 7);
      const plan = chooseBotTurn(state, 'cao-thu', { rng: lcg(3), maxThinkMs: 800 });
      expect(plan).not.toBeNull();
      const legal = legalActions(state).map((a) => JSON.stringify(a));
      if (plan!.converts === 0) {
        expect(legal).toContain(JSON.stringify(plan!.action));
      }
      expect(applyPlan(state, plan!).turn).toBe('o');
      expect(plan!.depth).toBeLessThanOrEqual(mode === 'than-thoai' ? 4 : 5);
    }
  });

  it('UI chọn mức có Cao thủ và nhớ lựa chọn', () => {
    const index = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(index).toContain('name="ng-level" value="cao-thu"');
    expect(index).toContain('Cao thủ');
    const game = readFileSync(resolve(process.cwd(), 'src/ui/game.ts'), 'utf8');
    expect(game).toContain("'cao-thu': 'Cao thủ'");
    expect(game).toContain('beastmorph.botLevel');
  });
});

describe('v0.11.0 ngân sách nghĩ cứng', () => {
  it('không vượt ngân sách ở thế giàu quân Thần Thoại (mức Cao thủ)', () => {
    const state = richState('than-thoai');
    const t0 = Date.now();
    const plan = chooseBotTurn(state, 'cao-thu', { rng: lcg(1), maxThinkMs: 300 });
    const elapsed = Date.now() - t0;
    expect(plan).not.toBeNull();
    // Biên an toàn 40ms trong search + chi phí sinh nước gốc: cho phép 2× ngân sách.
    expect(elapsed).toBeLessThan(600);
    expect(() => applyPlan(state, plan!)).not.toThrow();
  });

  it('không vượt ngân sách ở thế giàu quân Beastmorph (mức Khó)', () => {
    const state = richState('beastmorph');
    const t0 = Date.now();
    const plan = chooseBotTurn(state, 'kho', { rng: lcg(1), maxThinkMs: 300 });
    const elapsed = Date.now() - t0;
    expect(plan).not.toBeNull();
    expect(elapsed).toBeLessThan(600);
    expect(() => applyPlan(state, plan!)).not.toThrow();
  });
});

describe('v0.11.0 sai lầm có kiểm soát (mức Dễ)', () => {
  it('nước được chọn nằm trong cửa sổ điểm quanh nước tốt nhất, vẫn hợp lệ', () => {
    const state = richState('beastmorph');
    const best = chooseBotTurn(state, 'de', {
      rng: lcg(5),
      blunderWindow: 0,
      randomness: 0,
    })!;
    for (let seed = 1; seed <= 8; seed++) {
      const plan = chooseBotTurn(state, 'de', { rng: lcg(seed), randomness: 0 })!;
      expect(plan.value).toBeGreaterThanOrEqual(best.value - 350 - 0.001);
      expect(() => applyPlan(state, plan)).not.toThrow();
    }
  });
});
