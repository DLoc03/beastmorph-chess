// Tìm kiếm nước đi cho bot (GDD §9): negamax + cắt tỉa alpha-beta, sắp xếp nước,
// đào sâu lặp (iterative deepening) dưới NGÂN SÁCH THỜI GIAN theo mức máy, cộng
// thêm lớp xét ĐỔI NĂNG LƯỢNG (2⚡ → 1🔮) ở nút gốc và độ NGẪU NHIÊN theo mức máy.
// Thuần TypeScript, không DOM — chạy được cả trong Web Worker, test và selfplay.
//
// v0.11.0 — nâng trần sức mạnh (Nguyen vẫn thắng Khó dễ dàng ở độ sâu 3):
// - BẢNG TRANSPOSITION: thế cờ lặp lại qua các thứ tự nước khác nhau không
//   phải tìm lại; nước tốt nhất ghi trong bảng được duyệt đầu tiên.
// - SẮP XẾP NƯỚC killer/history: nước yên tĩnh từng gây cắt tỉa được ưu tiên.
// - PVS (principal variation search): nước sau nước đầu chỉ xét cửa sổ hẹp.
// - QUIESCENCE (mức Khó/Cao thủ): ở lá tìm kiếm, xét tiếp chuỗi ăn quân /
//   phun lửa / vào hang để hết mù chân trời (horizon effect).
// - CẮT TỈA hành động rộng mở rộng: biến hình yên tĩnh (hàng trăm tổ hợp
//   quân × hình × ô đích là nguồn nổ nhánh chính ở thế giàu ⚡) và triệu hồi
//   Phượng kèm hồi sinh chỉ giữ top ứng viên cho bot xét.
// - SAI LẦM CÓ KIỂM SOÁT (mức Dễ): chọn ngẫu nhiên trong nhóm nước kém nước
//   tốt nhất không quá blunderWindow điểm, thay vì 35% đi ngẫu nhiên thuần.
// - DEADLINE chặt mọi vòng lặp + biên an toàn: không vòng nào được chạy quá
//   ngân sách nghĩ của mức (bài học ngoại lệ nghĩ 118 giây ở v0.10.8).
//
// Cách bot dùng 'convert' (thao tác miễn phí, không nằm trong legalActions):
// 'convert' chỉ đổi ⚡→🔮 nên chỉ có ích khi nó MỞ KHÓA thêm loài triệu hồi.
// Ở nút gốc, bot xét các mức đổi k ∈ {0} ∪ {k : sau k lần đổi có thêm loài gọi được}
// và chấm điểm từng phương án bằng cùng một tìm kiếm — UI nhận về cả lượt gồm
// `converts` lần đổi + 1 hành động chính. Ở các nút sâu hơn bot không đổi ⚡
// (đối thủ cũng được mô hình như vậy) — đơn giản và đủ cho v0.1.
//
// Độ ngẫu nhiên theo mức (bot.levels.randomness): với xác suất đó, bot chọn NGẪU
// NHIÊN một hành động hợp lệ bất kỳ (không kèm đổi ⚡) thay vì nước tốt nhất.
// Ngoài nhánh ngẫu nhiên, khi nhiều nước cùng đạt điểm tốt nhất thì bot chọn
// ngẫu nhiên trong nhóm đó (dùng RNG được tiêm).

import {
  applyAction,
  botMaxDepthFor,
  burrowTeleportAction,
  chaosRandomStep,
  deGiangGatePiece,
  denCellOf,
  denOwnerOf,
  floodSegmentCells,
  isAbsolutelyProtected,
  isFullMode,
  isImmobilized,
  legendDef,
  legendMoveActions,
  legalActions,
  movesForPiece,
  otherSide,
  pieceDef,
  posKey,
  skillActionsFor,
  transformTier,
  CONVERT_ENERGY_COST,
  SPIRIT_MAX,
  type Action,
  type GameState,
  type PieceState,
} from '../engine';
import { BOT_MAX_THINK_MS, botLevel, type BotLevelKey } from './config';
import { evaluate } from './evaluate';

/** Điểm thắng/thua chung cuộc (cực trị thực tế) — bot không bao giờ bỏ nước thắng ngay. */
export const WIN_SCORE = 1_000_000;

/**
 * Điểm cộng "triệu hồi ngay" CHỈ ở nút gốc cho nước summon — phí nhịp (tempo)
 * mà lượng giá tĩnh không thấy: thần thoại gọi sớm hành động sớm hơn, gọi muộn
 * giữ nguyên tuổi thọ nên tìm kiếm có xu hướng hoãn. v0.10.8 hàm lượng giá mới
 * đã tự thúc gọi đúng lúc (phí triệu hồi ngay nằm trong tiềm năng 🔮), nên
 * điểm cộng này giảm mạnh và chỉ còn theo giá loài: loài rẻ 0đ (không thúc
 * tiêu lẻ), loài đắt tối đa 32đ (Đế Giang). Trước v0.10.8 là 30đ phẳng.
 */
function defaultSummonUrgency(species: string): number {
  const cost = legendDef(species)?.cost ?? 0;
  return Math.max(0, (cost - 14) * 2);
}

