// Thực thi hành động lên state — luôn trả state MỚI, không mutate state cũ (GDD §10).
// GĐ2: cộng năng lượng theo GDD §4.1 và hành động 'transform' theo §4.2.
// GĐ3: linh khí (§5), triệu hồi/hiến tế/kỹ năng bá chủ (§6) và thứ tự một lượt (§7).
// v0.2 (đợt 1): thần thoại thiết kế lại — bỏ đấu/Uy lực/maxCaptures/trừ tồn tại khi ăn;
// T-Rex ăn chuỗi (`path`); Phượng hồi sinh kèm triệu hồi + bảo hộ; Thương Long vùng
// diệt + dâng nước; Ma Mút đóng băng sông diệt quân + aura băng; Rùa đẩy lùi dây
// chuyền khi xuất hiện; Rồng phun lửa thiêu diệt 8 ô. Mọi hệ quả dây chuyền
// (vùng diệt, tan băng, nước rút…) xử lý trên một BẢN NHÁP (draft) nội bộ rồi
// chốt thành state mới ở transition().
// v0.3: CHUẨN BẢO VỆ TUYỆT ĐỐI thống nhất (protectedInDraft = bảo hộ Phượng ∨
// hào quang Rùa) cho MỌI hiệu ứng tiêu diệt; Rùa chỉ đẩy quân địch; Ô CHÁY kéo
// dài của lửa Rồng (burning + burnEntryCheck + dập lửa bằng dâng nước); hành
// động 'pass' khi bí nước + hòa sau PASS_DRAW_LIMIT pass liên tiếp.

import {
  deGiangGatePiece,
  isImmobilized,
  isWaterCell,
  legalActions,
  movesForPiece,
  transformMovesForPiece,
} from './moves';
import {
  burrowTeleportInfo,
  createdForestCells,
  djinnReviveCell,
  floodSegmentCells,
  denTargetCells,
  legendBranch,
  mosasaurActions,
  mosasaurZoneCells,
  reviveCells,
  skillActionsFor,
  spawnCells,
  suicideLegendCells,
  suicideWaterCells,
  wishSwapPairs,
  teleportDestinations,
  trexActions,
} from './legends';
import {
  CONVERT_ENERGY_COST,
  CONVERT_SPIRIT_GAIN,
  ENERGY_GAIN_MOVE,
  ENERGY_GAIN_ON_LOSS,
  ENERGY_MAX,
  ENERGY_MAX_GAIN_PER_TURN,
  FLYER_LEGENDS,
  PASS_DRAW_LIMIT,
  SPIRIT_CAPTURE_BONUS,
  SPIRIT_CAPTURE_MIN_RANK,
  SPIRIT_MAX,
  SPIRIT_PASSIVE_PER_TURN,
  SPIRIT_REACTION,
  boardCols,
  boardRows,
  isFullMode,
  spiritPassiveMultiplier,
  altarOwnerAt,
  captureEnergyGain,
  inBounds,
  legendDef,
  legendDetailNumber,
  pieceDef,
  riverBranchAt,
  riverCells,
  trapOwnerAt,
  transformTierWithLegacy,
  type RiverBranch,
} from './rules';
import { getWinner } from './win';
import { RIDDLES, riddleAnswerMatches } from './riddles';
import {
  DEFAULT_RNG_SEED,
  chaosRandomStep,
  denCellOf,
  terrainAtState,
  isCreatedForest,
  isNaturalForest,
  otherSide,
  pieceAt,
  posKey,
  type Action,
  type BurrowAction,
  type BurrowState,
  type BurrowWaiting,
  type ChaosEffect,
  type ChaosLandingKind,
  type ChaosEvent,
  type ChaosFlipDetail,
  type ChaosPieceRef,
  type BurningCell,
  type ConvertAction,
  type DispelState,
  type FateLink,
  type FloodState,
  type GameState,
  type LegendEvent,
  type LegendEventHighlight,
  type LegendForest,
  type MoveAction,
  type PendingRebirth,
  type PendingRiddle,
  type PieceState,
  type PlagueState,
  type Pos,
  type RiddleAction,
  type SacrificeAction,
  type Side,
  type SkillAction,
  type SummonAction,
  type TransformAction,
} from './state';

// ============================================================
// Bản nháp (draft): bản sao MUTABLE của các phần state thay đổi trong 1 hành động.
// applyAction làm việc trên draft, transition() chốt draft thành GameState mới.
// ============================================================

interface Draft {
  mode: GameState['mode'];
  actor: Side;
  /** `ply` của state gốc (giữ để đối chiếu khi xử lý draft). */
  ply: number;
  pieces: PieceState[];
  energy: Record<Side, number>;
  spirit: Record<Side, number>;
  burning: BurningCell[];
  floods: FloodState[];
  frozen: Record<RiverBranch, boolean>;
  frozenBy: Record<RiverBranch, string | null>;
  frozenTurns: Record<string, number>;
  rooted: string[];
  newlyRooted: string[];
  summonedSpecies: Record<Side, string[]>;
  lostPieces: Record<Side, string[]>;
  pendingRebirths: PendingRebirth[];
  /**
   * v0.7.0 (chỉ Thần Thoại): cờ ĐIỂM CHUYỂN trên draft — đặt tại ĐIỂM KIỂM
   * TRA DUY NHẤT khi thần thoại đầu tiên rời bàn (removePiece), transition()
   * chốt vào state. Hai chế độ còn lại luôn false.
   */
  escalated: boolean;
  /** v0.8.0: rừng tạo (Ngưu Lộc) trên draft — tạo/đốt/tan đều sửa tại đây. */
  legendForests: LegendForest[];
  /** v0.9.0: cặp miệng hang (Địa Long) trên draft — đào/sập đều sửa tại đây. */
  burrows: BurrowState[];
  /** v0.10.9: quân đang chờ tại miệng hang trên draft. */
  burrowWaiting: BurrowWaiting[];
  /** v0.10.0: RNG + sự kiện Hỗn Mang của hành động này. */
  rngState: number;
  chaosEvents: ChaosEvent[];
  /** v0.10.5: sự kiện khả năng thần thoại phát sinh trong hành động này. */
  legendEvents: LegendEvent[];
  /** v0.12.0: chỉ đỏ / bệnh / giải hiệu ứng / câu đố chờ trên draft. */
  fateLinks: FateLink[];
  plagues: PlagueState[];
  dispels: DispelState[];
  pendingRiddle: PendingRiddle | null;
  usedRiddleIds: string[];
  dens: Record<Side, Pos>;
  exhausted: string[];
  /** v0.7.0+v0.8.0: nguồn gốc từng ô rừng trên draft (đồng bộ với legendForests). */
  forestOrigins: Record<string, 'natural' | 'legend'>;
  /** Năng lượng phe hành động đã thực cộng từ nguồn bị trần +3/lượt (đi/ăn). */
  gained: number;
  cappedGainUsed: number;
  /**
   * v0.3: khóa "c,r" các ô VỪA cháy trong hành động này (lửa Rồng) — các ô này
   * KHÔNG bị trừ lượt cháy ở transition() của chính hành động tạo ra chúng.
   */
  freshBurn: Set<string>;
}

function makeDraft(state: GameState): Draft {
  return {
    mode: state.mode,
    actor: state.turn,
    ply: state.ply,
    pieces: state.pieces.map((p) => ({
      ...p,
      skillsUsed: p.skillsUsed ? { ...p.skillsUsed } : undefined,
    })),
    energy: { ...state.energy },
    spirit: { ...state.spirit },
    burning: state.burning.map((b) => ({ ...b })),
    floods: state.floods.map((f) => ({ ...f, cells: [...f.cells] })),
    frozen: { ...state.frozen },
    frozenBy: { ...state.frozenBy },
    frozenTurns: { ...state.frozenTurns },
    rooted: [...state.rooted],
    newlyRooted: [],
    summonedSpecies: {
      m: [...state.summonedSpecies.m],
      o: [...state.summonedSpecies.o],
    },
    lostPieces: { m: [...state.lostPieces.m], o: [...state.lostPieces.o] },
    pendingRebirths: state.pendingRebirths.map((p) => ({
      ...p,
      skillsUsed: { ...p.skillsUsed },
    })),
    escalated: state.escalated ?? false,
    legendForests: (state.legendForests ?? []).map((f) => ({
      ...f,
      cells: [...f.cells],
    })),
    burrows: (state.burrows ?? []).map((b) => ({
      ...b,
      a: { ...b.a },
      b: { ...b.b },
    })),
    burrowWaiting: (state.burrowWaiting ?? []).map((w) => ({
      ...w,
      entry: { ...w.entry },
      exit: { ...w.exit },
    })),
    forestOrigins: { ...(state.forestOrigins ?? {}) },
    rngState: (state.rngState ?? DEFAULT_RNG_SEED) >>> 0,
    chaosEvents: [],
    legendEvents: [],
    fateLinks: (state.fateLinks ?? []).map((l) => ({ ...l })),
    plagues: (state.plagues ?? []).map((pl) => ({ ...pl })),
    dispels: (state.dispels ?? []).map((dsp) => ({ ...dsp })),
    pendingRiddle: state.pendingRiddle
      ? { ...state.pendingRiddle, options: state.pendingRiddle.options ? [...state.pendingRiddle.options] : undefined, answers: state.pendingRiddle.answers ? [...state.pendingRiddle.answers] : undefined }
      : null,
    usedRiddleIds: [...(state.usedRiddleIds ?? [])],
    dens: { m: denCellOf(state, 'm'), o: denCellOf(state, 'o') },
    exhausted: [...state.exhausted],
    gained: 0,
    cappedGainUsed: 0,
    freshBurn: new Set<string>(),
  };
}

/** Góc nhìn kiểu GameState trên draft hiện tại — để dùng lại các hàm đọc của moves.ts. */
function draftAsState(state: GameState, d: Draft): GameState {
  return {
    ...state,
    pieces: d.pieces,
    energy: d.energy,
    spirit: d.spirit,
    burning: d.burning,
    floods: d.floods,
    frozen: d.frozen,
    frozenBy: d.frozenBy,
    frozenTurns: d.frozenTurns,
    rooted: [...d.rooted, ...d.newlyRooted],
    summonedSpecies: d.summonedSpecies,
    lostPieces: d.lostPieces,
    pendingRebirths: d.pendingRebirths,
    escalated: d.escalated,
    legendForests: d.legendForests,
    forestOrigins: d.forestOrigins,
    burrows: d.burrows,
    burrowWaiting: d.burrowWaiting,
    rngState: d.rngState,
    chaosEvents: d.chaosEvents,
    legendEvents: d.legendEvents,
    fateLinks: d.fateLinks,
    plagues: d.plagues,
    dispels: d.dispels,
    pendingRiddle: d.pendingRiddle,
    usedRiddleIds: d.usedRiddleIds,
    dens: d.dens,
    exhausted: d.exhausted,
  };
}

function draftPieceAt(d: Draft, c: number, r: number): PieceState | undefined {
  return d.pieces.find((p) => p.c === c && p.r === r);
}

// ——— v0.10.5: ghi sự kiện khả năng thần thoại cho thẻ thông báo hai người chơi ———
const SIDE_NAME: Record<Side, string> = { m: 'Xanh', o: 'Đỏ' };

function enginePieceName(slug: string): string {
  return legendDef(slug)?.name ?? pieceDef(slug)?.name ?? slug;
}

function pieceRef(p: PieceState): string {
  return `${enginePieceName(p.slug)} ${SIDE_NAME[p.side]} (${p.c},${p.r})`;
}

function legendRef(p: PieceState): string {
  return `${enginePieceName(p.slug)} của ${SIDE_NAME[p.side]}`;
}

function hl(
  c: number,
  r: number,
  kind: LegendEventHighlight['kind'],
  label: string,
): LegendEventHighlight {
  return { c, r, kind, label };
}

function pushLegendEvent(
  d: Draft,
  ev: Omit<LegendEvent, 'id' | 'ply' | 'logText'> & { logText?: string },
): void {
  d.legendEvents.push({
    ...ev,
    id: `${d.ply + 1}:legend:${d.legendEvents.length}`,
    ply: d.ply + 1,
    logText: ev.logText ?? `${ev.title} — ${ev.lines.join(' ')}`,
  });
}

/** Ngữ cảnh một đòn chí tử, để thông báo Hồ Ly nêu đúng quân/nguồn tấn công. */
interface LethalContext {
  attacker?: PieceState;
  sourceSlug?: string;
  sourceSide?: Side;
  sourceAt?: Pos;
  /** Cụm mô tả đòn, vd "ăn trực tiếp", "lửa Rồng", "vùng diệt Thương Long". */
  cause: string;
}

/**
 * Quân có đang được bảo hộ Phượng tại thời điểm của draft không (miễn nhiễm
 * diện rộng) — v0.2.1: còn bảo hộ chừng nào con Phượng đã hồi sinh nó
 * (guardedById) còn trong draft; Phượng bị tiêu diệt ngay trong cùng hành
 * động (vd bị lửa thiêu trước) thì bảo hộ mất ngay từ thời điểm đó.
 */
function guardedInDraft(d: Draft, piece: PieceState): boolean {
  return (
    piece.guardedById !== undefined &&
    d.pieces.some((p) => p.id === piece.guardedById)
  );
}

/** Hào quang Rùa xét TRÊN DRAFT (v0.3): có Rùa cổ đại ĐỒNG MINH (khác chính quân này) trong 8 ô quanh không. */
function auraProtectedInDraft(d: Draft, piece: PieceState): boolean {
  return d.pieces.some(
    (p) =>
      p.id !== piece.id &&
      p.kind === 'legend' &&
      p.slug === 'rua-co-dai' &&
      p.side === piece.side &&
      // v0.11.1: bán kính bảo hộ 2 ô (v0.11.2 sửa bản draft còn sót 1).
      Math.max(Math.abs(p.c - piece.c), Math.abs(p.r - piece.r)) <= 2,
  );
}

/**
 * CHUẨN BẢO VỆ TUYỆT ĐỐI trên draft (v0.3) — bản trên-draft của
 * moves.isAbsolutelyProtected: bảo hộ Phượng HOẶC hào quang Rùa. Mọi hiệu ứng
 * tiêu diệt trong apply.ts (lửa, vùng diệt, dâng nước, đóng băng sông, tan
 * băng, nước rút, ô cháy) đều phải miễn trừ quân qua hàm này.
 */
function protectedInDraft(d: Draft, piece: PieceState): boolean {
  return guardedInDraft(d, piece) || auraProtectedInDraft(d, piece);
}

/**
 * Ô CHÁY (v0.3): một quân VỪA THAY ĐỔI VỊ TRÍ tới ô đang cháy (đi thường, biến
 * hình, bay/nhảy đáp, bị đẩy vào, xuất hiện…) thì bị tiêu diệt NGAY khi vào —
 * trừ quân được BẢO VỆ TUYỆT ĐỐI (đứng trên ô cháy vô sự). Gọi sau MỌI thay
 * đổi vị trí trong draft; quân bị diệt ở đây vào lostPieces như tiêu diệt
 * diện rộng (không đền ⚡, không cộng tài nguyên cho ai).
 */
function burnEntryCheck(d: Draft, piece: PieceState): void {
  // v0.11.3 (Nguyen chốt): RỒNG miễn nhiễm lửa cháy nền — vào/đứng trên
  // ô cháy (của chính nó hay Rồng địch) đều an toàn.
  if (piece.kind === 'legend' && piece.slug === 'rong') return;
  if (!d.pieces.some((p) => p.id === piece.id)) return;
  const burn = d.burning.find((b) => b.c === piece.c && b.r === piece.r);
  if (!burn) return;
  if (protectedInDraft(d, piece)) return;
  const before = { ...piece };
  destroyPiece(d, piece, undefined, {
    sourceSlug: 'rong',
    sourceSide: burn.owner,
    sourceAt: { c: burn.c, r: burn.r },
    cause: 'ô cháy của lửa Rồng',
  });
  // Hồ Ly đã có sự kiện cắt đuôi/chết riêng; quân khác chết vì ô cháy cũng
  // phải được nêu rõ cho cả hai người chơi (v0.10.5).
  if (
    before.slug !== 'ho-ly' &&
    !d.pieces.some((p) => p.id === before.id)
  ) {
    pushLegendEvent(d, {
      kind: 'burn-death',
      side: burn.owner,
      legendSlug: 'rong',
      title: `Ô CHÁY THIÊU ${enginePieceName(before.slug).toUpperCase()} ${SIDE_NAME[before.side].toUpperCase()}`,
      lines: [
        `${pieceRef(before)} vào ô cháy (${burn.c},${burn.r}) của Rồng ${SIDE_NAME[burn.owner]} — bị thiêu.`,
      ],
      highlights: [hl(burn.c, burn.r, 'harm', 'Ô cháy đã thiêu quân')],
    });
  }
}

/** Cộng năng lượng thuộc diện trần +3/lượt của phe hành động (đi thường / ăn quân). */
function addCappedEnergy(d: Draft, raw: number): void {
  const room = ENERGY_MAX_GAIN_PER_TURN - d.cappedGainUsed;
  const add = Math.max(0, Math.min(raw, room));
  const before = d.energy[d.actor];
  d.energy[d.actor] = Math.min(ENERGY_MAX, before + add);
  d.cappedGainUsed += d.energy[d.actor] - before;
  d.gained = d.cappedGainUsed;
}

/** Loại một quân khỏi draft; quân thường bị loại (trừ khi `lost: false`) vào danh sách đã mất. */
function removePiece(d: Draft, piece: PieceState, opts: { lost: boolean }): void {
  d.pieces = d.pieces.filter((p) => p.id !== piece.id);
  delete d.frozenTurns[piece.id];
  if (piece.kind === 'normal' && opts.lost) {
    d.lostPieces[piece.side].push(piece.slug);
  }
  // v0.12.0 — CHỈ ĐỎ Nguyệt Lão: một quân bị buộc chết vì BẤT KỲ lý do gì
  // (ăn, lửa, bệnh, hiến tế, tự sát...) thì quân còn lại chết theo, kể cả
  // bảo hộ đến sau khi gắn dây. Gỡ chỉ TRƯỚC khi giết quân còn lại để
  // không đệ quy vòng tròn.
  const link = d.fateLinks.find(
    (l) => l.allyId === piece.id || l.enemyId === piece.id,
  );
  if (link) {
    d.fateLinks = d.fateLinks.filter((l) => l.id !== link.id);
    const partnerId = link.allyId === piece.id ? link.enemyId : link.allyId;
    const partner = d.pieces.find((p) => p.id === partnerId);
    if (partner) {
      // Bảo hộ đến SAU khi gắn dây không gỡ dây: quân còn lại chết theo
      // kể cả đang được bảo vệ tuyệt đối (bảo hộ có từ trước thì đã miễn
      // gắn dây ngay từ đầu — fateLinkPairs).
      const partnerRef = { ...partner };
      const protectedAfter = protectedInDraft(d, partner);
      pushLegendEvent(d, {
        kind: 'fate-link-death',
        side: link.side,
        legendSlug: 'nguyet-lao',
        legendId: link.legendId,
        title: 'CHỈ ĐỎ KÉO CHẾT THEO',
        lines: [
          `${pieceRef(piece)} chết — chỉ đỏ kéo ${pieceRef(partnerRef)} chết theo${protectedAfter ? ' dù đang được bảo vệ tuyệt đối (bảo hộ đến sau không gỡ được dây)' : ''}.`,
        ],
        highlights: [
          hl(piece.c, piece.r, 'harm', 'Quân bị buộc chết trước'),
          hl(partnerRef.c, partnerRef.r, 'harm', 'Quân bị chỉ đỏ kéo chết theo'),
        ],
      });
      destroyPiece(d, partner, undefined, {
        sourceSlug: 'nguyet-lao',
        sourceSide: link.side,
        cause: 'chỉ đỏ Nguyệt Lão',
      });
    }
  }
  // v0.12.0 — Pesta rời bàn thì bệnh của nó tan, quân nhiễm hồi cấp.
  if (piece.kind === 'legend' && piece.slug === 'pesta') {
    const own = d.plagues.filter((pl) => pl.legendId === piece.id);
    if (own.length > 0) {
      d.plagues = d.plagues.filter((pl) => pl.legendId !== piece.id);
      pushLegendEvent(d, {
        kind: 'plague-ended',
        side: piece.side,
        legendSlug: 'pesta',
        legendId: piece.id,
        title: 'PESTA RỜI BÀN — BỆNH TAN, QUÂN NHIỄM HỒI CẤP',
        lines: [
          `${pieceRef(piece)} rời bàn — vùng nhiễm tan, vật chủ sống sót và quân nhiễm hồi cấp hiệu dụng.`,
        ],
        highlights: [hl(piece.c, piece.r, 'benefit', 'Pesta rời bàn, bệnh tan')],
      });
    }
  }
  // v0.12.0 — vật chủ bệnh chết (mọi lý do) thì bệnh tan theo.
  const plague = d.plagues.find((pl) => pl.hostId === piece.id);
  if (plague) {
    d.plagues = d.plagues.filter((pl) => pl.id !== plague.id);
    pushLegendEvent(d, {
      kind: 'plague-ended',
      side: plague.side,
      legendSlug: 'pesta',
      legendId: plague.legendId,
      title: 'BỆNH PESTA ĐÃ TAN',
      lines: [`Vật chủ ${pieceRef(piece)} chết — vùng nhiễm tan.`],
      highlights: [hl(piece.c, piece.r, 'neutral', 'Vật chủ bệnh đã chết')],
    });
  }
  // v0.12.0 — Nhân Sư rời bàn khi câu đố đang chờ thì câu đố hủy;
  // thần thoại bị Kỳ Lân giải hiệu ứng rời bàn thì miễn nhiễm của nó hết.
  if (d.pendingRiddle && d.pendingRiddle.legendId === piece.id) {
    d.pendingRiddle = null;
  }
  d.dispels = d.dispels.filter((dsp) => dsp.legendId !== piece.id);
  if (piece.kind === 'legend') {
    // v0.7.0 — ĐIỂM KIỂM TRA DUY NHẤT của ĐIỂM CHUYỂN (PLAN-v070 mục G):
    // MỌI đường một thần thoại rời bàn đều chảy qua removePiece (bị ăn, lửa
    // Rồng, vùng diệt, đóng băng sông, tan băng, nước rút, nuốt… và hết hạn
    // ở transition) — thần thoại ĐẦU TIÊN rời bàn trong ván Thần Thoại đặt
    // cờ `escalated`, kể cả khi nó ngã ngay trong hành động triệu hồi nó.
    if (d.mode === 'than-thoai' && !d.escalated) d.escalated = true;
    legendLeave(d, piece);
  }
}

