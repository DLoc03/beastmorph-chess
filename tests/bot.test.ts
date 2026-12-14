// Test GĐ4 — bot Người vs Máy (src/bot): alpha-beta theo mức trong rules.json,
// dùng mọi loại hành động của engine, gọi thần thú, đổi ⚡ mở khóa triệu hồi,
// biến hình ăn quân, giới hạn thời gian. Chạy in-process (không Worker).
// v0.2: bỏ cơ chế khắc chế — bot chấm thần thú theo giá 🔮 + tồn tại còn lại.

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
import {
  BOT_MAX_THINK_MS,
  botLevel,
  chooseBotTurn,
  evaluate,
  type BotTurnPlan,
} from '../src/bot';

/** RNG có seed (LCG) để test tái lập được. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** RNG trả lần lượt các giá trị trong hàng đợi (rồi lặp lại giá trị cuối). */
function queueRng(values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)]!;
}

function pc(slug: string, side: Side, c: number, r: number, extra: Partial<PieceState> = {}): PieceState {
  return { id: `${slug}-${side}-${c}-${r}`, slug, side, kind: 'normal', c, r, ...extra };
}

function lg(slug: string, side: Side, c: number, r: number, extra: Partial<PieceState> = {}): PieceState {
  return {
    id: `${slug}-${side}`,
    slug, side, kind: 'legend', c, r,
    lifetimeLeft: 3, capturesUsed: 0, skillsUsed: {}, summonedPly: 0,
    ...extra,
  };
}

function bm(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState('beastmorph'), pieces, ...patch };
}

function cl(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState('classic'), pieces, ...patch };
}

/** Áp dụng cả kế hoạch của bot (đổi ⚡ trước, rồi hành động chính) — như UI làm. */
function applyPlan(state: GameState, plan: BotTurnPlan): GameState {
  let s = state;
  for (let i = 0; i < plan.converts; i++) s = applyAction(s, { type: 'convert' });
  return applyAction(s, plan.action);
}

function sameAction(a: Action, b: Action): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

describe('cấu hình bot (rules.json)', () => {
  it('mức máy và giới hạn thời gian đọc từ bot.levels / bot.maxThinkMs', () => {
    expect(botLevel('de')).toMatchObject({ depth: 1, randomness: 0.35 });
    expect(botLevel('vua')).toMatchObject({ depth: 2, randomness: 0.1 });
    expect(botLevel('kho')).toMatchObject({ depth: 3, randomness: 0 });
    expect(BOT_MAX_THINK_MS).toBe(1500);
  });
});

describe('bot trả hành động hợp lệ', () => {
  it('ở thế khai cuộc (cả 3 mức, cả 2 chế độ)', () => {
    for (const mode of ['classic', 'beastmorph'] as const) {
      for (const level of ['de', 'vua', 'kho'] as const) {
        const state = createInitialState(mode);
        const plan = chooseBotTurn(state, level, { rng: lcg(42) });
        expect(plan).not.toBeNull();
        const after = applyPlan(state, plan!);
        expect(after.turn).toBe('o'); // Xanh đi trước, sau 1 lượt phải sang Đỏ
      }
    }
  });

  it('ở thế giữa ván có bá chủ trên bàn (kèm kỹ năng/hiến tế trong không gian tìm kiếm)', () => {
    const state = bm(
      [
        lg('rong', 'o', 4, 5, { lifetimeLeft: 2 }),
        pc('su-tu', 'o', 3, 6), pc('chuot', 'o', 1, 4),
        pc('voi', 'm', 7, 8), pc('ho', 'm', 5, 8), pc('chuot', 'm', 2, 6),
      ],
      {
        turn: 'o',
        spirit: { m: 5, o: 3 },
        energy: { m: 2, o: 4 },
        summonedSpecies: { m: [], o: ['rong'] },
      },
    );
    // Thế này có cả nước skill (Phun lửa của Rồng) trong legalActions.
    expect(legalActions(state).some((a) => a.type === 'skill')).toBe(true);
    const plan = chooseBotTurn(state, 'vua', { rng: lcg(3) });
    expect(plan).not.toBeNull();
    const after = applyPlan(state, plan!);
    expect(after.turn).toBe('m');
  });

  it('trả null khi ván đã kết thúc', () => {
    const state = cl([pc('cho', 'o', 4, 10), pc('voi', 'm', 1, 8)], { turn: 'm' });
    const ended: GameState = { ...state, winner: { winner: 'o', reason: 'den' } };
    expect(chooseBotTurn(ended, 'kho', { rng: lcg(1) })).toBeNull();
  });
});

