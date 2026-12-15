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
  chaosRandomStep,
  denCell,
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
 * Điểm cộng "triệu hồi ngay" CHỈ ở nút gốc cho nước summon — phí nhịp (tempo)
 * mà lượng giá tĩnh không thấy: thần thú gọi sớm hành động sớm hơn, gọi muộn
 * giữ nguyên tuổi thọ nên tìm kiếm có xu hướng hoãn. v0.10.8 hàm lượng giá mới
 * đã tự thúc gọi đúng lúc (phí triệu hồi ngay nằm trong tiềm năng 🔮), nên
 * điểm cộng này giảm mạnh và chỉ còn theo giá loài: loài rẻ 0đ (không thúc
 * tiêu lẻ), loài đắt tối đa 32đ (Đế Giang). Trước v0.10.8 là 30đ phẳng.
 */
function defaultSummonUrgency(species: string): number {
  const cost = legendDef(species)?.cost ?? 0;
  return Math.max(0, (cost - 14) * 2);
}

/**
 * v0.10.8 — Đế Giang tự phân giải bằng RNG nằm trong state; nếu tìm kiếm áp
 * dụng thẳng hành động 'hon-mang', bot sẽ NHÌN TRỘM kết quả tung xu sắp tới
 * (chỉ triệu hồi/đi nước khi mặt sắp ra có lợi). Thay vào đó bot lấy KỲ VỌNG:
 * trung bình đều trên 12 kết quả (2 mặt × 6 hiệu ứng), mỗi kết quả mô phỏng
 * bằng một rngState đại diện cho đúng cặp (mặt, hiệu ứng) đó. Các hạt giống
 * đại diện được dò một lần lúc nạp module bằng chính chaosRandomStep của
 * engine (mặt = lần rút 1, hiệu ứng = lần rút 2 — khớp apply.ts).
 */
const CHAOS_REPRESENTATIVE_SEEDS: readonly number[] = (() => {
  const found = new Map<string, number>();
  for (let seed = 0; seed < 1_000_000 && found.size < 12; seed++) {
    const first = chaosRandomStep(seed);
    const second = chaosRandomStep(first.state);
    const face = first.value < 0.5 ? 'heads' : 'tails';
    const effect = Math.floor(second.value * 6);
    const key = `${face}:${effect}`;
    if (!found.has(key)) found.set(key, seed);
  }
  return [...found.values()];
})();

const TIMEOUT = Symbol('bot-timeout');

