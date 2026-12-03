// Thực thi hành động lên state — luôn trả state MỚI, không mutate state cũ (GDD §10).
// GĐ2: cộng năng lượng theo GDD §4.1 và hành động 'transform' theo §4.2.
// GĐ3: linh khí (§5), triệu hồi/hiến tế/kỹ năng/đấu bá chủ (§6) và thứ tự một lượt
// đầy đủ (§7) — mọi hệ quả dây chuyền (tan băng, phá băng, nước rút, tái sinh…)
// được xử lý trên một BẢN NHÁP (draft) nội bộ rồi chốt thành state mới ở transition().

import {
  isBurningCell,
  isExhausted,
  isImmobilized,
  isWaterCell,
  movesForPiece,
  transformMovesForPiece,
} from './moves';
import { duelOutcome, skillActionsFor, spawnCells } from './legends';
import {
  CAPTURE_COSTS_LIFETIME,
  CONVERT_ENERGY_COST,
  CONVERT_SPIRIT_GAIN,
  ENERGY_GAIN_MOVE,
  ENERGY_GAIN_ON_LOSS,
  ENERGY_MAX,
  ENERGY_MAX_GAIN_PER_TURN,
  FLYER_LEGENDS,
  SPIRIT_CAPTURE_BONUS,
  SPIRIT_CAPTURE_MIN_RANK,
  SPIRIT_MAX,
  SPIRIT_PASSIVE_PER_TURN,
  SPIRIT_REACTION,
  altarCells,
  altarOwnerAt,
  captureEnergyGain,
  inBounds,
  legendDef,
  legendDetailNumber,
  pieceDef,
  riverBranchAt,
  riverCells,
  terrainAt,
  trapOwnerAt,
  transformTier,
  type RiverBranch,
} from './rules';
import { getWinner } from './win';
import {
  otherSide,
  pieceAt,
  posKey,
  type Action,
  type BurningCell,
  type ConvertAction,
  type FloodState,
  type GameState,
  type MoveAction,
  type PendingRebirth,
  type PieceState,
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
  /** Năng lượng phe hành động đã thực cộng từ nguồn bị trần +3/lượt (đi/ăn). */
  gained: number;
  cappedGainUsed: number;
}

function makeDraft(state: GameState): Draft {
  return {
    mode: state.mode,
    actor: state.turn,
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
    gained: 0,
    cappedGainUsed: 0,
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
  };
}

function draftPieceAt(d: Draft, c: number, r: number): PieceState | undefined {
  return d.pieces.find((p) => p.c === c && p.r === r);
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
  if (piece.kind === 'legend') legendLeave(d, piece);
}

/** Quân này có sống được khi ô dưới chân biến thành nước không (bơi / bay / Thương long). */
function canSurviveWater(piece: PieceState): boolean {
  if (piece.kind === 'normal') return pieceDef(piece.slug)?.swim === true;
  return piece.slug === 'thuong-long' || FLYER_LEGENDS.includes(piece.slug);
}

/** Tan một nhánh băng: quân không biết bơi đang đứng trên băng bị loại (cả hai phe). */
function meltBranch(d: Draft, branch: RiverBranch): void {
  d.frozen[branch] = false;
  d.frozenBy[branch] = null;
  const cells = riverCells(branch);
  for (const p of [...d.pieces]) {
    if (!cells.some(({ c, r }) => c === p.c && r === p.r)) continue;
    if (canSurviveWater(p)) continue;
    removePiece(d, p, { lost: p.kind === 'normal' });
  }
}

/** Đóng băng một nhánh sông: Thương long đang ở trong nhánh đó bị hạ (Băng khắc Nước). */
function freezeBranch(d: Draft, branch: RiverBranch, byId: string): void {
  d.frozen[branch] = true;
  d.frozenBy[branch] = byId;
  const cells = riverCells(branch);
  for (const p of [...d.pieces]) {
    if (p.kind !== 'legend' || p.slug !== 'thuong-long') continue;
    if (cells.some(({ c, r }) => c === p.c && r === p.r)) {
      removePiece(d, p, { lost: false });
    }
  }
}

