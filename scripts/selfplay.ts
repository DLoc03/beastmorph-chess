// Selfplay GĐ4: bot Khó (cầm ĐỎ — như máy trong chế độ Người vs Máy) đấu bot
// Dễ (cầm XANH, đi trước) 50 ván ở chế độ Beastmorph đầy đủ.
// Chạy: npm run selfplay
//
// Khác biệt so với cấu hình chơi thật (ghi rõ để đối chiếu):
// - Thời gian nghĩ mỗi nước rút xuống SELFPLAY_THINK_MS (mặc định 150ms, đặt qua
//   biến môi trường) thay vì bot.maxThinkMs = 1500ms — để 50 ván khả thi.
// - RNG có seed cố định theo số ván → chạy lại ra đúng cùng kết quả.
// Độ sâu/ngẫu nhiên vẫn theo rules.json (Khó: sâu 3, ngẫu nhiên 0; Dễ: sâu 1,
// ngẫu nhiên 0.35).

import { applyAction, createInitialState, type GameState } from '../src/engine';
import { chooseBotTurn } from '../src/bot';

const GAMES = Number(process.env.SELFPLAY_GAMES ?? 50);
const THINK_MS = Number(process.env.SELFPLAY_THINK_MS ?? 150);
const MAX_PLY = 400; // chặn an toàn; engine tự kết thúc ván ở giới hạn 100 lượt/phe

/** RNG có seed (mulberry32) — mỗi ván một seed suy từ số thứ tự ván. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let khoWins = 0;
let deWins = 0;
let draws = 0;
let totalPlies = 0;
let totalTransforms = 0;
let totalPasses = 0; // v0.3: số lượt bot phải BỎ QUA vì bí nước
let fireSkillDeaths = 0; // v0.3: quân chết bởi phun lửa trực tiếp
let burnEntryDeaths = 0; // v0.3: quân chết vì BƯỚC VÀO ô đang cháy (quân hành động đáp xuống ô cháy của state trước)
const summonBySpecies = new Map<string, number>();
const transformByForm = new Map<string, number>();

const t0 = Date.now();
for (let g = 1; g <= GAMES; g++) {
  const rng = mulberry32(20261203 + g * 7919);
  let state: GameState = createInitialState('beastmorph', 20261203 + g * 104729);
  let transforms = 0;
  while (!state.winner && state.ply < MAX_PLY) {
    // Xanh = bot Dễ, Đỏ = bot Khó (đúng vai trong chế độ Người vs Máy)
    const level = state.turn === 'o' ? 'kho' : 'de';
    const plan = chooseBotTurn(state, level, { rng, maxThinkMs: THINK_MS });
    if (!plan) break;
    for (let i = 0; i < plan.converts; i++) {
      state = applyAction(state, { type: 'convert' });
    }
    if (plan.action.type === 'transform') {
      transforms += 1;
      transformByForm.set(
        plan.action.form,
        (transformByForm.get(plan.action.form) ?? 0) + 1,
      );
    }
    if (plan.action.type === 'summon') {
      summonBySpecies.set(
        plan.action.species,
        (summonBySpecies.get(plan.action.species) ?? 0) + 1,
      );
    }
    if (plan.action.type === 'pass') totalPasses += 1;
    // v0.3 — thống kê chết vì lửa: so sánh quân trước/sau hành động.
    const beforeIds = new Set(state.pieces.map((p) => p.id));
    const burningBefore = new Set(state.burning.map((b) => `${b.c},${b.r}`));
    const actorPos =
      plan.action.type === 'move' || plan.action.type === 'transform'
        ? plan.action.from
        : plan.action.type === 'summon' || plan.action.type === 'skill' || plan.action.type === 'sacrifice'
          ? plan.action.at
          : null;
    const actorId = actorPos
      ? state.pieces.find((p) => p.c === actorPos.c && p.r === actorPos.r)?.id
      : undefined;
    const destKey =
      plan.action.type === 'move' || plan.action.type === 'transform'
        ? `${plan.action.to.c},${plan.action.to.r}`
        : plan.action.type === 'summon'
          ? `${plan.action.at.c},${plan.action.at.r}`
          : null;
    state = applyAction(state, plan.action);
    const afterIds = new Set(state.pieces.map((p) => p.id));
    const died = [...beforeIds].filter((id) => !afterIds.has(id)).length;
    if (plan.action.type === 'skill' && plan.action.skill === 'phun-lua') {
      fireSkillDeaths += died;
    } else if (
      actorId &&
      !afterIds.has(actorId) &&
      destKey &&
      burningBefore.has(destKey)
    ) {
      burnEntryDeaths += 1; // quân hành động tự đáp vào ô cháy và bị thiêu
    }
  }
  totalPlies += state.ply;
  totalTransforms += transforms;
  const w = state.winner?.winner;
  if (w === 'o') khoWins += 1;
  else if (w === 'm') deWins += 1;
  else draws += 1;
  console.log(
    `Ván ${g}/${GAMES}: ${w === 'o' ? 'Khó (Đỏ) thắng' : w === 'm' ? 'Dễ (Xanh) thắng' : 'Hòa'} · ` +
      `${state.ply} ply · ${transforms} biến hình · lý do: ${state.winner?.reason ?? 'quá MAX_PLY'}`,
  );
}

console.log('\n===== KẾT QUẢ SELFPLAY =====');
console.log(`Cấu hình: Beastmorph · Khó cầm Đỏ, Dễ cầm Xanh (đi trước) · ${GAMES} ván`);
console.log(`Thời gian nghĩ: ${THINK_MS}ms/nước (chơi thật: 1500ms) · tổng thời gian chạy: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(`Thắng: Khó (Đỏ) ${khoWins} · Dễ (Xanh) ${deWins} · Hòa ${draws}`);
console.log(
  `Tỉ lệ: Khó ${(khoWins / GAMES * 100).toFixed(0)}% · Dễ ${(deWins / GAMES * 100).toFixed(0)}% · Hòa ${(draws / GAMES * 100).toFixed(0)}%`,
);
console.log(`Số ply trung bình/ván: ${(totalPlies / GAMES).toFixed(1)} (≈ ${(totalPlies / GAMES / 2).toFixed(1)} lượt mỗi phe)`);
console.log(`Biến hình: ${totalTransforms} nước / ${GAMES} ván = ${(totalTransforms / GAMES).toFixed(2)} nước/ván`);
console.log('Biến hình theo hình (tổng số nước):');
for (const [form, n] of [...transformByForm.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${form}: ${n} (${(n / GAMES).toFixed(2)}/ván)`);
}
if (transformByForm.size === 0) console.log('  (không có nước biến hình nào)');
console.log('Triệu hồi theo loài (tổng số lần gọi):');
for (const [slug, n] of [...summonBySpecies.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${slug}: ${n}`);
}
if (summonBySpecies.size === 0) console.log('  (không có lần triệu hồi nào)');
console.log(`Bỏ qua lượt vì bí nước (v0.3): ${totalPasses} lượt / ${GAMES} ván = ${(totalPasses / GAMES).toFixed(2)} lượt/ván`);
console.log(`Chết vì lửa Rồng phun trực tiếp: ${fireSkillDeaths} quân`);
console.log(`Chết vì bước vào Ô CHÁY (v0.3): ${burnEntryDeaths} quân`);