interface SearchCtx {
  deadline: number;
  nodes: number;
  /** Hàm lượng giá dùng cho lần tìm kiếm này (mặc định evaluate của evaluate.ts). */
  evalFn: (state: GameState, side: 'm' | 'o') => number;
  /** Điểm cộng triệu hồi ngay ở nút gốc theo loài. */
  summonUrgency: (species: string) => number;
  /** true = lấy kỳ vọng 12 kết quả Hỗn Mang thay vì nhìn trộm RNG trong state. */
  chaosExpectation: boolean;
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
  /**
   * Ghi đè hàm lượng giá (chỉ phục vụ A/B đối chứng hàm cũ/mới trong
   * selfplay — chơi thật luôn dùng evaluate mặc định).
   */
  evaluateFn?: (state: GameState, side: 'm' | 'o') => number;
  /** Ghi đè điểm cộng triệu hồi ngay (A/B: hàm cũ dùng 30đ phẳng). */
  summonUrgency?: number | ((species: string) => number);
  /** Ghi đè kỳ vọng Hỗn Mang (A/B: bot cũ nhìn trộm RNG nên đặt false). */
  chaosExpectation?: boolean;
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
      // v0.8.0: Ngưu Lộc — tâm rừng che càng nhiều đồng minh càng được duyệt
      // trước (nhiều tâm rừng cùng giá, thứ tự duyệt quyết định phần lớn).
      let bonus = a.revive ? 200 : 0;
      if (a.species === 'nguu-loc' && a.forestCenter) {
        const { c, r } = a.forestCenter;
        for (const p of state.pieces) {
          if (
            p.kind === 'normal' &&
            p.side === state.turn &&
            Math.abs(p.c - c) <= 1 &&
            Math.abs(p.r - r) <= 1
          ) {
            bonus += 40;
          }
        }
      }
      return 500 + def.cost * 100 + bonus;
    }
    case 'skill': {
      // Phun lửa là nước tấn công diện rộng — ưu tiên vừa; còn lại thấp.
      if (a.skill === 'hon-mang') return 400;
      if (a.skill === 'phun-lua') return 300;
      // v0.8.0: dịch chuyển của Chim Lạc Việt — chở quân cấp cao tới gần
      // hang địch được duyệt trước (hàng nghìn tổ hợp, thứ tự rất quan trọng).
      if (a.skill === 'dich-chuyen' && a.passenger && a.target) {
        const passenger = pieceAt(state, a.passenger.c, a.passenger.r);
        const rank = passenger ? (pieceDef(passenger.slug)?.rank ?? 0) : 0;
        const foeDen = denCell(foe, state.mode);
        const dist = Math.abs(a.target.c - foeDen.c) + Math.abs(a.target.r - foeDen.r);
        return 200 + rank * 30 - dist * 5;
      }
      // v0.9.0: hoán đổi của Hồ Ly — bắt cóc quân địch mạnh (kéo về vị trí
      // của Hồ Ly, càng xa càng kịch tính) hoặc cứu đồng minh mạnh; đổi
      // với thần thú địch cũng giá trị theo giá 🔮 của nó.
      if (a.skill === 'hoan-doi' && a.target) {
        const target = pieceAt(state, a.target.c, a.target.r);
        if (!target) return 0;
        const worth =
          target.kind === 'legend'
            ? (legendDef(target.slug)?.cost ?? 0) * 4
            : (pieceDef(target.slug)?.rank ?? 0) * 10;
        const dist =
          Math.abs(a.target.c - a.at.c) + Math.abs(a.target.r - a.at.r);
        return target.side === foe
          ? 220 + worth * 3 + dist * 4
          : 120 + worth * 2;
      }
      // v0.10.9: đào hang của Địa Long — miệng đích toàn bàn: càng gần
      // hang địch, cặp càng dài, càng gần đồng minh mạnh (quân sẽ chui)
      // càng được duyệt trước; đích có quân nhà đứng chặn thì trừ điểm,
      // đích có quân địch yếu đứng chặn thì cộng (chui sang ăn luôn).
      if (a.skill === 'dao-hang' && a.target) {
        const foeDen = denCell(foe, state.mode);
        const distDen =
          Math.abs(a.target.c - foeDen.c) + Math.abs(a.target.r - foeDen.r);
        const span =
          Math.abs(a.target.c - a.at.c) + Math.abs(a.target.r - a.at.r);
        let allyNear = 0;
        for (const p of state.pieces) {
          if (p.kind !== 'normal' || p.side !== state.turn) continue;
          const d = Math.max(
            Math.abs(p.c - a.target.c),
            Math.abs(p.r - a.target.r),
          );
          if (d <= 2) allyNear += (pieceDef(p.slug)?.rank ?? 0) * (3 - d);
        }
        const occupant = pieceAt(state, a.target.c, a.target.r);
        let occBonus = 0;
        if (occupant) {
          if (occupant.side === state.turn) occBonus = -50;
          else if (occupant.kind === 'legend') occBonus = -35;
          else occBonus = 45 - (pieceDef(occupant.slug)?.rank ?? 0) * 6;
        }
        return 170 - distDen * 7 + span * 5 + allyNear * 3 + occBonus;
      }
      return 100;
    }
    case 'burrow': {
      // v0.10.9: chui hang — ăn quân chặn được ưu tiên như nước ăn,
      // chui trống ưu tiên theo độ gần hang địch của miệng đích.
      const target = pieceAt(state, a.to.c, a.to.r);
      if (target) return (pieceDef(target.slug)?.rank ?? 0) * 100 + 950;
      const foeDen = denCell(foe, state.mode);
      const dist = Math.abs(a.to.c - foeDen.c) + Math.abs(a.to.r - foeDen.r);
      return 320 - dist * 12;
    }
    case 'sacrifice':
      return -100; // hiến tế thường bất lợi tức thời — để tìm kiếm tự phán quyết
    default:
      return 0;
  }
}

