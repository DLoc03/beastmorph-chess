// Tìm kiếm nước đi cho bot (GDD §9): negamax + cắt tỉa alpha-beta, sắp xếp nước,
// đào sâu lặp (iterative deepening) dưới GIỚI HẠN THỜI GIAN maxThinkMs, cộng thêm
// lớp xét ĐỔI NĂNG LƯỢNG (2⚡ → 1🔮) ở nút gốc và độ NGẪU NHIÊN theo mức máy.
// Thuần TypeScript, không DOM — chạy được cả trong Web Worker, test và selfplay.
//
// Cách bot dùng 'convert' (thao tác miễn phí, không nằm trong legalActions):
// 'convert' chỉ đổi ⚡→🔮 nên chỉ có ích khi nó MỞ KHÓA thêm loài triệu hồi.
// Ở nút gốc, bot xét các mức đổi k ∈ {0} ∪ {k : sau k lần đổi có thêm loài gọi được}
// và chấm điểm từng phương án bằng cùng một tìm kiếm — UI nhận về cả lượt gồm
// `converts` lần đổi + 1 hành động chính. Ở các nút sâu hơn bot không đổi ⚡
// (đối thủ cũng được mô hình như vậy) — đơn giản và đủ cho v0.1.
//
// Độ ngẫu nhiên theo mức (bot.levels.randomness): với xác suất đó, bot chọn NGẪU
// NHIÊN một hành động hợp lệ bất kỳ (không kèm đổi ⚡) thay vì nước tốt nhất —
// đây là cơ chế làm bot Dễ yếu đi. Ngoài nhánh ngẫu nhiên, khi nhiều nước cùng
// đạt điểm tốt nhất thì bot chọn ngẫu nhiên trong nhóm đó (dùng RNG được tiêm).

import {
  applyAction,
  botMaxDepthFor,
  denOwnerAt,
  isAbsolutelyProtected,
  isFullMode,
  legendDef,
  legalActions,
  otherSide,
  pieceAt,
  pieceDef,
  posKey,
  CONVERT_ENERGY_COST,
  SPIRIT_MAX,
  type Action,
  type GameState,
} from '../engine';
import { BOT_MAX_THINK_MS, botLevel, type BotLevelKey } from './config';
import { evaluate } from './evaluate';

/** Điểm thắng/thua chung cuộc (cực trị thực tế) — bot không bao giờ bỏ nước thắng ngay. */
export const WIN_SCORE = 1_000_000;

/**
 * Điểm cộng "triệu hồi ngay" CHỈ ở nút gốc cho mọi nước summon (v0.2 tổng quát
 * hoá từ cơ chế đáp trả khắc chế của GĐ4): lượng giá tĩnh vẫn chấm "quyền chọn
 * triệu hồi" cho linh khí chưa tiêu, nên tìm kiếm sâu có xu hướng HOÃN triệu hồi
 * mãi (hoãn thì thần thú giữ nguyên tuổi thọ mà quân thường vẫn tiến thêm được)
 * tới khi quá muộn. Cộng điểm ở gốc phá vòng hoãn đó mà không méo tìm kiếm sâu.
 */
const SUMMON_URGENCY = 30;

const TIMEOUT = Symbol('bot-timeout');

interface SearchCtx {
  deadline: number;
  nodes: number;
}

export interface BotTurnOptions {
  /** RNG được tiêm (mặc định Math.random) — test/selfplay truyền RNG có seed để tái lập. */
  rng?: () => number;
  /** Ghi đè giới hạn thời gian suy nghĩ (mặc định bot.maxThinkMs trong rules.json). */
  maxThinkMs?: number;
  /** Ghi đè độ sâu (mặc định theo mức máy). */
  depth?: number;
  /** Ghi đè độ ngẫu nhiên (mặc định theo mức máy). */
  randomness?: number;
}

/** Kế hoạch một lượt của bot: đổi ⚡ `converts` lần (thao tác miễn phí) rồi làm `action`. */
export interface BotTurnPlan {
  converts: number;
  action: Action;
  /** Điểm lượng giá của kế hoạch (góc nhìn của bot) — phục vụ debug/selfplay. */
  value: number;
  /** Độ sâu tìm kiếm hoàn thành được khi chọn kế hoạch. */
  depth: number;
  /** Số nút đã duyệt khi chọn kế hoạch. */
  nodes: number;
}