describe('bot đi nước quyết định', () => {
  it('vào hang địch thắng ngay khi có thể', () => {
    const state = cl(
      [
        pc('cho', 'o', 4, 9), pc('voi', 'o', 7, 2),
        pc('meo', 'm', 2, 9), pc('chuot', 'm', 7, 8),
      ],
      { turn: 'o' },
    );
    const plan = chooseBotTurn(state, 'kho', { rng: lcg(1) });
    expect(plan?.action).toMatchObject({ type: 'move', from: { c: 4, r: 9 }, to: { c: 4, r: 10 } });
    expect(applyPlan(state, plan!).winner?.winner).toBe('o');
  });

  it('ăn quân miễn phí khi có cơ hội rõ (Sư tử ăn Báo)', () => {
    const state = cl(
      [
        pc('su-tu', 'o', 4, 4), pc('chuot', 'o', 1, 2),
        pc('bao', 'm', 4, 3), pc('chuot', 'm', 7, 8),
      ],
      { turn: 'o' },
    );
    const plan = chooseBotTurn(state, 'kho', { rng: lcg(1) });
    expect(plan?.action).toMatchObject({ type: 'move', from: { c: 4, r: 4 }, to: { c: 4, r: 3 } });
    const after = applyPlan(state, plan!);
    expect(after.pieces.some((p) => p.slug === 'bao')).toBe(false);
  });

  it('biến hình ăn quân giá trị cao khi nước thường không ăn được (Mèo → Xe ăn Voi)', () => {
    // v0.3: Xe giá ⚡12 (trước ⚡9) nên ⚡ của Đỏ nâng lên 12.
    const state = bm(
      [
        pc('meo', 'o', 4, 4), pc('cho', 'o', 0, 10),
        pc('voi', 'm', 4, 2), pc('chuot', 'm', 7, 8),
      ],
      { turn: 'o', energy: { m: 0, o: 12 } },
    );
    // Nước thường của Mèo không ăn được Voi ở (4,2) — chỉ biến hình Xe mới ăn được.
    expect(
      legalActions(state).some(
        (a) => a.type === 'move' && a.to.c === 4 && a.to.r === 2,
      ),
    ).toBe(false);
    const plan = chooseBotTurn(state, 'kho', { rng: lcg(1) });
    expect(plan?.action).toMatchObject({ type: 'transform', form: 'xe', to: { c: 4, r: 2 } });
    const after = applyPlan(state, plan!);
    expect(after.pieces.some((p) => p.slug === 'voi' && p.side === 'm')).toBe(false);
  });
});