/** Ô (c, r) có đang là nước thật trên draft không (bản trên-draft của moves.isWaterCell). */
function draftIsWater(d: Draft, c: number, r: number): boolean {
  const key = posKey(c, r);
  if (d.floods.some((f) => f.cells.includes(key))) return true;
  if (terrainAtState(d, c, r) !== 'song') return false;
  const branch = riverBranchAt(c, r, d.mode);
  return !(branch !== null && d.frozen[branch]);
}

/**
 * Thứ tự hướng thoát của ĐUÔI THẾ MẠNG (v0.9.0): cố định, tất định —
 * 4 hướng thẳng trước, 4 hướng chéo sau (cùng thứ tự DIRS8 của legends.ts)
 * để client/server/online luôn khớp và cả hai người chơi đều đoán trước
 * được ô Hồ Ly sẽ thoát tới.
 */
const ESCAPE_DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * ĐUÔI THẾ MẠNG (v0.9.0, hồ sơ KHÓA 2026-12-09): Hồ Ly Chín Đuôi sắp bị
 * tiêu diệt thì tự cắt 1 đuôi thoát sang ô trống kề đầu tiên theo
 * ESCAPE_DIRS, tối đa tailEscape.maxUses lần mỗi lần triệu hồi. Ô thoát
 * hợp lệ: trong bàn, TRỐNG, ô ĐẤT (không sông/nước dâng), không phải
 * hang, không đang cháy, và không nằm trong `exclude` (vùng đang bị hiệu
 * ứng diện quét — lửa/nước dâng/vùng diệt — để nó không thoát từ vùng
 * chết này sang vùng chết khác của cùng một đòn). Đáp xuống bẫy địch thì
 * bị trói như mọi thần thoại đáp vào bẫy. Trả true nếu thoát thành công
 * (quân còn sống ở ô mới, đuôi đã trừ); false nếu không phải Hồ Ly, hết
 * đuôi, hoặc không còn ô thoát — khi đó đòn chí tử diễn ra như thường.
 * Hết hạn tồn tại KHÔNG kích hoạt đuôi (transition gỡ thẳng qua
 * removePiece, không qua đây). Bảo vệ tuyệt đối chặn đòn chí tử từ trước
 * nên không tốn đuôi.
 */
type TailOutcome = 'escaped' | 'no-tails' | 'no-cell' | 'not-fox';

function lethalSourceText(ctx?: LethalContext): string {
  if (ctx?.attacker) return `${pieceRef(ctx.attacker)} (${ctx.cause})`;
  if (ctx?.sourceSlug) {
    return `${enginePieceName(ctx.sourceSlug)}${ctx.sourceSide ? ` ${SIDE_NAME[ctx.sourceSide]}` : ''} (${ctx.cause})`;
  }
  return ctx?.cause ?? 'Đòn tiêu diệt';
}

function lethalHighlights(
  ctx: LethalContext | undefined,
  foxFrom: Pos,
): LegendEventHighlight[] {
  const out: LegendEventHighlight[] = [];
  if (ctx?.attacker) {
    out.push(
      hl(ctx.attacker.c, ctx.attacker.r, 'source', 'Quân tấn công Hồ Ly'),
    );
  } else if (ctx?.sourceAt) {
    out.push(hl(ctx.sourceAt.c, ctx.sourceAt.r, 'source', 'Nguồn đòn chí tử'));
  }
  out.push(hl(foxFrom.c, foxFrom.r, 'harm', 'Ô Hồ Ly bị tấn công'));
  return out;
}

function tryTailEscape(
  d: Draft,
  piece: PieceState,
  exclude?: ReadonlySet<string>,
  ctx?: LethalContext,
): TailOutcome {
  if (piece.kind !== 'legend' || piece.slug !== 'ho-ly') return 'not-fox';
  if (!d.pieces.some((p) => p.id === piece.id)) return 'not-fox';
  const from = { c: piece.c, r: piece.r };
  const tails =
    piece.tailsLeft ??
    legendDetailNumber('ho-ly', 'tailEscape', 'maxUses') ??
    3;
  if (tails <= 0) return 'no-tails';
  for (const [dc, dr] of ESCAPE_DIRS) {
    const c = piece.c + dc;
    const r = piece.r + dr;
    if (!inBounds(c, r, d.mode)) continue;
    if (terrainAtState(d, c, r) === 'hang') continue;
    if (draftIsWater(d, c, r)) continue;
    if (draftPieceAt(d, c, r)) continue;
    if (exclude?.has(posKey(c, r))) continue;
    if (d.burning.some((b) => b.c === c && b.r === r)) continue;
    // v0.10.0: ô thoát không được kề Đế Giang — thoát xong lại bị nuốt ngay
    // thì đuôi cắt vô ích; vùng kề nó là vùng chết như vùng hiệu ứng diện.
    if (
      d.pieces.some(
        (p) =>
          p.kind === 'legend' &&
          p.slug === 'de-giang' &&
          Math.max(Math.abs(p.c - c), Math.abs(p.r - r)) <= 1,
      )
    ) {
      continue;
    }
    piece.c = c;
    piece.r = r;
    piece.tailsLeft = tails - 1;
    const trapOwner = trapOwnerAt(c, r, d.mode);
    const rootedByTrap =
      !!trapOwner && trapOwner !== piece.side;
    if (rootedByTrap && !d.newlyRooted.includes(piece.id)) {
      d.newlyRooted.push(piece.id);
    }
    pushLegendEvent(d, {
      kind: 'tail-escape',
      side: piece.side,
      legendSlug: 'ho-ly',
      legendId: piece.id,
      title: `HỒ LY ${SIDE_NAME[piece.side].toUpperCase()} CẮT ĐUÔI THẾ MẠNG — THOÁT CHẾT`,
      lines: [
        `${lethalSourceText(ctx)} → Hồ Ly cắt 1 đuôi, thoát (${from.c},${from.r}) → (${c},${r}); còn ${piece.tailsLeft} đuôi.` +
          (rootedByTrap ? ' Đáp bẫy địch: bị trói lượt kế.' : ''),
      ],
      highlights: [
        ...lethalHighlights(ctx, from),
        hl(c, r, 'benefit', 'Ô Hồ Ly thoát tới'),
      ],
    });
    return 'escaped';
  }
  return 'no-cell';
}

function noteTailDeath(
  d: Draft,
  piece: PieceState,
  outcome: TailOutcome,
  ctx?: LethalContext,
): void {
  if (outcome !== 'no-tails' && outcome !== 'no-cell') return;
  const tails =
    piece.tailsLeft ??
    legendDetailNumber('ho-ly', 'tailEscape', 'maxUses') ??
    3;
  pushLegendEvent(d, {
    kind: 'tail-death',
    side: piece.side,
    legendSlug: 'ho-ly',
    legendId: piece.id,
    title: `HỒ LY ${SIDE_NAME[piece.side].toUpperCase()} ĐÃ CHẾT — KHÔNG THOÁT ĐƯỢC`,
    lines: [
      `${lethalSourceText(ctx)} hạ Hồ Ly tại (${piece.c},${piece.r}): ` +
        (outcome === 'no-tails'
          ? 'hết đuôi.'
          : `còn ${tails} đuôi nhưng không có ô thoát kề.`),
    ],
    highlights: lethalHighlights(ctx, piece),
  });
}

/**
 * TIÊU DIỆT một quân bởi hiệu ứng diện rộng (lửa Rồng, dâng nước, đóng băng sông,
 * vùng diệt Thương Long, tan băng, ô cháy): vào lostPieces nếu là quân thường,
 * KHÔNG đền ⚡, KHÔNG cộng ⚡/🔮 cho bất kỳ ai. Quân đang được bảo vệ tuyệt đối
 * thì miễn nhiễm — các hàm diện rộng tự lọc trước khi gọi.
 * v0.9.0: Hồ Ly Chín Đuôi được xét ĐUÔI THẾ MẠNG trước mọi đòn diện —
 * `exclude` là tập ô vùng hiệu ứng đang quét (ô thoát không được nằm trong đó).
 */
function destroyPiece(
  d: Draft,
  piece: PieceState,
  exclude?: ReadonlySet<string>,
  ctx?: LethalContext,
): boolean {
  const outcome = tryTailEscape(d, piece, exclude, ctx);
  if (outcome === 'escaped') return false;
  noteTailDeath(d, piece, outcome, ctx);
  removePiece(d, piece, { lost: piece.kind === 'normal' });
  return true;
}

/**
 * Hạ một THẦN THOẠI địch bằng nước ăn đáp lên ô (thần thoại ăn thần thoại, ăn
 * chuỗi T-Rex, đớp bờ Thương Long, quân thường cấp ≥4 ăn Hồ Ly): Hồ Ly
 * được xét ĐUÔI THẾ MẠNG trước — thoát được thì kẻ tấn công đáp xuống ô
 * cũ của nó và không ăn được gì (không tài nguyên nào được cộng cho việc
 * hạ thần thoại, kể cả khi nó chết thật).
 */
function captureLegend(
  d: Draft,
  target: PieceState,
  ctx?: LethalContext,
): boolean {
  const outcome = tryTailEscape(d, target, undefined, ctx);
  if (outcome === 'escaped') return false;
  noteTailDeath(d, target, outcome, ctx);
  removePiece(d, target, { lost: false });
  return true;
}

// ============================================================
// Đế Giang (Hỗn Độn) v0.10.0 — bị động nuốt chửng + tự phân giải.
// Mọi số đọc từ legendDetails_CONFIRM['de-giang'].chaos / .swallow.
// ============================================================

function chaosRef(p: PieceState): ChaosPieceRef {
  return { id: p.id, slug: p.slug, side: p.side, c: p.c, r: p.r };
}

function pushSwallowEvent(d: Draft, legend: PieceState, victim: PieceState): void {
  d.chaosEvents.push({
    id: `${d.ply + 1}:${d.chaosEvents.length}`,
    ply: d.ply + 1,
    kind: 'swallow',
    side: legend.side,
    legendId: legend.id,
    legendAt: { c: legend.c, r: legend.r },
    victimId: victim.id,
    victimSlug: victim.slug,
    victimSide: victim.side,
    victimKind: victim.kind,
    at: { c: victim.c, r: victim.r },
  });
}

/**
 * NUỐT CHỬNG: mọi quân (thường + thần thoại, cả đồng minh) đứng tiếp giáp
 * Đế Giang bị nuốt ngay, trừ BẢO VỆ TUYỆT ĐỐI. Quét lặp tới khi sạch để
 * chuỗi mất bảo vệ cũng bị xử lý trong cùng thời điểm (Rùa/Phượng bị nuốt
 * trước thì quân nó đang che mà vẫn kề Đế Giang bị nuốt tiếp). Hồ Ly xét
 * đuôi thế mạng, ô thoát đã loại vùng kề Đế Giang. Nuốt không sinh
 * ⚡/🔮 cho phe nào (đi qua destroyPiece, không qua captureNormal).
 * Hai Đế Giang kề nhau: quân thường/thần thoại khác xử lý trước; sau đó
 * con nào không được bảo vệ tuyệt đối thì bị con kia nuốt — cả hai cùng
 * không được bảo vệ thì cùng tan biến.
 */
function swallowAdjacent(d: Draft): void {
  for (;;) {
    const deGiangs = d.pieces.filter(
      (p) => p.kind === 'legend' && p.slug === 'de-giang',
    );
    if (deGiangs.length === 0) return;
    const victims = d.pieces
      .filter((p) => p.slug !== 'de-giang')
      .filter((p) =>
        deGiangs.some(
          (g) => Math.max(Math.abs(g.c - p.c), Math.abs(g.r - p.r)) <= 1,
        ),
      )
      .filter((p) => !protectedInDraft(d, p))
      .sort((a, b) => a.r - b.r || a.c - b.c || a.id.localeCompare(b.id));
    const victim = victims[0];
    if (victim) {
      const legend = deGiangs
        .filter(
          (g) => Math.max(Math.abs(g.c - victim.c), Math.abs(g.r - victim.r)) <= 1,
        )
        .sort((a, b) => a.r - b.r || a.c - b.c || a.id.localeCompare(b.id))[0]!;
      const at = { c: victim.c, r: victim.r };
      if (destroyPiece(d, victim, undefined, { attacker: legend, cause: 'nuốt chửng' })) {
        pushSwallowEvent(d, legend, { ...victim, c: at.c, r: at.r });
      }
      continue;
    }
    const mutual = deGiangs.filter(
      (g) =>
        !protectedInDraft(d, g) &&
        deGiangs.some(
          (o) =>
            o.id !== g.id &&
            Math.max(Math.abs(o.c - g.c), Math.abs(o.r - g.r)) <= 1,
        ),
    );
    if (mutual.length === 0) return;
    for (const g of mutual) {
      const other = deGiangs.find(
        (o) =>
          o.id !== g.id &&
          Math.max(Math.abs(o.c - g.c), Math.abs(o.r - g.r)) <= 1,
      )!;
      pushSwallowEvent(d, other, g);
    }
    for (const g of mutual) {
      if (d.pieces.some((p) => p.id === g.id)) {
        removePiece(d, g, { lost: false });
      }
    }
  }
}

function drawChaos(d: Draft): number {
  const next = chaosRandomStep(d.rngState);
  d.rngState = next.state;
  return next.value;
}

const CHAOS_EFFECTS: readonly ChaosEffect[] = [
  'kho-troi',
  'nang-luong-dai-loan',
  'nuot-ke-manh',
  'sinh-tu',
  'nem-ke-manh-nhat',
  'hoi-sinh-dai-loan',
];

function chaosLandingAt(
  d: Draft,
  c: number,
  r: number,
): { landing: ChaosLandingKind; landingOwner?: Side } {
  if (d.burning.some((b) => b.c === c && b.r === r)) return { landing: 'burning' };
  if (d.burrows.some((b) => (b.a.c === c && b.a.r === r) || (b.b.c === c && b.b.r === r))) {
    return { landing: 'burrow' };
  }
  const key = posKey(c, r);
  if (
    d.forestOrigins[key] === 'natural' ||
    d.legendForests.some((f) => f.cells.includes(key))
  ) {
    return { landing: 'forest' };
  }
  const trapOwner = trapOwnerAt(c, r, d.mode);
  if (trapOwner) return { landing: 'trap', landingOwner: trapOwner };
  const altarOwner = altarOwnerAt(c, r, d.mode);
  if (altarOwner) return { landing: 'altar', landingOwner: altarOwner };
  const branch = riverBranchAt(c, r, d.mode);
  if (branch) return { landing: d.frozen[branch] ? 'frozen-river' : 'river' };
  if (draftIsWater(d, c, r)) return { landing: 'flooded-land' };
  return { landing: 'empty-land' };
}

/**
 * Tự phân giải của Đế Giang: rút mặt (50/50) rồi rút 1 trong 6 cặp hiệu
 * ứng gương. Người chơi không chọn mục tiêu; không có mục tiêu hợp lệ
 * thì hiệu ứng tan vào hư vô (fizzled). Bảo vệ tuyệt đối thắng mọi hiệu
 * ứng hủy diệt ở cả hai chiều, kể cả mặt úp hại chính phe mình.
 */
function resolveHonMang(d: Draft, legend: PieceState): void {
  const owner = legend.side;
  const foe = otherSide(owner);
  const face = drawChaos(d) < 0.5 ? 'heads' : 'tails';
  const effectCount =
    legendDetailNumber('de-giang', 'chaos', 'effectCount') ?? CHAOS_EFFECTS.length;
  const effect = CHAOS_EFFECTS[Math.floor(drawChaos(d) * effectCount)]!;
  const detail: ChaosFlipDetail = {};
  const event: Extract<ChaosEvent, { kind: 'flip' }> = {
    id: `${d.ply + 1}:${d.chaosEvents.length}`,
    ply: d.ply + 1,
    kind: 'flip',
    side: owner,
    legendId: legend.id,
    legendAt: { c: legend.c, r: legend.r },
    face,
    effect,
    fizzled: false,
    detail,
  };
  d.chaosEvents.push(event);
  const heads = face === 'heads';

  switch (effect) {
    case 'kho-troi': {
      const targetSide = heads ? owner : foe;
      const amount = legendDetailNumber('de-giang', 'chaos', 'spiritAmount') ?? 12;
      detail.targetSide = targetSide;
      detail.requestedAmount = amount;
      detail.resourceBefore = d.spirit[targetSide];
      d.spirit[targetSide] = Math.min(SPIRIT_MAX, d.spirit[targetSide] + amount);
      detail.resourceAfter = d.spirit[targetSide];
      detail.amount = detail.resourceAfter - detail.resourceBefore;
      event.fizzled = detail.amount <= 0;
      break;
    }
    case 'nang-luong-dai-loan': {
      // Thanh ⚡ của engine là thanh theo PHE (không theo từng quân) nên
      // "toàn quân thường đầy/về 0" chốt vào chính thanh của phe chủ.
      const target = heads
        ? Math.min(
            ENERGY_MAX,
            legendDetailNumber('de-giang', 'chaos', 'energyAmount') ?? ENERGY_MAX,
          )
        : 0;
      detail.targetSide = owner;
      detail.requestedAmount = Math.abs(target - d.energy[owner]);
      detail.resourceBefore = d.energy[owner];
      d.energy[owner] = target;
      detail.resourceAfter = target;
      detail.amount = target - detail.resourceBefore;
      event.fizzled = detail.amount === 0;
      break;
    }
    case 'nuot-ke-manh': {
      const targetSide = heads ? foe : owner;
      const minRank = legendDetailNumber('de-giang', 'chaos', 'strongRank') ?? 5;
      const candidates = d.pieces
        .filter(
          (p) =>
            p.kind === 'normal' &&
            p.side === targetSide &&
            (pieceDef(p.slug)?.rank ?? 0) >= minRank,
        )
        .sort((a, b) => a.r - b.r || a.c - b.c || a.id.localeCompare(b.id));
      detail.targetSide = targetSide;
      detail.destroyed = [];
      detail.protectedPieces = [];
      detail.protectedCount = 0;
      for (const p of candidates) {
        if (!d.pieces.some((x) => x.id === p.id)) continue;
        if (protectedInDraft(d, p)) {
          detail.protectedPieces!.push(chaosRef(p));
          detail.protectedCount = detail.protectedPieces!.length;
          continue;
        }
        const ref = chaosRef(p);
        if (destroyPiece(d, p, undefined, { attacker: legend, cause: 'hiệu ứng Nuốt kẻ mạnh' })) detail.destroyed.push(ref);
      }
      event.fizzled = detail.destroyed.length === 0;
      break;
    }
    case 'sinh-tu': {
      detail.lifetimeBefore = legend.lifetimeLeft ?? 0;
      if (heads) {
        const bonus = legendDetailNumber('de-giang', 'chaos', 'lifetimeBonus') ?? 3;
        legend.lifetimeLeft = detail.lifetimeBefore + bonus;
        detail.lifetimeAfter = legend.lifetimeLeft;
        detail.amount = bonus;
      } else if (protectedInDraft(d, legend)) {
        // Bảo vệ tuyệt đối là tuyệt đối trong mọi trường hợp — kể cả đòn
        // tan biến giáng lên chính Đế Giang.
        detail.lifetimeAfter = detail.lifetimeBefore;
        detail.vanished = false;
        event.fizzled = true;
      } else {
        detail.lifetimeAfter = 0;
        detail.vanished = true;
        removePiece(d, legend, { lost: false });
      }
      break;
    }
    case 'nem-ke-manh-nhat': {
      const targetSide = heads ? foe : owner;
      detail.targetSide = targetSide;
      detail.thrown = null;
      const candidates = d.pieces.filter(
        (p) =>
          p.kind === 'normal' && p.side === targetSide && !protectedInDraft(d, p),
      );
      if (candidates.length === 0) {
        event.fizzled = true;
        break;
      }
      const maxRank = Math.max(...candidates.map((p) => pieceDef(p.slug)?.rank ?? 0));
      const strongest = candidates
        .filter((p) => (pieceDef(p.slug)?.rank ?? 0) === maxRank)
        .sort((a, b) => a.r - b.r || a.c - b.c || a.id.localeCompare(b.id));
      const victim =
        strongest.length === 1
          ? strongest[0]!
          : strongest[Math.floor(drawChaos(d) * strongest.length)]!;
      const from = { c: victim.c, r: victim.r };
      const cells: Pos[] = [];
      for (let r = 0; r < boardRows(d.mode); r++) {
        for (let c = 0; c < boardCols(d.mode); c++) {
          if (c === from.c && r === from.r) continue;
          if (terrainAtState(d, c, r) === 'hang') continue;
          if (draftPieceAt(d, c, r)) continue;
          cells.push({ c, r });
        }
      }
      if (cells.length === 0) {
        event.fizzled = true;
        break;
      }
      const to = cells[Math.floor(drawChaos(d) * cells.length)]!;
      victim.c = to.c;
      victim.r = to.r;
      const thrown: NonNullable<ChaosFlipDetail['thrown']> = {
        ...chaosRef(victim),
        from,
        to: { ...to },
        died: false,
        ...chaosLandingAt(d, to.c, to.r),
      };
      detail.thrown = thrown;
      const adjacentChaos = d.pieces.some(
        (p) =>
          p.kind === 'legend' &&
          p.slug === 'de-giang' &&
          Math.max(Math.abs(p.c - to.c), Math.abs(p.r - to.r)) <= 1,
      );
      if (adjacentChaos && !protectedInDraft(d, victim)) {
        thrown.died = true;
        thrown.cause = 'swallow';
        swallowAdjacent(d);
      } else if (
        draftIsWater(d, to.c, to.r) &&
        pieceDef(victim.slug)?.swim !== true &&
        !protectedInDraft(d, victim)
      ) {
        thrown.died = true;
        thrown.cause = 'drown';
        destroyPiece(d, victim, undefined, { attacker: legend, cause: 'ném xuống nước' });
      } else {
        burnEntryCheck(d, victim);
        if (!d.pieces.some((p) => p.id === victim.id)) {
          thrown.died = true;
          thrown.cause = 'burn';
        }
      }
      break;
    }
    case 'hoi-sinh-dai-loan': {
      const targetSide = heads ? owner : foe;
      const count = legendDetailNumber('de-giang', 'chaos', 'reviveCount') ?? 2;
      const radius = legendDetailNumber('de-giang', 'chaos', 'reviveRadius') ?? 2;
      detail.targetSide = targetSide;
      detail.revived = [];
      detail.reviveRequested = count;
      detail.reviveLostAvailable = d.lostPieces[targetSide].length;
      const den = d.dens[targetSide];
      const cells: Pos[] = [];
      for (let r = 0; r < boardRows(d.mode); r++) {
        for (let c = 0; c < boardCols(d.mode); c++) {
          if (Math.max(Math.abs(c - den.c), Math.abs(r - den.r)) > radius) continue;
          if (terrainAtState(d, c, r) === 'hang') continue;
          if (draftIsWater(d, c, r)) continue;
          if (d.burning.some((b) => b.c === c && b.r === r)) continue;
          if (draftPieceAt(d, c, r)) continue;
          cells.push({ c, r });
        }
      }
      cells.sort(
        (a, b) =>
          Math.max(Math.abs(a.c - den.c), Math.abs(a.r - den.r)) -
            Math.max(Math.abs(b.c - den.c), Math.abs(b.r - den.r)) ||
          Math.abs(a.c - den.c) + Math.abs(a.r - den.r) -
            (Math.abs(b.c - den.c) + Math.abs(b.r - den.r)) ||
          a.r - b.r ||
          a.c - b.c,
      );
      const strongest = d.lostPieces[targetSide]
        .map((slug, index) => ({ slug, index, rank: pieceDef(slug)?.rank ?? 0 }))
        .sort((a, b) => b.rank - a.rank || a.index - b.index)
        .slice(0, count);
      for (const [i, item] of strongest.entries()) {
        const cell = cells[i];
        if (!cell) break;
        const lostIndex = d.lostPieces[targetSide].indexOf(item.slug);
        if (lostIndex >= 0) d.lostPieces[targetSide].splice(lostIndex, 1);
        let id = `${targetSide}:${item.slug}`;
        let n = 0;
        while (d.pieces.some((p) => p.id === id)) {
          n += 1;
          id = `${targetSide}:${item.slug}:hs${n}`;
        }
        const revived: PieceState = {
          id,
          slug: item.slug,
          side: targetSide,
          kind: 'normal',
          c: cell.c,
          r: cell.r,
        };
        d.pieces.push(revived);
        detail.revived.push(chaosRef(revived));
      }
      event.fizzled = detail.revived.length === 0;
      break;
    }
  }
  // Mọi hệ quả đổi vị trí/mất bảo vệ của hiệu ứng đều phải qua vòng nuốt
  // chửng ngay trong cùng thời điểm phân giải.
  swallowAdjacent(d);
}


