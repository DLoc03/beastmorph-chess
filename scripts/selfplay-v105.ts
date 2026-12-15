// Đo nhanh v0.10.5: bot với tâm rừng Ngưu Lộc toàn bàn + selfplay ngắn.
// Chạy: npx vite-node scripts/selfplay-v105.ts [số ván]
import {
  applyAction,
  createInitialState,
  legalActions,
  type GameState,
} from '../src/engine';
import { chooseBotTurn } from '../src/bot';

const GAMES = Number(process.argv[2] ?? 12);
const THINK_MS = 150;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1) Thời gian nghĩ khi Ngưu Lộc khả dụng với toàn bộ tâm rừng trên bàn.
const rich: GameState = {
  ...createInitialState('beastmorph'),
  spirit: { m: 30, o: 30 },
};
const deerActions = legalActions(rich).filter(
  (a) => a.type === 'summon' && a.species === 'nguu-loc',
);
console.log(`Hành động triệu hồi Ngưu Lộc hợp lệ ở khai cuộc giàu 🔮: ${deerActions.length}`);
for (let i = 0; i < 3; i++) {
  const t0 = Date.now();
  const plan = chooseBotTurn(rich, 'kho', { maxThinkMs: 1500, randomness: 0 });
  console.log(
    `Bot Khó lần ${i + 1}: ${Date.now() - t0}ms · depth=${plan?.depth} · nước=${plan?.action.type}` +
      `${plan?.action.type === 'summon' ? `/${plan.action.species}` : ''}`,
  );
}

// 2) Selfplay ngắn cùng cấu hình lịch sử: Dễ Xanh đi trước, Khó Đỏ, 150ms/nước.
const summons = new Map<string, number>();
let deerCalls = 0;
let deerFarCenters = 0;
let deerForestCells = 0;
let deerSideWins = 0;
let deerSideLosses = 0;
let deerSideDraws = 0;
let transforms = 0;
let totalPlies = 0;
let khoWins = 0;
let deWins = 0;
let draws = 0;
const started = Date.now();

for (let g = 1; g <= GAMES; g++) {
  const rng = mulberry32(20261203 + g * 7919);
  let state: GameState = createInitialState('beastmorph', 20261203 + g * 104729);
  const deerSides: ('m' | 'o')[] = [];
  while (!state.winner && state.ply < 400) {
    const level = state.turn === 'o' ? 'kho' : 'de';
    const plan = chooseBotTurn(state, level, { rng, maxThinkMs: THINK_MS });
    if (!plan) break;
    for (let i = 0; i < plan.converts; i++) {
      state = applyAction(state, { type: 'convert' });
    }
    if (plan.action.type === 'transform') transforms += 1;
    if (plan.action.type === 'summon') {
      summons.set(plan.action.species, (summons.get(plan.action.species) ?? 0) + 1);
      if (plan.action.species === 'nguu-loc') {
        deerCalls += 1;
        deerSides.push(state.turn);
        const center = plan.action.forestCenter;
        if (
          center &&
          Math.max(
            Math.abs(center.c - plan.action.at.c),
            Math.abs(center.r - plan.action.at.r),
          ) > 4
        ) {
          deerFarCenters += 1;
        }
      }
    }
    const beforeForests = state.legendForests.length;
    state = applyAction(state, plan.action);
    if (plan.action.type === 'summon' && plan.action.species === 'nguu-loc') {
      deerForestCells += state.legendForests[beforeForests]?.cells.length ?? 0;
    }
  }
  totalPlies += state.ply;
  const winner = state.winner?.winner;
  if (winner === 'o') khoWins += 1;
  else if (winner === 'm') deWins += 1;
  else draws += 1;
  for (const side of deerSides) {
    if (winner === side) deerSideWins += 1;
    else if (winner === 'draw' || !winner) deerSideDraws += 1;
    else deerSideLosses += 1;
  }
  console.log(
    `Ván ${g}/${GAMES}: ${winner === 'o' ? 'Khó thắng' : winner === 'm' ? 'Dễ thắng' : 'Hòa'} · ${state.ply} ply · Ngưu Lộc ván này ${deerSides.length} lần`,
  );
}

console.log('\n===== SELFPLAY v0.10.5 =====');
console.log(`Cấu hình: Beastmorph · Dễ Xanh đi trước, Khó Đỏ · ${THINK_MS}ms/nước · ${GAMES} ván · ${((Date.now() - started) / 1000).toFixed(1)}s`);
console.log(`Thắng: Khó ${khoWins} · Dễ ${deWins} · Hòa ${draws} · ply trung bình ${(totalPlies / GAMES).toFixed(1)}`);
console.log(`Biến hình: ${transforms} (${(transforms / GAMES).toFixed(2)}/ván)`);
console.log(
  `Ngưu Lộc: ${deerCalls} lần/${GAMES} ván (${(deerCalls / GAMES).toFixed(2)}/ván), ` +
    `tâm xa hơn bán kính cũ ${deerFarCenters}/${deerCalls}, ô rừng trung bình ${
      deerCalls ? (deerForestCells / deerCalls).toFixed(1) : '0'
    }`,
);
console.log(
  `Kết quả của phe đã gọi Ngưu Lộc: thắng ${deerSideWins} · thua ${deerSideLosses} · hòa ${deerSideDraws} (mẫu nhỏ, chỉ tương quan)`,
);
console.log('Triệu hồi theo loài:');
for (const [slug, n] of [...summons.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${slug}: ${n}`);
}