/** Điểm chung cuộc từ góc nhìn của phe ĐANG TỚI LƯỢT ở `state` (state.winner đã chốt). */
function terminalScore(state: GameState): number {
  const w = state.winner;
  if (!w || w.winner === 'draw') return 0;
  // Cộng/trừ theo ply: thắng càng sớm càng tốt, thua càng muộn càng đỡ tệ.
  return w.winner === state.turn ? WIN_SCORE - state.ply : -(WIN_SCORE - state.ply);
}

/** Điểm sắp xếp nước (chỉ để ƯU TIÊN duyệt trước — không phải điểm lượng giá thật). */
function orderScore(state: GameState, a: Action): number {
  const foe = otherSide(state.turn);
  switch (a.type) {
    case 'move': {
      const mover = pieceAt(state, a.from.c, a.from.r);
      const target = pieceAt(state, a.to.c, a.to.r);
      if (mover?.kind === 'normal' && denOwnerAt(a.to.c, a.to.r, state.mode) === foe) {
        return 100_000; // vào hang địch = thắng ngay
      }
      if (target) {
        if (target.kind === 'legend') {
          // v0.2: thần thú ăn thần thú là nước ăn thường — giá trị theo giá 🔮 của nạn nhân.
          // (Ăn chuỗi của T-Rex: `to` là ô đáp cuối, nạn nhân ở đó vẫn là quân giá trị nhất thấy được.)
          return (legendDef(target.slug)?.cost ?? 0) * 100 + 1_000;
        }
        return (pieceDef(target.slug)?.rank ?? 0) * 100 + 1_000; // ăn quân thường
      }
      return 0;
    }
    case 'transform': {
      const target = pieceAt(state, a.to.c, a.to.r);
      return target ? (pieceDef(target.slug)?.rank ?? 0) * 100 + 900 : 10;
    }
    case 'summon': {
      const def = legendDef(a.species);
      if (!def) return 0;
      // v0.2: ưu tiên theo giá 🔮 (loài đắt = mạnh hơn); hồi sinh kèm theo cộng nhẹ.
      return 500 + def.cost * 100 + (a.revive ? 200 : 0);
    }
    case 'skill':
      // Phun lửa là nước tấn công diện rộng — ưu tiên vừa; còn lại thấp.
      return a.skill === 'phun-lua' ? 300 : 100;
    case 'sacrifice':
      return -100; // hiến tế thường bất lợi tức thời — để tìm kiếm tự phán quyết
    default:
      return 0;
  }
}

function orderActions(state: GameState, actions: Action[]): Action[] {
  return actions
    .map((a) => ({ a, s: orderScore(state, a) }))
    .sort((x, y) => y.s - x.s)
    .map((x) => x.a);
}

/**
 * Ô CHÁY (v0.3): hành động này có đưa quân của phe đang đi vào ô đang cháy
 * (tự sát — quân bị thiêu ngay khi vào) không. Quân được BẢO VỆ TUYỆT ĐỐI
 * (hào quang Rùa / bảo hộ Phượng) đứng trên ô cháy vô sự nên không tính.
 * Kỹ năng/hiến tế không di chuyển quân nên không xét.
 */
function isBurnSuicidal(state: GameState, a: Action): boolean {
  if (state.burning.length === 0) return false;
  const burn = new Set(state.burning.map((b) => posKey(b.c, b.r)));
  const hitsBurn = (c: number, r: number): boolean => burn.has(posKey(c, r));
  switch (a.type) {
    case 'move': {
      const mover = pieceAt(state, a.from.c, a.from.r);
      if (!mover || isAbsolutelyProtected(state, mover)) return false;
      // v0.6: Thương Long đớp bờ đứng lại ở `endAt` (ô nước) — ô `to` trên bờ
      // nó KHÔNG bước vào, không xét cháy ở đó.
      const cells = a.path && a.path.length > 0 ? a.path : [a.endAt ?? a.to];
      return cells.some((p) => hitsBurn(p.c, p.r));
    }
    case 'transform': {
      const mover = pieceAt(state, a.from.c, a.from.r);
      if (!mover || isAbsolutelyProtected(state, mover)) return false;
      return hitsBurn(a.to.c, a.to.r);
    }
    case 'summon':
      // Thần thú xuất hiện trên ô cháy cũng bị thiêu (nó không tự bảo vệ mình).
      return hitsBurn(a.at.c, a.at.r);
    default:
      return false;
  }
}