/** v0.10.0: bot luôn để Đế Giang tự phân giải, không chọn lăn. */
function botActions(state: GameState): Action[] {
  const actions = legalActions(state);
  const flip = actions.filter((a) => a.type === 'skill' && a.skill === 'hon-mang');
  return flip.length > 0 ? flip : actions;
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
    case 'burrow': {
      // v0.10.9: chui sang miệng đích đang cháy cũng bị thiêu.
      const mover = pieceAt(state, a.from.c, a.from.r);
      if (!mover || isAbsolutelyProtected(state, mover)) return false;
      return hitsBurn(a.to.c, a.to.r);
    }
    case 'summon':
      // Thần thú xuất hiện trên ô cháy cũng bị thiêu (nó không tự bảo vệ mình).
      return hitsBurn(a.at.c, a.at.r);
    case 'skill': {
      // v0.9.0: hoán đổi đưa Hồ Ly hoặc quân đồng minh bị đổi chỗ đáp
      // xuống ô cháy là tự sát (Hồ Ly tốn đuôi, đồng minh chết) — tránh.
      // Đổi quân ĐỊCH xuống ô cháy của Hồ Ly thì có lợi, không chặn.
      if (a.skill !== 'hoan-doi' || !a.target) return false;
      const fox = pieceAt(state, a.at.c, a.at.r);
      const target = pieceAt(state, a.target.c, a.target.r);
      if (!fox || !target) return false;
      if (hitsBurn(a.target.c, a.target.r) && !isAbsolutelyProtected(state, fox)) {
        return true; // Hồ Ly đáp xuống lửa
      }
      if (
        target.side === state.turn &&
        hitsBurn(a.at.c, a.at.r) &&
        !isAbsolutelyProtected(state, target)
      ) {
        return true; // đồng minh bị đổi xuống ô cháy của Hồ Ly
      }
      return false;
    }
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

/**
 * v0.8.0: CẮT TỈA hành động "rộng" cho bot — triệu hồi Ngưu Lộc sinh
 * gần 200 tổ hợp ô xuất hiện × tâm rừng toàn bàn (v0.10.5) và dịch chuyển của Chim Lạc Việt
 * sinh hàng trăm–nghìn tổ hợp quân × ô đích; duyệt hết ở mọi nút làm
 * tìm kiếm chậm gấp nhiều lần (đo được: ván Thần Thoại tự đấu ~3 giây/
 * lượt). Chỉ giữ K ứng viên điểm orderScore cao nhất của mỗi loại cho
 * bot xét; engine/UI/người chơi vẫn thấy TOÀN BỘ hành động hợp lệ.
 * v0.9.0: thêm hoán đổi của Hồ Ly (toàn bàn — tới ~30 ứng viên) và đào
 * hang của Địa Long (v0.10.9 miệng đích toàn bàn — tới ~85 ô miệng B,
 * giữ top 16 theo orderScore: gần hang địch/đồng minh mạnh).
 */
function pruneWideActions(state: GameState, actions: Action[]): Action[] {
  const wide: { pred: (a: Action) => boolean; cap: number; count: number }[] = [
    { pred: (a) => a.type === 'summon' && a.species === 'nguu-loc', cap: 8, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'dich-chuyen', cap: 32, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'hoan-doi', cap: 24, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'dao-hang', cap: 16, count: 0 },
  ];
  for (const a of actions) {
    for (const w of wide) if (w.pred(a)) w.count += 1;
  }
  if (wide.every((w) => w.count <= w.cap)) return actions;
  const scored = actions
    .filter((a) => wide.some((w) => w.count > w.cap && w.pred(a)))
    .map((a) => ({ a, s: orderScore(state, a) }));
  const keepSets = wide.map((w) =>
    w.count <= w.cap
      ? null
      : new Set(
          scored
            .filter((x) => w.pred(x.a))
            .sort((x, y) => y.s - x.s)
            .slice(0, w.cap)
            .map((x) => x.a),
        ),
  );
  return actions.filter((a) => {
    for (let i = 0; i < wide.length; i++) {
      if (wide[i]!.pred(a)) {
        const keep = keepSets[i];
        return keep === null || keep.has(a);
      }
    }
    return true;
  });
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
  if (depth <= 0) return ctx.evalFn(state, state.turn);
  ctx.nodes += 1;
  if ((ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) throw TIMEOUT;
  const actions = pruneWideActions(state, botActions(state));
  if (actions.length === 0) {
    // v0.3: bí nước KHÔNG còn là thua — phe đó BỎ QUA LƯỢT (pass), ván chạy
    // tiếp (hòa nếu pass liên tiếp đạt giới hạn — engine tự chốt winner).
    return -negamax(applyAction(state, { type: 'pass' }), depth - 1, -beta, -alpha, ctx);
  }
  let best = -Infinity;
  let checked = 0;
  for (const a of orderActions(state, actions)) {
    // Kiểm tra deadline ngay trong vòng hành động: một nút có thể có hàng
    // trăm hành động (triệu hồi/biến hình), chờ tới nút kế tiếp mới kiểm tra
    // sẽ vượt ngân sách nghĩ rất xa ở thế đông quân.
    if ((checked++ & 15) === 0 && Date.now() > ctx.deadline) throw TIMEOUT;
    const v = actionValue(state, a, depth, alpha, beta, ctx);
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/**
 * Giá trị một hành động từ góc nhìn phe đang đi. Riêng phân giải Hỗn Mang
 * của Đế Giang: lấy trung bình 12 kết quả mặt×hiệu ứng (cửa sổ đầy cho từng
 * kết quả để trung bình không méo bởi cắt tỉa alpha-beta) — bot không nhìn
 * trộm RNG. Các hành động khác đi đường negamax thường.
 */
function actionValue(
  state: GameState,
  a: Action,
  depth: number,
  alpha: number,
  beta: number,
  ctx: SearchCtx,
): number {
  if (ctx.chaosExpectation && a.type === 'skill' && a.skill === 'hon-mang') {
    let sum = 0;
    for (const seed of CHAOS_REPRESENTATIVE_SEEDS) {
      if (Date.now() > ctx.deadline) throw TIMEOUT;
      const child = applyAction({ ...state, rngState: seed }, a);
      sum += -negamax(child, depth - 1, -Infinity, Infinity, ctx);
    }
    return sum / CHAOS_REPRESENTATIVE_SEEDS.length;
  }
  return -negamax(applyAction(state, a), depth - 1, -beta, -alpha, ctx);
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
    if (bestAction !== null && Date.now() > ctx.deadline) throw TIMEOUT;
    let v = actionValue(state, a, depth, alpha, Infinity, ctx);
    if (a.type === 'summon') v += ctx.summonUrgency(a.species);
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
function shallowRoot(state: GameState, actions: Action[], ctx: SearchCtx): RootResult {
  const values = new Map<Action, number>();
  let bestAction: Action | null = null;
  let bestValue = -Infinity;
  for (const a of orderActions(state, actions)) {
    let v: number;
    if (ctx.chaosExpectation && a.type === 'skill' && a.skill === 'hon-mang') {
      let sum = 0;
      for (const seed of CHAOS_REPRESENTATIVE_SEEDS) {
        sum += -ctx.evalFn(applyAction({ ...state, rngState: seed }, a), state.turn);
      }
      v = sum / CHAOS_REPRESENTATIVE_SEEDS.length;
    } else {
      v = -ctx.evalFn(applyAction(state, a), state.turn);
    }
    if (a.type === 'summon') v += ctx.summonUrgency(a.species);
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
  // Nút gốc là nước THẬT của bot: loại nước tự đi vào ô cháy (v0.3) +
  // cắt tỉa hành động rộng của đợt thần thú 2 (v0.8.0).
  const actions = pruneWideActions(state, burnSafeActions(state, botActions(state)));
  let completed: RootResult | null = null;
  for (let d = 1; d <= maxDepth; d++) {
    try {
      completed = rootOnce(state, actions, d, ctx);
    } catch (e) {
      if (e !== TIMEOUT) throw e;
      break; // hết giờ — dùng kết quả độ sâu trước
    }
  }
  return completed ?? shallowRoot(state, actions, ctx);
}

/** Các mức đổi ⚡ ứng viên ở nút gốc: 0 + mỗi k mà sau k lần đổi có THÊM loài gọi được. */
function convertCandidates(state: GameState, deadline: number): number[] {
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
    if (Date.now() > deadline) break;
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

  const actions = botActions(state);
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

  const urgencyOpt = opts.summonUrgency;
  const ctx: SearchCtx = {
    deadline: Date.now() + maxThinkMs,
    nodes: 0,
    evalFn: opts.evaluateFn ?? evaluate,
    summonUrgency:
      typeof urgencyOpt === 'function'
        ? urgencyOpt
        : typeof urgencyOpt === 'number'
          ? () => urgencyOpt
          : defaultSummonUrgency,
    chaosExpectation: opts.chaosExpectation ?? true,
  };
  let best: (BotTurnPlan & { values: Map<Action, number> }) | null = null;
  for (const k of convertCandidates(state, ctx.deadline)) {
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
