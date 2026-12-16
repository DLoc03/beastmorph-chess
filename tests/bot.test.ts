// Test GĐ4 — bot Người vs Máy (src/bot): alpha-beta theo mức trong rules.json,
// dùng mọi loại hành động của engine, gọi thần thú, đổi ⚡ mở khóa triệu hồi,
// biến hình ăn quân, giới hạn thời gian. Chạy in-process (không Worker).
// v0.2: bỏ cơ chế khắc chế — bot chấm thần thú theo giá 🔮 + tồn tại còn lại.

import { describe, expect, it } from 'vitest';
import {
  applyAction,
  chaosRandomStep,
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
    // v0.11.0: 4 mức Dễ/Vừa/Khó/Cao thủ, ngân sách nghĩ riêng từng mức.
    expect(botLevel('de')).toMatchObject({ depth: 1, randomness: 0, blunderWindow: 350 });
    expect(botLevel('vua')).toMatchObject({ depth: 2, mythicDepth: 2, randomness: 0.1, blunderWindow: 150 });
    expect(botLevel('kho')).toMatchObject({ depth: 4, mythicDepth: 3, randomness: 0 });
    expect(botLevel('cao-thu')).toMatchObject({ depth: 5, mythicDepth: 4, randomness: 0 });
    expect(botLevel('cao-thu').maxThinkMs).toBeGreaterThan(botLevel('kho').maxThinkMs!);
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

  it('đổi ⚡ để đủ 🔮 rồi gọi thần thú khi cấp bách (Voi địch kề hang, gọi Rùa đẩy ra)', () => {
    // v0.10.8: Voi Xanh ở (4,1) kề hang Đỏ (4,0) — nước tới vào hang thắng.
    // Đỏ có 11🔮 + 2⚡, Kỳ Lân (11🔮, rẻ nhất từ v0.12.0) đã dùng: loài
    // rẻ nhất còn lại Rùa giá 12🔮 nên phải đổi đúng ×1 mới
    // gọi được; Rùa xuất hiện kề hang đẩy Voi ra xa. Không nước thường/
    // biến hình nào của Đỏ cứu được hang trong 1 lượt.
    const state = bm(
      [
        pc('voi', 'm', 4, 1), pc('chuot', 'm', 7, 8),
        pc('chuot', 'o', 1, 2), pc('meo', 'o', 7, 2),
      ],
      {
        turn: 'o',
        spirit: { m: 0, o: 11 },
        energy: { m: 0, o: 2 },
        summonedSpecies: { m: [], o: ['ky-lan'] },
      },
    );
    expect(legalActions(state).some((a) => a.type === 'summon')).toBe(false);
    const plan = chooseBotTurn(state, 'kho', { rng: lcg(7) });
    expect(plan?.converts).toBe(1);
    expect(plan?.action).toMatchObject({ type: 'summon', species: 'rua-co-dai' });
    const after = applyPlan(state, plan!);
    expect(after.pieces.some((p) => p.kind === 'legend' && p.side === 'o')).toBe(true);
    // Voi địch không còn kề hang Đỏ sau cú đẩy của Rùa.
    const voi = after.pieces.find((p) => p.slug === 'voi' && p.side === 'm')!;
    expect(Math.abs(voi.c - 4) + Math.abs(voi.r - 0)).toBeGreaterThan(1);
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
  it('nhánh ngẫu nhiên thuần vẫn hoạt động khi ghi đè randomness (mức Vừa)', () => {
    const state = createInitialState('beastmorph');
    const actions = legalActions(state);
    // rng: 0.1 < randomness ghi đè 0.35 → vào nhánh ngẫu nhiên; 0.0 → hành động đầu tiên.
    const plan = chooseBotTurn(state, 'vua', { rng: queueRng([0.1, 0.0]), randomness: 0.35 });
    expect(plan?.converts).toBe(0);
    expect(plan?.depth).toBe(0);
    expect(sameAction(plan!.action, actions[0]!)).toBe(true);
  });

  it('mức Dễ sai lầm có kiểm soát: nước chọn nằm trong cửa sổ điểm quanh nước tốt nhất', () => {
    const state = createInitialState('beastmorph');
    const best = chooseBotTurn(state, 'de', { rng: lcg(5), blunderWindow: 0 })!;
    const plan = chooseBotTurn(state, 'de', { rng: lcg(5) })!;
    expect(plan.depth).toBe(1);
    expect(plan.value).toBeGreaterThanOrEqual(best.value - 350 - 0.001);
    expect(applyPlan(state, plan).turn).toBe('o');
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

describe('hàm lượng giá v0.10.8 (đại tu: thần thú theo loài, tiềm năng 🔮, đe dọa hang phi tuyến)', () => {
  const basePair = [pc('chuot', 'm', 0, 10), pc('chuot', 'o', 8, 0)];

  it('thần thú đắt tươi (Rồng/Đế Giang) chấm cao hơn Voi; loài rẻ bất động thấp hơn Voi', () => {
    const withLegend = (slug: string, lifetime: number): number =>
      evaluate(
        bm([...basePair, lg(slug, 'o', 4, 5, { lifetimeLeft: lifetime, tailsLeft: 3 })], {
          turn: 'm',
          spirit: { m: 0, o: 0 },
          summonedSpecies: { m: [], o: [slug] },
        }),
        'o',
      );
    const voi = evaluate(
      bm([...basePair, pc('voi', 'o', 4, 5)], { turn: 'm', spirit: { m: 0, o: 0 } }),
      'o',
    );
    expect(withLegend('rong', 5)).toBeGreaterThan(voi);
    expect(withLegend('de-giang', 7)).toBeGreaterThan(voi);
    expect(withLegend('t-rex', 5)).toBeGreaterThan(voi);
    expect(withLegend('rua-co-dai', 8)).toBeLessThan(voi);
    // Lửa Rồng chưa dùng là quyền chọn có giá: Rồng đã phun lửa chấm thấp hơn.
    const dragonUsedFire = evaluate(
      bm(
        [...basePair, lg('rong', 'o', 4, 5, { lifetimeLeft: 5, skillsUsed: { 'phun-lua': 1 } })],
        { turn: 'm', spirit: { m: 0, o: 0 }, summonedSpecies: { m: [], o: ['rong'] } },
      ),
      'o',
    );
    expect(withLegend('rong', 5) - dragonUsedFire).toBeGreaterThan(100);
  });

  it('tiềm năng 🔮: tích tới mốc Rồng (25) giá trị hơn hẳn mốc loài rẻ; gọi Rồng không còn vách quyền chọn', () => {
    const atSpirit = (spirit: number): number =>
      evaluate(bm(basePair, { turn: 'm', spirit: { m: 0, o: spirit } }), 'o');
    expect(atSpirit(25) - atSpirit(12)).toBeGreaterThan(350);
    expect(atSpirit(12)).toBeGreaterThan(atSpirit(0) + 300);
    // Trước khi gọi (25🔮) so với sau khi gọi Rồng (0🔮, địch nhận +3🔮 phản
    // ứng): tổng lượng giá không sụt kiểu vách quyền chọn của hàm cũ.
    const before = evaluate(bm(basePair, { turn: 'o', spirit: { m: 0, o: 25 } }), 'o');
    const after = evaluate(
      bm([...basePair, lg('rong', 'o', 1, 1, { lifetimeLeft: 5 })], {
        turn: 'm',
        spirit: { m: 3, o: 0 },
        summonedSpecies: { m: [], o: ['rong'] },
      }),
      'o',
    );
    expect(after).toBeGreaterThan(before - 60);
  });

  it('⚡ nhảy giá trị tại mốc biến hình hữu ích (5 và 12) hơn đoạn giữa', () => {
    const atEnergy = (energy: number): number =>
      evaluate(bm(basePair, { turn: 'm', energy: { m: 0, o: energy } }), 'o');
    expect(atEnergy(5) - atEnergy(4)).toBeGreaterThan(atEnergy(4) - atEnergy(3));
    expect(atEnergy(12) - atEnergy(11)).toBeGreaterThan(atEnergy(11) - atEnergy(10));
  });

  it('bảo vệ tuyệt đối, rừng +1, bẫy địch thắng rừng, kiệt sức đều có giá', () => {
    const plain = evaluate(
      bm([...basePair, pc('bao', 'o', 4, 4)], { turn: 'm', spirit: { m: 0, o: 0 } }),
      'o',
    );
    // Báo kề Rùa phe mình: được bảo vệ tuyệt đối.
    const protectedBao = evaluate(
      bm(
        [...basePair, pc('bao', 'o', 4, 4), lg('rua-co-dai', 'o', 4, 3, { lifetimeLeft: 8 })],
        { turn: 'm', spirit: { m: 0, o: 0 }, summonedSpecies: { m: [], o: ['rua-co-dai'] } },
      ),
      'o',
    );
    const ruaAlone = evaluate(
      bm([...basePair, lg('rua-co-dai', 'o', 4, 3, { lifetimeLeft: 8 })], {
        turn: 'm',
        spirit: { m: 0, o: 0 },
        summonedSpecies: { m: [], o: ['rua-co-dai'] },
      }),
      'o',
    );
    expect(protectedBao - ruaAlone).toBeGreaterThan(plain + 60);
    // Báo đứng trong rừng tạo phe mình: +1 cấp hiệu dụng có giá.
    const inForest = evaluate(
      bm([...basePair, pc('bao', 'o', 4, 4)], {
        turn: 'm',
        spirit: { m: 0, o: 0 },
        legendForests: [{ legendId: 'nguu-o', side: 'o', cells: ['4,4', '3,4', '5,4'] }],
      }),
      'o',
    );
    expect(inForest).toBeGreaterThan(plain + 40);
    // Báo đứng bẫy địch (4,9 là bẫy Xanh kề hang Xanh): cấp hiệu dụng 0 nên
    // dù kề hang vẫn chấm thấp hơn ô thường cách hang 2 ô (4,8) — và rừng
    // phủ lên bẫy không cứu được (bẫy thắng rừng).
    const onTrap = evaluate(
      bm([...basePair, pc('bao', 'o', 4, 9)], { turn: 'm', spirit: { m: 0, o: 0 } }),
      'o',
    );
    const onTrapForest = evaluate(
      bm([...basePair, pc('bao', 'o', 4, 9)], {
        turn: 'm',
        spirit: { m: 0, o: 0 },
        legendForests: [{ legendId: 'nguu-o', side: 'o', cells: ['4,9'] }],
      }),
      'o',
    );
    const nearTrapPlain = evaluate(
      bm([...basePair, pc('bao', 'o', 4, 8)], { turn: 'm', spirit: { m: 0, o: 0 } }),
      'o',
    );
    expect(onTrap).toBeLessThan(nearTrapPlain);
    expect(onTrapForest - onTrap).toBeLessThan(20);
    // Quân kiệt sức (vừa biến hình) chấm thấp hơn quân sẵn sàng.
    const exhausted = evaluate(
      bm([...basePair, pc('bao', 'o', 4, 4)], {
        turn: 'm',
        spirit: { m: 0, o: 0 },
        exhausted: ['bao-o-4-4'],
      }),
      'o',
    );
    expect(exhausted).toBeLessThan(plain);
  });

  it('đe dọa hang phi tuyến: địch từ cách hang 4 ô tiến tới 2 ô nguy cấp hơn hẳn từ 6 tới 4', () => {
    const foeAt = (r: number): number =>
      evaluate(
        bm([pc('cho', 'm', 4, r), pc('chuot', 'o', 8, 0), pc('chuot', 'm', 0, 10)], {
          turn: 'o',
          spirit: { m: 0, o: 0 },
        }),
        'o',
      );
    // Hang Đỏ ở (4,0): Chó Xanh ở hàng 2/4/6 = cách hang 2/4/6 ô.
    const drop42 = foeAt(4) - foeAt(2);
    const drop64 = foeAt(6) - foeAt(4);
    expect(drop42).toBeGreaterThan(drop64 * 1.8);
  });

  it('quân treo bị ăn ngay lượt tới bị chiết khấu', () => {
    // Báo Đỏ kề Sư tử Xanh, Xanh tới lượt ăn được ngay.
    const hanging = evaluate(
      bm([pc('bao', 'o', 4, 4), pc('su-tu', 'm', 4, 5), pc('chuot', 'o', 8, 0)], {
        turn: 'm',
        spirit: { m: 0, o: 0 },
      }),
      'o',
    );
    const safe = evaluate(
      bm([pc('bao', 'o', 4, 3), pc('su-tu', 'm', 4, 5), pc('chuot', 'o', 8, 0)], {
        turn: 'm',
        spirit: { m: 0, o: 0 },
      }),
      'o',
    );
    expect(hanging).toBeLessThan(safe - 150);
  });

  it('bot không nhìn trộm RNG Đế Giang: kế hoạch không đổi theo hạt giống phân giải sắp tới', () => {
    // Dò hai hạt giống cho hai kết quả phân giải trái ngược (ngửa Kho trời
    // vs úp Sinh tử) — bot lấy kỳ vọng nên kế hoạch phải giống hệt nhau.
    const seedFor = (face: 'heads' | 'tails', effect: number): number => {
      for (let seed = 0; seed < 100000; seed++) {
        const first = chaosRandomStep(seed);
        const second = chaosRandomStep(first.state);
        if ((first.value < 0.5 ? 'heads' : 'tails') === face && Math.floor(second.value * 6) === effect) {
          return seed;
        }
      }
      throw new Error('không tìm thấy hạt giống');
    };
    const mkState = (rngState: number): GameState =>
      bm(
        [
          lg('de-giang', 'o', 4, 5, { lifetimeLeft: 7 }),
          pc('voi', 'o', 7, 2), pc('chuot', 'o', 1, 2),
          pc('voi', 'm', 1, 8), pc('chuot', 'm', 7, 8),
        ],
        {
          turn: 'o',
          spirit: { m: 5, o: 5 },
          summonedSpecies: { m: [], o: ['de-giang'] },
          rngState,
        },
      );
    const planHeads = chooseBotTurn(mkState(seedFor('heads', 0)), 'kho', { rng: lcg(3) });
    const planTails = chooseBotTurn(mkState(seedFor('tails', 3)), 'kho', { rng: lcg(3) });
    expect(planHeads?.action).toEqual(planTails?.action);
    expect(planHeads?.value).toBeCloseTo(planTails!.value, 6);
  });
});