/** Quân này có sống được khi ô dưới chân biến thành nước không (bơi / bay / Thương long). */
function canSurviveWater(piece: PieceState): boolean {
  if (piece.kind === 'normal') return pieceDef(piece.slug)?.swim === true;
  return piece.slug === 'thuong-long' || FLYER_LEGENDS.includes(piece.slug);
}

/** Tan một nhánh băng: quân không biết bơi đang đứng trên băng bị loại (cả hai phe). */
function meltBranch(
  d: Draft,
  branch: RiverBranch,
  source?: PieceState,
): void {
  const ownerId = d.frozenBy[branch];
  const owner =
    source ??
    d.pieces.find((p) => p.id === ownerId) ??
    undefined;
  d.frozen[branch] = false;
  d.frozenBy[branch] = null;
  const cells = riverCells(branch, d.mode);
  const cellKeys = new Set(cells.map((p) => posKey(p.c, p.r)));
  const victims: PieceState[] = [];
  const protectedPieces: PieceState[] = [];
  for (const p of [...d.pieces]) {
    if (!cells.some(({ c, r }) => c === p.c && r === p.r)) continue;
    if (canSurviveWater(p)) continue;
    if (protectedInDraft(d, p)) {
      protectedPieces.push({ ...p });
      continue; // bảo vệ tuyệt đối chống cả hệ quả tan băng
    }
    victims.push({ ...p });
    destroyPiece(d, p, cellKeys, {
      attacker: owner,
      sourceSlug: 'ma-mut-bang',
      sourceSide: owner?.side,
      sourceAt: owner ? { c: owner.c, r: owner.r } : cells[0],
      cause: 'tan băng',
    });
  }
  const gone = victims.filter((p) => !d.pieces.some((q) => q.id === p.id));
  const escaped = victims.filter((p) => d.pieces.some((q) => q.id === p.id));
  if (gone.length > 0 || escaped.length > 0 || protectedPieces.length > 0) {
    pushLegendEvent(d, {
      kind: 'ice-melt',
      side: owner?.side ?? d.actor,
      legendSlug: 'ma-mut-bang',
      legendId: owner?.id,
      branch,
      title: `BĂNG TAN Ở NHÁNH SÔNG {branch}`,
      lines: [
        ...(gone.length > 0
          ? [`Chết khi băng tan: ${gone.map(pieceRef).join(', ')}.`]
          : []),
        ...(escaped.length > 0
          ? [`Thoát: ${escaped.map((p) => pieceRef(d.pieces.find((q) => q.id === p.id) ?? p)).join(', ')}.`]
          : []),
        ...(protectedPieces.length > 0
          ? [`Được bảo vệ tuyệt đối: ${protectedPieces.map(pieceRef).join(', ')}.`]
          : []),
      ],
      highlights: [
        ...gone.map((p) => hl(p.c, p.r, 'harm', 'Quân chết khi băng tan')),
        ...protectedPieces.map((p) =>
          hl(p.c, p.r, 'protected', 'Được bảo vệ tuyệt đối'),
        ),
      ],
    });
  }
}

/**
 * Đồng bộ `forestOrigins` theo `legendForests` hiện tại của draft: gỡ mọi
 * dấu 'legend' cũ rồi đánh dấu lại các ô rừng tạo còn sống — ô vốn là rừng
 * TỰ NHIÊN giữ nguyên dấu 'natural' (lớp tạo chồng lên địa hình; đốt/tan
 * lớp tạo thì địa hình bên dưới còn nguyên).
 */
function syncForestOrigins(d: Draft): void {
  for (const key of Object.keys(d.forestOrigins)) {
    if (d.forestOrigins[key] === 'legend') delete d.forestOrigins[key];
  }
  for (const f of d.legendForests) {
    for (const key of f.cells) {
      if (d.forestOrigins[key] !== 'natural') d.forestOrigins[key] = 'legend';
    }
  }
}

/** Hệ quả khi một bá chủ rời bàn: Ma mút → băng của nó tan; Thương long → nước dâng rút; Ngưu Lộc → rừng tạo tan; Địa Long → hang sập. */
function legendLeave(d: Draft, legend: PieceState): void {
  if (legend.slug === 'dia-long') {
    const pairs = d.burrows.filter((b) => b.legendId === legend.id);
    d.burrows = d.burrows.filter((b) => b.legendId !== legend.id);
    // v0.10.9: hang sập thì quân đang chờ ở nguyên ô, mất trạng thái chờ.
    const waitingGone = d.burrowWaiting
      .filter((w) => w.legendId === legend.id)
      .map((w) => d.pieces.find((p) => p.id === w.pieceId))
      .filter((p): p is PieceState => !!p);
    d.burrowWaiting = d.burrowWaiting.filter((w) => w.legendId !== legend.id);
    for (const pair of pairs) {
      pushLegendEvent(d, {
        kind: 'burrow-collapse',
        side: legend.side,
        legendSlug: legend.slug,
        legendId: legend.id,
        title: `HANG CỦA ĐỊA LONG ${SIDE_NAME[legend.side].toUpperCase()} ĐÃ SẬP`,
        lines: [
          `${legendRef(legend)} rời bàn — hang (${pair.a.c},${pair.a.r}) ↔ (${pair.b.c},${pair.b.r}) sập.`,
          ...(waitingGone.length > 0
            ? [`Quân đang chờ mất trạng thái chờ: ${waitingGone.map(pieceRef).join(', ')}.`]
            : []),
        ],
        highlights: [
          hl(pair.a.c, pair.a.r, 'neutral', 'Miệng hang A đã sập'),
          hl(pair.b.c, pair.b.r, 'neutral', 'Miệng hang B đã sập'),
        ],
      });
    }
  }
  if (legend.slug === 'nguu-loc') {
    const forests = d.legendForests.filter((f) => f.legendId === legend.id);
    d.legendForests = d.legendForests.filter((f) => f.legendId !== legend.id);
    syncForestOrigins(d);
    for (const forest of forests) {
      if (forest.cells.length === 0) continue;
      pushLegendEvent(d, {
        kind: 'forest-collapse',
        side: legend.side,
        legendSlug: legend.slug,
        legendId: legend.id,
        title: `RỪNG CỦA NGƯU LỘC ${SIDE_NAME[legend.side].toUpperCase()} ĐÃ TAN`,
        lines: [
          `${legendRef(legend)} rời bàn — ${forest.cells.length} ô rừng tạo tan, mất +1 cấp trong rừng.`,
        ],
        highlights: forest.cells.map((key) => {
          const [c, r] = key.split(',').map(Number) as [number, number];
          return hl(c, r, 'neutral', 'Ô rừng tạo đã tan');
        }),
      });
    }
  }
  if (legend.slug === 'rua-co-dai') {
    const covered = d.pieces.filter(
      (p) =>
        p.side === legend.side &&
        Math.max(Math.abs(p.c - legend.c), Math.abs(p.r - legend.r)) <= 2,
    );
    if (covered.length > 0) {
      pushLegendEvent(d, {
        kind: 'protection-ended',
        side: legend.side,
        legendSlug: legend.slug,
        legendId: legend.id,
        title: `HÀO QUANG RÙA ${SIDE_NAME[legend.side].toUpperCase()} ĐÃ TẮT`,
        lines: [
          `${legendRef(legend)} rời bàn — mất bảo vệ tuyệt đối: ${covered.map(pieceRef).join(', ')}.`,
        ],
        highlights: covered.map((p) =>
          hl(p.c, p.r, 'neutral', 'Mất bảo vệ tuyệt đối từ Rùa'),
        ),
      });
    }
  }
  if (legend.slug === 'phuong-hoang') {
    const guarded = d.pieces.filter((p) => p.guardedById === legend.id);
    if (guarded.length > 0) {
      pushLegendEvent(d, {
        kind: 'protection-ended',
        side: legend.side,
        legendSlug: legend.slug,
        legendId: legend.id,
        title: `BẢO HỘ PHƯỢNG ${SIDE_NAME[legend.side].toUpperCase()} ĐÃ TẮT`,
        lines: [
          `${legendRef(legend)} rời bàn — mất bảo vệ tuyệt đối: ${guarded.map(pieceRef).join(', ')}.`,
        ],
        highlights: guarded.map((p) =>
          hl(p.c, p.r, 'neutral', 'Mất bảo hộ Phượng'),
        ),
      });
    }
  }
  if (legend.slug === 'ma-mut-bang') {
    // v0.11.1: còn Ma Mút khác sống thì băng sông giữ nguyên (chuyển
    // quyền sở hữu); hết Ma Mút mới tan cả hai nhánh + vùng băng tan.
    const otherMammoth = d.pieces.find(
      (p) => p.slug === 'ma-mut-bang' && p.id !== legend.id,
    );
    if (otherMammoth) {
      for (const branch of ['L', 'R'] as RiverBranch[]) {
        if (d.frozenBy[branch] === legend.id) d.frozenBy[branch] = otherMammoth.id;
      }
    } else {
      for (const branch of ['L', 'R'] as RiverBranch[]) {
        if (d.frozen[branch]) meltBranch(d, branch, legend);
      }
      pushLegendEvent(d, {
        kind: 'mammoth-thaw',
        side: legend.side,
        legendSlug: legend.slug,
        legendId: legend.id,
        title: `KỶ BĂNG HÀ KẾT THÚC — MA MÚT BĂNG ${SIDE_NAME[legend.side].toUpperCase()} RỜI BÀN`,
        lines: [
          'Vùng băng tan, quân bị đóng băng hồi cấp và đi lại được; rừng lấy lại +1 cấp.',
        ],
        highlights: [hl(legend.c, legend.r, 'neutral', 'Ma Mút Băng rời bàn')],
      });
    }
  }
  if (legend.slug === 'thuong-long') {
    const removedCells = d.floods
      .filter((f) => f.legendId === legend.id)
      .flatMap((f) => [...f.cells]);
    d.floods = d.floods.filter((f) => f.legendId !== legend.id);
    const stranded: PieceState[] = [];
    for (const p of [...d.pieces]) {
      if (p.kind !== 'legend' || p.slug !== 'thuong-long') continue;
      if (protectedInDraft(d, p)) continue;
      if (!removedCells.includes(posKey(p.c, p.r))) continue;
      const stillWater = d.floods.some((f) => f.cells.includes(posKey(p.c, p.r)));
      if (!stillWater && terrainAtState(d, p.c, p.r) !== 'song') {
        stranded.push({ ...p });
        removePiece(d, p, { lost: false });
      }
    }
    if (removedCells.length > 0) {
      pushLegendEvent(d, {
        kind: 'flood-recede',
        side: legend.side,
        legendSlug: legend.slug,
        legendId: legend.id,
        title: `NƯỚC DÂNG CỦA THƯƠNG LONG ${SIDE_NAME[legend.side].toUpperCase()} ĐÃ RÚT`,
        lines: [
          `${legendRef(legend)} rời bàn — ${removedCells.length} ô nước dâng rút.` +
            (stranded.length > 0
              ? ` Mắc cạn, rời bàn: ${stranded.map(pieceRef).join(', ')}.`
              : ''),
        ],
        highlights: [
          ...removedCells.map((key) => {
            const [c, r] = key.split(',').map(Number) as [number, number];
            return hl(c, r, 'neutral', 'Ô nước dâng đã rút');
          }),
          ...stranded.map((p) => hl(p.c, p.r, 'harm', 'Thương Long mắc cạn')),
        ],
      });
    }
  }
}

/**
 * Xử lý một quân THƯỜNG bị ăn (mọi hình thức: đi thường, biến hình, thần thoại ăn,
 * ăn chuỗi T-Rex, nhảy Đam): vào danh sách đã mất, đền +1⚡ cho phe mất quân,
 * cộng ⚡ theo công thức ăn (nếu `grantEnergy`) và +3🔮 nếu cấp ≥ ngưỡng (GDD §5.1).
 * QUAN TRỌNG (bug A1): việc ăn được CHỐT tại đây — quân bị ăn vào lostPieces ngay
 * trong draft, trước mọi xử lý hết hạn tồn tại của thần thoại ở transition();
 * không có đường nào khôi phục lại quân đã vào lostPieces trừ hồi sinh của Phượng.
 */
function captureNormal(d: Draft, target: PieceState, grantEnergy: boolean): void {
  const rank = pieceDef(target.slug)?.rank ?? 0;
  const victimSide = target.side;
  removePiece(d, target, { lost: true });
  if (!isFullMode(d.mode)) return;
  d.energy[victimSide] = Math.min(ENERGY_MAX, d.energy[victimSide] + ENERGY_GAIN_ON_LOSS);
  if (grantEnergy) addCappedEnergy(d, captureEnergyGain(rank));
  if (rank >= SPIRIT_CAPTURE_MIN_RANK) {
    d.spirit[d.actor] = Math.min(SPIRIT_MAX, d.spirit[d.actor] + SPIRIT_CAPTURE_BONUS);
  }
}

/** Sau khi thần thoại đáp xuống ô mới: vào bẫy địch → trói 1 lượt của chủ (GDD §6.3). */
function afterLegendArrives(d: Draft, legend: PieceState): void {
  if (!d.pieces.some((p) => p.id === legend.id)) return;
  const trapOwner = trapOwnerAt(legend.c, legend.r, d.mode);
  if (trapOwner && trapOwner !== legend.side) {
    if (!d.newlyRooted.includes(legend.id)) d.newlyRooted.push(legend.id);
    pushLegendEvent(d, {
      kind: 'legend-rooted',
      side: legend.side,
      legendSlug: legend.slug,
      legendId: legend.id,
      title: `${enginePieceName(legend.slug).toUpperCase()} ${SIDE_NAME[legend.side].toUpperCase()} BỊ TRÓI Ở BẪY`,
      lines: [
        `${legendRef(legend)} đáp bẫy ${SIDE_NAME[trapOwner]} (${legend.c},${legend.r}) — bị trói lượt kế.`,
      ],
      highlights: [hl(legend.c, legend.r, 'harm', 'Thần thoại bị trói ở bẫy địch')],
    });
  }
}

/**
 * VÀO HANG ĐỨNG CHỜ (v0.10.9, thiết kế lại): quân thường/quân biến hình
 * (kể cả kiệt sức) kết thúc nước đi/biến hình trên một miệng hang thì
 * ĐỨNG CHỜ tại miệng đó — không chui ngay như v0.9.0. v0.11.0: thần
 * thú không chui được, kể cả chính Địa Long qua hang của mình.
 * Lượt kết thúc, quân chờ bị ăn được như thường; lượt sau của chủ quân
 * nó được chọn chui sang miệng kia (hành động 'burrow', xem applyBurrow)
 * hoặc đi bình thường từ miệng vào. CẢ HAI PHE đều vào/chui được, hai
 * chiều đối xứng; thần thoại khác không chui lọt. Chỉ nước đi/biến hình
 * tự nguyện mới kích hoạt chờ: hoán đổi, dịch chuyển, bị đẩy, hồi sinh
 * đặt quân lên miệng hang đều KHÔNG chờ. Miệng bị nước dâng phủ thì
 * hang tạm không dùng được (quân vẫn ghi trạng thái chờ, nhưng hành
 * động chui bị khóa tới khi nước rút — burrowTeleportInfo xét).
 */
function burrowEnter(d: Draft, piece: PieceState, transformed = false): void {
  if (!d.pieces.some((p) => p.id === piece.id)) return;
  if (piece.kind === 'legend') return; // v0.11.0: thần thoại (kể cả Địa Long) không chui hang
  const pair = d.burrows.find(
    (b) =>
      (b.a.c === piece.c && b.a.r === piece.r) ||
      (b.b.c === piece.c && b.b.r === piece.r),
  );
  if (!pair) return;
  const entry = { c: piece.c, r: piece.r };
  const exit =
    pair.a.c === piece.c && pair.a.r === piece.r ? pair.b : pair.a;
  d.burrowWaiting = [
    ...d.burrowWaiting.filter((w) => w.pieceId !== piece.id),
    {
      pieceId: piece.id,
      legendId: pair.legendId,
      entry,
      exit: { c: exit.c, r: exit.r },
      ...(transformed ? { transformed: true } : {}),
    },
  ];
  const flooded =
    draftIsWater(d, entry.c, entry.r) || draftIsWater(d, exit.c, exit.r);
  pushLegendEvent(d, {
    kind: 'burrow-wait',
    side: piece.side,
    legendSlug: 'dia-long',
    legendId: pair.legendId,
    title: `${enginePieceName(piece.slug).toUpperCase()} ${SIDE_NAME[piece.side].toUpperCase()} VÀO HANG ĐỨNG CHỜ`,
    lines: [
      `${pieceRef(piece)} vào miệng hang (${entry.c},${entry.r}) chờ chui sang (${exit.c},${exit.r}) — bị ăn được khi chờ.` +
        (flooded ? ' Miệng hang đang ngập nước, chưa chui được.' : ''),
    ],
    highlights: [
      hl(entry.c, entry.r, 'neutral', 'Miệng hang vào — quân đang chờ'),
      hl(exit.c, exit.r, 'benefit', 'Miệng hang đích'),
    ],
  });
}

/**
 * Dọn trạng thái chờ không còn khớp thực tế trên draft (quân đã chết/rời
 * ô miệng vào, cặp hang đã sập/đổi miệng) — gọi ở transition() trước khi
 * chốt state, nên mọi đường quân rời miệng (đi thường, hoán đổi, dịch
 * chuyển, bị đẩy, bị ném, bị ăn…) đều tự mất trạng thái chờ.
 */
function pruneBurrowWaiting(d: Draft): void {
  d.burrowWaiting = d.burrowWaiting.filter((w) => {
    const piece = d.pieces.find((p) => p.id === w.pieceId);
    if (!piece || piece.c !== w.entry.c || piece.r !== w.entry.r) return false;
    const pair = d.burrows.find((b) => b.legendId === w.legendId);
    if (!pair) return false;
    const mouths = [pair.a, pair.b];
    return (
      mouths.some((m) => m.c === w.entry.c && m.r === w.entry.r) &&
      mouths.some((m) => m.c === w.exit.c && m.r === w.exit.r)
    );
  });
}

/**
 * Vùng diệt của Thương Long (v0.2): quét SAU MỌI hành động (gọi ở đầu transition) —
 * mọi quân KHÁC (thường + thần thoại, cả hai phe, không ngoại lệ trừ bảo hộ Phượng)
 * đang đứng trên bất kỳ ô nào thuộc nhánh sông của một Thương Long đang sống,
 * hoặc trên ô nước dâng của nó, đều bị tiêu diệt.
 */