/** v0.13.0: đang gần đủ 🔮 cho cổ thần chưa gọi thì phạt gọi loài rẻ tiêu lẻ. */
function savingAwareUrgency(state: GameState): (species: string) => number {
  const side = state.turn;
  const spirit = state.spirit[side];
  const ancientCosts = ['rong', 'de-giang']
    .filter((slug) => !state.summonedSpecies[side].includes(slug))
    .map((slug) => legendDef(slug)?.cost ?? 99);
  const target = Math.min(...ancientCosts, 99);
  return (species: string): number => {
    const cost = legendDef(species)?.cost ?? 0;
    let v = defaultSummonUrgency(species);
    if (cost < target && spirit >= target - 8 && spirit < target) v -= 90;
    if (cost >= target) v += 40;
    return v;
  };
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

/** Một mục trong bảng transposition: điểm + loại biên + nước tốt nhất đã biết. */
interface TTEntry {
  depth: number;
  value: number;
  flag: 'exact' | 'lower' | 'upper';
  bestKey: string | null;
}

interface SearchCtx {
  deadline: number;
  nodes: number;
  /** Hàm lượng giá dùng cho lần tìm kiếm này (mặc định evaluate của evaluate.ts). */
  evalFn: (state: GameState, side: 'm' | 'o') => number;
  /** Điểm cộng triệu hồi ngay ở nút gốc theo loài. */
  summonUrgency: (species: string) => number;
  /** true = lấy kỳ vọng 12 kết quả Hỗn Mang thay vì nhìn trộm RNG trong state. */
  chaosExpectation: boolean;
  /** Độ sâu quiescence ở lá (0 = tắt, chấm tĩnh ngay). */
  qDepth: number;
  /** Bảng transposition dùng chung cho cả lượt nghĩ (mọi vòng đào sâu + đổi ⚡). */
  tt: Map<string, TTEntry>;
  /** Nước killer theo khoảng cách từ gốc (tối đa 2 nước yên tĩnh gây cắt tỉa). */
  killers: Map<number, string[]>;
  /** Điểm history: nước yên tĩnh gây cắt tỉa càng sâu càng được ưu tiên về sau. */
  history: Map<string, number>;
}

export interface BotTurnOptions {
  /** RNG được tiêm (mặc định Math.random) — test/selfplay truyền RNG có seed để tái lập. */
  rng?: () => number;
  /** Ghi đè giới hạn thời gian suy nghĩ (mặc định theo mức máy trong rules.json). */
  maxThinkMs?: number;
  /** Ghi đè độ sâu (mặc định theo mức máy). */
  depth?: number;
  /** Ghi đè độ ngẫu nhiên (mặc định theo mức máy). */
  randomness?: number;
  /** Ghi đè cửa sổ sai lầm có kiểm soát (mặc định theo mức máy). */
  blunderWindow?: number;
  /** Ghi đè độ sâu quiescence (mặc định theo mức máy). */
  quiescence?: number;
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

/** Khóa gọn của một hành động — dùng cho bảng transposition/killer/history. */
function actionKey(a: Action): string {
  switch (a.type) {
    case 'move':
      return `m${a.from.c},${a.from.r}>${a.to.c},${a.to.r}${a.endAt ? `e${a.endAt.c},${a.endAt.r}` : ''}${a.path ? `p${a.path.map((p) => `${p.c},${p.r}`).join(';')}` : ''}`;
    case 'transform':
      return `t${a.form}:${a.from.c},${a.from.r}>${a.to.c},${a.to.r}`;
    case 'summon':
      return `s${a.species}@${a.at.c},${a.at.r}${a.revive ? `+${a.revive.species}@${a.revive.at.c},${a.revive.at.r}` : ''}${a.forestCenter ? `f${a.forestCenter.c},${a.forestCenter.r}` : ''}${a.wish ? `w${a.wish}${a.wishSpecies ?? ''}${a.wishTarget ? `${a.wishTarget.c},${a.wishTarget.r}` : ''}${a.wishPassenger ? `p${a.wishPassenger.c},${a.wishPassenger.r}` : ''}` : ''}${a.denTarget ? `d${a.denTarget.c},${a.denTarget.r}` : ''}`;
    case 'riddle':
      return `r${a.answer ?? ''}${a.sacrificeAt ? `x${a.sacrificeAt.c},${a.sacrificeAt.r}` : ''}`;
    case 'skill':
      return `k${a.skill}@${a.at.c},${a.at.r}${a.target ? `>${a.target.c},${a.target.r}` : ''}${a.branch ?? ''}${a.mode ?? ''}${a.dir ?? ''}${a.passenger ? `p${a.passenger.c},${a.passenger.r}` : ''}${a.entry ? `e${a.entry.c},${a.entry.r}` : ''}`;
    case 'burrow':
      return `b${a.from.c},${a.from.r}>${a.to.c},${a.to.r}`;
    case 'sacrifice':
      return `x${a.at.c},${a.at.r}`;
    default:
      return a.type;
  }
}

/**
 * Khóa thế cờ cho bảng transposition (hash 64-bit dạng hai làn 32-bit).
 * Chỉ gồm các trường ảnh hưởng tới nước hợp lệ + lượng giá + kết quả tương
 * lai; bỏ qua nhật ký sự kiện và rngState (Hỗn Mang được chấm kỳ vọng nên
 * RNG sắp tới không được phép lộ vào khóa). Quân được băm XOR không phụ
 * thuộc thứ tự mảng, id quân chuẩn hóa thành vị trí — hai đường nước khác
 * nhau dẫn tới cùng một thế cho cùng một khóa.
 */
function stateKey(state: GameState): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const mix = (n: number): void => {
    h1 = Math.imul(h1 ^ (n | 0), 0x01000193);
    h2 = Math.imul(h2 ^ ((n | 0) + 0x9e3779b9), 0x85ebca6b);
    h2 ^= h2 >>> 13;
  };
  const mixStr = (s: string): void => {
    for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i));
    mix(0x2f);
  };
  const posOf = new Map<string, number>();
  for (const p of state.pieces) posOf.set(p.id, p.c * 32 + p.r);
  // Quân: XOR từng quân (không phụ thuộc thứ tự) + số quân.
  let px1 = 0;
  let px2 = 0;
  for (const p of state.pieces) {
    let a = 0x811c9dc5;
    let b = 0x01000193;
    const m = (n: number): void => {
      a = Math.imul(a ^ (n | 0), 0x01000193);
      b = Math.imul(b ^ ((n | 0) + 0x9e3779b9), 0x85ebca6b);
      b ^= b >>> 13;
    };
    for (let i = 0; i < p.slug.length; i++) m(p.slug.charCodeAt(i));
    m(p.side === 'm' ? 1 : 2);
    m(p.kind === 'legend' ? 3 : 4);
    m(p.c * 32 + p.r);
    m(p.lifetimeLeft ?? -1);
    m(p.tailsLeft ?? -1); m(p.freezeRadius ?? -1);
    if (p.skillsUsed) {
      for (const [k, n] of Object.entries(p.skillsUsed)) {
        if (n <= 0) continue;
        for (let i = 0; i < k.length; i++) m(k.charCodeAt(i));
        m(n);
      }
    }
    if (p.guardedById) m(1000 + (posOf.get(p.guardedById) ?? -1));
    if (p.summonedPly === state.ply) m(777);
    px1 ^= a;
    px2 ^= b;
  }
  mix(px1);
  mix(px2);
  mix(state.pieces.length);
  mixStr(state.mode);
  mix(state.turn === 'm' ? 1 : 2);
  mix(state.ply);
  mix(state.turnsPlayed.m * 512 + state.turnsPlayed.o);
  mix(state.energy.m * 64 + state.energy.o);
  mix(state.spirit.m * 64 + state.spirit.o);
  mix((state.frozen.L ? 1 : 0) + (state.frozen.R ? 2 : 0) + (state.escalated ? 4 : 0));
  mix(state.consecutivePasses);
  const mixSortedStrs = (xs: readonly string[]): void => {
    let x1 = 0;
    let x2 = 0;
    for (const s of xs) {
      let a = 0x811c9dc5;
      for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 0x01000193);
      x1 ^= a;
      x2 ^= Math.imul(a, 0x85ebca6b);
    }
    mix(x1);
    mix(x2);
    mix(xs.length);
  };
  mixSortedStrs(state.summonedSpecies.m);
  mixSortedStrs(state.summonedSpecies.o);
  mixSortedStrs(state.lostPieces.m);
  mixSortedStrs(state.lostPieces.o);
  const mixIdPositions = (ids: readonly string[]): void => {
    let x = 0;
    for (const id of ids) x ^= Math.imul((posOf.get(id) ?? -1) + 31, 0x01000193);
    mix(x);
    mix(ids.length);
  };
  mixIdPositions(state.exhausted);
  mixIdPositions(state.rooted);
  for (const b of state.burning) mix(b.c * 4096 + b.r * 128 + (b.owner === 'm' ? 64 : 0) + b.turnsLeft);
  mix(state.burning.length);
  for (const f of state.floods) {
    mix(posOf.get(f.legendId) ?? -1);
    mixSortedStrs(f.cells);
  }
  for (const f of state.legendForests ?? []) {
    mix(f.side === 'm' ? 11 : 12);
    mixSortedStrs(f.cells);
  }
  for (const b of state.burrows ?? []) {
    mix((b.side === 'm' ? 21 : 22) * 100000 + (b.a.c * 32 + b.a.r) * 512 + (b.b.c * 32 + b.b.r));
  }
  for (const l of state.fateLinks ?? []) {
    mix((posOf.get(l.allyId) ?? -1) * 512 + (posOf.get(l.enemyId) ?? -1));
  }
  for (const pl of state.plagues ?? []) {
    mix((posOf.get(pl.hostId) ?? -1) * 1000 + pl.radius * 10 + pl.turnsLeft);
  }
  for (const dsp of state.dispels ?? []) {
    mix((posOf.get(dsp.legendId) ?? -1) * 4 + (dsp.kind === 'fog' ? 1 : 2));
  }
  if (state.pendingRiddle) {
    mix(state.pendingRiddle.phase === 'answer' ? 9101 : 9102);
    mixStr(state.pendingRiddle.riddleId);
  }
  mix((state.usedRiddleIds ?? []).length);
  for (const w of state.burrowWaiting ?? []) {
    mix(
      (posOf.get(w.pieceId) ?? -1) * 100000 +
        (w.entry.c * 32 + w.entry.r) * 512 +
        (w.exit.c * 32 + w.exit.r) +
        (w.transformed ? 7 : 0),
    );
  }
  return `${(h1 >>> 0).toString(36)}.${(h2 >>> 0).toString(36)}`;
}