/**
 * Loại các nước TỰ ĐI VÀO Ô CHÁY khỏi danh sách ứng viên của bot (v0.3) —
 * bot không bao giờ tự bước vào lửa, trừ khi MỌI nước đều là nước cháy
 * (khi đó giữ nguyên danh sách để bot vẫn có nước đi).
 */
function burnSafeActions(state: GameState, actions: Action[]): Action[] {
  const safe = actions.filter((a) => !isBurnSuicidal(state, a));
  return safe.length > 0 ? safe : actions;
}

/** Negamax + alpha-beta. Trả điểm cho phe đang tới lượt ở `state`. Ném TIMEOUT khi hết giờ. */
function negamax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  ctx: SearchCtx,
): number {
  if (state.winner) return terminalScore(state);
  if (depth <= 0) return evaluate(state, state.turn);
  ctx.nodes += 1;
  if ((ctx.nodes & 1023) === 0 && Date.now() > ctx.deadline) throw TIMEOUT;
  const actions = legalActions(state);
  if (actions.length === 0) {
    // v0.3: bí nước KHÔNG còn là thua — phe đó BỎ QUA LƯỢT (pass), ván chạy
    // tiếp (hòa nếu pass liên tiếp đạt giới hạn — engine tự chốt winner).
    return -negamax(applyAction(state, { type: 'pass' }), depth - 1, -beta, -alpha, ctx);
  }
  let best = -Infinity;
  for (const a of orderActions(state, actions)) {
    const v = -negamax(applyAction(state, a), depth - 1, -beta, -alpha, ctx);
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

interface RootResult {
  action: Action;
  value: number;
  depth: number;
  /** Điểm của TỪNG hành động gốc ở độ sâu đã hoàn thành (phục vụ hòa điểm/ngẫu nhiên). */
  values: Map<Action, number>;
}

/** Một vòng đào sâu ở nút gốc: chấm mọi hành động ở đúng `depth`, cửa sổ đầy cho nước đầu. */
function rootOnce(state: GameState, actions: Action[], depth: number, ctx: SearchCtx): RootResult {
  const values = new Map<Action, number>();
  let alpha = -Infinity;
  let bestAction: Action | null = null;
  let bestValue = -Infinity;
  for (const a of orderActions(state, actions)) {
    const child = applyAction(state, a);
    let v = -negamax(child, depth - 1, -Infinity, -alpha, ctx);
    if (a.type === 'summon') v += SUMMON_URGENCY;
    values.set(a, v);
    if (v > bestValue) {
      bestValue = v;
      bestAction = a;
    }
    if (v > alpha) alpha = v;
  }
  return { action: bestAction!, value: bestValue, depth, values };
}

/** Chấm tĩnh (độ sâu 0) khi ngay cả độ sâu 1 cũng không kịp xong trong ngân sách giờ. */
function shallowRoot(state: GameState, actions: Action[]): RootResult {
  const values = new Map<Action, number>();
  let bestAction: Action | null = null;
  let bestValue = -Infinity;
  for (const a of orderActions(state, actions)) {
    const v = -evaluate(applyAction(state, a), state.turn);
    values.set(a, v);
    if (v > bestValue) {
      bestValue = v;
      bestAction = a;
    }
  }
  return { action: bestAction!, value: bestValue, depth: 0, values };
}

/** Đào sâu lặp 1→maxDepth; giữ kết quả của độ sâu HOÀN THÀNH gần nhất khi hết giờ. */
function rootSearch(state: GameState, maxDepth: number, ctx: SearchCtx): RootResult {
  // Nút gốc là nước THẬT của bot: loại nước tự đi vào ô cháy (v0.3).
  const actions = burnSafeActions(state, legalActions(state));
  let completed: RootResult | null = null;
  for (let d = 1; d <= maxDepth; d++) {
    try {
      completed = rootOnce(state, actions, d, ctx);
    } catch (e) {
      if (e !== TIMEOUT) throw e;
      break; // hết giờ — dùng kết quả độ sâu trước
    }
  }
  return completed ?? shallowRoot(state, actions);
}

/** Các mức đổi ⚡ ứng viên ở nút gốc: 0 + mỗi k mà sau k lần đổi có THÊM loài gọi được. */
function convertCandidates(state: GameState): number[] {
  if (!isFullMode(state.mode)) return [0];
  const summonSpeciesOf = (s: GameState): Set<string> =>
    new Set(
      legalActions(s)
        .filter((a) => a.type === 'summon')
        .map((a) => (a.type === 'summon' ? a.species : '')),
    );
  const known = summonSpeciesOf(state);
  const ks: number[] = [0];
  let s = state;
  for (let k = 1; k <= 15; k++) {
    if (s.energy[s.turn] < CONVERT_ENERGY_COST || s.spirit[s.turn] >= SPIRIT_MAX) break;
    s = applyAction(s, { type: 'convert' });
    const now = summonSpeciesOf(s);
    let unlocked = false;
    for (const sp of now) {
      if (!known.has(sp)) {
        known.add(sp);
        unlocked = true;
      }
    }
    if (unlocked) ks.push(k);
  }
  return ks;
}

function applyConverts(state: GameState, k: number): GameState {
  let s = state;
  for (let i = 0; i < k; i++) s = applyAction(s, { type: 'convert' });
  return s;
}

/**
 * Chọn nước đi cho phe đang tới lượt trong `state` theo mức `levelKey`.
 * Trả BotTurnPlan (đổi ⚡ trước nếu có + hành động chính), hoặc null nếu ván đã
 * kết thúc. v0.3: phe bí nước (0 hành động hợp lệ) nhận kế hoạch PASS thay vì
 * null — ván không bao giờ treo vì bot bí nước.
 */
export function chooseBotTurn(
  state: GameState,
  levelKey: BotLevelKey,
  opts: BotTurnOptions = {},
): BotTurnPlan | null {
  if (state.winner) return null;
  const level = botLevel(levelKey);
  const rng = opts.rng ?? Math.random;
  const randomness = opts.randomness ?? level.randomness;
  // v0.7.0 (PLAN-v070 mục J): độ sâu theo chế độ nằm ở config — Thần Thoại
  // có trần riêng (modes.than-thoai.botMaxDepth); giới hạn THỜI GIAN
  // (maxThinkMs, đào sâu lặp) vẫn là chuẩn chính trên bàn lớn.
  const depthCap = botMaxDepthFor(state.mode);
  const maxDepth = Math.min(opts.depth ?? level.depth, depthCap ?? Infinity);
  const maxThinkMs = opts.maxThinkMs ?? BOT_MAX_THINK_MS;

  const actions = legalActions(state);
  if (actions.length === 0) {
    return { converts: 0, action: { type: 'pass' }, value: 0, depth: 0, nodes: 0 };
  }

  // Nhánh ngẫu nhiên theo mức: chọn một hành động hợp lệ bất kỳ (không kèm đổi
  // ⚡) — vẫn tránh nước tự đi vào ô cháy như nhánh tìm kiếm (v0.3).
  if (randomness > 0 && rng() < randomness) {
    const pool = burnSafeActions(state, actions);
    const a = pool[Math.floor(rng() * pool.length)]!;
    return { converts: 0, action: a, value: 0, depth: 0, nodes: 0 };
  }

  const ctx: SearchCtx = { deadline: Date.now() + maxThinkMs, nodes: 0 };
  let best: (BotTurnPlan & { values: Map<Action, number> }) | null = null;
  for (const k of convertCandidates(state)) {
    const sk = applyConverts(state, k);
    const res = rootSearch(sk, maxDepth, ctx);
    const cand = {
      converts: k,
      action: res.action,
      value: res.value,
      depth: res.depth,
      nodes: ctx.nodes,
      values: res.values,
    };
    // Phương án đổi ⚡ phải hơn phương án không đổi một biên nhỏ mới đáng chọn
    // (tránh đổi ⚡ vô cớ khi điểm xấp xỉ nhau).
    if (!best || cand.value > best.value + 1) best = cand;
    if (Date.now() > ctx.deadline) break;
  }
  if (!best) return null;

  // Hòa điểm: chọn ngẫu nhiên trong các hành động cùng đạt điểm tốt nhất của kế hoạch.
  const ties = [...best.values.entries()].filter(([, v]) => v === best!.value);
  let action = best.action;
  if (ties.length > 1) {
    action = ties[Math.floor(rng() * ties.length)]![0];
  }
  return {
    converts: best.converts,
    action,
    value: best.value,
    depth: best.depth,
    nodes: best.nodes,
  };
}
