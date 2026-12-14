// Đo thời gian nghĩ bot v0.9.0 — trường hợp hành động rộng nhất:
// Hồ Ly (Hoán đổi toàn bàn) + Địa Long (Đào hang) cùng phe ở Thần Thoại
// sau điểm chuyển (2 thần thú/phe), bot Khó, ngân sách thật 1500ms.
// Chạy: npx vite-node scripts/time-v090.ts
import {
  createInitialState,
  legalActions,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';
import { chooseBotTurn } from '../src/bot';

const N = (slug: string, side: Side, c: number, r: number): PieceState => ({
  id: `${side}:${slug}:${c},${r}`,
  slug,
  side,
  kind: 'normal',
  c,
  r,
});
const LG = (
  slug: string,
  side: Side,
  c: number,
  r: number,
  extra: Partial<PieceState> = {},
): PieceState => ({
  id: `${side}:legend:${slug}`,
  slug,
  side,
  kind: 'legend',
  c,
  r,
  lifetimeLeft: 6,
  skillsUsed: {},
  summonedPly: -1,
  ...extra,
});

// Bàn Thần Thoại đông quân, Đỏ cầm Hồ Ly + Địa Long (lượt Đỏ).
function mythicWide(): GameState {
  const base = createInitialState('than-thoai');
  const worm = LG('dia-long', 'o', 5, 4);
  return {
    ...base,
    pieces: [
      LG('ho-ly', 'o', 5, 3, { tailsLeft: 3 }),
      worm,
      N('voi', 'o', 0, 0), N('su-tu', 'o', 2, 1), N('ho', 'o', 4, 2),
      N('bao', 'o', 6, 2), N('cho', 'o', 3, 3), N('soi', 'o', 7, 3),
      N('meo', 'o', 4, 4), N('chuot', 'o', 6, 4),
      N('voi', 'm', 10, 12), N('su-tu', 'm', 8, 11), N('ho', 'm', 6, 10),
      N('bao', 'm', 4, 10), N('cho', 'm', 7, 9), N('soi', 'm', 3, 9),
      N('meo', 'm', 5, 8), N('chuot', 'm', 5, 9),
    ],
    turn: 'o',
    escalated: true,
    spirit: { m: 24, o: 24 },
    energy: { m: 8, o: 8 },
    summonedSpecies: { m: [], o: ['ho-ly', 'dia-long'] },
    burrows: [
      { legendId: worm.id, side: 'o', a: { c: 5, r: 4 }, b: { c: 5, r: 8 } },
    ],
  };
}

// Beastmorph: Hồ Ly một mình (Hoán đổi ~15 đích) + nhiều quân, Khó depth 3.
function beastmorphFox(): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    pieces: [
      LG('ho-ly', 'o', 4, 3, { tailsLeft: 3 }),
      N('voi', 'o', 0, 0), N('su-tu', 'o', 2, 1), N('ho', 'o', 5, 2),
      N('bao', 'o', 3, 3), N('cho', 'o', 6, 3), N('meo', 'o', 4, 2),
      N('voi', 'm', 8, 10), N('su-tu', 'm', 6, 9), N('ho', 'm', 3, 8),
      N('bao', 'm', 5, 8), N('cho', 'm', 4, 7), N('meo', 'm', 4, 9),
    ],
    turn: 'o',
    spirit: { m: 20, o: 20 },
    energy: { m: 8, o: 8 },
    summonedSpecies: { m: [], o: ['ho-ly'] },
  };
}

for (const [name, state] of [
  ['Thần Thoại Hồ Ly+Địa Long (Khó)', mythicWide()],
  ['Beastmorph Hồ Ly (Khó)', beastmorphFox()],
] as const) {
  const legal = legalActions(state);
  const swaps = legal.filter((a) => a.type === 'skill' && a.skill === 'hoan-doi').length;
  const digs = legal.filter((a) => a.type === 'skill' && a.skill === 'dao-hang').length;
  for (let i = 0; i < 3; i++) {
    const t0 = Date.now();
    const plan = chooseBotTurn(state, 'kho', { maxThinkMs: 1500, randomness: 0 });
    const ms = Date.now() - t0;
    console.log(
      `${name} lần ${i + 1}: ${ms}ms · depth=${plan?.depth} · nước=${plan?.action.type}` +
        `${plan?.action.type === 'skill' ? `/${plan.action.skill}` : ''} · hợp lệ=${legal.length} (hoán đổi=${swaps}, đào hang=${digs})`,
    );
  }
}