function applyMosasaurZones(state: GameState, d: Draft): void {
  const st = draftAsState(state, d);
  const zones: { ownerId: string; owner: PieceState; cells: Set<string> }[] = [];
  for (const p of d.pieces) {
    if (p.kind === 'legend' && p.slug === 'thuong-long') {
      zones.push({
        ownerId: p.id,
        owner: { ...p },
        cells: new Set(mosasaurZoneCells(st, p).map((c) => posKey(c.c, c.r))),
      });
    }
  }
  if (zones.length === 0) return;
  const victims = d.pieces.filter(
    (p) =>
      !protectedInDraft(d, p) &&
      zones.some((z) => z.ownerId !== p.id && z.cells.has(posKey(p.c, p.r))),
  );
  // v0.9.0: ô thoát đuôi của Hồ Ly không được nằm trong BẤT KỲ vùng diệt
  // nào đang quét; và nạn nhân phải được xét lại vị trí ngay trước khi
  // diệt — Hồ Ly vừa thoát khỏi vùng bằng đuôi thế mạng thì không bị
  // quét lần hai trong cùng một lượt quét.
  const allZoneCells = new Set<string>();
  for (const z of zones) for (const k of z.cells) allZoneCells.add(k);
  const affected: { owner: PieceState; victim: PieceState }[] = [];
  for (const v of victims) {
    if (!d.pieces.some((p) => p.id === v.id)) continue;
    const zone = zones.find(
      (z) => z.ownerId !== v.id && z.cells.has(posKey(v.c, v.r)),
    );
    if (!zone) continue;
    affected.push({ owner: zone.owner, victim: { ...v } });
    destroyPiece(d, v, allZoneCells, {
      attacker: zone.owner,
      cause: 'vùng diệt Thương Long',
    });
  }
  for (const zone of zones) {
    const mine = affected.filter((a) => a.owner.id === zone.ownerId);
    if (mine.length === 0) continue;
    const gone = mine
      .map((a) => a.victim)
      .filter((p) => !d.pieces.some((q) => q.id === p.id));
    const escaped = mine
      .map((a) => a.victim)
      .filter((p) => d.pieces.some((q) => q.id === p.id));
    pushLegendEvent(d, {
      kind: 'mosasaur-zone',
      side: zone.owner.side,
      legendSlug: 'thuong-long',
      legendId: zone.ownerId,
      title: `VÙNG DIỆT THƯƠNG LONG ${SIDE_NAME[zone.owner.side].toUpperCase()} QUÉT BÀN`,
      lines: [
        ...(gone.length > 0
          ? [`Bị vùng diệt ${legendRef(zone.owner)} diệt: ${gone.map(pieceRef).join(', ')}.`]
          : []),
        ...(escaped.length > 0
          ? [`Thoát vùng diệt: ${escaped.map((p) => pieceRef(d.pieces.find((q) => q.id === p.id) ?? p)).join(', ')}.`]
          : []),
      ],
      highlights: [
        hl(zone.owner.c, zone.owner.r, 'source', 'Thương Long chủ vùng diệt'),
        ...gone.map((p) => hl(p.c, p.r, 'harm', 'Quân chết trong vùng diệt')),
      ],
    });
  }
}


/**
 * VÙNG NHIỄM Pesta (v0.12.0; v0.12.3 trần bán kính 1, vật chủ chết
 * sau 2 lượt, độc CHỈ tác dụng quân thường — thần thoại trong vùng an
 * toàn) — quét ở transition sau mọi hành động:
 * quân thường bước vào vùng (tâm vật chủ, Chebyshev) chết ngay CẢ HAI PHE, trừ
 * chính Pesta chủ bệnh, vật chủ (tới khi đếm ngược về 0) và bảo vệ
 * tuyệt đối CÓ TỪ TRƯỚC khi nhiễm (buff ngược của rừng Ngưu Lộc: vùng
 * nhiễm giết thay vì +1 cấp). Cuối mỗi lượt của CHỦ Pesta sau lượt gieo:
 * bán kính +1 (trần config) và đếm ngược; về 0 thì vật chủ chết kể cả
 * bảo hộ đến sau khi nhiễm. Quân nhiễm cấp hiệu dụng 0. Vật chủ chết
 * sớm hoặc Pesta rời bàn: removePiece gỡ bệnh, quân nhiễm hồi cấp.
 */
function applyPlagues(state: GameState, d: Draft): void {
  for (const plague of [...d.plagues]) {
    if (!d.plagues.some((pl) => pl.id === plague.id)) continue;
    const host = d.pieces.find((p) => p.id === plague.hostId);
    if (!host) {
      d.plagues = d.plagues.filter((pl) => pl.id !== plague.id);
      continue;
    }
    const killZone = (radius: number): PieceState[] => {
      const victims = d.pieces.filter(
        (p) =>
          p.kind === 'normal' &&
          p.id !== plague.hostId &&
          p.id !== plague.legendId &&
          Math.max(Math.abs(p.c - host.c), Math.abs(p.r - host.r)) <= radius &&
          !protectedInDraft(d, p),
      );
      const gone: PieceState[] = [];
      for (const v of victims) {
        if (!d.pieces.some((p) => p.id === v.id)) continue;
        const ref = { ...v };
        if (
          destroyPiece(d, v, undefined, {
            sourceSlug: 'pesta',
            sourceSide: plague.side,
            sourceAt: { c: host.c, r: host.r },
            cause: 'vùng nhiễm Pesta',
          })
        ) {
          gone.push(ref);
        }
      }
      return gone;
    };
    const entered = killZone(plague.radius);
    if (entered.length > 0) {
      pushLegendEvent(d, {
        kind: 'plague-zone',
        side: plague.side,
        legendSlug: 'pesta',
        legendId: plague.legendId,
        title: `VÙNG NHIỄM PESTA ${SIDE_NAME[plague.side].toUpperCase()} GIẾT QUÂN`,
        lines: [
          `Vật chủ ${pieceRef(host)}, bán kính ${plague.radius}, còn ${plague.turnsLeft} lượt của chủ Pesta. Quân thường chết trong vùng nhiễm (thần thoại miễn độc): ${entered.map(pieceRef).join(', ')}.`,
        ],
        highlights: [
          hl(host.c, host.r, 'source', 'Vật chủ bệnh Pesta'),
          ...entered.map((p) => hl(p.c, p.r, 'harm', 'Quân chết trong vùng nhiễm')),
        ],
      });
    }
    if (!d.pieces.some((p) => p.id === host.id)) continue;
    if (d.actor !== plague.side || plague.seededPly >= state.ply) continue;
    const maxRadius =
      legendDetailNumber('pesta', 'plague', 'maxRadius') ?? 1;
    plague.radius = Math.min(maxRadius, plague.radius + 1);
    plague.turnsLeft -= 1;
    const spread = killZone(plague.radius);
    if (plague.turnsLeft <= 0) {
      const hostRef = { ...host };
      // Bảo hộ đến SAU khi nhiễm không cứu được vật chủ (bảo hộ có từ
      // trước thì đã miễn nhiễm ngay từ đầu — plagueTargets/vùng nhiễm).
      const protectedAfter = protectedInDraft(d, host);
      // Gỡ bệnh trước khi giết vật chủ để removePiece không báo "bệnh tan" trùng.
      d.plagues = d.plagues.filter((pl) => pl.id !== plague.id);
      destroyPiece(d, host, undefined, {
        sourceSlug: 'pesta',
        sourceSide: plague.side,
        cause: 'bệnh Pesta hết đếm ngược',
      });
      pushLegendEvent(d, {
        kind: 'plague-host-death',
        side: plague.side,
        legendSlug: 'pesta',
        legendId: plague.legendId,
        title: 'VẬT CHỦ BỆNH PESTA ĐÃ CHẾT',
        lines: [
          `${pieceRef(hostRef)} chết khi bệnh hết đếm ngược${protectedAfter ? ' dù đang được bảo vệ tuyệt đối (bảo hộ đến sau không gỡ được bệnh)' : ''}; vùng nhiễm tan.`,
          ...(spread.length > 0
            ? [`Chết trong vùng nhiễm khi bệnh lan: ${spread.map(pieceRef).join(', ')}.`]
            : []),
        ],
        highlights: [
          hl(hostRef.c, hostRef.r, 'harm', 'Vật chủ bệnh Pesta'),
          ...spread.map((p) => hl(p.c, p.r, 'harm', 'Quân chết trong vùng nhiễm')),
        ],
      });
    } else {
      pushLegendEvent(d, {
        kind: 'plague-spread',
        side: plague.side,
        legendSlug: 'pesta',
        legendId: plague.legendId,
        title: `BỆNH PESTA LAN RỘNG — BÁN KÍNH ${plague.radius}`,
        lines: [
          `Vật chủ ${pieceRef(host)} còn ${plague.turnsLeft} lượt của chủ Pesta trước khi chết. Quân thường trong vùng nhiễm chết ngay cả hai phe trừ bảo vệ tuyệt đối; thần thoại miễn độc.`,
          ...(spread.length > 0
            ? [`Chết trong vùng nhiễm: ${spread.map(pieceRef).join(', ')}.`]
            : []),
        ],
        highlights: [
          hl(host.c, host.r, 'source', 'Vật chủ bệnh Pesta'),
          ...spread.map((p) => hl(p.c, p.r, 'harm', 'Quân chết trong vùng nhiễm')),
        ],
      });
    }
  }
}

// ============================================================
// Chốt lượt (GDD §7): cuối lượt của phe hành động → đầu lượt của phe kế tiếp.
// ============================================================

function transition(
  state: GameState,
  d: Draft,
  transformedId?: string,
): GameState {
  const actor = state.turn;
  const nextSide = otherSide(actor);

  // Vùng diệt Thương Long áp dụng sau MỌI hành động, TRƯỚC khi trừ tồn tại —
  // thứ tự này đảm bảo quân bị ăn/bị diệt trong hành động không bao giờ "sống lại"
  // vì thần thoại hết hạn cùng lượt (bài học bug A1).
  swallowAdjacent(d);
  applyMosasaurZones(state, d);
  applyPlagues(state, d);
  swallowAdjacent(d);

  // Cuối lượt (bước 5): trừ 1 lượt tồn tại cho MỌI bá chủ của phe vừa đi —
  // trừ khi nó vừa xuất hiện trong chính hành động này (lifetimeStartsNextOwnTurn).
  // v0.2: ăn quân KHÔNG còn trừ tồn tại — chỉ trừ ở đây, sau khi nước ăn đã chốt.
  // v0.7.0: Thần Thoại sau điểm chuyển có thể có 2 thần thoại/phe — cả hai cùng
  // đếm ngược (trước đây vòng này chỉ trừ con ĐẦU TIÊN tìm thấy, đúng vì giới
  // hạn cũ là 1/phe). Hết hạn ở đây cũng là một đường rời bàn → removePiece
  // đặt cờ điểm chuyển như mọi đường khác.
  for (const legend of [...d.pieces]) {
    if (legend.kind !== 'legend' || legend.side !== actor) continue;
    if (legend.summonedPly === state.ply) continue;
    // v0.12.0: Nhân Sư vừa ra câu đố thì không trừ tồn tại ở lượt đố —
    // câu đố phải được trả lời trước khi nó có thể hết hạn.
    if (d.pendingRiddle && d.pendingRiddle.legendId === legend.id) continue;
    legend.lifetimeLeft = (legend.lifetimeLeft ?? 0) - 1;
    if (legend.lifetimeLeft <= 0) {
      const at = { c: legend.c, r: legend.r };
      pushLegendEvent(d, {
        kind: 'legend-expired',
        side: legend.side,
        legendSlug: legend.slug,
        legendId: legend.id,
        title: `${enginePieceName(legend.slug).toUpperCase()} ${SIDE_NAME[legend.side].toUpperCase()} HẾT HẠN TỒN TẠI`,
        lines: [
          `${legendRef(legend)} hết hạn tại (${at.c},${at.r}) — rời bàn.`,
        ],
        highlights: [hl(at.c, at.r, 'neutral', 'Ô thần thoại hết hạn')],
      });
      removePiece(d, legend, { lost: false });
    }
  }

  // Thần thoại hết hạn có thể gỡ bảo vệ (Rùa/Phượng) — quân được che mà vẫn
  // kề Đế Giang bị nuốt ngay ở ranh giới lượt này.
  swallowAdjacent(d);

  // Hết hạn ở ranh giới lượt: đóng băng quân của phe vừa đi giảm 1 (đếm theo lượt
  // của chủ quân). v0.2 không còn nguồn đóng-băng-quân mới — giữ để tương thích state.
  for (const p of d.pieces) {
    if (p.side !== actor) continue;
    const ft = d.frozenTurns[p.id];
    if (ft !== undefined) {
      if (ft <= 1) delete d.frozenTurns[p.id];
      else d.frozenTurns[p.id] = ft - 1;
    }
  }

  // Ô cháy (v0.3): cuối mỗi lượt đi, mọi ô cháy TỪ TRƯỚC giảm 1 ply, về 0 thì
  // tắt; ô VỪA cháy trong chính hành động này (freshBurn) chưa bị trừ.
  const burning = d.burning
    .map((b) =>
      d.freshBurn.has(posKey(b.c, b.r))
        ? b
        : { ...b, turnsLeft: b.turnsLeft - 1 },
    )
    .filter((b) => b.turnsLeft > 0);

  // Kiệt sức: giữ quân của đối thủ + quân không còn trên bàn bị loại; cộng quân vừa biến hình.
  const exhausted = d.exhausted.filter((id) => {
    const p = d.pieces.find((x) => x.id === id);
    return p !== undefined && p.side !== actor;
  });
  if (transformedId && d.pieces.some((p) => p.id === transformedId)) {
    exhausted.push(transformedId);
  }
  // Trói: giữ trói của đối thủ (sẽ hiệu lực ở lượt tới của họ) + trói mới phát sinh.
  const rooted = [
    ...d.rooted.filter((id) => {
      const p = d.pieces.find((x) => x.id === id);
      return p !== undefined && p.side !== actor;
    }),
    ...d.newlyRooted.filter((id) => d.pieces.some((p) => p.id === id)),
  ];

  // v0.10.9: dọn quân chờ chui hang không còn khớp (chết/rời miệng/hang sập).
  pruneBurrowWaiting(d);

  const next: GameState = {
    ...state,
    pieces: d.pieces,
    energy: d.energy,
    spirit: d.spirit,
    burning,
    // Mọi hành động THẬT đều reset bộ đếm pass liên tiếp; riêng 'pass' được
    // applyPass ghi đè tăng dần sau khi transition trả về.
    consecutivePasses: 0,
    floods: d.floods,
    frozen: d.frozen,
    frozenBy: d.frozenBy,
    frozenTurns: d.frozenTurns,
    rooted,
    exhausted,
    summonedSpecies: d.summonedSpecies,
    lostPieces: d.lostPieces,
    pendingRebirths: d.pendingRebirths,
    energyGainedThisTurn: d.gained,
    // v0.7.0: chốt cờ điểm chuyển — escalatedPly ghi ply của state MỚI khi
    // cờ vừa được đặt trong hành động này (giữ nguyên nếu đã đặt từ trước).
    escalated: d.escalated,
    escalatedPly: state.escalatedPly ?? (d.escalated ? state.ply + 1 : null),
    legendForests: d.legendForests,
    forestOrigins: d.forestOrigins,
    burrows: d.burrows,
    burrowWaiting: d.burrowWaiting,
    rngState: d.rngState,
    chaosEvents: d.chaosEvents,
    legendEvents: d.legendEvents,
    fateLinks: d.fateLinks,
    plagues: d.plagues,
    dispels: d.dispels,
    pendingRiddle: d.pendingRiddle,
    usedRiddleIds: d.usedRiddleIds,
    dens: d.dens,
    turn: nextSide,
    turnsPlayed: {
      ...state.turnsPlayed,
      [actor]: state.turnsPlayed[actor] + 1,
    },
    ply: state.ply + 1,
    winner: null,
  };

  // Đầu lượt của phe kế tiếp (bước 1 của §7): linh khí thụ động +1.
  // v0.7.0 (PLAN-v070 mục G): ở Thần Thoại SAU điểm chuyển, khoản thụ động
  // này được NHÂN ĐÔI cho cả hai phe — khoản đầu tiên cộng sau thời điểm cờ
  // đặt đã nhân đôi (cờ đã chốt vào `next.escalated` ở trên). CHỈ nguồn thụ
  // động nhân đôi; mọi nguồn chủ động giữ nguyên giá trị.
  if (isFullMode(next.mode)) {
    const passive =
      SPIRIT_PASSIVE_PER_TURN * spiritPassiveMultiplier(next.mode, next.escalated);
    next.spirit = {
      ...next.spirit,
      [nextSide]: Math.min(SPIRIT_MAX, next.spirit[nextSide] + passive),
    };
  }

  return { ...next, winner: getWinner(next) };
}

// ============================================================
// Từng loại hành động
// ============================================================

function applyMove(state: GameState, action: MoveAction): GameState {
  const piece = pieceAt(state, action.from.c, action.from.r);
  if (!piece) {
    throw new Error(`Không có quân ở ô (${action.from.c},${action.from.r}).`);
  }
  if (piece.side !== state.turn) {
    throw new Error('Chưa tới lượt của quân này.');
  }
  if (isImmobilized(state, piece)) {
    throw new Error(
      'Quân này đang bị đứng im (kiệt sức / đóng băng / trói), không đi được ở lượt này.',
    );
  }
  const legal = movesForPiece(state, piece).some(
    (p) => p.c === action.to.c && p.r === action.to.r,
  );
  if (!legal) {
    throw new Error(
      `Nước đi (${action.from.c},${action.from.r}) → (${action.to.c},${action.to.r}) không hợp lệ.`,
    );
  }

  const d = makeDraft(state);
  const dp = draftPieceAt(d, action.from.c, action.from.r)!;
  const target = draftPieceAt(d, action.to.c, action.to.r);

  if (piece.kind === 'legend') {
    // ——— Thương Long (v0.6): trượt chéo trong nước + ĐỚP LÊN BỜ ———
    // Action đớp bờ mang `to` = ô bờ của nạn nhân và `endAt` = ô nước đứng
    // cuối; action trượt/đáp ăn trong nước thì ô đứng cuối chính là `to`.
    // Kiểm hợp lệ bằng cách đối chiếu NGUYÊN hành động với mosasaurActions
    // (mỗi ô đích chỉ có đúng 1 hành động tất định).
    if (piece.slug === 'thuong-long') {
      const legalAct = mosasaurActions(state, piece).find(
        (a) =>
          a.to.c === action.to.c &&
          a.to.r === action.to.r &&
          (a.endAt?.c ?? -1) === (action.endAt?.c ?? -1) &&
          (a.endAt?.r ?? -1) === (action.endAt?.r ?? -1),
      );
      if (!legalAct) {
        throw new Error('Nước đi của Thương Long không hợp lệ.');
      }
      const victim = target ? { ...target } : null;
      if (target) {
        if (target.kind === 'legend') {
          captureLegend(d, target, {
            attacker: { ...dp },
            cause: legalAct.endAt ? 'đớp lên bờ' : 'bắt quân trong nước',
          });
        } else {
          captureNormal(d, target, true);
        }
      }
      const end = legalAct.endAt ?? legalAct.to;
      dp.c = end.c;
      dp.r = end.r;
      if (victim && victim.slug !== 'ho-ly') {
        pushLegendEvent(d, {
          kind: legalAct.endAt ? 'mosasaur-bank-bite' : 'mosasaur-capture',
          side: dp.side,
          legendSlug: dp.slug,
          legendId: dp.id,
          title: legalAct.endAt
            ? `THƯƠNG LONG ${SIDE_NAME[dp.side].toUpperCase()} ĐỚP LÊN BỜ`
            : `THƯƠNG LONG ${SIDE_NAME[dp.side].toUpperCase()} BẮT QUÂN TRONG NƯỚC`,
          lines: [
            `${legendRef(dp)} ${legalAct.endAt ? 'đớp' : 'bắt'} ${pieceRef(victim)}; đứng lại trong nước (${end.c},${end.r}).`,
          ],
          highlights: [
            hl(end.c, end.r, 'source', 'Thương Long sau khi bắt'),
            hl(victim.c, victim.r, 'harm', 'Quân bị Thương Long bắt'),
          ],
        });
      }
      burnEntryCheck(d, dp); // ô nước không cháy — giữ kiểm tra chung cho thống nhất
      // Không afterLegendArrives: Thương Long luôn đứng trong NƯỚC — bẫy là
      // ô đất, kể cả ô đất bị dâng nước thành sông thì con thú đang bơi trên
      // mặt nước cũng không "bước vào bẫy".
      return transition(state, d);
    }
    // ——— T-Rex ĂN CHUỖI (v0.2): action mang `path` các ô đáp ăn liên tiếp ———
    if (piece.slug === 't-rex' && action.path && action.path.length > 0) {
      const path = action.path;
      const legalChain = trexActions(state, piece).some(
        (a) =>
          a.path !== undefined &&
          a.path.length === path.length &&
          a.path.every((p, i) => p.c === path[i]!.c && p.r === path[i]!.r),
      );
      if (!legalChain) {
        throw new Error('Chuỗi ăn của T-Rex không hợp lệ.');
      }
      const chainVictims: PieceState[] = [];
      for (const cell of path) {
        const victim = draftPieceAt(d, cell.c, cell.r);
        if (victim) {
          chainVictims.push({ ...victim });
          if (victim.kind === 'normal') captureNormal(d, victim, true);
          else {
            captureLegend(d, victim, {
              attacker: { ...dp },
              cause: 'ăn chuỗi T-Rex',
            });
          }
        }
        dp.c = cell.c;
        dp.r = cell.r;
        burnEntryCheck(d, dp);
        if (!d.pieces.some((p) => p.id === dp.id)) break;
      }
      if (path.length > 1 || chainVictims.some((p) => p.kind === 'legend')) {
        const gone = chainVictims.filter(
          (p) => !d.pieces.some((q) => q.id === p.id),
        );
        const escaped = chainVictims.filter((p) =>
          d.pieces.some((q) => q.id === p.id),
        );
        const alive = d.pieces.some((p) => p.id === dp.id);
        pushLegendEvent(d, {
          kind: 'trex-chain',
          side: dp.side,
          legendSlug: dp.slug,
          legendId: dp.id,
          title: `T-REX ${SIDE_NAME[dp.side].toUpperCase()} ĂN CHUỖI`,
          lines: [
            ...(gone.length > 0
              ? [`Hạ ${gone.length} quân: ${gone.map(pieceRef).join(', ')}.`]
              : []),
            ...(escaped.length > 0
              ? [`Thoát chuỗi: ${escaped.map((p) => pieceRef(d.pieces.find((q) => q.id === p.id) ?? p)).join(', ')}.`]
              : []),
            alive
              ? `Kết thúc tại (${dp.c},${dp.r}).`
              : 'Bị thiêu ở ô cháy — chuỗi dừng.',
          ],
          highlights: [
            ...chainVictims.map((p) =>
              hl(p.c, p.r, 'harm', 'Ô trong chuỗi ăn T-Rex'),
            ),
            ...(alive
              ? [hl(dp.c, dp.r, 'source', 'T-Rex sau chuỗi ăn')]
              : []),
          ],
        });
      }
      afterLegendArrives(d, dp);
      return transition(state, d);
    }
    if (piece.slug === 't-rex' && target) {
      // Mọi nước ĂN của T-Rex đều phải mang `path` (kể cả ăn đơn 1 quân).
      throw new Error('Nước ăn của T-Rex phải mang danh sách chuỗi ăn (path).');
    }
    if (target) {
      const victim = { ...target };
      if (target.kind === 'legend') {
        captureLegend(d, target, {
          attacker: { ...dp },
          cause: 'ăn trực tiếp',
        });
        if (
          victim.slug !== 'ho-ly' &&
          !d.pieces.some((p) => p.id === victim.id)
        ) {
          pushLegendEvent(d, {
            kind: 'legend-capture',
            side: dp.side,
            legendSlug: dp.slug,
            legendId: dp.id,
            title: `${enginePieceName(dp.slug).toUpperCase()} ${SIDE_NAME[dp.side].toUpperCase()} HẠ THẦN THOẠI`,
            lines: [
              `${legendRef(dp)} hạ ${pieceRef(victim)}, đáp xuống ô của nó.`,
            ],
            highlights: [
              hl(action.from.c, action.from.r, 'source', 'Thần thoại tấn công'),
              hl(victim.c, victim.r, 'harm', 'Thần thoại bị hạ'),
            ],
          });
        }
      } else {
        captureNormal(d, target, true);
      }
    }
    dp.c = action.to.c;
    dp.r = action.to.r;
    burnEntryCheck(d, dp); // ô cháy: đáp vào ô đang cháy thì bị thiêu ngay (Hồ Ly xét đuôi)
    // v0.10.9: Địa Long kết thúc nước đi trên miệng hang thì ĐỨNG CHỜ
    // tại miệng (thần thoại khác không chui lọt — burrowEnter tự lọc).
    burrowEnter(d, dp);
    afterLegendArrives(d, dp); // trói bẫy xét ở ô đáp (miệng hang trên bẫy địch vẫn trói)
    // v0.11.1: Ma Mút di chuyển → vùng băng lan thêm 1 ô (trần 4) và
    // thông báo quân mới bị đóng băng trong vùng mở rộng.
    if (
      dp.slug === 'ma-mut-bang' &&
      d.pieces.some((p) => p.id === dp.id) &&
      (dp.freezeRadius ?? 1) < 4
    ) {
      dp.freezeRadius = (dp.freezeRadius ?? 1) + 1;
      const frozenNow = d.pieces.filter(
        (p) =>
          p.id !== dp.id &&
          Math.max(Math.abs(p.c - dp.c), Math.abs(p.r - dp.r)) <=
            (dp.freezeRadius ?? 1) &&
          !(p.kind === 'legend' && ['chim-lac-viet', 'phuong-hoang', 'rong', 'de-giang'].includes(p.slug)) &&
          !protectedInDraft(d, p),
      );
      pushLegendEvent(d, {
        kind: 'mammoth-freeze',
        side: dp.side,
        legendSlug: dp.slug,
        legendId: dp.id,
        title: `VÙNG BĂNG LAN RỘNG — BÁN KÍNH ${dp.freezeRadius}`,
        lines: [
          `${legendRef(dp)} di chuyển, vùng băng lan tới bán kính ${dp.freezeRadius}.`,
          frozenNow.length > 0
            ? `Đang bị đóng băng: ${frozenNow.map(pieceRef).join(', ')} — không đi được, quân thường -1 cấp.`
            : 'Chưa quân nào bị đóng băng trong vùng.',
        ],
        highlights: [
          hl(dp.c, dp.r, 'source', 'Ma Mút Băng vừa di chuyển'),
          ...frozenNow.map((p) => hl(p.c, p.r, 'harm', 'Quân bị đóng băng')),
        ],
      });
    }
    return transition(state, d);
  }

  // ——— Quân thường ———
  if (target && target.kind === 'legend') {
    // v0.9.0: quân thường cấp ≥4 ăn Hồ Ly Chín Đuôi (ngoại lệ duy nhất —
    // canCapture đã lọc cấp). Đuôi thế mạng xét trước: thoát thì quân tấn
    // công đáp xuống ô cũ và không ăn được gì. Hạ thần thoại không cộng
    // ⚡ ăn quân/🔮 như mọi nước hạ thần thoại; chỉ cộng ⚡ đi thường.
    captureLegend(d, target, {
      attacker: { ...dp },
      cause: 'ăn trực tiếp',
    });
    if (isFullMode(state.mode)) addCappedEnergy(d, ENERGY_GAIN_MOVE);
  } else if (target) {
    captureNormal(d, target, true);
  } else if (isFullMode(state.mode)) {
    addCappedEnergy(d, ENERGY_GAIN_MOVE);
  }
  dp.c = action.to.c;
  dp.r = action.to.r;
  burnEntryCheck(d, dp); // ô cháy: bước vào ô đang cháy thì bị thiêu ngay
  // v0.10.9: kết thúc nước đi trên miệng hang → ĐỨNG CHỜ tại miệng
  // (kể cả nước ăn quân đáp lên miệng hang), lượt sau mới chọn chui sang.
  burrowEnter(d, dp);
  return transition(state, d);
}

