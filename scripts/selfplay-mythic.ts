// ============================================================
// Selfplay THẦN THOẠI (v0.7.0, PLAN-v070 mục J): bot Khó (Đỏ) vs bot Dễ
// (Xanh) ở chế độ 'than-thoai', RNG có seed để tái lập. Đo: độ dài ván
// (lượt/phe), số thần thú mỗi ván, tỉ lệ ván có Rồng, tỉ lệ ván kích hoạt
// ĐIỂM CHUYỂN, tỉ lệ thắng của phe đi trước (Xanh), tỉ lệ hòa, thời gian
// nghĩ tối đa mỗi nước và độ sâu tìm kiếm hoàn thành trung bình.
//
// Chạy: npx tsx scripts/selfplay-mythic.ts [số ván] [seed] [mức Đỏ] [mức Xanh]
// (mặc định kho/de như Người vs Máy; truyền vua/vua để đo đối xứng)
// ============================================================
import {
  applyAction,
  createInitialState,
  type GameState,
} from '../src/engine';
import { chooseBotTurn } from '../src/bot/search';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const N = Number(process.argv[2] ?? 20);
const SEED = Number(process.argv[3] ?? 20261209);
const LEVEL_O = (process.argv[4] ?? 'kho') as 'de' | 'vua' | 'kho';
const LEVEL_M = (process.argv[5] ?? 'de') as 'de' | 'vua' | 'kho';

interface GameStat {
  turns: number; // lượt của phe đi nhiều hơn (xấp xỉ số lượt/phe)
  legends: number;
  dragon: boolean;
  escalated: boolean;
  winner: string;
}

const stats: GameStat[] = [];
let maxThinkMs = 0;
let depthSum = 0;
let depthCount = 0;

for (let g = 0; g < N; g++) {
  const rand = mulberry32(SEED + (g + 1) * 7919); // seed riêng từng ván như selfplay cũ
  let state: GameState = createInitialState('than-thoai', SEED + (g + 1) * 104729);
  let guard = 0;
  while (!state.winner && guard < 4000) {
    guard += 1;
    const level = state.turn === 'o' ? LEVEL_O : LEVEL_M;
    const t0 = performance.now();
    const plan = chooseBotTurn(state, level, { rng: rand, maxThinkMs: 250 });
    const dt = performance.now() - t0;
    if (dt > maxThinkMs) maxThinkMs = dt;
    if (!plan) break;
    if (plan.depth > 0) {
      depthSum += plan.depth;
      depthCount += 1;
    }
    // BotTurnPlan: áp dụng các lượt ĐỔI ⚡→🔮 (hành động phụ, không tốn lượt)
    // TRƯỚC, rồi mới tới hành động chính — đúng như UI và selfplay cũ.
    for (let i = 0; i < plan.converts; i++) {
      state = applyAction(state, { type: 'convert' });
    }
    state = applyAction(state, plan.action);
  }
  const summoned = state.summonedSpecies;
  stats.push({
    turns: Math.max(state.turnsPlayed.m, state.turnsPlayed.o),
    legends: summoned.m.length + summoned.o.length,
    dragon: summoned.m.includes('rong') || summoned.o.includes('rong'),
    escalated: state.escalated,
    winner: state.winner?.winner ?? 'unfinished',
  });
  console.log(
    `ván ${g + 1}: ${stats[g]!.turns} lượt, ${stats[g]!.legends} thần thú, ` +
      `rồng=${stats[g]!.dragon ? 'có' : 'không'}, điểm chuyển=${stats[g]!.escalated ? 'có' : 'không'}, ` +
      `thắng=${stats[g]!.winner}`,
  );
}

const sorted = [...stats].sort((a, b) => a.turns - b.turns);
const median = sorted[Math.floor(sorted.length / 2)]!.turns;
const pct = (n: number) => `${((n / stats.length) * 100).toFixed(0)}%`;
console.log('\n===== TỔNG KẾT SELFPLAY THẦN THOẠI =====');
console.log(`Số ván: ${stats.length} (seed ${SEED}, Đỏ=${LEVEL_O} vs Xanh=${LEVEL_M}, ngân sách 250ms/nước)`);
console.log(`Độ dài ván — trung vị: ${median} lượt/phe (mục tiêu PLAN: 70–100)`);
console.log(
  `Thần thú/ván — trung bình: ${(stats.reduce((s, x) => s + x.legends, 0) / stats.length).toFixed(2)} (mục tiêu: ≥3)`,
);
console.log(`Ván có Rồng: ${pct(stats.filter((x) => x.dragon).length)} (mục tiêu: ≥30%)`);
console.log(`Ván kích hoạt điểm chuyển: ${pct(stats.filter((x) => x.escalated).length)} (mục tiêu: ≥80%)`);
console.log(`Xanh (đi trước) thắng: ${pct(stats.filter((x) => x.winner === 'm').length)} (mục tiêu: 45–55%)`);
console.log(`Hòa: ${pct(stats.filter((x) => x.winner === 'draw').length)}`);
console.log(`Thời gian nghĩ tối đa/nước: ${maxThinkMs.toFixed(0)}ms (ngân sách 250ms)`);
console.log(
  `Độ sâu tìm kiếm hoàn thành trung bình: ${depthCount ? (depthSum / depthCount).toFixed(2) : '—'}`,
);