describe('bot gọi thần thú (v0.2 — bỏ khắc chế, chấm theo giá 🔮 + tồn tại)', () => {
  // Địch có Rồng trên bàn, Đỏ có 30🔮 — v0.2 không còn "loài khắc chế": bot chỉ
  // cần TRIỆU HỒI (loài nào do lượng giá giá/tồn tại quyết định).
  // v0.5: thế cờ chỉnh để lửa Rồng mới (B1: đường thẳng 8 hướng, dài 5 ô)
  // không phủ tế đàn + quân của Đỏ — Rồng địch ở (4,4) thì hai tế đàn Đỏ
  // (1,1)/(7,1) nằm ngay trên đường chéo; ở (4,5) thì Voi (7,2) + Chuột
  // (1,2) của Đỏ lại nằm trên đường chéo (bot sẽ ưu tiên CỨU quân hơn triệu
  // hồi — hành vi đúng, nhưng phá tiền đề test này). Rồng (4,5) + quân Đỏ ở
  // (7,3)/(1,3): mọi đường lửa đều trống — tiền đề của test không đổi.
  const counterState = bm(
    [
      lg('rong', 'm', 4, 5),
      pc('voi', 'm', 1, 8), pc('chuot', 'm', 7, 8),
      pc('voi', 'o', 7, 3), pc('chuot', 'o', 1, 3),
    ],
    { turn: 'o', spirit: { m: 0, o: 30 } },
  );

  it('chọn nước triệu hồi ở mức Khó khi địch có thần thú và mình đủ 🔮', () => {
    const plan = chooseBotTurn(counterState, 'kho', { rng: lcg(7) });
    expect(plan?.action.type).toBe('summon');
  });

  it('hàm lượng giá: triệu hồi chấm cao hơn đi thường; loài đắt (Rồng) chấm cao hơn loài rẻ (Rùa)', () => {
    const summonOf = (species: string): Action =>
      legalActions(counterState).find(
        (a) => a.type === 'summon' && a.species === species && !a.revive,
      )!;
    const dragonScore = -evaluate(applyAction(counterState, summonOf('rong')), 'm');
    const turtleScore = -evaluate(applyAction(counterState, summonOf('rua-co-dai')), 'm');
    const plainScore = -evaluate(
      applyAction(
        counterState,
        legalActions(counterState).find((a) => a.type === 'move')!,
      ),
      'm',
    );
    expect(dragonScore).toBeGreaterThan(plainScore);
    expect(dragonScore).toBeGreaterThan(turtleScore);
  });

  it('đổi ⚡ để đủ 🔮 rồi gọi thần thú (14🔮 + 6⚡ → đổi ×2 → loài 16🔮 rẻ nhất còn gọi được)', () => {
    // Voi Xanh ở (4,2) sắp vào hang Đỏ; Rùa + Ma Mút đã dùng nên loài rẻ nhất
    // còn lại giá 16🔮 (Thương Long / Ngưu Lộc từ v0.8.0) — phải đổi đúng ×2
    // mới đủ; bot chọn loài nào trong hai loài cùng giá đều đúng ý test.
    const state = bm(
      [
        pc('voi', 'm', 4, 2), pc('chuot', 'm', 7, 8),
        pc('chuot', 'o', 1, 2), pc('meo', 'o', 7, 2),
      ],
      {
        turn: 'o',
        spirit: { m: 0, o: 14 },
        energy: { m: 0, o: 6 },
        summonedSpecies: { m: [], o: ['rua-co-dai', 'ma-mut-bang'] },
      },
    );
    const plan = chooseBotTurn(state, 'kho', { rng: lcg(7) });
    expect(plan?.converts).toBe(2);
    expect(plan?.action.type).toBe('summon');
    expect(['thuong-long', 'nguu-loc']).toContain(
      plan?.action.type === 'summon' ? plan.action.species : '',
    );
    const after = applyPlan(state, plan!);
    expect(after.pieces.some((p) => p.kind === 'legend' && p.side === 'o')).toBe(true);
  });

  it('không crash ở thế có Thương Long / Rùa (thần thú không có nước đi) và vẫn ra nước hợp lệ', () => {
    const state = bm(
      [
        lg('thuong-long', 'm', 1, 5),
        lg('rua-co-dai', 'o', 1, 1),
        pc('voi', 'm', 7, 8), pc('chuot', 'o', 7, 2),
      ],
      { turn: 'm', spirit: { m: 3, o: 3 }, summonedSpecies: { m: ['thuong-long'], o: ['rua-co-dai'] } },
    );
    const plan = chooseBotTurn(state, 'kho', { rng: lcg(5) });
    expect(plan).not.toBeNull();
    const after = applyPlan(state, plan!);
    expect(after.turn).toBe('o');
  });
});

describe('độ ngẫu nhiên và giới hạn thời gian', () => {
  it('nhánh ngẫu nhiên của mức Dễ: chọn hành động hợp lệ bất kỳ theo RNG', () => {
    const state = createInitialState('beastmorph');
    const actions = legalActions(state);
    // rng: 0.1 < randomness 0.35 → vào nhánh ngẫu nhiên; 0.0 → hành động đầu tiên.
    const plan = chooseBotTurn(state, 'de', { rng: queueRng([0.1, 0.0]) });
    expect(plan?.converts).toBe(0);
    expect(plan?.depth).toBe(0);
    expect(sameAction(plan!.action, actions[0]!)).toBe(true);
  });

  it('không vượt quá nhiều lần maxThinkMs ở thế khai cuộc mức Khó', () => {
    const state = createInitialState('beastmorph');
    const t0 = Date.now();
    const plan = chooseBotTurn(state, 'kho', { rng: lcg(1), maxThinkMs: 300 });
    const elapsed = Date.now() - t0;
    expect(plan).not.toBeNull();
    expect(elapsed).toBeLessThan(600); // < 2 × maxThinkMs đã nới cho test
  });
});