function applyTransform(state: GameState, action: TransformAction): GameState {
  if ((state.legendForests ?? []).some((f) => f.cells.length > 0)) {
    throw new Error('Rừng Ngưu Lộc đang phủ toàn bàn — không biến hình được.');
  }
  if (!isFullMode(state.mode)) {
    throw new Error('Chế độ Cổ điển không có biến hình.');
  }
  // v0.5: chấp cả tier LEGACY (Kim) để ván đang dở không vỡ — nhưng legalActions
  // không bao giờ đề xuất hình legacy, và server online kiểm theo legalActions.
  const tier = transformTierWithLegacy(action.form);
  if (!tier) {
    throw new Error(`Hình dạng biến hình "${action.form}" không tồn tại.`);
  }
  const piece = pieceAt(state, action.from.c, action.from.r);
  if (!piece) {
    throw new Error(`Không có quân ở ô (${action.from.c},${action.from.r}).`);
  }
  if (piece.side !== state.turn) {
    throw new Error('Chưa tới lượt của quân này.');
  }
  if (piece.kind !== 'normal') {
    throw new Error('Bá chủ không biến hình được.');
  }
  if (isImmobilized(state, piece)) {
    throw new Error('Quân này đang bị đứng im (kiệt sức / đóng băng), không đi được ở lượt này.');
  }
  if (state.energy[state.turn] < tier.cost) {
    throw new Error(
      `Chưa đủ năng lượng để biến hình ${tier.name} (cần ⚡${tier.cost}, đang có ⚡${state.energy[state.turn]}).`,
    );
  }
  const legal = transformMovesForPiece(state, piece, action.form).some(
    (p) => p.c === action.to.c && p.r === action.to.r,
  );
  if (!legal) {
    throw new Error(
      `Nước biến hình (${action.from.c},${action.from.r}) → (${action.to.c},${action.to.r}) không hợp lệ.`,
    );
  }
  const d = makeDraft(state);
  const dp = draftPieceAt(d, action.from.c, action.from.r)!;
  // Quân bị ăn: ô đích — RIÊNG Đam nhảy ăn thì quân bị ăn nằm ở Ô GIỮA (ô kề bị nhảy qua).
  let target = draftPieceAt(d, action.to.c, action.to.r);
  if (!target && action.form === 'dam') {
    const dc = action.to.c - action.from.c;
    const dr = action.to.r - action.from.r;
    if (Math.abs(dc) === 2 && Math.abs(dr) === 2) {
      target = draftPieceAt(d, action.from.c + dc / 2, action.from.r + dr / 2);
    }
  }
  // Dùng biến hình: năng lượng của phe đi VỀ 0; nước biến hình KHÔNG cộng năng lượng
  // kể cả khi ăn quân (transformMoveGivesEnergy = false) — nhưng vẫn cộng linh khí
  // nếu ăn quân cấp ≥ 5 và vẫn đền +1⚡ cho phe mất quân (trong captureNormal).
  d.energy[piece.side] = 0;
  // v0.11.0: biến hình đáp xuống ô Hồ Ly thì hạ nó như nước ăn thần thoại
  // (đuôi thế mạng kích hoạt, không cộng tài nguyên); quân thường như cũ.
  if (target && target.kind === 'legend') captureLegend(d, target);
  else if (target) captureNormal(d, target, false);
  dp.c = action.to.c;
  dp.r = action.to.r;
  burnEntryCheck(d, dp); // ô cháy: biến hình đáp vào ô đang cháy thì bị thiêu ngay
  // v0.10.9: quân biến hình kết thúc nước trên miệng hang cũng ĐỨNG CHỜ
  // tại miệng (kể cả trượt Xe/Pháo vào miệng hang); vẫn kiệt sức như
  // thường (transition nhận transformedId) — hết kiệt sức mới chui được.
  burrowEnter(d, dp, true);
  return transition(state, d, piece.id);
}

/** Quân `piece` có bị ĐẨY vào ô (c, r) được không (đẩy của Rùa khi xuất hiện — đọc trên draft). */
function canBePushedInto(state: GameState, d: Draft, piece: PieceState, c: number, r: number): boolean {
  if (!inBounds(c, r, state.mode)) return false;
  if (terrainAtState(state, c, r) === 'hang') return false; // không đẩy vào hang
  if (draftPieceAt(d, c, r)) return false;
  const st = draftAsState(state, d);
  if (isWaterCell(st, c, r)) {
    // Ô sông: chỉ quân biết bơi / Thương Long mới bị đẩy xuống nước được.
    if (piece.kind === 'normal') return pieceDef(piece.slug)?.swim === true;
    return piece.slug === 'thuong-long';
  }
  return true;
}

/**
 * Đẩy lùi dây chuyền khi Rùa xuất hiện (v0.2; v0.3 CHỈ ĐẨY QUÂN ĐỊCH): theo
 * từng hướng trong 8 hướng, dãy quân ĐỊCH LIỀN KỀ từ ô kề Rùa trở ra bị đẩy ra
 * xa 1 ô; quân ĐỒNG MINH đứng yên và đóng vai VẬT CẢN — chuỗi đẩy dừng trước
 * nó. Xử lý từ ngoài vào trong — quân nào có ô đích không hợp lệ thì đứng yên
 * và chuỗi phía sau nó dừng lại. Quân địch bị đẩy vào ô đang cháy thì bị
 * thiêu ngay (trừ bảo vệ tuyệt đối của chính phe nó).
 */
function turtleSummonPush(state: GameState, d: Draft, turtle: PieceState): void {
  const DIRS8: readonly (readonly [number, number])[] = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  const pushed: { before: PieceState; after: PieceState }[] = [];
  for (const [dc, dr] of DIRS8) {
    const ray: PieceState[] = [];
    let c = turtle.c + dc;
    let r = turtle.r + dr;
    while (inBounds(c, r, state.mode)) {
      const p = draftPieceAt(d, c, r);
      if (!p) break;
      if (p.side === turtle.side) break; // v0.3: quân mình không bị đẩy — vật cản
      ray.push(p);
      c += dc;
      r += dr;
    }
    for (let i = ray.length - 1; i >= 0; i--) {
      const p = ray[i]!;
      if (!canBePushedInto(state, d, p, p.c + dc, p.r + dr)) break;
      const before = { ...p };
      p.c += dc;
      p.r += dr;
      pushed.push({ before, after: { ...p } });
      burnEntryCheck(d, p);
    }
  }
  if (pushed.length > 0) {
    const alive = pushed.filter((x) =>
      d.pieces.some((p) => p.id === x.before.id),
    );
    const gone = pushed.filter(
      (x) => !d.pieces.some((p) => p.id === x.before.id),
    );
    pushLegendEvent(d, {
      kind: 'turtle-push',
      side: turtle.side,
      legendSlug: turtle.slug,
      legendId: turtle.id,
      title: `RÙA CỔ ĐẠI ${SIDE_NAME[turtle.side].toUpperCase()} ĐẨY LÙI QUÂN ĐỊCH`,
      lines: [
        ...(alive.length > 0
          ? [`Đẩy lùi 1 ô: ${alive.map((x) => `${pieceRef(x.before)} → (${x.after.c},${x.after.r})`).join(', ')}.`]
          : []),
        ...(gone.length > 0
          ? [`Đẩy vào ô cháy, bị thiêu: ${gone.map((x) => `${pieceRef(x.before)} → (${x.after.c},${x.after.r})`).join(', ')}.`]
          : []),
      ],
      highlights: [
        hl(turtle.c, turtle.r, 'source', 'Rùa Cổ Đại vừa xuất hiện'),
        ...pushed.map((x) =>
          hl(x.after.c, x.after.r, 'harm', 'Ô quân địch bị đẩy tới'),
        ),
      ],
    });
  }
}