/** Hệ quả khi một bá chủ rời bàn: Ma mút → băng của nó tan; Thương long → nước dâng rút. */
function legendLeave(d: Draft, legend: PieceState): void {
  if (legend.slug === 'ma-mut-bang') {
    for (const branch of ['L', 'R'] as RiverBranch[]) {
      if (d.frozenBy[branch] === legend.id) meltBranch(d, branch);
    }
  }
  if (legend.slug === 'thuong-long') {
    const removedCells = d.floods
      .filter((f) => f.legendId === legend.id)
      .flatMap((f) => [...f.cells]);
    d.floods = d.floods.filter((f) => f.legendId !== legend.id);
    // Thương long khác đang bơi trong vùng nước vừa rút thì bị mắc cạn.
    for (const p of [...d.pieces]) {
      if (p.kind !== 'legend' || p.slug !== 'thuong-long') continue;
      if (!removedCells.includes(posKey(p.c, p.r))) continue;
      const stillWater = d.floods.some((f) => f.cells.includes(posKey(p.c, p.r)));
      if (!stillWater && terrainAt(p.c, p.r) !== 'song') {
        removePiece(d, p, { lost: false });
      }
    }
  }
}

/**
 * Xử lý một quân THƯỜNG bị ăn (mọi hình thức: đi thường, biến hình, bá chủ ăn,
 * Đớp, Lao-đẩy-hủy): vào danh sách đã mất, đền +1⚡ cho phe mất quân,
 * cộng ⚡ theo công thức ăn (nếu `grantEnergy`) và +3🔮 nếu cấp ≥ ngưỡng (GDD §5.1).
 */
function captureNormal(d: Draft, target: PieceState, grantEnergy: boolean): void {
  const rank = pieceDef(target.slug)?.rank ?? 0;
  const victimSide = target.side;
  removePiece(d, target, { lost: true });
  if (d.mode !== 'beastmorph') return;
  d.energy[victimSide] = Math.min(ENERGY_MAX, d.energy[victimSide] + ENERGY_GAIN_ON_LOSS);
  if (grantEnergy) addCappedEnergy(d, captureEnergyGain(rank));
  if (rank >= SPIRIT_CAPTURE_MIN_RANK) {
    d.spirit[d.actor] = Math.min(SPIRIT_MAX, d.spirit[d.actor] + SPIRIT_CAPTURE_BONUS);
  }
}

/** Sau khi bá chủ ăn 1 quân thường: +1 lần ăn, −1 lượt tồn tại; về 0 thì biến mất ngay. */
function legendCaptureAccounting(d: Draft, legend: PieceState): void {
  legend.capturesUsed = (legend.capturesUsed ?? 0) + 1;
  legend.lifetimeLeft = (legend.lifetimeLeft ?? 0) - CAPTURE_COSTS_LIFETIME;
  if (legend.lifetimeLeft <= 0 && d.pieces.some((p) => p.id === legend.id)) {
    removePiece(d, legend, { lost: false });
  }
}

/**
 * Một bá chủ bị HẠ TRONG ĐẤU (GDD §6.4): riêng Phượng hoàng còn Tái sinh thì
 * chuyển sang chờ tái sinh thay vì rời bàn hẳn (vẫn chiếm suất 1 bá chủ).
 */
function duelKill(d: Draft, legend: PieceState): void {
  if (legend.slug === 'phuong-hoang') {
    const rebirthUses = legendDetailNumber('phuong-hoang', 'rebirth', 'uses') ?? 1;
    if ((legend.skillsUsed?.['tai-sinh'] ?? 0) < rebirthUses) {
      d.pendingRebirths.push({
        side: legend.side,
        turnsLeft: legendDetailNumber('phuong-hoang', 'rebirth', 'afterOwnTurns') ?? 2,
        skillsUsed: { ...legend.skillsUsed, 'tai-sinh': rebirthUses },
      });
      d.pieces = d.pieces.filter((p) => p.id !== legend.id);
      delete d.frozenTurns[legend.id];
      return;
    }
  }
  removePiece(d, legend, { lost: false });
}