/** Bản đồ ô → quân cho một nút (orderScore tra cứu O(1) thay vì quét tuyến tính). */
function pieceMap(state: GameState): Map<string, PieceState> {
  const map = new Map<string, PieceState>();
  for (const p of state.pieces) map.set(posKey(p.c, p.r), p);
  return map;
}

/** Điểm sắp xếp nước (chỉ để ƯU TIÊN duyệt trước — không phải điểm lượng giá thật). */
function orderScore(state: GameState, a: Action, at: Map<string, PieceState>): number {
  const foe = otherSide(state.turn);
  switch (a.type) {
    case 'move': {
      const mover = at.get(posKey(a.from.c, a.from.r));
      const target = at.get(posKey(a.to.c, a.to.r));
      if (mover?.kind === 'normal' && denOwnerOf(state, a.to.c, a.to.r) === foe) {
        return 100_000; // vào hang địch = thắng ngay
      }
      if (target) {
        if (target.kind === 'legend') {
          // v0.2: thần thoại ăn thần thoại là nước ăn thường — giá trị theo giá 🔮 của nạn nhân.
          // (Ăn chuỗi của T-Rex: `to` là ô đáp cuối, nạn nhân ở đó vẫn là quân giá trị nhất thấy được.)
          return (legendDef(target.slug)?.cost ?? 0) * 100 + 1_000;
        }
        return (pieceDef(target.slug)?.rank ?? 0) * 100 + 1_000; // ăn quân thường
      }
      return 0;
    }
    case 'transform': {
      const target = at.get(posKey(a.to.c, a.to.r));
      if (target) return (pieceDef(target.slug)?.rank ?? 0) * 100 + 900;
      // Biến hình yên tĩnh: hình càng đắt, tiến càng gần hang địch càng đáng xét.
      const foeDen = denCellOf(state, foe);
      const advance =
        Math.abs(a.from.c - foeDen.c) + Math.abs(a.from.r - foeDen.r) -
        (Math.abs(a.to.c - foeDen.c) + Math.abs(a.to.r - foeDen.r));
      const mover = at.get(posKey(a.from.c, a.from.r));
      const rank = mover ? (pieceDef(mover.slug)?.rank ?? 0) : 0;
      return 10 + (transformTier(a.form)?.cost ?? 0) * 6 + advance * 10 + rank * 2;
    }
    case 'summon': {
      const def = legendDef(a.species);
      if (!def) return 0;
      // v0.2: ưu tiên theo giá 🔮 (loài đắt = mạnh hơn); hồi sinh kèm theo cộng nhẹ.
      // v0.8.0: Ngưu Lộc — tâm rừng che càng nhiều đồng minh càng được duyệt
      // trước (nhiều tâm rừng cùng giá, thứ tự duyệt quyết định phần lớn).
      let bonus = a.revive ? 200 + (pieceDef(a.revive.species)?.rank ?? 0) * 30 : 0;
      // v0.12.0: điều ước Djinn — hồi sinh quân cấp cao / tráo quân địch
      // mạnh ra xa hang nhà được duyệt trước.
      if (a.wish === 'hoi-sinh' && a.wishSpecies) {
        bonus += 250 + (pieceDef(a.wishSpecies)?.rank ?? 0) * 45;
      } else if (a.wish === 'trao-vi-tri' && a.wishTarget && a.wishPassenger) {
        const ownDen = denCellOf(state, state.turn);
        const pa = at.get(posKey(a.wishTarget.c, a.wishTarget.r));
        const pb = at.get(posKey(a.wishPassenger.c, a.wishPassenger.r));
        const worth = (p: PieceState | undefined): number =>
          !p ? 0 : p.kind === 'legend' ? (legendDef(p.slug)?.cost ?? 0) * 6 : (pieceDef(p.slug)?.rank ?? 0) * 22;
        const nearOwn = (p: PieceState | undefined): number =>
          p && p.side !== state.turn
            ? Math.max(0, 8 - (Math.abs(p.c - ownDen.c) + Math.abs(p.r - ownDen.r))) * 14
            : 0;
        bonus += 120 + worth(pa) + worth(pb) + nearOwn(pa) + nearOwn(pb);
      } else if (a.wish === 'tai-nguyen') {
        bonus += 150;
      }
      if (a.species === 'nguu-loc') {
        // v0.13.0 rừng toàn bàn: càng nhiều quân nhà + địch kiệt sức càng đáng.
        for (const p of state.pieces) {
          if (p.kind === 'normal' && p.side === state.turn) bonus += 18;
        }
        bonus += state.exhausted.length * 25;
      }
      if (a.species === 'tho-dia' && a.denTarget) {
        // Cứu thế: hang mới càng xa quân địch gần nhất + gần quân nhà càng tốt.
        let nearestFoe = 99;
        let allyNear = 0;
        for (const p of state.pieces) {
          const d = Math.abs(p.c - a.denTarget.c) + Math.abs(p.r - a.denTarget.r);
          if (p.kind === 'normal' && p.side !== state.turn) nearestFoe = Math.min(nearestFoe, d);
          if (p.kind === 'normal' && p.side === state.turn && d <= 3) allyNear += 1;
        }
        bonus += Math.min(nearestFoe, 12) * 30 + allyNear * 15;
      }
      return 500 + def.cost * 100 + bonus;
    }
    case 'skill': {
      // Phun lửa là nước tấn công diện rộng — ưu tiên vừa; còn lại thấp.
      if (a.skill === 'hon-mang') return 400;
      if (a.skill === 'phun-lua') return 300;
      // v0.11.2: dâng nước bành trướng — ô có quân địch (chết đuối) và
      // ô lấn về phía hang/sân địch được duyệt trước; ô có quân nhà
      // đứng là tự hại, trừ nặng.
      if (a.skill === 'dang-nuoc' && a.target) {
        // v0.11.3 đoạn bờ 3 ô: chấm tổng cả đoạn — ô ngập quân địch
        // cộng theo giá trị, ô ngập quân nhà trừ nặng, đoạn lấn gần
        // hang địch được duyệt trước.
        const foeDen = denCellOf(state, foe);
        const mover = at.get(posKey(a.at.c, a.at.r));
        const cells = mover
          ? floodSegmentCells(state, mover, a.target, a.dir ?? 'ngang')
          : [a.target];
        let score = 180 + cells.length * 25;
        for (const cell of cells) {
          const dist =
            Math.abs(cell.c - foeDen.c) + Math.abs(cell.r - foeDen.r);
          score -= dist * 4;
          const occupant = at.get(posKey(cell.c, cell.r));
          if (occupant) {
            if (occupant.side === state.turn) score -= 400;
            else if (occupant.kind === 'legend')
              score += 300 + (legendDef(occupant.slug)?.cost ?? 0) * 20;
            else score += 250 + (pieceDef(occupant.slug)?.rank ?? 0) * 60;
          }
        }
        return score;
      }
      // v0.11.3 kéo mồi: diệt quân địch thường kề vùng nước — ưu tiên
      // mồi cấp cao.
      if (a.skill === 'keo-moi' && a.target) {
        const prey = at.get(posKey(a.target.c, a.target.r));
        return 320 + (prey ? (pieceDef(prey.slug)?.rank ?? 0) * 70 : 0);
      }
      // v0.8.0: dịch chuyển của Chim Lạc Việt — chở quân cấp cao tới gần
      // hang địch được duyệt trước (hàng nghìn tổ hợp, thứ tự rất quan trọng).
      if (a.skill === 'dich-chuyen' && a.passenger && a.target) {
        const passenger = at.get(posKey(a.passenger.c, a.passenger.r));
        const rank = passenger ? (pieceDef(passenger.slug)?.rank ?? 0) : 0;
        const foeDen = denCellOf(state, foe);
        const dist = Math.abs(a.target.c - foeDen.c) + Math.abs(a.target.r - foeDen.r);
        return 200 + rank * 30 - dist * 5;
      }
      // v0.11.0: hoán đổi của Hồ Ly CHỈ với đồng minh — cứu/di dời quân
      // nhà mạnh; đổi với thần thoại đồng minh giá trị theo giá 🔮 của nó.
      if (a.skill === 'hoan-doi' && a.target) {
        const target = at.get(posKey(a.target.c, a.target.r));
        if (!target) return 0;
        const worth =
          target.kind === 'legend'
            ? (legendDef(target.slug)?.cost ?? 0) * 4
            : (pieceDef(target.slug)?.rank ?? 0) * 10;
        return 120 + worth * 2;
      }
      // v0.11.0: đào hang của Địa Long — chọn cả hai miệng: miệng đích
      // càng gần hang địch, cặp càng dài, miệng VÀO càng gần đồng minh
      // mạnh (quân sẽ vào chờ) càng được duyệt trước; đích có quân nhà
      // đứng chặn thì trừ điểm, đích có quân địch yếu đứng chặn thì cộng
      // (chui sang ăn luôn).
      if (a.skill === 'dao-hang' && a.target && a.entry) {
        const foeDen = denCellOf(state, foe);
        const distDen =
          Math.abs(a.target.c - foeDen.c) + Math.abs(a.target.r - foeDen.r);
        const span =
          Math.abs(a.target.c - a.entry.c) + Math.abs(a.target.r - a.entry.r);
        let allyNear = 0;
        for (const p of state.pieces) {
          if (p.kind !== 'normal' || p.side !== state.turn) continue;
          const d = Math.max(
            Math.abs(p.c - a.entry.c),
            Math.abs(p.r - a.entry.r),
          );
          if (d <= 2) allyNear += (pieceDef(p.slug)?.rank ?? 0) * (3 - d);
        }
        const occupant = at.get(posKey(a.target.c, a.target.r));
        let occBonus = 0;
        if (occupant) {
          if (occupant.side === state.turn) occBonus = -50;
          else if (occupant.kind === 'legend') occBonus = -35;
          else occBonus = 45 - (pieceDef(occupant.slug)?.rank ?? 0) * 6;
        }
        return 170 - distDen * 7 + span * 5 + allyNear * 3 + occBonus;
      }
      // v0.12.0: ra câu đố / buộc chỉ yếu–mạnh / gieo bệnh vào cụm địch /
      // lao xuống sông kéo quân địch cấp cao chết cùng.
      if (a.skill === 'ra-cau-do') return 350;
      if (a.skill === 'buoc-chi-do' && a.target && a.passenger) {
        const ally = at.get(posKey(a.target.c, a.target.r));
        const enemy = at.get(posKey(a.passenger.c, a.passenger.r));
        const allyRank = ally ? (pieceDef(ally.slug)?.rank ?? 0) : 0;
        const enemyRank = enemy ? (pieceDef(enemy.slug)?.rank ?? 0) : 0;
        return 200 + (enemyRank - allyRank) * 60 + enemyRank * 20;
      }
      if (a.skill === 'gieo-benh' && a.target) {
        const host = at.get(posKey(a.target.c, a.target.r));
        let cluster = 0;
        if (host) {
          for (const p of state.pieces) {
            if (p.id === host.id) continue;
            const d = Math.max(Math.abs(p.c - host.c), Math.abs(p.r - host.r));
            // v0.12.3: vùng trần bán kính 1, độc chỉ quân thường.
            if (d > 1 || p.kind !== 'normal') continue;
            const worth = (pieceDef(p.slug)?.rank ?? 0) * 18;
            cluster += (p.side !== state.turn ? worth : -worth) * (2 - d);
          }
        }
        const hostWorth = host
          ? (pieceDef(host.slug)?.rank ?? 0) * 30
          : 0;
        return 220 + hostWorth + cluster;
      }
      if (a.skill === 'lao-xuong-song' || a.skill === 'lao-vao-than-thu') {
        const link = (state.fateLinks ?? []).find((l) => {
          const ally = at.get(posKey(a.at.c, a.at.r));
          return ally !== undefined && l.allyId === ally.id;
        });
        const enemy = link
          ? state.pieces.find((p) => p.id === link.enemyId)
          : undefined;
        return 300 + (enemy ? (pieceDef(enemy.slug)?.rank ?? 0) * 60 : 0);
      }
      return 100;
    }
    case 'burrow': {
      // v0.10.9: chui hang — ăn quân chặn được ưu tiên như nước ăn,
      // chui trống ưu tiên theo độ gần hang địch của miệng đích.
      const target = at.get(posKey(a.to.c, a.to.r));
      if (target) return (pieceDef(target.slug)?.rank ?? 0) * 100 + 950;
      const foeDen = denCellOf(state, foe);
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

/**
 * Sắp xếp nước cho một nút: nước trong bảng transposition duyệt đầu, rồi tới
 * nước ăn/vào hang (orderScore cao), killer, history, còn lại theo orderScore.
 */
function orderActions(
  state: GameState,
  actions: Action[],
  ctx: SearchCtx,
  plyFromRoot: number,
  ttBestKey: string | null,
  at: Map<string, PieceState> = pieceMap(state),
  baseScores?: Map<Action, number>,
): Action[] {
  const killers = ctx.killers.get(plyFromRoot) ?? [];
  return actions
    .map((a) => {
      const key = actionKey(a);
      let s = baseScores?.get(a) ?? orderScore(state, a, at);
      if (key === ttBestKey) s += 50_000;
      else if (s < 900) {
        // Killer/history chỉ nâng nước YÊN TĨNH — nước ăn đã có thứ tự riêng.
        if (killers.includes(key)) s += 800;
        s += Math.min(ctx.history.get(key) ?? 0, 700);
      }
      return { a, s };
    })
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
  const at = pieceMap(state);
  switch (a.type) {
    case 'move': {
      const mover = at.get(posKey(a.from.c, a.from.r));
      if (!mover || isAbsolutelyProtected(state, mover)) return false;
      // v0.11.3: Rồng miễn nhiễm ô cháy — vào ô cháy là nước hợp lệ.
      if (mover.kind === 'legend' && mover.slug === 'rong') return false;
      // v0.6: Thương Long đớp bờ đứng lại ở `endAt` (ô nước) — ô `to` trên bờ
      // nó KHÔNG bước vào, không xét cháy ở đó.
      const cells = a.path && a.path.length > 0 ? a.path : [a.endAt ?? a.to];
      return cells.some((p) => hitsBurn(p.c, p.r));
    }
    case 'transform': {
      const mover = at.get(posKey(a.from.c, a.from.r));
      if (!mover || isAbsolutelyProtected(state, mover)) return false;
      return hitsBurn(a.to.c, a.to.r);
    }
    case 'burrow': {
      // v0.10.9: chui sang miệng đích đang cháy cũng bị thiêu.
      const mover = at.get(posKey(a.from.c, a.from.r));
      if (!mover || isAbsolutelyProtected(state, mover)) return false;
      return hitsBurn(a.to.c, a.to.r);
    }
    case 'summon':
      // Thần thoại xuất hiện trên ô cháy cũng bị thiêu — trừ Rồng (v0.11.3
      // miễn nhiễm lửa cháy nền) và Kỳ Lân/Djinn tức thời (v0.12.0: hiệu
      // ứng giải/ước vẫn phát huy rồi tan biến).
      return (
        a.species !== 'rong' &&
        a.species !== 'ky-lan' &&
        a.species !== 'djinn' &&
        hitsBurn(a.at.c, a.at.r)
      );
    case 'skill': {
      // v0.9.0: hoán đổi đưa Hồ Ly hoặc quân đồng minh bị đổi chỗ đáp
      // xuống ô cháy là tự sát (Hồ Ly tốn đuôi, đồng minh chết) — tránh.
      // v0.11.0 hoán đổi chỉ với đồng minh nên cả hai đầu đều phải an toàn.
      if (a.skill !== 'hoan-doi' || !a.target) return false;
      const fox = at.get(posKey(a.at.c, a.at.r));
      const target = at.get(posKey(a.target.c, a.target.r));
      if (!fox || !target) return false;
      if (hitsBurn(a.target.c, a.target.r) && !isAbsolutelyProtected(state, fox)) {
        return true; // Hồ Ly đáp xuống lửa
      }
      if (
        target.side === state.turn &&
        hitsBurn(a.at.c, a.at.r) &&
        !isAbsolutelyProtected(state, target) &&
        !(target.kind === 'legend' && target.slug === 'rong')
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
 * CẮT TỈA hành động "rộng" cho bot — các họ hành động sinh tổ hợp lớn:
 * triệu hồi Ngưu Lộc (ô xuất hiện × tâm rừng toàn bàn), dịch chuyển Chim
 * Lạc Việt, hoán đổi Hồ Ly, đào hang Địa Long, và từ v0.11.0 thêm BIẾN
 * HÌNH YÊN TĨNH (quân × hình × ô đích — nguồn nổ nhánh chính ở thế giàu
 * ⚡, đo được >120 nước ở một nút) cùng triệu hồi Phượng kèm hồi sinh
 * (loài đã mất × ô hồi sinh). Chỉ giữ K ứng viên orderScore cao nhất của
 * mỗi họ cho bot xét; nước biến hình ĂN QUÂN giữ toàn bộ. Engine/UI/người
 * chơi vẫn thấy TOÀN BỘ hành động hợp lệ.
 */
function pruneWideActions(
  state: GameState,
  actions: Action[],
  at: Map<string, PieceState> = pieceMap(state),
  baseScores?: Map<Action, number>,
): Action[] {
  const isQuietTransform = (a: Action): boolean =>
    a.type === 'transform' && !at.has(posKey(a.to.c, a.to.r));
  const wide: { pred: (a: Action) => boolean; cap: number; count: number }[] = [
    { pred: (a) => a.type === 'summon' && a.species === 'nguu-loc', cap: 8, count: 0 },
    { pred: (a) => a.type === 'summon' && a.revive !== undefined, cap: 12, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'dich-chuyen', cap: 20, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'hoan-doi', cap: 16, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'dao-hang', cap: 12, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'dang-nuoc', cap: 12, count: 0 },
    { pred: isQuietTransform, cap: 10, count: 0 },
    { pred: (a) => a.type === 'summon' && a.wish === 'trao-vi-tri', cap: 16, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'buoc-chi-do', cap: 16, count: 0 },
    { pred: (a) => a.type === 'skill' && a.skill === 'gieo-benh', cap: 12, count: 0 },
  ];
  for (const a of actions) {
    for (const w of wide) if (w.pred(a)) w.count += 1;
  }
  if (wide.every((w) => w.count <= w.cap)) return actions;
  // v0.11.0: cặp miệng đào hang có thể tới ~6000 hành động — chấm điểm
  // RẺ theo từng miệng (miệng vào: đồng minh mạnh đứng gần; miệng đích:
  // gần hang địch + quân chặn) rồi cộng cặp, thay vì orderScore đầy đủ
  // cho từng cặp (vòng lặp quân × 6000 cặp sẽ vỡ ngân sách nghĩ).
  const digScore = (() => {
    const foe = otherSide(state.turn);
    const foeDen = denCellOf(state, foe);
    const entryScore = new Map<string, number>();
    const targetScore = new Map<string, number>();
    const scoreCell = (c: number, r: number): void => {
      const k = posKey(c, r);
      if (entryScore.has(k)) return;
      let allyNear = 0;
      for (const p of state.pieces) {
        if (p.kind !== 'normal' || p.side !== state.turn) continue;
        const d = Math.max(Math.abs(p.c - c), Math.abs(p.r - r));
        if (d <= 2) allyNear += (pieceDef(p.slug)?.rank ?? 0) * (3 - d);
      }
      entryScore.set(k, allyNear * 3);
      const occupant = at.get(k);
      let occBonus = 0;
      if (occupant) {
        if (occupant.side === state.turn) occBonus = -50;
        else if (occupant.kind === 'legend') occBonus = -35;
        else occBonus = 45 - (pieceDef(occupant.slug)?.rank ?? 0) * 6;
      }
      const distDen = Math.abs(c - foeDen.c) + Math.abs(r - foeDen.r);
      targetScore.set(k, 170 - distDen * 7 + occBonus);
    };
    return (a: Action): number => {
      if (a.type !== 'skill' || !a.entry || !a.target) return 0;
      scoreCell(a.entry.c, a.entry.r);
      scoreCell(a.target.c, a.target.r);
      const span =
        Math.abs(a.target.c - a.entry.c) + Math.abs(a.target.r - a.entry.r);
      return (
        (entryScore.get(posKey(a.entry.c, a.entry.r)) ?? 0) +
        (targetScore.get(posKey(a.target.c, a.target.r)) ?? 0) +
        span * 5
      );
    };
  })();
  const scored = actions
    .filter((a) => wide.some((w) => w.count > w.cap && w.pred(a)))
    .map((a) => ({
      a,
      s:
        baseScores?.get(a) ??
        (a.type === 'skill' && a.skill === 'dao-hang'
          ? digScore(a)
          : orderScore(state, a, at)),
    }));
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

/** Nước này có phải nước ĂN QUÂN / tấn công diện rộng (cho quiescence + LMR) không. */
function isTactical(state: GameState, a: Action, at: Map<string, PieceState>): boolean {
  switch (a.type) {
    case 'move': {
      const mover = at.get(posKey(a.from.c, a.from.r));
      if (
        mover?.kind === 'normal' &&
        denOwnerOf(state, a.to.c, a.to.r) === otherSide(state.turn)
      ) {
        return true; // vào hang địch
      }
      const target = at.get(posKey(a.to.c, a.to.r));
      return target !== undefined && target.side !== state.turn;
    }
    case 'transform':
    case 'burrow': {
      const target = at.get(posKey(a.to.c, a.to.r));
      return target !== undefined && target.side !== state.turn;
    }
    case 'skill': {
      if (a.skill === 'phun-lua' || a.skill === 'hon-mang') return true;
      // v0.11.3: đoạn bờ ngập quân địch / kéo mồi = nước diệt quân.
      if (a.skill === 'keo-moi') return true;
      if (a.skill === 'dang-nuoc' && a.target) {
        const mover = at.get(posKey(a.at.c, a.at.r));
        if (!mover) return false;
        return floodSegmentCells(state, mover, a.target, a.dir ?? 'ngang').some(
          (cell) => {
            const occ = at.get(posKey(cell.c, cell.r));
            return occ !== undefined && occ.side !== state.turn;
          },
        );
      }
      return false;
    }
    default:
      return false;
  }
}

/** Giá trị thô của nạn nhân cho delta pruning trong quiescence. */
function victimValue(state: GameState, a: Action, at: Map<string, PieceState>): number {
  if (a.type === 'skill' && a.skill === 'keo-moi' && a.target) {
    const target = at.get(posKey(a.target.c, a.target.r));
    return target ? (pieceDef(target.slug)?.rank ?? 0) * 100 : 0;
  }
  if (a.type === 'skill' && a.skill === 'dang-nuoc' && a.target) {
    const mover = at.get(posKey(a.at.c, a.at.r));
    if (!mover) return 0;
    let best = 0;
    for (const cell of floodSegmentCells(state, mover, a.target, a.dir ?? 'ngang')) {
      const target = at.get(posKey(cell.c, cell.r));
      if (!target || target.side === state.turn) continue;
      best = Math.max(
        best,
        target.kind === 'legend'
          ? (legendDef(target.slug)?.cost ?? 0) * 55
          : (pieceDef(target.slug)?.rank ?? 0) * 100,
      );
    }
    return best;
  }
  if (a.type === 'move' || a.type === 'transform' || a.type === 'burrow') {
    const target = at.get(posKey(a.to.c, a.to.r));
    if (!target) return 0;
    return target.kind === 'legend'
      ? (legendDef(target.slug)?.cost ?? 0) * 55
      : (pieceDef(target.slug)?.rank ?? 0) * 100;
  }
  return 600; // phun lửa / Hỗn Mang: không delta-prune theo nạn nhân đơn lẻ
}

function checkDeadline(ctx: SearchCtx): void {
  if (Date.now() > ctx.deadline) throw TIMEOUT;
}

/**
 * Sinh nước CHIẾN THUẬT rẻ cho quiescence — không gọi legalActions đầy đủ
 * (ở thế giàu ⚡/🔮 legalActions sinh hàng trăm nước biến hình/triệu hồi,
 * đắt hơn cả phần còn lại của nút yên tĩnh). Chỉ gồm: ăn quân bằng nước đi
 * thường/thần thoại, vào hang địch, chui hang ăn quân chặn, phun lửa Rồng và
 * phân giải Hỗn Mang bắt buộc. Biến hình ăn quân bị bỏ qua ở tầng yên tĩnh
 * (tìm kiếm chính vẫn xét ở độ sâu ≥ 1) — đánh đổi có chủ đích lấy tốc độ.
 */
function tacticalActions(state: GameState, at: Map<string, PieceState>): Action[] {
  const gate = deGiangGatePiece(state);
  if (gate) {
    return [{ type: 'skill', at: { c: gate.c, r: gate.r }, skill: 'hon-mang' }];
  }
  const foe = otherSide(state.turn);
  const out: Action[] = [];
  for (const p of state.pieces) {
    if (p.side !== state.turn || isImmobilized(state, p)) continue;
    if (p.kind === 'legend') {
      for (const a of legendMoveActions(state, p)) {
        if (isTactical(state, a, at)) out.push(a);
      }
      if (p.slug === 'rong' || p.slug === 'thuong-long') {
        for (const a of skillActionsFor(state, p)) {
          if (isTactical(state, a, at)) out.push(a);
        }
      }
      continue;
    }
    for (const to of movesForPiece(state, p)) {
      const target = at.get(posKey(to.c, to.r));
      if (
        (target && target.side === foe) ||
        denOwnerOf(state, to.c, to.r) === foe
      ) {
        out.push({ type: 'move', from: { c: p.c, r: p.r }, to });
      }
    }
    if (isFullMode(state.mode)) {
      const burrow = burrowTeleportAction(state, p);
      if (burrow && isTactical(state, burrow, at)) out.push(burrow);
    }
  }
  return out;
}

/**
 * Tìm kiếm YÊN TĨNH (quiescence): ở lá của tìm kiếm chính, chỉ xét tiếp các
 * nước ăn quân / phun lửa / vào hang / phân giải Hỗn Mang cho tới khi thế cờ
 * yên, tránh mù chân trời kiểu "ăn quân ở nước cuối rồi bị ăn lại ngay".
 * Stand-pat: phe đang đi luôn có lựa chọn không ăn nữa.
 */
function quiescence(
  state: GameState,
  alpha: number,
  beta: number,
  ctx: SearchCtx,
  qDepth: number,
  plyFromRoot: number,
): number {
  if (state.winner) return terminalScore(state);
  if (state.pendingRiddle) {
    return riddleNodeValue(state, 0, ctx, plyFromRoot);
  }
  ctx.nodes += 1;
  if ((ctx.nodes & 127) === 0) checkDeadline(ctx);
  const standPat = ctx.evalFn(state, state.turn);
  if (qDepth <= 0) return standPat;
  const at = pieceMap(state);
  const tactical = tacticalActions(state, at);
  // Đế Giang tới lượt phân giải là BẮT BUỘC (botActions chỉ trả nước đó) —
  // không có lựa chọn stand-pat, phải xét kỳ vọng của nó.
  const forcedChaos = tactical.some((a) => a.type === 'skill' && a.skill === 'hon-mang');
  if (!forcedChaos) {
    if (standPat >= beta) return standPat;
    if (standPat > alpha) alpha = standPat;
  }
  let checked = 0;
  // Trần 6 nước chiến thuật mỗi nút yên tĩnh: sinh nước hợp lệ ở thế giàu
  // quân rất đắt, xét mọi nước ăn nhỏ không đáng giá so với độ sâu chính.
  const orderedTactical = orderActions(state, tactical, ctx, plyFromRoot, null).slice(0, 6);
  for (const a of orderedTactical) {
    if ((checked++ & 15) === 0) checkDeadline(ctx);
    // Delta pruning: ăn quân quá nhỏ không thể kéo điểm lên tới alpha.
    if (!forcedChaos && standPat + victimValue(state, a, at) + 150 < alpha) continue;
    const v = actionValueQ(state, a, alpha, beta, ctx, qDepth, plyFromRoot);
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

/** Giá trị hành động trong quiescence (Hỗn Mang vẫn lấy kỳ vọng 12 kết quả). */
function actionValueQ(
  state: GameState,
  a: Action,
  alpha: number,
  beta: number,
  ctx: SearchCtx,
  qDepth: number,
  plyFromRoot: number,
): number {
  if (ctx.chaosExpectation && a.type === 'skill' && a.skill === 'hon-mang') {
    let sum = 0;
    for (const seed of CHAOS_REPRESENTATIVE_SEEDS) {
      checkDeadline(ctx);
      const child = applyAction({ ...state, rngState: seed }, a);
      sum += -quiescence(child, -Infinity, Infinity, ctx, qDepth - 1, plyFromRoot + 1);
    }
    return sum / CHAOS_REPRESENTATIVE_SEEDS.length;
  }
  return -quiescence(applyAction(state, a), -beta, -alpha, ctx, qDepth - 1, plyFromRoot + 1);
}

/** Ghi killer/history khi một nước YÊN TĨNH gây cắt tỉa beta. */
function recordCutoff(ctx: SearchCtx, plyFromRoot: number, a: Action, depth: number): void {
  const key = actionKey(a);
  const killers = ctx.killers.get(plyFromRoot) ?? [];
  if (!killers.includes(key)) {
    killers.unshift(key);
    ctx.killers.set(plyFromRoot, killers.slice(0, 2));
  }
  ctx.history.set(key, (ctx.history.get(key) ?? 0) + depth * depth);
}


/**
 * Nút CÂU ĐỐ Nhân Sư (v0.12.0) trong tìm kiếm: trả lời/chọn quân bị ăn
 * KHÔNG tốn lượt nên dấu negamax không lật. Người bị đố được mô hình
 * đáp đúng với xác suất 50% (người chơi thật/máy đối thủ không rõ trình
 * độ trong cây tìm kiếm); đáp sai thì họ chọn quân hy sinh tốt nhất cho
 * họ. Điểm trả về theo góc nhìn phe đang tới lượt (người bị đố).
 */
function riddleNodeValue(
  state: GameState,
  depth: number,
  ctx: SearchCtx,
  plyFromRoot: number,
): number {
  const pending = state.pendingRiddle!;
  const childValue = (child: GameState): number => {
    if (child.winner) {
      const w = child.winner;
      if (w.winner === 'draw') return 0;
      return w.winner === state.turn ? WIN_SCORE - child.ply : -(WIN_SCORE - child.ply);
    }
    return depth <= 0
      ? ctx.evalFn(child, state.turn)
      : negamax(child, depth, -Infinity, Infinity, ctx, plyFromRoot);
  };
  if (pending.phase === 'sacrifice') {
    let best = -Infinity;
    for (const a of legalActions(state)) {
      best = Math.max(best, childValue(applyAction(state, a)));
    }
    return best === -Infinity ? ctx.evalFn(state, state.turn) : best;
  }
  const pCorrect = pending.tier === 'de' ? 0.75 : pending.tier === 'kho' ? 0.3 : 0.5;
  const vc = childValue(applyAction(state, { type: 'riddle', answer: pending.answers?.[0] ?? 'đúng' }));
  const vw = childValue(applyAction(state, { type: 'riddle', answer: '' }));
  return pCorrect * vc + (1 - pCorrect) * vw;
}

/** Negamax + alpha-beta + PVS + bảng transposition. Trả điểm cho phe đang tới lượt. */
function negamax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  ctx: SearchCtx,
  plyFromRoot: number,
): number {
  if (state.winner) return terminalScore(state);
  if (state.pendingRiddle) {
    return riddleNodeValue(state, depth, ctx, plyFromRoot);
  }
  if (depth <= 0) {
    return ctx.qDepth > 0
      ? quiescence(state, alpha, beta, ctx, ctx.qDepth, plyFromRoot)
      : ctx.evalFn(state, state.turn);
  }
  ctx.nodes += 1;
  if ((ctx.nodes & 127) === 0) checkDeadline(ctx);

  const alphaOrig = alpha;
  const key = stateKey(state);
  const ttEntry = ctx.tt.get(key);
  let ttBestKey: string | null = null;
  if (ttEntry) {
    ttBestKey = ttEntry.bestKey;
    if (ttEntry.depth >= depth) {
      if (ttEntry.flag === 'exact') return ttEntry.value;
      if (ttEntry.flag === 'lower') alpha = Math.max(alpha, ttEntry.value);
      else beta = Math.min(beta, ttEntry.value);
      if (alpha >= beta) return ttEntry.value;
    }
  }

  const at0 = pieceMap(state);
  const actions = pruneWideActions(state, botActions(state), at0);
  if (actions.length === 0) {
    // v0.3: bí nước KHÔNG còn là thua — phe đó BỎ QUA LƯỢT (pass), ván chạy
    // tiếp (hòa nếu pass liên tiếp đạt giới hạn — engine tự chốt winner).
    return -negamax(applyAction(state, { type: 'pass' }), depth - 1, -beta, -alpha, ctx, plyFromRoot + 1);
  }
  const at = at0;
  let best = -Infinity;
  let bestKey: string | null = null;
  let checked = 0;
  const ordered = orderActions(state, actions, ctx, plyFromRoot, ttBestKey, at);
  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i]!;
    // Kiểm tra deadline ngay trong vòng hành động: một nút có thể có hàng
    // trăm hành động (triệu hồi/biến hình), chờ tới nút kế tiếp mới kiểm tra
    // sẽ vượt ngân sách nghĩ rất xa ở thế đông quân.
    if ((checked++ & 15) === 0) checkDeadline(ctx);
    let v: number;
    if (i === 0) {
      v = actionValue(state, a, depth, alpha, beta, ctx, plyFromRoot);
    } else {
      // PVS: nước sau nước đầu chỉ cần chứng minh KHÔNG tốt hơn alpha.
      // Giảm độ sâu muộn (LMR) cho nước yên tĩnh xếp sau ở độ sâu ≥ 3.
      const quiet =
        (a.type === 'move' || a.type === 'transform' || a.type === 'burrow') &&
        !isTactical(state, a, at);
      const reduce = depth >= 3 && i >= 4 && quiet ? 1 : 0;
      v = actionValue(state, a, depth - reduce, alpha, alpha + 1, ctx, plyFromRoot);
      if (v > alpha && (reduce > 0 || v < beta)) {
        v = actionValue(state, a, depth, alpha, beta, ctx, plyFromRoot);
      }
    }
    if (v > best) {
      best = v;
      bestKey = actionKey(a);
    }
    if (best > alpha) alpha = best;
    if (alpha >= beta) {
      if (!isTactical(state, a, at)) recordCutoff(ctx, plyFromRoot, a, depth);
      break;
    }
  }
  if (ctx.tt.size < 300_000) {
    ctx.tt.set(key, {
      depth,
      value: best,
      flag: best <= alphaOrig ? 'upper' : best >= beta ? 'lower' : 'exact',
      bestKey,
    });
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
  plyFromRoot: number,
): number {
  if (ctx.chaosExpectation && a.type === 'skill' && a.skill === 'hon-mang') {
    let sum = 0;
    for (const seed of CHAOS_REPRESENTATIVE_SEEDS) {
      checkDeadline(ctx);
      const child = applyAction({ ...state, rngState: seed }, a);
      sum += -negamax(child, depth - 1, -Infinity, Infinity, ctx, plyFromRoot + 1);
    }
    return sum / CHAOS_REPRESENTATIVE_SEEDS.length;
  }
  return -negamax(applyAction(state, a), depth - 1, -beta, -alpha, ctx, plyFromRoot + 1);
}

interface RootResult {
  action: Action;
  value: number;
  depth: number;
  /** Điểm của TỪNG hành động gốc ở độ sâu đã hoàn thành (phục vụ hòa điểm/ngẫu nhiên). */
  values: Map<Action, number>;
}

/** Một vòng đào sâu ở nút gốc: chấm mọi hành động ở đúng `depth`, cửa sổ đầy cho nước đầu. */
function rootOnce(
  state: GameState,
  actions: Action[],
  depth: number,
  ctx: SearchCtx,
  prevValues: Map<Action, number> | null,
): RootResult {
  const values = new Map<Action, number>();
  let alpha = -Infinity;
  let bestAction: Action | null = null;
  let bestValue = -Infinity;
  // Vòng đào sâu trước đã chấm điểm từng nước: duyệt nước điểm cao trước
  // giúp cắt tỉa alpha-beta hiệu quả hơn hẳn ở vòng sâu hơn.
  const ordered = prevValues
    ? [...actions].sort(
        (x, y) => (prevValues.get(y) ?? -Infinity) - (prevValues.get(x) ?? -Infinity),
      )
    : orderActions(state, actions, ctx, 0, null);
  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i]!;
    if (bestAction !== null) checkDeadline(ctx);
    let v: number;
    if (i === 0) {
      v = actionValue(state, a, depth, alpha, Infinity, ctx, 0);
    } else {
      v = actionValue(state, a, depth, alpha, alpha + 1, ctx, 0);
      // v chạm alpha có thể chỉ là biên trên — xét lại cửa sổ đầy để điểm
      // từng nước gốc đủ chính xác cho hòa điểm / sai lầm có kiểm soát.
      if (v >= alpha - 0.5) v = actionValue(state, a, depth, alpha, Infinity, ctx, 0);
    }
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
  let checked = 0;
  for (const a of orderActions(state, actions, ctx, 0, null)) {
    if (bestAction !== null && (checked++ & 7) === 0 && Date.now() > ctx.deadline) break;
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
  // cắt tỉa hành động rộng (v0.8.0, mở rộng v0.11.0).
  const actions = pruneWideActions(state, burnSafeActions(state, botActions(state)));
  let completed: RootResult | null = null;
  for (let d = 1; d <= maxDepth; d++) {
    if (completed !== null && Date.now() > ctx.deadline) break;
    try {
      completed = rootOnce(state, actions, d, ctx, completed?.values ?? null);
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
  // Trần độ sâu theo chế độ: Thần Thoại dùng mythicDepth của mức (v0.11.0),
  // vẫn bị chặn bởi modes.than-thoai.botMaxDepth trong config; ngân sách
  // THỜI GIAN theo mức là chuẩn cứng chính.
  const depthCap = botMaxDepthFor(state.mode);
  const levelDepth =
    state.mode === 'than-thoai' ? (level.mythicDepth ?? level.depth) : level.depth;
  const maxDepth = Math.min(opts.depth ?? levelDepth, depthCap ?? Infinity);
  const maxThinkMs = opts.maxThinkMs ?? level.maxThinkMs ?? BOT_MAX_THINK_MS;
  const blunderWindow = opts.blunderWindow ?? level.blunderWindow ?? 0;

  // v0.12.0: bot bị Nhân Sư đố — trả lời đúng theo xác suất mức máy
  // (Dễ 25% / Vừa 50% / Khó 75% / Cao thủ 90% trong rules.json); đáp
  // sai thì hy sinh quân yếu nhất hợp lệ. Không tốn lượt của bot.
  if (state.pendingRiddle && state.pendingRiddle.answerSide === state.turn) {
    const pending = state.pendingRiddle;
    if (pending.phase === 'answer') {
      const baseAccuracy = level.riddleAccuracy ?? 0.5;
      const tierFactor = pending.tier === 'de' ? 1.15 : pending.tier === 'kho' ? 0.55 : 0.85;
      const accuracy = Math.min(0.95, baseAccuracy * tierFactor);
      const answer = rng() < accuracy ? (pending.answers?.[0] ?? '') : '';
      return {
        converts: 0,
        action: { type: 'riddle', answer },
        value: 0,
        depth: 0,
        nodes: 0,
      };
    }
    const candidates = state.pieces.filter(
      (p) => p.side === state.turn && !isAbsolutelyProtected(state, p),
    );
    if (candidates.length === 0) {
      return { converts: 0, action: { type: 'riddle' }, value: 0, depth: 0, nodes: 0 };
    }
    const worth = (p: PieceState): number =>
      p.kind === 'legend'
        ? 1000 + (legendDef(p.slug)?.cost ?? 0) * 40
        : (pieceDef(p.slug)?.rank ?? 0) * 100;
    const victim = [...candidates].sort((a, b) => worth(a) - worth(b))[0]!;
    return {
      converts: 0,
      action: { type: 'riddle', sacrificeAt: { c: victim.c, r: victim.r } },
      value: 0,
      depth: 0,
      nodes: 0,
    };
  }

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
    // Biên an toàn 40ms: mọi vòng lặp tôn trọng deadline này nên thời gian
    // nghĩ thực tế không vượt ngân sách của mức.
    deadline: Date.now() + Math.max(50, maxThinkMs - 40),
    nodes: 0,
    evalFn: opts.evaluateFn ?? evaluate,
    summonUrgency:
      typeof urgencyOpt === 'function'
        ? urgencyOpt
        : typeof urgencyOpt === 'number'
          ? () => urgencyOpt
          : savingAwareUrgency(state),
    chaosExpectation: opts.chaosExpectation ?? true,
    qDepth: opts.quiescence ?? level.quiescence ?? 0,
    tt: new Map(),
    killers: new Map(),
    history: new Map(),
  };
  let best: (BotTurnPlan & { values: Map<Action, number>; rootState: GameState }) | null = null;
  for (const k of convertCandidates(state, ctx.deadline)) {
    if (best !== null && Date.now() > ctx.deadline) break;
    const sk = applyConverts(state, k);
    const res = rootSearch(sk, maxDepth, ctx);
    const cand = {
      converts: k,
      action: res.action,
      value: res.value,
      depth: res.depth,
      nodes: ctx.nodes,
      values: res.values,
      rootState: sk,
    };
    // Phương án đổi ⚡ phải hơn phương án không đổi một biên nhỏ mới đáng chọn
    // (tránh đổi ⚡ vô cớ khi điểm xấp xỉ nhau).
    if (!best || cand.value > best.value + 1) best = cand;
  }
  if (!best) return null;

  // Chọn nước cuối: hòa điểm thì ngẫu nhiên trong nhóm tốt nhất; mức có
  // blunderWindow (Dễ) thì ngẫu nhiên trong nhóm nước kém tốt nhất không
  // quá cửa sổ điểm — sai lầm có kiểm soát thay vì đi ngẫu nhiên thuần.
  // LƯU Ý: điểm từng nước gốc từ PVS có thể chỉ là BIÊN trên (nước xét sau
  // nước đầu bằng cửa sổ hẹp) — nước kém hơn vẫn có thể ghi điểm bằng nước
  // tốt nhất. Vì vậy các ứng viên trong pool được xét lại CHÍNH XÁC bằng
  // cửa sổ đầy ở cùng độ sâu trước khi chọn; hết giờ thì giữ nước tốt nhất
  // mà tìm kiếm gốc đã xác nhận.
  const window = Math.max(0, blunderWindow);
  let pool = [...best.values.entries()].filter(([, v]) => v >= best!.value - window);
  let action = best.action;
  let value = best.value;
  if (pool.length > 1 && best.depth > 0) {
    try {
      const exact: [Action, number][] = [];
      for (const [a] of pool) {
        checkDeadline(ctx);
        let v = actionValue(best.rootState, a, best.depth, -Infinity, Infinity, ctx, 0);
        if (a.type === 'summon') v += ctx.summonUrgency(a.species);
        exact.push([a, v]);
      }
      const exactBest = Math.max(...exact.map(([, v]) => v));
      pool = exact.filter(([, v]) => v >= exactBest - window);
      value = exactBest;
    } catch (e) {
      if (e !== TIMEOUT) throw e;
      pool = [[best.action, best.value]];
    }
  }
  if (pool.length > 1) {
    const picked = pool[Math.floor(rng() * pool.length)]!;
    action = picked[0];
    value = picked[1];
  } else if (pool.length === 1) {
    action = pool[0]![0];
    value = pool[0]![1];
  }
  return {
    converts: best.converts,
    action,
    value,
    depth: best.depth,
    nodes: best.nodes,
  };
}