function applySummon(state: GameState, action: SummonAction): GameState {
  if (!isFullMode(state.mode)) {
    throw new Error('Chế độ Cổ điển không có triệu hồi.');
  }
  const def = legendDef(action.species);
  if (action.forestCenter && action.species !== 'nguu-loc') {
    throw new Error('Chỉ Ngưu Lộc mới kèm tâm rừng (luật cũ).');
  }
  if (!def) {
    throw new Error(`Bá chủ "${action.species}" không tồn tại.`);
  }
  const side = state.turn;
  const legal = spawnCells(state, side, action.species).some(
    (p) => p.c === action.at.c && p.r === action.at.r,
  );
  if (!legal) {
    throw new Error(
      `Không triệu hồi được ${def.name} tại (${action.at.c},${action.at.r}).`,
    );
  }
  // Hồi sinh kèm theo (chỉ Phượng hoàng, v0.2): quân thường đã mất của mình +
  // ô trống thuộc nửa bàn phe mình, trừ ô sông.
  if (action.revive) {
    if (action.species !== 'phuong-hoang') {
      throw new Error('Chỉ Phượng hoàng mới hồi sinh được quân khi triệu hồi.');
    }
    if (!state.lostPieces[side].includes(action.revive.species)) {
      throw new Error('Quân hồi sinh phải là quân thường đã mất của phe mình.');
    }
    if (action.revive.at.c === action.at.c && action.revive.at.r === action.at.r) {
      throw new Error('Ô hồi sinh không được trùng ô Phượng hoàng xuất hiện.');
    }
    const okCell = reviveCells(state, side).some(
      (p) => p.c === action.revive!.at.c && p.r === action.revive!.at.r,
    );
    if (!okCell) {
      throw new Error('Ô hồi sinh phải là ô trống thuộc nửa bàn phe mình, không phải ô sông.');
    }
  }
  // Ngưu Lộc: triệu hồi BẮT BUỘC kèm tâm rừng hợp lệ ở bất kỳ đâu trên
  // bàn (v0.10.5 bỏ giới hạn bán kính); loài khác không được kèm tâm rừng.
  // v0.13.0: Ngưu Lộc rừng toàn bàn, không chọn tâm (forestCenter cũ bỏ qua).
  if (action.species === 'tho-dia') {
    if (!action.denTarget) throw new Error('Triệu hồi Thổ Địa phải chọn ô hang mới.');
    const ok = denTargetCells(state, side).some(
      (p) => p.c === action.denTarget!.c && p.r === action.denTarget!.r,
    );
    if (!ok) throw new Error('Ô hang mới phải là đất trống/quân nhà, trừ rừng và mặt nước.');
  } else if (action.denTarget) {
    throw new Error('Chỉ Thổ Địa mới dời hang khi triệu hồi.');
  }
  // v0.12.0: Djinn bắt buộc kèm đúng 1 điều ước hợp lệ; loài khác không ước.
  if (action.species === 'djinn') {
    if (!action.wish) throw new Error('Triệu hồi Thần Đèn Djinn phải chọn 1 điều ước.');
    if (action.wish === 'hoi-sinh') {
      if (!action.wishSpecies || !state.lostPieces[side].includes(action.wishSpecies)) {
        throw new Error('Điều ước hồi sinh phải chọn quân thường đã mất của phe mình.');
      }
      if (!djinnReviveCell(state, side)) {
        throw new Error('Không còn ô đất trống gần hang nhà để hồi sinh.');
      }
    }
    if (action.wish === 'trao-vi-tri') {
      const ok = wishSwapPairs(state).some(
        ({ a, b }) =>
          ((a.c === action.wishTarget?.c && a.r === action.wishTarget?.r &&
            b.c === action.wishPassenger?.c && b.r === action.wishPassenger?.r) ||
            (b.c === action.wishTarget?.c && b.r === action.wishTarget?.r &&
              a.c === action.wishPassenger?.c && a.r === action.wishPassenger?.r)),
      );
      if (!ok) throw new Error('Cặp quân tráo vị trí không hợp lệ.');
    }
  } else if (action.wish) {
    throw new Error('Chỉ Thần Đèn Djinn mới ban điều ước khi triệu hồi.');
  }
  const d = makeDraft(state);
  d.spirit[side] = state.spirit[side] - def.cost; // trừ đúng giá (GDD §5.1)
  const foe = otherSide(side);
  d.spirit[foe] = Math.min(SPIRIT_MAX, d.spirit[foe] + SPIRIT_REACTION);
  d.summonedSpecies[side] = [...d.summonedSpecies[side], action.species];
  const legend: PieceState = {
    id: `${side}:legend:${action.species}`,
    slug: action.species,
    side,
    kind: 'legend',
    c: action.at.c,
    r: action.at.r,
    lifetimeLeft: def.lifetime,
    capturesUsed: 0,
    skillsUsed: {},
    summonedPly: state.ply,
    // v0.9.0: Hồ Ly xuất hiện với đủ đuôi thế mạng theo config.
    ...(action.species === 'ho-ly'
      ? {
          tailsLeft:
            legendDetailNumber('ho-ly', 'tailEscape', 'maxUses') ?? 3,
        }
      : {}),
    // v0.11.1: Ma Mút xuất hiện với vùng băng bán kính 1.
    ...(action.species === 'ma-mut-bang' ? { freezeRadius: 1 } : {}),
  };
  d.pieces.push(legend);

  // Ngưu Lộc (v0.11.1): tạo rừng 5×5 MỘT LẦN DUY NHẤT ngay khi xuất hiện —
  // ô chồng sông/nước dâng/hang không thành rừng (createdForestCells lọc).
  // Rừng gắn với chính con Ngưu Lộc này: nó rời bàn là rừng tan
  // (legendLeave), kể cả khi nó bị thiêu ngay trên ô xuất hiện cháy.
  if (action.species === 'nguu-loc') {
    const cells = createdForestCells(state).map((p) =>
      posKey(p.c, p.r),
    );
    d.legendForests = [
      ...d.legendForests,
      { legendId: legend.id, side, cells },
    ];
    syncForestOrigins(d);
    d.exhausted = []; // v0.13.0: mọi quân biến hình mất hình (gỡ kiệt sức), không kiệt sức thêm
    pushLegendEvent(d, {
      kind: 'forest-create',
      side,
      legendSlug: legend.slug,
      legendId: legend.id,
      title: `NGƯU LỘC ${SIDE_NAME[side].toUpperCase()} TẠO RỪNG`,
      lines: [
        `${legendRef(legend)} tại (${legend.c},${legend.r}) — rừng phủ TOÀN BÀN (${cells.length} ô): toàn quân thường đồng minh +1 cấp, mọi quân biến hình mất hình, không biến hình mới được khi rừng còn.`,
      ],
      highlights: [
        hl(legend.c, legend.r, 'source', 'Ngưu Lộc vừa xuất hiện'),
        ...cells.map((key) => {
          const [c, r] = key.split(',').map(Number) as [number, number];
          return hl(c, r, 'benefit', 'Ô rừng Ngưu Lộc tạo');
        }),
      ],
    });
  }

  // Ma Mút Băng (v0.11.1 thiết kế lại): xuất hiện đóng băng CẢ HAI nhánh
  // sông thành cầu băng (quân đang trên sông đứng trên băng, không bị
  // tiêu diệt) + đóng băng rừng (mất +1 khi nó sống, effectiveRank xét)
  // + vùng băng bán kính 1 quanh nó. Thông báo rõ quân nào bị đóng băng.
  if (action.species === 'ma-mut-bang') {
    for (const branch of ['L', 'R'] as RiverBranch[]) {
      d.frozen[branch] = true;
      d.frozenBy[branch] = legend.id;
    }
    // v0.11.2 (Nguyen chốt 2026-12-15): Ma Mút xuất hiện thì mọi
    // Thương Long trên bàn (CẢ HAI PHE) bị TIÊU DIỆT ngay, toàn bộ
    // vùng nước bành trướng của chúng biến mất theo (removePiece →
    // legendLeave rút nước + sự kiện nước rút). Ngoại lệ duy nhất:
    // BẢO VỆ TUYỆT ĐỐI theo luật lõi — con được bảo vệ sống sót trên
    // băng/nước của nó, ghi rõ trong thông báo.
    const mosasaurs = d.pieces.filter(
      (p) => p.kind === 'legend' && p.slug === 'thuong-long',
    );
    const slainMosasaurs: PieceState[] = [];
    const sparedMosasaurs: PieceState[] = [];
    for (const m of mosasaurs) {
      if (protectedInDraft(d, m)) {
        sparedMosasaurs.push({ ...m });
        continue;
      }
      slainMosasaurs.push({ ...m });
      removePiece(d, m, { lost: false });
    }
    if (slainMosasaurs.length > 0 || sparedMosasaurs.length > 0) {
      pushLegendEvent(d, {
        kind: 'mammoth-kills-mosasaur',
        side,
        legendSlug: legend.slug,
        legendId: legend.id,
        title: `KỶ BĂNG HÀ TIÊU DIỆT THƯƠNG LONG`,
        lines: [
          ...(slainMosasaurs.length > 0
            ? [
                `${legendRef(legend)} xuất hiện — bị tiêu diệt: ${slainMosasaurs.map(pieceRef).join(', ')}. Vùng nước bành trướng của chúng biến mất.`,
              ]
            : []),
          ...(sparedMosasaurs.length > 0
            ? [
                `Được bảo vệ tuyệt đối nên sống sót: ${sparedMosasaurs.map(pieceRef).join(', ')}.`,
              ]
            : []),
        ],
        highlights: [
          hl(legend.c, legend.r, 'source', 'Ma Mút Băng vừa xuất hiện'),
          ...slainMosasaurs.map((p) =>
            hl(p.c, p.r, 'harm', 'Thương Long bị Kỷ Băng Hà tiêu diệt'),
          ),
          ...sparedMosasaurs.map((p) =>
            hl(p.c, p.r, 'protected', 'Được bảo vệ tuyệt đối'),
          ),
        ],
      });
    }
    const frozenNow = d.pieces.filter(
      (p) =>
        p.id !== legend.id &&
        Math.max(Math.abs(p.c - legend.c), Math.abs(p.r - legend.r)) <= 1 &&
        !(p.kind === 'legend' && ['chim-lac-viet', 'phuong-hoang', 'rong', 'de-giang'].includes(p.slug)) &&
        !protectedInDraft(d, p),
    );
    pushLegendEvent(d, {
      kind: 'mammoth-freeze',
      side,
      legendSlug: legend.slug,
      legendId: legend.id,
      title: `KỶ BĂNG HÀ — MA MÚT BĂNG ${SIDE_NAME[side].toUpperCase()} XUẤT HIỆN`,
      lines: [
        `${legendRef(legend)} đóng băng cả hai nhánh sông thành cầu băng; rừng mất +1 cấp khi nó sống.`,
        frozenNow.length > 0
          ? `Bị đóng băng trong vùng băng bán kính 1: ${frozenNow.map(pieceRef).join(', ')} — không đi được, quân thường -1 cấp.`
          : 'Vùng băng bán kính 1 quanh nó chưa đóng băng quân nào.',
        'Mỗi lượt Ma Mút di chuyển, vùng băng lan thêm 1 ô (trần bán kính 4).',
      ],
      highlights: [
        hl(legend.c, legend.r, 'source', 'Ma Mút Băng vừa xuất hiện'),
        ...frozenNow.map((p) => hl(p.c, p.r, 'harm', 'Quân bị đóng băng')),
      ],
    });
  }


  // v0.12.0 — KỲ LÂN: giải toàn bộ hiệu ứng bất lợi địch gây lên phe mình
  // rồi tan biến ngay (không ở lại bàn, không xét ô cháy nơi xuất hiện).
  if (action.species === 'ky-lan') {
    const foeSide = otherSide(side);
    const cleared: string[] = [];
    const highlights: LegendEventHighlight[] = [
      hl(legend.c, legend.r, 'source', 'Kỳ Lân vừa xuất hiện'),
    ];
    if (d.burning.length > 0) {
      cleared.push(`dập ${d.burning.length} ô cháy`);
      highlights.push(
        ...d.burning.map((b) => hl(b.c, b.r, 'benefit', 'Ô cháy đã dập')),
      );
      d.burning = [];
    }
    const ownIds = new Set(
      d.pieces.filter((p) => p.side === side).map((p) => p.id),
    );
    const rootedBefore = d.rooted.length;
    d.rooted = d.rooted.filter((id) => !ownIds.has(id));
    d.newlyRooted = d.newlyRooted.filter((id) => !ownIds.has(id));
    if (rootedBefore !== d.rooted.length) cleared.push('gỡ trói quân nhà');
    const exhaustedBefore = d.exhausted.length;
    d.exhausted = d.exhausted.filter((id) => !ownIds.has(id));
    if (exhaustedBefore !== d.exhausted.length) cleared.push('gỡ kiệt sức quân nhà');
    for (const id of Object.keys(d.frozenTurns)) {
      if (ownIds.has(id)) delete d.frozenTurns[id];
    }
    for (const p of d.pieces) {
      if (p.kind !== 'legend' || p.side !== foeSide) continue;
      if (p.slug === 'than-suong' || p.slug === 'ma-mut-bang') {
        const kind = p.slug === 'than-suong' ? 'fog' : 'freeze';
        if (!d.dispels.some((dsp) => dsp.side === side && dsp.legendId === p.id)) {
          d.dispels.push({ side, legendId: p.id, kind });
        }
        cleared.push(
          kind === 'fog'
            ? `giải sương của ${pieceRef(p)}`
            : `giải đóng băng vùng của ${pieceRef(p)} cho quân nhà`,
        );
        highlights.push(hl(p.c, p.r, 'benefit', 'Hiệu ứng đã được Kỳ Lân giải'));
      }
    }
    const enemyForests = d.legendForests.filter((f) => f.side === foeSide);
    if (enemyForests.length > 0) {
      const cells = enemyForests.reduce((n, f) => n + f.cells.length, 0);
      d.legendForests = d.legendForests.filter((f) => f.side !== foeSide);
      syncForestOrigins(d);
      cleared.push(`gỡ ${cells} ô rừng tạo của địch`);
    }
    const enemyBurrows = d.burrows.filter((b) => b.side === foeSide);
    if (enemyBurrows.length > 0) {
      const ids = new Set(enemyBurrows.map((b) => b.legendId));
      d.burrows = d.burrows.filter((b) => b.side !== foeSide);
      d.burrowWaiting = d.burrowWaiting.filter((w) => !ids.has(w.legendId));
      cleared.push('làm sập hang của địch');
    }
    const enemyFloods = d.floods.filter((f) => {
      const owner = d.pieces.find((p) => p.id === f.legendId);
      return owner ? owner.side === foeSide : false;
    });
    if (enemyFloods.length > 0) {
      const cells = enemyFloods.flatMap((f) => [...f.cells]);
      const ids = new Set(enemyFloods.map((f) => f.legendId));
      d.floods = d.floods.filter((f) => !ids.has(f.legendId));
      cleared.push(`rút ${cells.length} ô nước dâng của địch`);
      for (const p of [...d.pieces]) {
        if (
          p.kind === 'legend' &&
          p.slug === 'thuong-long' &&
          cells.includes(posKey(p.c, p.r)) &&
          terrainAtState(d, p.c, p.r) !== 'song' &&
          !protectedInDraft(d, p)
        ) {
          removePiece(d, p, { lost: false });
          cleared.push(`${pieceRef(p)} mắc cạn rời bàn`);
        }
      }
    }
    const enemyLinks = d.fateLinks.filter((l) => l.side === foeSide);
    if (enemyLinks.length > 0) {
      d.fateLinks = d.fateLinks.filter((l) => l.side !== foeSide);
      cleared.push(`gỡ ${enemyLinks.length} chỉ đỏ của địch`);
    }
    const enemyPlagues = d.plagues.filter((pl) => pl.side === foeSide);
    if (enemyPlagues.length > 0) {
      d.plagues = d.plagues.filter((pl) => pl.side !== foeSide);
      cleared.push(`chữa ${enemyPlagues.length} bệnh của địch`);
    }
    pushLegendEvent(d, {
      kind: 'ky-lan-dispel',
      side,
      legendSlug: 'ky-lan',
      legendId: legend.id,
      title: `KỲ LÂN ${SIDE_NAME[side].toUpperCase()} GIẢI HIỆU ỨNG BẤT LỢI`,
      lines: [
        cleared.length > 0
          ? `${legendRef(legend)} xuất hiện: ${cleared.join('; ')}. Kỳ Lân tan biến ngay.`
          : `${legendRef(legend)} xuất hiện nhưng không có hiệu ứng bất lợi nào để giải. Kỳ Lân tan biến ngay.`,
      ],
      highlights,
    });
    removePiece(d, legend, { lost: false });
    return transition(state, d);
  }

  // v0.12.0 — DJINN: ban đúng 1 điều ước rồi tan biến ngay.
  if (action.species === 'djinn') {
    const djinnAt = { c: legend.c, r: legend.r };
    removePiece(d, legend, { lost: false });
    if (action.wish === 'tai-nguyen') {
      const spiritGain =
        legendDetailNumber('djinn', 'wish', 'spiritGain') ?? 8;
      const energyBefore = d.energy[side];
      const spiritBefore = d.spirit[side];
      d.energy[side] = ENERGY_MAX;
      d.spirit[side] = Math.min(SPIRIT_MAX, d.spirit[side] + spiritGain);
      pushLegendEvent(d, {
        kind: 'djinn-wish',
        side,
        legendSlug: 'djinn',
        legendId: legend.id,
        title: `THẦN ĐÈN DJINN ${SIDE_NAME[side].toUpperCase()} BAN ƯỚC TÀI NGUYÊN`,
        lines: [
          `Ước tài nguyên: ⚡ ${energyBefore} → ${d.energy[side]} (đầy), 🔮 ${spiritBefore} → ${d.spirit[side]} (+${spiritGain}). Djinn tan biến.`,
        ],
        highlights: [hl(djinnAt.c, djinnAt.r, 'benefit', 'Djinn ban ước rồi tan biến')],
      });
    } else if (action.wish === 'hoi-sinh' && action.wishSpecies) {
      const cell = djinnReviveCell(state, side)!;
      const slug = action.wishSpecies;
      const idx = d.lostPieces[side].indexOf(slug);
      if (idx >= 0) d.lostPieces[side].splice(idx, 1);
      let id = `${side}:${slug}`;
      let n = 0;
      while (d.pieces.some((p) => p.id === id)) {
        n += 1;
        id = `${side}:${slug}:hs${n}`;
      }
      const revived: PieceState = {
        id,
        slug,
        side,
        kind: 'normal',
        c: cell.c,
        r: cell.r,
      };
      d.pieces.push(revived);
      pushLegendEvent(d, {
        kind: 'djinn-wish',
        side,
        legendSlug: 'djinn',
        legendId: legend.id,
        title: `THẦN ĐÈN DJINN ${SIDE_NAME[side].toUpperCase()} BAN ƯỚC HỒI SINH`,
        lines: [
          `Hồi sinh ${pieceRef(revived)} gần hang nhà — không bảo hộ, vị trí tự động. Djinn tan biến.`,
        ],
        highlights: [
          hl(djinnAt.c, djinnAt.r, 'source', 'Djinn ban ước rồi tan biến'),
          hl(cell.c, cell.r, 'benefit', 'Quân được Djinn hồi sinh'),
        ],
      });
    } else if (action.wish === 'trao-vi-tri' && action.wishTarget && action.wishPassenger) {
      const a = draftPieceAt(d, action.wishTarget.c, action.wishTarget.r)!;
      const b = draftPieceAt(d, action.wishPassenger.c, action.wishPassenger.r)!;
      const aBefore = { ...a };
      const bBefore = { ...b };
      const ac = a.c;
      const ar = a.r;
      a.c = b.c;
      a.r = b.r;
      b.c = ac;
      b.r = ar;
      burnEntryCheck(d, a);
      burnEntryCheck(d, b);
      if (a.kind === 'legend') afterLegendArrives(d, a);
      if (b.kind === 'legend') afterLegendArrives(d, b);
      pushLegendEvent(d, {
        kind: 'djinn-wish',
        side,
        legendSlug: 'djinn',
        legendId: legend.id,
        title: `THẦN ĐÈN DJINN ${SIDE_NAME[side].toUpperCase()} BAN ƯỚC TRÁO VỊ TRÍ`,
        lines: [
          `Tráo vị trí ${pieceRef(aBefore)} ↔ ${pieceRef(bBefore)}. Djinn tan biến.`,
        ],
        highlights: [
          hl(aBefore.c, aBefore.r, 'benefit', 'Ô tráo vị trí'),
          hl(bBefore.c, bBefore.r, 'benefit', 'Ô tráo vị trí'),
        ],
      });
    }
    return transition(state, d);
  }


  // v0.13.0 — THỔ ĐỊA: dời hang nhà một lần rồi tan biến ngay.
  if (action.species === 'tho-dia' && action.denTarget) {
    const oldDen = { ...d.dens[side] };
    const newDen = { ...action.denTarget };
    const occupant = draftPieceAt(d, newDen.c, newDen.r);
    d.dens[side] = newDen;
    pushLegendEvent(d, {
      kind: 'tho-dia-move-den',
      side,
      legendSlug: 'tho-dia',
      legendId: legend.id,
      title: `THỔ ĐỊA ${SIDE_NAME[side].toUpperCase()} DỜI HANG`,
      lines: [
        `Hang ${SIDE_NAME[side]} dời từ (${oldDen.c},${oldDen.r}) tới (${newDen.c},${newDen.r})${occupant ? ` — ${pieceRef(occupant)} coi như đã về hang` : ''}. Bẫy không đi theo, ô hang cũ thành đất thường. Thổ Địa tan biến.`,
      ],
      highlights: [
        hl(oldDen.c, oldDen.r, 'neutral', 'Hang cũ'),
        hl(newDen.c, newDen.r, 'benefit', 'Hang mới'),
      ],
    });
    removePiece(d, legend, { lost: false });
    return transition(state, d);
  }

  // v0.12.0 — THẦN SƯƠNG: thông báo sương bắt đầu (phía bị sương nhận
  // bản chung chung qua filterStateForViewer, không lộ ô xuất hiện).
  if (action.species === 'than-suong') {
    pushLegendEvent(d, {
      kind: 'fog-start',
      side,
      legendSlug: 'than-suong',
      legendId: legend.id,
      title: `THẦN SƯƠNG ${SIDE_NAME[side].toUpperCase()} GIÁNG SƯƠNG MÙ`,
      lines: [
        `${legendRef(legend)} xuất hiện tại (${legend.c},${legend.r}) — đối thủ chỉ còn thấy quân của mình tới khi Thần Sương rời bàn hoặc bị Kỳ Lân giải sương.`,
      ],
      highlights: [hl(legend.c, legend.r, 'source', 'Thần Sương vừa xuất hiện')],
    });
  }

  // Rùa cổ đại: đẩy lùi dây chuyền các quân ĐỊCH trong 8 ô xung quanh ngay khi xuất hiện.
  if (action.species === 'rua-co-dai') {
    turtleSummonPush(state, d, legend);
  }

  // Đế Giang vừa giáng lâm là nuốt ngay mọi quân kề không được bảo vệ
  // tuyệt đối — trước cả kiểm tra ô cháy của chính nó.
  if (action.species === 'de-giang') swallowAdjacent(d);

  // Thần thoại xuất hiện ngay trên ô đang cháy (vd tế đàn bị lửa Rồng đốt trước
  // đó) thì bị thiêu ngay như mọi quân bước vào — Rùa tự bảo vệ đồng minh chứ
  // không tự bảo vệ mình nên cũng không ngoại lệ.
  burnEntryCheck(d, legend);

  // Phượng hoàng: hồi sinh quân đã chọn — nhận bảo hộ Phượng GẮN VỚI CHÍNH
  // con Phượng này (v0.2.1): bảo hộ còn chừng nào Phượng còn trên bàn.
  if (action.revive) {
    const slug = action.revive.species;
    const idx = d.lostPieces[side].indexOf(slug);
    if (idx >= 0) d.lostPieces[side].splice(idx, 1);
    let id = `${side}:${slug}`;
    let n = 0;
    while (d.pieces.some((p) => p.id === id)) {
      n += 1;
      id = `${side}:${slug}:hs${n}`;
    }
    const revived: PieceState = {
      id,
      slug,
      side,
      kind: 'normal',
      c: action.revive.at.c,
      r: action.revive.at.r,
      guardedById: legend.id,
    };
    d.pieces.push(revived);
    burnEntryCheck(d, revived);
    pushLegendEvent(d, {
      kind: 'phoenix-revive',
      side,
      legendSlug: legend.slug,
      legendId: legend.id,
      title: `PHƯỢNG HOÀNG ${SIDE_NAME[side].toUpperCase()} HỒI SINH QUÂN`,
      lines: [
        `${legendRef(legend)} tại (${legend.c},${legend.r}), hồi sinh ${pieceRef(revived)} — được bảo vệ tuyệt đối khi Phượng còn trên bàn.`,
      ],
      highlights: [
        hl(legend.c, legend.r, 'source', 'Phượng Hoàng vừa xuất hiện'),
        hl(revived.c, revived.r, 'benefit', 'Quân được hồi sinh'),
      ],
    });
  }
  return transition(state, d);
}

function applySacrifice(state: GameState, action: SacrificeAction): GameState {
  if (!isFullMode(state.mode)) {
    throw new Error('Chế độ Cổ điển không có hiến tế.');
  }
  const piece = pieceAt(state, action.at.c, action.at.r);
  if (!piece || piece.side !== state.turn || piece.kind !== 'normal') {
    throw new Error('Chỉ hiến tế được quân thường của mình.');
  }
  if (altarOwnerAt(piece.c, piece.r, state.mode) !== piece.side) {
    throw new Error('Quân hiến tế phải đang đứng trên tế đàn của mình.');
  }
  if (isWaterCell(state, piece.c, piece.r)) {
    throw new Error('Tế đàn đang ngập nước bành trướng, mất tác dụng hiến tế.');
  }
  if (isImmobilized(state, piece)) {
    throw new Error('Quân này đang bị đứng im (kiệt sức / đóng băng), không hiến tế được.');
  }
  const d = makeDraft(state);
  const dp = draftPieceAt(d, action.at.c, action.at.r)!;
  const rank = pieceDef(dp.slug)?.rank ?? 0;
  removePiece(d, dp, { lost: true });
  d.spirit[piece.side] = Math.min(SPIRIT_MAX, d.spirit[piece.side] + rank);
  return transition(state, d);
}

function applyConvert(state: GameState, action: ConvertAction): GameState {
  void action;
  if (!isFullMode(state.mode)) {
    throw new Error('Chế độ Cổ điển không có đổi năng lượng.');
  }
  const side = state.turn;
  if (state.energy[side] < CONVERT_ENERGY_COST) {
    throw new Error(`Cần ⚡${CONVERT_ENERGY_COST} để đổi 1 linh khí.`);
  }
  if (state.spirit[side] >= SPIRIT_MAX) {
    throw new Error('Linh khí đã đầy, không đổi thêm được.');
  }
  // Thao tác miễn phí: không đổi lượt, không đếm lượt, không tính thắng/thua lại.
  return {
    ...state,
    energy: { ...state.energy, [side]: state.energy[side] - CONVERT_ENERGY_COST },
    spirit: {
      ...state.spirit,
      [side]: Math.min(SPIRIT_MAX, state.spirit[side] + CONVERT_SPIRIT_GAIN),
    },
  };
}

function areaOutcome(
  d: Draft,
  victims: readonly PieceState[],
  protectedPieces: readonly PieceState[],
): { lines: string[]; highlights: LegendEventHighlight[] } {
  const gone = victims.filter((p) => !d.pieces.some((q) => q.id === p.id));
  const escaped = victims.filter((p) =>
    d.pieces.some((q) => q.id === p.id),
  );
  return {
    lines: [
      ...(gone.length > 0
        ? [`Bị diệt: ${gone.map(pieceRef).join(', ')}.`]
        : ['Không quân nào bị diệt.']),
      ...(escaped.length > 0
        ? [`Thoát: ${escaped.map((p) => pieceRef(d.pieces.find((q) => q.id === p.id) ?? p)).join(', ')}.`]
        : []),
      ...(protectedPieces.length > 0
        ? [`Được bảo vệ tuyệt đối: ${protectedPieces.map(pieceRef).join(', ')}.`]
        : []),
    ],
    highlights: [
      ...gone.map((p) => hl(p.c, p.r, 'harm', 'Quân bị tiêu diệt')),
      ...protectedPieces.map((p) =>
        hl(p.c, p.r, 'protected', 'Được bảo vệ tuyệt đối'),
      ),
    ],
  };
}