/** Sau khi bá chủ đáp xuống ô mới: vào bẫy địch → trói; Phượng đáp ô băng → phá băng nhánh. */
function afterLegendArrives(state: GameState, d: Draft, legend: PieceState): void {
  void state;
  if (!d.pieces.some((p) => p.id === legend.id)) return;
  const trapOwner = trapOwnerAt(legend.c, legend.r);
  if (trapOwner && trapOwner !== legend.side) {
    d.newlyRooted.push(legend.id);
  }
  if (legend.slug === 'phuong-hoang') {
    const branch = riverBranchAt(legend.c, legend.r);
    if (branch && d.frozen[branch]) meltBranch(d, branch);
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

  // Cuối lượt (bước 5): trừ 1 lượt tồn tại cho bá chủ của phe vừa đi —
  // trừ khi nó vừa xuất hiện trong chính hành động này (lifetimeStartsNextOwnTurn).
  const actorLegend = d.pieces.find((p) => p.kind === 'legend' && p.side === actor);
  if (actorLegend && actorLegend.summonedPly !== state.ply) {
    actorLegend.lifetimeLeft = (actorLegend.lifetimeLeft ?? 0) - 1;
    if (actorLegend.lifetimeLeft <= 0) {
      removePiece(d, actorLegend, { lost: false });
    }
  }

  // Hết hạn ở ranh giới lượt (bước 1 của lượt kế, áp trước khi đối thủ hành động):
  // - đóng băng quân của phe vừa đi giảm 1 (đếm theo lượt của chủ quân);
  for (const p of d.pieces) {
    if (p.side !== actor) continue;
    const ft = d.frozenTurns[p.id];
    if (ft !== undefined) {
      if (ft <= 1) delete d.frozenTurns[p.id];
      else d.frozenTurns[p.id] = ft - 1;
    }
  }
  // - lửa của phe KẾ TIẾP (đối thủ của phe vừa đi) cháy hết 1 lượt của chủ lửa ấy…
  //   lửa tồn tại qua số lượt CỦA ĐỐI THỦ của chủ lửa: mỗi lượt đối thủ đi xong thì −1.
  d.burning = d.burning
    .map((b) => (b.owner !== actor ? { ...b, turnsLeft: b.turnsLeft - 1 } : b))
    .filter((b) => b.turnsLeft > 0);

  // Kiệt sức: giữ quân của đối thủ + quân không còn trên bàn bị loại; cộng quân vừa biến hình.
  const exhausted = state.exhausted.filter((id) => {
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
    rooted,
    exhausted,
    summonedSpecies: d.summonedSpecies,
    lostPieces: d.lostPieces,
    pendingRebirths: d.pendingRebirths,
    energyGainedThisTurn: d.gained,
    turn: nextSide,
    turnsPlayed: {
      ...state.turnsPlayed,
      [actor]: state.turnsPlayed[actor] + 1,
    },
    ply: state.ply + 1,
    winner: null,
  };

  // Đầu lượt của phe kế tiếp (bước 1–2 của §7): linh khí thụ động + đếm ngược tái sinh.
  if (next.mode === 'beastmorph') {
    next.spirit = {
      ...next.spirit,
      [nextSide]: Math.min(SPIRIT_MAX, next.spirit[nextSide] + SPIRIT_PASSIVE_PER_TURN),
    };
    const pending = next.pendingRebirths.find((p) => p.side === nextSide);
    if (pending) {
      if (pending.turnsLeft > 0) {
        next.pendingRebirths = next.pendingRebirths.map((p) =>
          p.side === nextSide ? { ...p, turnsLeft: p.turnsLeft - 1 } : p,
        );
      } else {
        // Tới lúc tái sinh: về tế đàn trống của phe mình với số lượt tồn tại của tái sinh.
        const altar = altarCells(nextSide).find(
          ({ c, r }) =>
            !next.pieces.some((p) => p.c === c && p.r === r) &&
            !next.burning.some((b) => b.c === c && b.r === r),
        );
        if (altar) {
          const lifetime =
            legendDetailNumber('phuong-hoang', 'rebirth', 'lifetime') ?? 2;
          next.pieces = [
            ...next.pieces,
            {
              id: `${nextSide}:legend:phuong-hoang`,
              slug: 'phuong-hoang',
              side: nextSide,
              kind: 'legend' as const,
              c: altar.c,
              r: altar.r,
              lifetimeLeft: lifetime,
              capturesUsed: 0,
              skillsUsed: pending.skillsUsed,
              summonedPly: next.ply,
            },
          ];
          next.pendingRebirths = next.pendingRebirths.filter(
            (p) => p.side !== nextSide,
          );
        }
      }
    }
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
    if (target && target.kind === 'legend') {
      // ——— ĐẤU bá chủ (GDD §6.4): không tính ăn tối đa, không trừ tồn tại ———
      const outcome = duelOutcome(piece, target);
      if (outcome === 'attacker-wins' || outcome === 'both-die') {
        duelKill(d, target);
      }
      if (outcome === 'attacker-wins') {
        dp.c = action.to.c;
        dp.r = action.to.r;
        afterLegendArrives(state, d, dp);
      } else if (outcome === 'both-die') {
        duelKill(d, dp);
      } else if (outcome === 'attacker-dies') {
        duelKill(d, dp);
      }
      return transition(state, d);
    }
    if (target) {
      // Bá chủ ăn quân thường: bất kể cấp, −1 tồn tại, tính ăn tối đa (đã chặn ở sinh nước).
      captureNormal(d, target, true);
      dp.c = action.to.c;
      dp.r = action.to.r;
      legendCaptureAccounting(d, dp);
      afterLegendArrives(state, d, dp);
      return transition(state, d);
    }
    dp.c = action.to.c;
    dp.r = action.to.r;
    afterLegendArrives(state, d, dp);
    return transition(state, d);
  }

  // ——— Quân thường ———
  if (target) {
    captureNormal(d, target, true);
  } else if (state.mode === 'beastmorph') {
    addCappedEnergy(d, ENERGY_GAIN_MOVE);
  }
  dp.c = action.to.c;
  dp.r = action.to.r;
  return transition(state, d);
}

function applyTransform(state: GameState, action: TransformAction): GameState {
  if (state.mode !== 'beastmorph') {
    throw new Error('Chế độ Cổ điển không có biến hình.');
  }
  const tier = transformTier(action.form);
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
  if (isExhausted(state, piece)) {
    throw new Error('Quân này đang kiệt sức, không đi được ở lượt này.');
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
  const target = draftPieceAt(d, action.to.c, action.to.r);
  // Dùng biến hình: năng lượng của phe đi VỀ 0; nước biến hình KHÔNG cộng năng lượng
  // kể cả khi ăn quân (transformMoveGivesEnergy = false) — nhưng vẫn cộng linh khí
  // nếu ăn quân cấp ≥ 5 và vẫn đền +1⚡ cho phe mất quân (trong captureNormal).
  d.energy[piece.side] = 0;
  if (target) captureNormal(d, target, false);
  dp.c = action.to.c;
  dp.r = action.to.r;
  return transition(state, d, piece.id);
}

function applySummon(state: GameState, action: SummonAction): GameState {
  if (state.mode !== 'beastmorph') {
    throw new Error('Chế độ Cổ điển không có triệu hồi.');
  }
  const def = legendDef(action.species);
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
  };
  d.pieces.push(legend);

  // Gầm của T-Rex (tự động khi xuất hiện): quân thường địch cấp ≤ maxRank ở 8 ô kề
  // bị đóng băng trong số lượt của chủ chúng (GDD §6.5).
  if (action.species === 't-rex') {
    const maxRank = legendDetailNumber('t-rex', 'roarOnSummon', 'maxRank') ?? 4;
    const turns = legendDetailNumber('t-rex', 'roarOnSummon', 'freezeOwnerTurns') ?? 1;
    for (const p of d.pieces) {
      if (p.kind !== 'normal' || p.side === side) continue;
      if (Math.max(Math.abs(p.c - legend.c), Math.abs(p.r - legend.r)) > 1) continue;
      if ((pieceDef(p.slug)?.rank ?? 0) <= maxRank) {
        d.frozenTurns[p.id] = turns;
      }
    }
  }
  return transition(state, d);
}

function applySacrifice(state: GameState, action: SacrificeAction): GameState {
  if (state.mode !== 'beastmorph') {
    throw new Error('Chế độ Cổ điển không có hiến tế.');
  }
  const piece = pieceAt(state, action.at.c, action.at.r);
  if (!piece || piece.side !== state.turn || piece.kind !== 'normal') {
    throw new Error('Chỉ hiến tế được quân thường của mình.');
  }
  if (altarOwnerAt(piece.c, piece.r) !== piece.side) {
    throw new Error('Quân hiến tế phải đang đứng trên tế đàn của mình.');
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
  if (state.mode !== 'beastmorph') {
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

/** Quân `piece` có bị ĐẨY vào ô (c, r) được không — bản ở apply (đọc trên draft). */
function canPushIntoDraft(state: GameState, d: Draft, piece: PieceState, c: number, r: number): boolean {
  const st = draftAsState(state, d);
  if (!inBounds(c, r)) return false;
  if (isBurningCell(st, c, r)) return false;
  const t = terrainAt(c, r);
  if (t === 'nui' || t === 'hang') return false;
  if (draftPieceAt(d, c, r)) return false;
  if (isWaterCell(st, c, r) && !pieceDef(piece.slug)?.swim) return false;
  return true;
}

function applySkill(state: GameState, action: SkillAction): GameState {
  if (state.mode !== 'beastmorph') {
    throw new Error('Chế độ Cổ điển không có kỹ năng bá chủ.');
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
      a.branch === action.branch &&
      a.species === action.species,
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
      const frontR = legend.r + (legend.side === 'm' ? -1 : 1);
      const turns = legendDetailNumber('rong', 'fireBreath', 'burnOpponentTurns') ?? 2;
      const melted = new Set<RiverBranch>();
      for (const c of [legend.c - 1, legend.c, legend.c + 1]) {
        if (!inBounds(c, frontR)) continue;
        const branch = riverBranchAt(c, frontR);
        if (branch && d.frozen[branch]) {
          // Lửa trúng ô băng → phá băng cả nhánh (kèm hệ quả tan băng).
          if (!melted.has(branch)) {
            melted.add(branch);
            meltBranch(d, branch);
          }
          continue;
        }
        const st = draftAsState(state, d);
        if (isWaterCell(st, c, frontR)) continue; // lửa không cháy trên mặt nước
        d.burning = [
          ...d.burning.filter((b) => !(b.c === c && b.r === frontR)),
          { c, r: frontR, owner: legend.side, turnsLeft: turns },
        ];
      }
      break;
    }
    case 'hoi-sinh': {
      useSkill('hoi-sinh');
      const slug = action.species!;
      const target = action.target!;
      const idx = d.lostPieces[legend.side].indexOf(slug);
      if (idx >= 0) d.lostPieces[legend.side].splice(idx, 1);
      let id = `${legend.side}:${slug}`;
      let n = 0;
      while (d.pieces.some((p) => p.id === id)) {
        n += 1;
        id = `${legend.side}:${slug}:hs${n}`;
      }
      d.pieces.push({
        id,
        slug,
        side: legend.side,
        kind: 'normal',
        c: target.c,
        r: target.r,
      });
      break;
    }
    case 'lao': {
      const target = action.target!;
      const dc = Math.sign(target.c - legend.c);
      const dr = Math.sign(target.r - legend.r);
      const c1 = { c: legend.c + dc, r: legend.r + dr };
      const c2 = { c: legend.c + dc * 2, r: legend.r + dr * 2 };
      const occ1 = draftPieceAt(d, c1.c, c1.r);
      const occ2 = draftPieceAt(d, c2.c, c2.r);
      const enemy = occ1 && occ1.kind === 'normal' && occ1.side !== legend.side
        ? { piece: occ1, at: c1, pushTo: c2 }
        : occ2 && occ2.kind === 'normal' && occ2.side !== legend.side
          ? { piece: occ2, at: c2, pushTo: { c: legend.c + dc * 3, r: legend.r + dr * 3 } }
          : null;
      if (enemy) {
        if (canPushIntoDraft(state, d, enemy.piece, enemy.pushTo.c, enemy.pushTo.r)) {
          enemy.piece.c = enemy.pushTo.c;
          enemy.piece.r = enemy.pushTo.r;
        } else {
          captureNormal(d, enemy.piece, true);
          legendCaptureAccounting(d, dl);
        }
      }
      if (d.pieces.some((p) => p.id === dl.id)) {
        dl.c = target.c;
        dl.r = target.r;
        afterLegendArrives(state, d, dl);
      }
      break;
    }
    case 'dop': {
      const target = draftPieceAt(d, action.target!.c, action.target!.r)!;
      captureNormal(d, target, true);
      legendCaptureAccounting(d, dl);
      break;
    }
    case 'dang-nuoc': {
      useSkill('dang-nuoc');
      const branch = action.branch!;
      const row = action.target!.r;
      const cells = riverCells(branch)
        .map((p) => p.c)
        .filter((v, i, a) => a.indexOf(v) === i)
        .map((c) => posKey(c, row));
      d.floods = [...d.floods, { legendId: legend.id, cells }];
      break;
    }
    case 'dong-bang-song': {
      useSkill('dong-bang-song');
      freezeBranch(d, action.branch!, legend.id);
      break;
    }
    case 'dong-bang-quan': {
      useSkill('dong-bang-quan');
      const target = draftPieceAt(d, action.target!.c, action.target!.r)!;
      const turns = legendDetailNumber('ma-mut-bang', 'freezePiece', 'ownerTurns') ?? 2;
      d.frozenTurns[target.id] = turns;
      break;
    }
    default:
      throw new Error(`Kỹ năng "${action.skill}" chưa được cài.`);
  }
  return transition(state, d);
}

/**
 * Áp dụng một hành động. Ném Error nếu hành động không hợp lệ
 * (ván đã kết thúc, không có quân ở ô đi, chưa tới lượt, ô đích không đi được,
 * quân bị đứng im, thiếu năng lượng/linh khí, hình dạng/loài/kỹ năng sai…).
 * Riêng 'convert' là thao tác miễn phí: không đổi lượt, gọi nhiều lần được.
 */
export function applyAction(state: GameState, action: Action): GameState {
  if (state.winner) throw new Error('Ván đã kết thúc, không đi thêm được.');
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
    case 'convert':
      return applyConvert(state, action);
  }
}