function applySkill(state: GameState, action: SkillAction): GameState {
  if (!isFullMode(state.mode)) {
    throw new Error('Chế độ Cổ điển không có kỹ năng bá chủ.');
  }
  // v0.12.0/0.12.1: tự sát là hành động của quân thường bị buộc chỉ —
  // lao xuống sông chết đuối hoặc lao đầu vào thần thoại địch kề bên.
  if (action.skill === 'lao-xuong-song' || action.skill === 'lao-vao-than-thu') {
    const intoLegend = action.skill === 'lao-vao-than-thu';
    const piece = pieceAt(state, action.at.c, action.at.r);
    if (!piece || piece.side !== state.turn || piece.kind !== 'normal') {
      throw new Error('Chỉ quân nhà bị buộc chỉ đỏ mới lao xuống sông được.');
    }
    if (isImmobilized(state, piece)) {
      throw new Error('Quân này đang bị đứng im, không lao xuống sông được.');
    }
    const cells = intoLegend
      ? suicideLegendCells(state, piece)
      : suicideWaterCells(state, piece);
    const ok = cells.some(
      (c) => c.c === action.target?.c && c.r === action.target?.r,
    );
    if (!ok || !action.target) {
      throw new Error(
        intoLegend
          ? 'Chỉ lao vào được thần thoại địch kề bên khi đang bị buộc chỉ đỏ.'
          : 'Ô nước tự sát không hợp lệ (Chuột biết bơi không tự sát bằng nước được).',
      );
    }
    const d = makeDraft(state);
    const dp = draftPieceAt(d, piece.c, piece.r)!;
    const before = { ...dp };
    const targetPiece = draftPieceAt(d, action.target.c, action.target.r);
    if (!intoLegend) {
      dp.c = action.target.c;
      dp.r = action.target.r;
    }
    pushLegendEvent(d, {
      kind: 'fate-suicide',
      side: piece.side,
      legendSlug: 'nguyet-lao',
      title: intoLegend
        ? `${enginePieceName(piece.slug).toUpperCase()} ${SIDE_NAME[piece.side].toUpperCase()} LAO ĐẦU VÀO THẦN THOẠI ĐỊCH TỰ SÁT`
        : `${enginePieceName(piece.slug).toUpperCase()} ${SIDE_NAME[piece.side].toUpperCase()} LAO XUỐNG SÔNG TỰ SÁT`,
      lines: [
        intoLegend
          ? `${pieceRef(before)} lao đầu vào ${targetPiece ? legendRef(targetPiece) : 'thần thoại địch'} tự sát — thần thoại địch không hề hấn, chỉ đỏ kéo quân địch bị buộc chết cùng (trừ bảo vệ tuyệt đối).`
          : `${pieceRef(before)} lao xuống nước (${action.target.c},${action.target.r}) tự sát — chỉ đỏ kéo quân địch bị buộc chết cùng (trừ bảo vệ tuyệt đối).`,
      ],
      highlights: [
        hl(before.c, before.r, 'neutral', 'Ô quân tự sát rời đi'),
        hl(
          action.target.c,
          action.target.r,
          'harm',
          intoLegend ? 'Thần thoại địch bị lao vào' : 'Ô nước quân tự sát lao xuống',
        ),
      ],
    });
    destroyPiece(d, dp, undefined, {
      sourceSlug: 'nguyet-lao',
      sourceSide: piece.side,
      cause: intoLegend ? 'lao đầu vào thần thoại địch tự sát' : 'lao xuống sông tự sát',
    });
    return transition(state, d);
  }
  const legend = pieceAt(state, action.at.c, action.at.r);
  if (!legend || legend.kind !== 'legend' || legend.side !== state.turn) {
    throw new Error('Không có bá chủ của phe đang tới lượt ở ô kỹ năng.');
  }
  if (isImmobilized(state, legend)) {
    throw new Error('Bá chủ đang bị trói, không dùng kỹ năng được ở lượt này.');
  }
  const legal = skillActionsFor(state, legend).some(
    (a) =>
      a.skill === action.skill &&
      (a.target?.c ?? -1) === (action.target?.c ?? -1) &&
      (a.target?.r ?? -1) === (action.target?.r ?? -1) &&
      (a.passenger?.c ?? -1) === (action.passenger?.c ?? -1) &&
      (a.passenger?.r ?? -1) === (action.passenger?.r ?? -1) &&
      (a.entry?.c ?? -1) === (action.entry?.c ?? -1) &&
      (a.entry?.r ?? -1) === (action.entry?.r ?? -1) &&
      a.branch === action.branch &&
      a.species === action.species &&
      a.mode === action.mode &&
      a.dir === action.dir,
  );
  if (!legal) {
    throw new Error(`Kỹ năng "${action.skill}" không hợp lệ trong thế cờ này.`);
  }

  const d = makeDraft(state);
  const dl = draftPieceAt(d, action.at.c, action.at.r)!;
  const useSkill = (skill: string): void => {
    dl.skillsUsed = { ...dl.skillsUsed, [skill]: (dl.skillsUsed?.[skill] ?? 0) + 1 };
  };

  switch (action.skill) {
    case 'phun-lua': {
      useSkill('phun-lua');
      // v0.6.1 — 3 LỰA CHỌN dùng chung ĐÚNG 1 lần phun (khóa chéo):
      //  'vung-quanh': 8 ô xung quanh Rồng (luật v0.2, kèm ô cháy kéo dài).
      //  'duong-thang' (đính chính v0.6.1 — v0.6.0 làm SAI thành thập tự
      //  bắn cả hai dải cùng lúc): ĐƯỜNG THẲNG hủy diệt — MỘT dải duy nhất
      //  rộng fireBreath.crossWidth ô chạy SUỐT toàn bàn theo hướng dir:
      //  'doc' = dải các cột c−half..c+half × MỌI hàng (3×11); 'ngang' =
      //  dải các hàng r−half..r+half × MỌI cột (3×9). Rồng đứng ở TÂM dải
      //  (cột/hàng giữa là cột/hàng của Rồng; dải tự cắt ở biên bàn); quét
      //  mọi quân trong dải đã chọn (cả đồng minh và thần thoại khác, trừ
      //  chính Rồng và trừ BẢO VỆ TUYỆT ĐỐI) và KHÔNG để lại ô cháy.
      const fireCells: Pos[] = [];
      if (action.mode === 'duong-thang') {
        const width = legendDetailNumber('rong', 'fireBreath', 'crossWidth') ?? 3;
        const half = Math.floor(width / 2);
        const push = (c: number, r: number): void => {
          if (!inBounds(c, r, state.mode)) return;
          if (c === legend.c && r === legend.r) return; // ô của chính Rồng
          fireCells.push({ c, r });
        };
        if (action.dir === 'ngang') {
          for (let dr = -half; dr <= half; dr++) {
            for (let c = 0; c < boardCols(state.mode); c++) push(c, legend.r + dr);
          }
        } else {
          // dir 'doc' (legal check đã đảm bảo dir hợp lệ khi mode là duong-thang)
          for (let dc = -half; dc <= half; dc++) {
            for (let r = 0; r < boardRows(state.mode); r++) push(legend.c + dc, r);
          }
        }
      } else {
        for (let dc = -1; dc <= 1; dc++) {
          for (let dr = -1; dr <= 1; dr++) {
            if (dc === 0 && dr === 0) continue;
            const c = legend.c + dc;
            const r = legend.r + dr;
            if (inBounds(c, r, state.mode)) fireCells.push({ c, r });
          }
        }
      }
      // Thiêu diệt TỨC THÌ mọi quân trên các ô bị thiêu (thường + thần thoại, cả
      // hai phe, trừ chính Rồng — ô của Rồng không bao giờ nằm trong vùng lửa —
      // và trừ quân được BẢO VỆ TUYỆT ĐỐI: bảo hộ Phượng / hào quang Rùa).
      // v0.9.0: Hồ Ly trong vùng lửa xét đuôi thế mạng — ô thoát không
      // được nằm trong vùng lửa của chính đòn này (exclude = fireCells).
      const fireCellKeys = new Set(fireCells.map((p) => posKey(p.c, p.r)));
      const fireVictims: PieceState[] = [];
      const fireProtected: PieceState[] = [];
      for (const { c, r } of fireCells) {
        const occ = draftPieceAt(d, c, r);
        if (!occ) continue;
        if (protectedInDraft(d, occ)) {
          fireProtected.push({ ...occ });
          continue;
        }
        fireVictims.push({ ...occ });
        destroyPiece(d, occ, fireCellKeys, {
          attacker: { ...dl },
          cause: 'lửa Rồng',
        });
      }
      // v0.8.0: lửa Rồng ĐỐT RỪNG TẠO — từng ô rừng tạo trong vùng lửa bị
      // mất lớp rừng tạo (cả 3 lựa chọn phun). Rừng TỰ NHIÊN là địa hình:
      // không bị đốt (lớp tạo phủ trên rừng tự nhiên thì chỉ mất lớp tạo).
      const forestCellsBefore = d.legendForests.reduce(
        (n, f) => n + f.cells.length,
        0,
      );
      if (d.legendForests.length > 0) {
        const fireKeys = new Set(fireCells.map((p) => posKey(p.c, p.r)));
        d.legendForests = d.legendForests
          .map((f) => ({ ...f, cells: f.cells.filter((k) => !fireKeys.has(k)) }))
          .filter((f) => f.cells.length > 0);
        syncForestOrigins(d);
      }
      const forestCellsBurned =
        forestCellsBefore -
        d.legendForests.reduce((n, f) => n + f.cells.length, 0);
      // Lửa vẫn phá băng: có ô sông đóng băng trong vùng lửa → tan băng cả
      // nhánh đó (kèm hệ quả tan băng: quân không biết bơi đứng trên băng bị loại).
      const melted = new Set<RiverBranch>();
      for (const { c, r } of fireCells) {
        if (terrainAtState(state, c, r) !== 'song') continue;
        const branch = riverBranchAt(c, r, state.mode);
        if (branch && d.frozen[branch] && !melted.has(branch)) {
          melted.add(branch);
          meltBranch(d, branch, dl);
        }
      }
      // v0.3 — Ô CHÁY KÉO DÀI: các ô ĐẤT trúng lửa tiếp tục cháy
      // fireBreath.burnTurns ply (xem transition để biết cách đếm ngược).
      // Ô sông/ô nước không cháy (nước dập ngay); quân được bảo vệ tuyệt đối
      // đang đứng trên ô vẫn vô sự — ô cháy chỉ diệt quân BƯỚC VÀO sau này.
      // v0.11.1: 'vung-quanh' để ô cháy mọi ô đất trúng lửa; dải thẳng
      // để ô cháy ở TRỤC TRUNG TÂM của dải (hàng/cột của Rồng), hai biên
      // chỉ thiêu quân, không cháy kéo dài.
      {
        const burnTurns = legendDetailNumber('rong', 'fireBreath', 'burnTurns') ?? 2;
        const stNow = draftAsState(state, d);
        // v0.13.0: ô cháy bằng quy mô tấn công — dải cháy toàn bề ngang,
        // bao vây cháy cả 3×3 (gồm ô Rồng đứng, Rồng miễn nhiễm lửa).
        const burnCells =
          action.mode === 'duong-thang'
            ? fireCells
            : [...fireCells, { c: legend.c, r: legend.r }];
        for (const { c, r } of burnCells) {
          if (terrainAtState(state, c, r) === 'song') continue;
          if (terrainAtState(state, c, r) === 'hang') continue;
          if (isWaterCell(stNow, c, r)) continue;
          const key = posKey(c, r);
          d.burning = [
            ...d.burning.filter((b) => posKey(b.c, b.r) !== key),
            { c, r, owner: legend.side, turnsLeft: burnTurns },
          ];
          d.freshBurn.add(key);
        }
      }
      {
        const outcome = areaOutcome(d, fireVictims, fireProtected);
        const modeText =
          action.mode === 'duong-thang'
            ? action.dir === 'ngang'
              ? 'thẳng ngang (3 hàng)'
              : 'thẳng dọc (3 cột)'
            : 'quanh mình (8 ô kề)';
        pushLegendEvent(d, {
          kind: 'dragon-fire',
          side: dl.side,
          legendSlug: dl.slug,
          legendId: dl.id,
          title: `RỒNG ${SIDE_NAME[dl.side].toUpperCase()} PHUN LỬA`,
          lines: [
            `${legendRef(dl)} phun lửa ${modeText}.`,
            ...outcome.lines,
            ...(forestCellsBurned > 0
              ? [`Đốt mất ${forestCellsBurned} ô rừng tạo.`]
              : []),
            ...(melted.size > 0
              ? [`Tan băng ${melted.size} nhánh sông.`]
              : []),
            action.mode === 'duong-thang'
              ? 'Toàn bộ dải còn cháy tiếp.'
              : 'Ô đất trúng lửa còn cháy tiếp.',
          ],
          highlights: [
            hl(dl.c, dl.r, 'source', 'Rồng vừa phun lửa'),
            ...fireCells.map((p) => hl(p.c, p.r, 'harm', 'Ô trong vùng lửa')),
            ...outcome.highlights,
          ],
        });
      }
      break;
    }
    case 'dang-nuoc': {
      useSkill('dang-nuoc');
      // v0.11.3 THỦY TRIỀU DÂNG ĐOẠN BỜ 3 Ô (Nguyen chốt hướng 1+3,
      // thay dâng 1 ô của v0.11.2): target = tâm đoạn kề vùng nước,
      // dir = hướng đoạn ('ngang'/'doc'). Ô bẫy trong đoạn bất khả
      // xâm phạm giữ nguyên, các ô còn lại ngập thành nước thuộc vùng
      // diệt; địa hình ngập mất tác dụng như v0.11.2 (rừng nguyên thủy
      // biến mất lúc ngập, hồi khi nước rút; hang ngập thuộc vùng
      // diệt). Quân trên các ô vừa dâng chết đuối cả hai phe trừ BẢO
      // VỆ TUYỆT ĐỐI; Hồ Ly xét đuôi thế mạng, ô thoát ngoài toàn bộ
      // vùng nước của Thương Long.
      const center = action.target!;
      const segCells = floodSegmentCells(state, legend, center, action.dir ?? 'ngang');
      const zoneKeys = new Set(
        mosasaurZoneCells(state, legend).map((p) => posKey(p.c, p.r)),
      );
      for (const cell of segCells) zoneKeys.add(posKey(cell.c, cell.r));
      const floodVictims: PieceState[] = [];
      const floodProtected: PieceState[] = [];
      for (const cell of segCells) {
        const occ = draftPieceAt(d, cell.c, cell.r);
        if (!occ) continue;
        if (protectedInDraft(d, occ)) {
          floodProtected.push({ ...occ });
        } else {
          floodVictims.push({ ...occ });
          destroyPiece(d, occ, zoneKeys, {
            attacker: { ...dl },
            cause: 'thủy triều Thương Long',
          });
        }
      }
      const segKeys = new Set(segCells.map((p) => posKey(p.c, p.r)));
      const extinguished = d.burning.filter((b) =>
        segKeys.has(posKey(b.c, b.r)),
      ).length;
      d.burning = d.burning.filter((b) => !segKeys.has(posKey(b.c, b.r)));
      const newKeys = segCells.map((p) => posKey(p.c, p.r));
      d.floods = d.floods.some((f) => f.legendId === legend.id)
        ? d.floods.map((f) =>
            f.legendId === legend.id
              ? { ...f, cells: [...f.cells, ...newKeys] }
              : f,
          )
        : [...d.floods, { legendId: legend.id, cells: newKeys }];
      const territorySize = zoneKeys.size;
      const submerged: string[] = [];
      if (segCells.some((p) => isNaturalForest(state, p.c, p.r))) {
        submerged.push('rừng nguyên thủy biến mất trong lúc ngập');
      }
      if (segCells.some((p) => isCreatedForest(state, p.c, p.r))) {
        submerged.push('rừng tạo mất +1 cấp trong lúc ngập');
      }
      if (segCells.some((p) => terrainAtState(state, p.c, p.r) === 'hang')) {
        submerged.push('hang ngập thành nước thuộc vùng diệt');
      }
      if (segCells.some((p) => altarOwnerAt(p.c, p.r, state.mode))) {
        submerged.push('tế đàn mất tác dụng trong lúc ngập');
      }
      {
        const outcome = areaOutcome(d, floodVictims, floodProtected);
        pushLegendEvent(d, {
          kind: 'mosasaur-flood',
          side: dl.side,
          legendSlug: dl.slug,
          legendId: dl.id,
          title: `THƯƠNG LONG ${SIDE_NAME[dl.side].toUpperCase()} DÂNG THỦY TRIỀU`,
          lines: [
            `${legendRef(dl)} dâng thủy triều đoạn bờ ${action.dir === 'doc' ? 'dọc' : 'ngang'} tâm (${center.c},${center.r}) — ${segCells.length} ô ngập mới, vùng nước nay ${territorySize} ô.`,
            ...outcome.lines,
            ...(submerged.length > 0
              ? [`Địa hình bị ngập: ${submerged.join('; ')}.`]
              : []),
            ...(extinguished > 0 ? ['Dập tắt ô cháy bị ngập.'] : []),
          ],
          highlights: [
            hl(dl.c, dl.r, 'source', 'Thương Long vừa dâng thủy triều'),
            ...segCells.map((p) =>
              hl(p.c, p.r, 'neutral', 'Ô nước vừa bành trướng'),
            ),
            ...outcome.highlights,
          ],
        });
      }
      break;
    }
    case 'keo-moi': {
      useSkill('keo-moi');
      // v0.11.3 KÉO MỒI XUỐNG NƯỚC: quân địch thường (kể cả biến hình)
      // kề vùng nước của Thương Long bị kéo xuống nước chết đuối; bảo
      // vệ tuyệt đối miễn (đã lọc ở dragPreyTargets). Tính như một lần
      // bắt quân: tài nguyên ăn quân như đớp bờ. Tốn lượt.
      const preyAt = action.target!;
      const prey = draftPieceAt(d, preyAt.c, preyAt.r);
      if (!prey || prey.kind !== 'normal' || prey.side === legend.side) {
        throw new Error('Mồi kéo xuống nước không hợp lệ.');
      }
      const victim = { ...prey };
      captureNormal(d, prey, true);
      pushLegendEvent(d, {
        kind: 'mosasaur-drag',
        side: dl.side,
        legendSlug: dl.slug,
        legendId: dl.id,
        title: `THƯƠNG LONG ${SIDE_NAME[dl.side].toUpperCase()} KÉO MỒI XUỐNG NƯỚC`,
        lines: [
          `${legendRef(dl)} kéo ${pieceRef(victim)} từ bờ (${victim.c},${victim.r}) xuống nước chết đuối.`,
        ],
        highlights: [
          hl(dl.c, dl.r, 'source', 'Thương Long vừa kéo mồi'),
          hl(victim.c, victim.r, 'harm', 'Quân bị kéo xuống nước'),
        ],
      });
      break;
    }
    case 'dich-chuyen': {
      // Chim Lạc Việt (v0.8.0): dịch chuyển 1 quân đồng minh thường tới ô
      // đích (mọi ràng buộc đã kiểm ở skillActionsFor/teleportDestinations:
      // trừ hang/bẫy/ô địch, cùng môi trường, quân kiệt sức không vào
      // rừng). Kiểm lại đích trên draft cho chắc trước khi dời quân.
      useSkill('dich-chuyen');
      const passenger = action.passenger
        ? draftPieceAt(d, action.passenger.c, action.passenger.r)
        : undefined;
      if (!passenger || passenger.kind !== 'normal' || passenger.side !== legend.side) {
        throw new Error('Quân được chở phải là quân thường đồng minh.');
      }
      const dest = action.target!;
      const destOk = teleportDestinations(state, pieceAt(state, passenger.c, passenger.r)!).some(
        (p) => p.c === dest.c && p.r === dest.r,
      );
      if (!destOk) {
        throw new Error('Ô đích dịch chuyển không hợp lệ.');
      }
      const passengerBefore = { ...passenger };
      const birdAt = { c: dl.c, r: dl.r };
      passenger.c = dest.c;
      passenger.r = dest.r;
      burnEntryCheck(d, passenger);
      const passengerAlive = d.pieces.some((p) => p.id === passenger.id);
      if (d.pieces.some((p) => p.id === dl.id)) {
        removePiece(d, dl, { lost: false });
      }
      pushLegendEvent(d, {
        kind: 'lac-viet-teleport',
        side: dl.side,
        legendSlug: dl.slug,
        legendId: dl.id,
        title: `CHIM LẠC VIỆT ${SIDE_NAME[dl.side].toUpperCase()} DỊCH CHUYỂN QUÂN`,
        lines: [
          `${legendRef(dl)} đưa ${pieceRef(passengerBefore)} tới (${dest.c},${dest.r}) — ${passengerAlive ? 'sống' : 'bị thiêu ở ô cháy'}. Chim Lạc biến mất.`,
        ],
        highlights: [
          hl(birdAt.c, birdAt.r, 'source', 'Chim Lạc Việt trước khi biến mất'),
          hl(passengerBefore.c, passengerBefore.r, 'neutral', 'Ô quân được chở rời đi'),
          hl(dest.c, dest.r, passengerAlive ? 'benefit' : 'harm', 'Ô quân được chở đáp xuống'),
        ],
      });
      break;
    }
    case 'hoan-doi': {
      // Hồ Ly Chín Đuôi (v0.9.0, hồ sơ KHÓA 2026-12-09): đổi vị trí với
      // quân ở ô đích (mọi ràng buộc đã kiểm ở skillActionsFor/
      // swapTargets: toàn bàn, kể cả đồng minh + thần thoại khác, cùng
      // môi trường, trừ quân trong hang; bảo vệ tuyệt đối KHÔNG chặn —
      // hoán đổi không phải tác động ngoại lực). Trạng thái gắn theo id
      // (kiệt sức, bảo hộ Phượng, trói) đi theo quân.
      useSkill('hoan-doi');
      const target = action.target
        ? draftPieceAt(d, action.target.c, action.target.r)
        : undefined;
      if (!target || target.id === dl.id) {
        throw new Error('Quân hoán đổi không tồn tại.');
      }
      const foxBefore = { ...dl };
      const targetBefore = { ...target };
      const fromC = dl.c;
      const fromR = dl.r;
      dl.c = target.c;
      dl.r = target.r;
      target.c = fromC;
      target.r = fromR;
      burnEntryCheck(d, dl);
      burnEntryCheck(d, target);
      afterLegendArrives(d, dl);
      if (target.kind === 'legend') afterLegendArrives(d, target);
      {
        const foxNow = d.pieces.find((p) => p.id === dl.id);
        const targetNow = d.pieces.find((p) => p.id === target.id);
        pushLegendEvent(d, {
          kind: 'ho-ly-swap',
          side: dl.side,
          legendSlug: dl.slug,
          legendId: dl.id,
          title: `HỒ LY ${SIDE_NAME[dl.side].toUpperCase()} HOÁN ĐỔI VỊ TRÍ`,
          lines: [
            `${legendRef(foxBefore)} ↔ ${pieceRef(targetBefore)}.`,
            (foxNow
              ? `Hồ Ly ở (${foxNow.c},${foxNow.r})${foxNow.c !== targetBefore.c || foxNow.r !== targetBefore.r ? ' (cắt đuôi thoát ô cháy)' : ''}, còn ${foxNow.tailsLeft ?? 3} đuôi; `
              : 'Hồ Ly chết ở ô cháy; ') +
              (targetNow
                ? `${enginePieceName(targetBefore.slug)} ${SIDE_NAME[targetBefore.side]} ở (${targetNow.c},${targetNow.r}).`
                : `${enginePieceName(targetBefore.slug)} ${SIDE_NAME[targetBefore.side]} bị thiêu ở ô cháy.`),
          ],
          highlights: [
            hl(foxBefore.c, foxBefore.r, 'source', 'Ô Hồ Ly rời đi'),
            hl(targetBefore.c, targetBefore.r, 'benefit', 'Ô Hồ Ly hoán đổi tới'),
          ],
        });
      }
      break;
    }
    case 'hon-mang': {
      useSkill('hon-mang');
      resolveHonMang(d, dl);
      break;
    }
    case 'dao-hang': {
      // Địa Long (v0.11.0 cân bằng): đào cặp miệng hang mới — người chơi
      // chọn CẢ miệng vào (entry) LẪN miệng đích (target), mỗi miệng là
      // bất kỳ ô đất nào trừ bẫy/hang/sông và không trùng ô Địa Long
      // đang đứng (mọi ràng buộc đã kiểm ở skillActionsFor/
      // burrowMouthCells). Đào tốn lượt của nó; mỗi lượt nó ĐƯỢC CHỌN
      // đào cặp mới (cặp cũ sập, quân đang chờ mất trạng thái chờ) hoặc
      // giữ cặp cũ để làm việc khác. Hang tồn tại theo mạng của nó
      // (legendLeave gỡ khi nó rời bàn). Địa Long KHÔNG tự chui qua hang
      // của mình — chỉ quân thường/biến hình hai phe.
      useSkill('dao-hang');
      const mouthA = action.entry!;
      const mouthB = action.target!;
      const oldPair = d.burrows.find((b) => b.legendId === dl.id);
      const waitingGone = d.burrowWaiting
        .filter((w) => w.legendId === dl.id && w.pieceId !== dl.id)
        .map((w) => d.pieces.find((p) => p.id === w.pieceId))
        .filter((p): p is PieceState => !!p);
      d.burrowWaiting = d.burrowWaiting.filter((w) => w.legendId !== dl.id);
      d.burrows = [
        ...d.burrows.filter((b) => b.legendId !== dl.id),
        {
          legendId: dl.id,
          side: dl.side,
          a: { c: mouthA.c, r: mouthA.r },
          b: { c: mouthB.c, r: mouthB.r },
        },
      ];
      const blocker = draftPieceAt(d, mouthB.c, mouthB.r);
      pushLegendEvent(d, {
        kind: 'dia-long-dig',
        side: dl.side,
        legendSlug: dl.slug,
        legendId: dl.id,
        title: `ĐỊA LONG ${SIDE_NAME[dl.side].toUpperCase()} ĐÀO HANG`,
        lines: [
          `${legendRef(dl)} đào hang mới: miệng vào (${mouthA.c},${mouthA.r}) ↔ miệng đích (${mouthB.c},${mouthB.r}).`,
          ...(oldPair
            ? [`Hang cũ (${oldPair.a.c},${oldPair.a.r}) ↔ (${oldPair.b.c},${oldPair.b.r}) sập.`]
            : []),
          ...(waitingGone.length > 0
            ? [`Quân đang chờ mất trạng thái chờ: ${waitingGone.map(pieceRef).join(', ')}.`]
            : []),
          ...(blocker
            ? [`Miệng đích đang bị ${pieceRef(blocker)} đứng chặn.`]
            : []),
          'Quân thường/biến hình hai phe vào miệng hang sẽ chờ một lượt rồi chui sang; Địa Long không tự chui.',
        ],
        highlights: [
          hl(mouthA.c, mouthA.r, 'source', 'Miệng hang vào'),
          hl(mouthB.c, mouthB.r, 'benefit', 'Miệng hang đích'),
        ],
      });
      // v0.11.3 sửa lỗi Nguyen báo: quân thường đang ĐỨNG tại ô được đào
      // thành miệng hang (cả miệng vào lẫn miệng đích, cả hai phe) vào
      // trạng thái chờ ngay — lượt sau của chủ quân chui sang miệng kia
      // được, không cần tự bước ra rồi bước vào lại.
      for (const mouth of [mouthA, mouthB]) {
        const occ = draftPieceAt(d, mouth.c, mouth.r);
        if (occ && occ.kind === 'normal') {
          burrowEnter(d, occ, state.exhausted.includes(occ.id));
        }
      }
      break;
    }
    case 'ra-cau-do': {
      // Nhân Sư (v0.12.0): chọn câu đố chưa dùng bằng RNG trong state,
      // tạo câu đố chờ — lượt chuyển sang người bị đố để trả lời ngắt
      // lượt (không tốn lượt của họ), xong họ đi lượt thường.
      useSkill('ra-cau-do');
      const unused = RIDDLES.filter((r) => !d.usedRiddleIds.includes(r.id));
      const pool = unused.length > 0 ? unused : RIDDLES;
      // v0.13.0 phân tầng: dễ 20% / vừa 40% / khó trừu tượng 40%.
      const roll = drawChaos(d);
      const tier = roll < 0.2 ? 'de' : roll < 0.6 ? 'vua' : 'kho';
      const tierPool = pool.filter((r) => r.tier === tier);
      const pickPool = tierPool.length > 0 ? tierPool : pool;
      const riddle = pickPool[Math.floor(drawChaos(d) * pickPool.length)]!;
      d.usedRiddleIds.push(riddle.id);
      d.pendingRiddle = {
        legendId: dl.id,
        askerSide: dl.side,
        answerSide: otherSide(dl.side),
        riddleId: riddle.id,
        question: riddle.question,
        answers: [...riddle.answers],
        tier: riddle.tier,
        phase: 'answer',
      };
      pushLegendEvent(d, {
        kind: 'riddle-pose',
        side: dl.side,
        legendSlug: 'nhan-su',
        legendId: dl.id,
        title: `NHÂN SƯ ${SIDE_NAME[dl.side].toUpperCase()} RA CÂU ĐỐ`,
        lines: [
          `${legendRef(dl)} đố ${SIDE_NAME[otherSide(dl.side)]}: “${riddle.question}” — trả lời đúng Nhân Sư tan biến, sai phải chọn 1 quân của mình cho nó ăn thịt.`,
        ],
        highlights: [hl(dl.c, dl.r, 'source', 'Nhân Sư vừa ra câu đố')],
      });
      break;
    }
    case 'buoc-chi-do': {
      // Nguyệt Lão (v0.12.1): buộc chỉ đỏ ĐÚNG 1 lần duy nhất trong đời.
      if ((dl.skillsUsed?.['buoc-chi-do'] ?? 0) >= 1) {
        throw new Error('Nguyệt Lão đã buộc chỉ đỏ rồi — chỉ buộc được 1 lần duy nhất.');
      }
      useSkill('buoc-chi-do');
      const ally = action.target
        ? draftPieceAt(d, action.target.c, action.target.r)
        : undefined;
      const enemy = action.passenger
        ? draftPieceAt(d, action.passenger.c, action.passenger.r)
        : undefined;
      if (!ally || !enemy) throw new Error('Cặp quân buộc chỉ đỏ không tồn tại.');
      d.fateLinks.push({
        id: `${dl.id}:${state.ply}`,
        legendId: dl.id,
        side: dl.side,
        allyId: ally.id,
        enemyId: enemy.id,
      });
      pushLegendEvent(d, {
        kind: 'fate-link',
        side: dl.side,
        legendSlug: 'nguyet-lao',
        legendId: dl.id,
        title: `NGUYỆT LÃO ${SIDE_NAME[dl.side].toUpperCase()} BUỘC CHỈ ĐỎ`,
        lines: [
          `Chỉ đỏ nối ${pieceRef(ally)} ↔ ${pieceRef(enemy)}: một trong hai chết thì quân còn lại chết theo (trừ bảo vệ tuyệt đối). Quân nhà bị buộc kề nước được lao xuống sông tự sát kéo địch chết cùng.`,
        ],
        highlights: [
          hl(dl.c, dl.r, 'source', 'Nguyệt Lão vừa buộc chỉ đỏ'),
          hl(ally.c, ally.r, 'benefit', 'Quân nhà bị buộc chỉ đỏ'),
          hl(enemy.c, enemy.r, 'harm', 'Quân địch bị buộc chỉ đỏ'),
        ],
      });
      break;
    }
    case 'gieo-benh': {
      // Pesta (v0.12.1): gieo bệnh ĐÚNG 1 lần duy nhất trong đời.
      if ((dl.skillsUsed?.['gieo-benh'] ?? 0) >= 1) {
        throw new Error('Pesta đã gieo bệnh rồi — chỉ gieo được 1 lần duy nhất.');
      }
      useSkill('gieo-benh');
      const host = action.target
        ? draftPieceAt(d, action.target.c, action.target.r)
        : undefined;
      if (!host || host.side === dl.side || host.kind !== 'normal') {
        throw new Error('Vật chủ gieo bệnh không hợp lệ — độc Pesta chỉ tác dụng quân thường.');
      }
      const hostTurns =
        legendDetailNumber('pesta', 'plague', 'hostTurns') ?? 2;
      d.plagues.push({
        id: `${dl.id}:${state.ply}`,
        legendId: dl.id,
        side: dl.side,
        hostId: host.id,
        radius: 0,
        turnsLeft: hostTurns,
        seededPly: state.ply,
      });
      pushLegendEvent(d, {
        kind: 'plague-seed',
        side: dl.side,
        legendSlug: 'pesta',
        legendId: dl.id,
        title: `PESTA ${SIDE_NAME[dl.side].toUpperCase()} GIEO BỆNH`,
        lines: [
          `${legendRef(dl)} gieo bệnh lên ${pieceRef(host)}: vùng nhiễm lan bán kính +1 mỗi lượt của chủ Pesta (tối đa 1, vùng bao quanh 3×3), quân thường trong vùng chết ngay cả hai phe trừ bảo vệ tuyệt đối, thần thoại miễn độc; vật chủ chết sau ${hostTurns} lượt của chủ Pesta.`,
        ],
        highlights: [
          hl(dl.c, dl.r, 'source', 'Pesta vừa gieo bệnh'),
          hl(host.c, host.r, 'harm', 'Vật chủ bệnh Pesta'),
        ],
      });
      break;
    }
    default:
      throw new Error(`Kỹ năng "${action.skill}" chưa được cài.`);
  }
  return transition(state, d);
}

/**
 * CHUI HANG (v0.10.9): quân đang chờ tại miệng vào chui sang miệng đích
 * — tốn trọn lượt của quân đó. Miệng đích trống thì đáp sang; quân địch
 * thường chặn cấp hiệu dụng bằng/thấp hơn quân chờ bị ĂN luôn (cộng
 * ⚡/🔮 như nước ăn thường); chặn cứng (quân nhà/thần thoại/bảo vệ tuyệt
 * đối/cấp cao hơn/nước dâng phủ miệng) đã bị burrowTeleportInfo loại
 * khỏi hành động hợp lệ. Ô đích đang cháy vẫn thiêu quân chui sang như
 * mọi ô bước vào; Địa Long chui sang miệng trên bẫy địch thì bị trói.
 */
function applyBurrow(state: GameState, action: BurrowAction): GameState {
  if (!isFullMode(state.mode)) {
    throw new Error('Chế độ Cổ điển không có hang Địa Long.');
  }
  const piece = pieceAt(state, action.from.c, action.from.r);
  if (!piece) {
    throw new Error(`Không có quân ở ô (${action.from.c},${action.from.r}).`);
  }
  if (piece.side !== state.turn) {
    throw new Error('Chưa tới lượt của quân này.');
  }
  if (isImmobilized(state, piece)) {
    throw new Error(
      'Quân này đang bị đứng im (kiệt sức / đóng băng / trói), không chui hang được ở lượt này.',
    );
  }
  const info = burrowTeleportInfo(state, piece);
  if (!info || !info.can || info.exit.c !== action.to.c || info.exit.r !== action.to.r) {
    throw new Error(
      `Nước chui hang (${action.from.c},${action.from.r}) → (${action.to.c},${action.to.r}) không hợp lệ.`,
    );
  }
  const d = makeDraft(state);
  const dp = draftPieceAt(d, action.from.c, action.from.r)!;
  const blocker = draftPieceAt(d, action.to.c, action.to.r);
  const victim = blocker ? { ...blocker } : null;
  if (blocker) {
    // Quân chặn hợp lệ để ăn luôn là quân thường địch (thần thoại/bảo vệ
    // tuyệt đối đã chặn cứng ở burrowTeleportInfo).
    captureNormal(d, blocker, true);
  } else if (isFullMode(state.mode)) {
    addCappedEnergy(d, ENERGY_GAIN_MOVE);
  }
  d.burrowWaiting = d.burrowWaiting.filter((w) => w.pieceId !== dp.id);
  dp.c = action.to.c;
  dp.r = action.to.r;
  burnEntryCheck(d, dp); // miệng đích đang cháy: chui sang vẫn bị thiêu
  const alive = d.pieces.some((p) => p.id === dp.id);
  pushLegendEvent(d, {
    kind: 'burrow-transit',
    side: dp.side,
    legendSlug: 'dia-long',
    legendId: info.pair.legendId,
    title: `${enginePieceName(dp.slug).toUpperCase()} ${SIDE_NAME[dp.side].toUpperCase()} CHUI HANG ĐỊA LONG`,
    lines: [
      `${enginePieceName(dp.slug)} ${SIDE_NAME[dp.side]} chui hang (${action.from.c},${action.from.r}) → (${action.to.c},${action.to.r})` +
        (victim ? `, ăn luôn quân chặn ${pieceRef(victim)}` : '') +
        (alive ? '.' : ' — bị thiêu ở ô cháy miệng đích.'),
    ],
    highlights: [
      hl(action.from.c, action.from.r, 'neutral', 'Miệng hang vào'),
      hl(action.to.c, action.to.r, victim ? 'harm' : 'benefit', 'Miệng hang đích'),
    ],
  });
  if (dp.kind === 'legend') afterLegendArrives(d, dp);
  return transition(state, d);
}


/**
 * TRẢ LỜI CÂU ĐỐ Nhân Sư (v0.12.0) — hành động ngắt lượt, KHÔNG qua
 * transition (lượt vẫn của người bị đố, họ đi lượt thường ngay sau).
 * Đúng: Nhân Sư tan biến. Sai/hết giờ: pha chọn quân bị ăn, người bị đố
 * tự chọn 1 quân của mình (không bảo vệ tuyệt đối) cho Nhân Sư ăn thịt.
 */
function applyRiddle(state: GameState, action: RiddleAction): GameState {
  const pending = state.pendingRiddle;
  if (!pending) throw new Error('Không có câu đố nào đang chờ trả lời.');
  if (state.turn !== pending.answerSide) {
    throw new Error('Chưa tới lượt trả lời câu đố.');
  }
  const d = makeDraft(state);
  const sphinx = d.pieces.find((p) => p.id === pending.legendId);
  if (pending.phase === 'answer') {
    const given = (action.answer ?? '').trim();
    const correct = given.length > 0 && riddleAnswerMatches(given, pending.answers ?? []);
    const correctText = pending.answers?.[0] ?? '';
    if (correct) {
      d.pendingRiddle = null;
      pushLegendEvent(d, {
        kind: 'riddle-correct',
        side: pending.askerSide,
        legendSlug: 'nhan-su',
        legendId: pending.legendId,
        title: `${SIDE_NAME[pending.answerSide].toUpperCase()} TRẢ LỜI ĐÚNG — NHÂN SƯ TAN BIẾN`,
        lines: [
          `“${pending.question}” Đáp án đúng: ${correctText}. ${SIDE_NAME[pending.answerSide]} không mất quân nào, Nhân Sư tan biến ngay.`,
        ],
        highlights: sphinx
          ? [hl(sphinx.c, sphinx.r, 'benefit', 'Nhân Sư tan biến vì đáp đúng')]
          : [],
      });
      if (sphinx) removePiece(d, sphinx, { lost: false });
    } else {
      d.pendingRiddle = { ...pending, phase: 'sacrifice' };
      pushLegendEvent(d, {
        kind: 'riddle-wrong',
        side: pending.askerSide,
        legendSlug: 'nhan-su',
        legendId: pending.legendId,
        title: given.length === 0
          ? `${SIDE_NAME[pending.answerSide].toUpperCase()} HẾT GIỜ TRẢ LỜI CÂU ĐỐ`
          : `${SIDE_NAME[pending.answerSide].toUpperCase()} TRẢ LỜI SAI CÂU ĐỐ`,
        lines: [
          `“${pending.question}” Đáp án đúng: ${correctText}. ${SIDE_NAME[pending.answerSide]} phải chọn 1 quân của mình cho Nhân Sư ăn thịt.`,
        ],
        highlights: sphinx
          ? [hl(sphinx.c, sphinx.r, 'harm', 'Nhân Sư chờ ăn thịt quân bị chọn')]
          : [],
      });
    }
  } else {
    const victim = action.sacrificeAt
      ? draftPieceAt(d, action.sacrificeAt.c, action.sacrificeAt.r)
      : undefined;
    const candidates = d.pieces.filter(
      (p) => p.side === pending.answerSide && !protectedInDraft(d, p),
    );
    if (candidates.length > 0) {
      if (!victim || victim.side !== pending.answerSide || protectedInDraft(d, victim)) {
        throw new Error('Phải chọn 1 quân của mình (không bảo vệ tuyệt đối) cho Nhân Sư ăn thịt.');
      }
      const victimRef = { ...victim };
      d.pendingRiddle = null;
      pushLegendEvent(d, {
        kind: 'riddle-devour',
        side: pending.askerSide,
        legendSlug: 'nhan-su',
        legendId: pending.legendId,
        title: `NHÂN SƯ ${SIDE_NAME[pending.askerSide].toUpperCase()} ĂN THỊT QUÂN BỊ CHỌN`,
        lines: [
          `${SIDE_NAME[pending.answerSide]} chọn ${pieceRef(victimRef)} cho Nhân Sư ăn thịt.`,
        ],
        highlights: [
          ...(sphinx ? [hl(sphinx.c, sphinx.r, 'source', 'Nhân Sư ăn thịt')] : []),
          hl(victimRef.c, victimRef.r, 'harm', 'Quân bị Nhân Sư ăn thịt'),
        ],
      });
      destroyPiece(d, victim, undefined, {
        attacker: sphinx ? { ...sphinx } : undefined,
        sourceSlug: 'nhan-su',
        sourceSide: pending.askerSide,
        cause: 'Nhân Sư ăn thịt vì đáp sai câu đố',
      });
    } else {
      d.pendingRiddle = null;
      pushLegendEvent(d, {
        kind: 'riddle-devour',
        side: pending.askerSide,
        legendSlug: 'nhan-su',
        legendId: pending.legendId,
        title: 'NHÂN SƯ KHÔNG ĂN ĐƯỢC QUÂN NÀO',
        lines: [
          `${SIDE_NAME[pending.answerSide]} không còn quân nào không được bảo vệ tuyệt đối để Nhân Sư ăn thịt.`,
        ],
        highlights: sphinx
          ? [hl(sphinx.c, sphinx.r, 'neutral', 'Nhân Sư không ăn được quân nào')]
          : [],
      });
    }
  }
  swallowAdjacent(d);
  const next: GameState = {
    ...state,
    pieces: d.pieces,
    energy: d.energy,
    spirit: d.spirit,
    burning: d.burning,
    floods: d.floods,
    frozen: d.frozen,
    frozenBy: d.frozenBy,
    frozenTurns: d.frozenTurns,
    rooted: [...d.rooted, ...d.newlyRooted],
    summonedSpecies: d.summonedSpecies,
    lostPieces: d.lostPieces,
    pendingRebirths: d.pendingRebirths,
    escalated: d.escalated,
    escalatedPly: state.escalatedPly ?? (d.escalated ? state.ply : null),
    legendForests: d.legendForests,
    forestOrigins: d.forestOrigins,
    burrows: d.burrows,
    burrowWaiting: d.burrowWaiting,
    rngState: d.rngState,
    chaosEvents: d.chaosEvents,
    legendEvents: d.legendEvents,
    fateLinks: d.fateLinks,
    plagues: d.plagues,
    dispels: d.dispels,
    pendingRiddle: d.pendingRiddle,
    usedRiddleIds: d.usedRiddleIds,
    winner: null,
  };
  return { ...next, winner: getWinner(next) };
}

/**
 * BỎ QUA LƯỢT (v0.3): chỉ hợp lệ khi phe đang tới lượt có 0 hành động hợp lệ.
 * Chạy qua transition() như một hành động thật — trừ tồn tại thần thoại của phe
 * vừa "đi", đếm ngược ô cháy, vùng diệt Thương Long, linh khí thụ động cho phe
 * kế… đều chạy đủ — rồi tăng bộ đếm pass liên tiếp; đạt PASS_DRAW_LIMIT thì
 * ván HÒA với lý do 'pass-draw' (hai bên cùng bí nước).
 */
function applyPass(state: GameState): GameState {
  if (legalActions(state).length > 0) {
    throw new Error('Chỉ bỏ qua lượt được khi không còn nước đi hợp lệ nào.');
  }
  const d = makeDraft(state);
  const next = transition(state, d);
  const passes = state.consecutivePasses + 1;
  const withPasses: GameState = { ...next, consecutivePasses: passes };
  if (passes >= PASS_DRAW_LIMIT && !withPasses.winner) {
    return { ...withPasses, winner: { winner: 'draw', reason: 'pass-draw' } };
  }
  return withPasses;
}

/**
 * Áp dụng một hành động. Ném Error nếu hành động không hợp lệ
 * (ván đã kết thúc, không có quân ở ô đi, chưa tới lượt, ô đích không đi được,
 * quân bị đứng im, thiếu năng lượng/linh khí, hình dạng/loài/kỹ năng sai…).
 * Riêng 'convert' là thao tác miễn phí: không đổi lượt, gọi nhiều lần được.
 * 'pass' (v0.3) chỉ hợp lệ khi phe tới lượt không còn hành động hợp lệ nào.
 */
export function applyAction(state: GameState, action: Action): GameState {
  if (state.winner) throw new Error('Ván đã kết thúc, không đi thêm được.');
  const gate = deGiangGatePiece(state);
  if (gate && action.type !== 'convert' && action.type !== 'riddle') {
    const isRoll =
      action.type === 'move' && action.from.c === gate.c && action.from.r === gate.r;
    const isFlip =
      action.type === 'skill' &&
      action.skill === 'hon-mang' &&
      action.at.c === gate.c &&
      action.at.r === gate.r;
    if (!isRoll && !isFlip) {
      throw new Error(
        'Lượt này thuộc về Đế Giang: chỉ tự phân giải hoặc lăn chính nó.',
      );
    }
  }
  switch (action.type) {
    case 'move':
      return applyMove(state, action);
    case 'transform':
      return applyTransform(state, action);
    case 'summon':
      return applySummon(state, action);
    case 'sacrifice':
      return applySacrifice(state, action);
    case 'skill':
      return applySkill(state, action);
    case 'burrow':
      return applyBurrow(state, action);
    case 'riddle':
      return applyRiddle(state, action);
    case 'convert':
      return applyConvert(state, action);
    case 'pass':
      return applyPass(state);
  }
}
