// Luật BÁ CHỦ (GDD §5–§6) — sinh nước đi/ăn/đấu, ô triệu hồi, hiến tế và kỹ năng.
// Engine thuần TypeScript, không DOM; mọi con số đọc từ config/rules.json qua rules.ts.
// Việc THỰC THI các hành động nằm ở apply.ts; file này chỉ SINH hành động hợp lệ.

import {
  LEGENDS,
  ROWS,
  altarCells,
  altarOwnerAt,
  denAdjacentCells,
  elementBeats,
  inBounds,
  legendDef,
  legendDetailNumber,
  pieceDef,
  riverCells,
  terrainAt,
  LOWER_POWER_ATTACKER_DIES,
  type RiverBranch,
} from './rules';
import {
  pieceAt,
  posKey,
  type Action,
  type GameState,
  type PieceState,
  type Pos,
  type Side,
  type SkillAction,
} from './state';
import {
  effectiveRank,
  isBurningCell,
  isImmobilized,
  isProtectedByAura,
  isWaterCell,
} from './moves';

const DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Bá chủ của phe `side` đang trên bàn (tối đa 1 theo GDD §5.2), nếu có. */
export function legendOnBoard(state: GameState, side: Side): PieceState | undefined {
  return state.pieces.find((p) => p.kind === 'legend' && p.side === side);
}

/**
 * Bá chủ `legend` có ăn được quân thường `target` không (GDD §6.2–§6.3):
 * ăn bất kể cấp, trừ — đạt maxCaptures, hào quang Rùa bảo vệ, giới hạn riêng của loài
 * (Phượng không ăn quân có cấp hiệu lực ≥ cannotCaptureRankAtLeast).
 */
export function canLegendCapture(
  state: GameState,
  legend: PieceState,
  target: PieceState,
): boolean {
  const def = legendDef(legend.slug);
  if (!def || target.kind !== 'normal' || target.side === legend.side) return false;
  if ((legend.capturesUsed ?? 0) >= def.maxCaptures) return false;
  if (isProtectedByAura(state, target)) return false;
  if (legend.slug === 'phuong-hoang') {
    const limit = legendDetailNumber('phuong-hoang', 'cannotCaptureRankAtLeast');
    if (limit !== undefined && effectiveRank(state, target) >= limit) return false;
  }
  return true;
}

export type DuelOutcome = 'attacker-wins' | 'both-die' | 'attacker-dies' | 'illegal';

/**
 * Kết quả khi bá chủ `attacker` tấn công bá chủ `defender` (GDD §6.4):
 * khắc hệ → thắng bất kể Uy lực; bị khắc → nước đi không hợp lệ ('illegal');
 * không liên quan/cùng hệ → so Uy lực, bằng nhau cùng biến mất,
 * thấp hơn thì [MẶC ĐỊNH] kẻ tấn công biến mất.
 */
export function duelOutcome(attacker: PieceState, defender: PieceState): DuelOutcome {
  const da = legendDef(attacker.slug);
  const db = legendDef(defender.slug);
  if (!da || !db) return 'illegal';
  if (elementBeats(da.element, db.element)) return 'attacker-wins';
  if (elementBeats(db.element, da.element)) return 'illegal';
  if (da.power > db.power) return 'attacker-wins';
  if (da.power < db.power) return LOWER_POWER_ATTACKER_DIES ? 'attacker-dies' : 'illegal';
  return 'both-die';
}

type WaterPolicy = 'no-water' | 'water-only';
type Landing = 'empty' | 'capture' | 'duel';

/** Phân loại ô đáp của một bá chủ: đi được (trống/ăn/đấu) hay bị chặn (null). */
function classifyLanding(
  state: GameState,
  piece: PieceState,
  c: number,
  r: number,
  water: WaterPolicy,
): Landing | null {
  if (!inBounds(c, r)) return null;
  if (isBurningCell(state, c, r)) return null; // ô cháy cấm mọi quân bước vào
  const t = terrainAt(c, r);
  if (t === 'nui' || t === 'hang') return null; // bá chủ không vào núi, không vào hang
  const w = isWaterCell(state, c, r);
  if (water === 'no-water' && w) return null;
  if (water === 'water-only' && !w) return null;
  const occ = pieceAt(state, c, r);
  if (!occ) return 'empty';
  if (occ.side === piece.side) return null;
  if (occ.kind === 'legend') {
    return duelOutcome(piece, occ) === 'illegal' ? null : 'duel';
  }
  return canLegendCapture(state, piece, occ) ? 'capture' : null;
}

/** Ô đích đi/ăn/đấu của một bá chủ theo cách đi của loài nó (GDD §6.3, §6.5). */
export function legendMoveTargets(state: GameState, piece: PieceState): Pos[] {
  const out: Pos[] = [];
  const push = (c: number, r: number, water: WaterPolicy): void => {
    if (classifyLanding(state, piece, c, r, water) !== null) out.push({ c, r });
  };

  switch (piece.slug) {
    case 'rua-co-dai':
      return []; // Rùa bất động (move.type = 'immobile')
    case 'rong':
    case 'phuong-hoang': {
      // Bay thẳng ≤ maxSteps ô, bay QUA mọi vật cản — chỉ ô đáp mới xét chặn.
      const maxSteps =
        legendDetailNumber(piece.slug, 'move', 'maxSteps') ?? (piece.slug === 'rong' ? 3 : 2);
      for (const [dc, dr] of DIRS) {
        for (let s = 1; s <= maxSteps; s++) {
          push(piece.c + dc * s, piece.r + dr * s, 'no-water');
        }
      }
      return out;
    }
    case 'thuong-long': {
      // Chỉ ở dưới nước, bơi ≤ maxSteps ô qua các ô nước liên tiếp (bị quân chặn đường).
      const maxSteps = legendDetailNumber('thuong-long', 'move', 'maxSteps') ?? 2;
      const seen = new Set<string>([posKey(piece.c, piece.r)]);
      let frontier: Pos[] = [{ c: piece.c, r: piece.r }];
      for (let step = 1; step <= maxSteps; step++) {
        const next: Pos[] = [];
        for (const cell of frontier) {
          for (const [dc, dr] of DIRS) {
            const c = cell.c + dc;
            const r = cell.r + dr;
            const key = posKey(c, r);
            if (seen.has(key)) continue;
            seen.add(key);
            const landing = classifyLanding(state, piece, c, r, 'water-only');
            if (landing === null) continue;
            out.push({ c, r });
            if (landing === 'empty') next.push({ c, r }); // chỉ bơi tiếp qua ô trống
          }
        }
        frontier = next;
      }
      return out;
    }
    default: {
      // t-rex, ma-mut-bang: đi bộ 1 ô (Ma mút đi được trên băng — băng tính như đất).
      for (const [dc, dr] of DIRS) {
        push(piece.c + dc, piece.r + dr, 'no-water');
      }
      return out;
    }
  }
}

/**
 * Các ô xuất hiện hợp lệ của một loài bá chủ cho phe `side` (GDD §5.2 + §6.5):
 * rỗng nếu loài đã gọi, phe đã có bá chủ (kể cả Phượng đang chờ tái sinh),
 * hoặc không đủ linh khí. Mặc định: tế đàn trống của mình; Rùa thêm ô trống kề hang mình;
 * Thương long: bất kỳ ô sông trống chưa đóng băng.
 */
export function spawnCells(state: GameState, side: Side, species: string): Pos[] {
  const def = legendDef(species);
  if (!def) return [];
  if (state.summonedSpecies[side].includes(species)) return [];
  if (legendOnBoard(state, side)) return [];
  if (state.pendingRebirths.some((p) => p.side === side)) return [];
  if (state.spirit[side] < def.cost) return [];
  const free = (c: number, r: number): boolean =>
    !pieceAt(state, c, r) && !isBurningCell(state, c, r);
  if (species === 'thuong-long') {
    return riverCells().filter(({ c, r }) => isWaterCell(state, c, r) && free(c, r));
  }
  if (species === 'rua-co-dai') {
    return [...altarCells(side), ...denAdjacentCells(side)].filter(({ c, r }) => free(c, r));
  }
  return altarCells(side).filter(({ c, r }) => free(c, r));
}

/** Số lần còn dùng của 1 kỹ năng có giới hạn; Infinity nếu kỹ năng không giới hạn lần. */
export function skillUsesLeft(state: GameState, legend: PieceState, skill: string): number {
  const used = legend.skillsUsed?.[skill] ?? 0;
  const limit = ((): number | undefined => {
    switch (skill) {
      case 'phun-lua':
        return legendDetailNumber('rong', 'fireBreath', 'uses');
      case 'hoi-sinh':
        return legendDetailNumber('phuong-hoang', 'revive', 'uses');
      case 'dang-nuoc':
        return legendDetailNumber('thuong-long', 'flood', 'uses');
      case 'dong-bang-song':
        return legendDetailNumber('ma-mut-bang', 'freezeRiver', 'uses');
      case 'dong-bang-quan':
        return legendDetailNumber('ma-mut-bang', 'freezePiece', 'uses');
      default:
        return undefined; // 'lao', 'dop': không giới hạn
    }
  })();
  void state;
  return limit === undefined ? Infinity : Math.max(0, limit - used);
}

/** Ô đất có cho T-Rex BƯỚC/ĐÁP không (không xét quân đứng trên ô). */
function stepLandable(state: GameState, c: number, r: number): boolean {
  if (!inBounds(c, r) || isBurningCell(state, c, r)) return false;
  const t = terrainAt(c, r);
  if (t === 'nui' || t === 'hang') return false;
  return !isWaterCell(state, c, r);
}

/** Quân `piece` có bị ĐẨY vào ô (c, r) được không (luật đẩy của Lao — GDD §6.5). */
function canPushInto(state: GameState, piece: PieceState, c: number, r: number): boolean {
  if (!inBounds(c, r) || isBurningCell(state, c, r)) return false;
  const t = terrainAt(c, r);
  if (t === 'nui' || t === 'hang') return false; // mép/núi/hang → không đẩy được
  if (pieceAt(state, c, r)) return false; // có quân khác → không đẩy được
  if (isWaterCell(state, c, r) && !pieceDef(piece.slug)?.swim) return false;
  return true;
}

/** Hành động Lao của T-Rex theo 1 hướng, null nếu hướng đó không lao được. */
function chargeAction(
  state: GameState,
  trex: PieceState,
  dc: number,
  dr: number,
): SkillAction | null {
  const at = { c: trex.c, r: trex.r };
  const c1 = { c: trex.c + dc, r: trex.r + dr };
  const c2 = { c: trex.c + dc * 2, r: trex.r + dr * 2 };
  if (!inBounds(c2.c, c2.r)) return null;
  const occ1 = pieceAt(state, c1.c, c1.r);
  if (occ1) {
    // Quân đầu tiên trên đường: bá chủ hoặc quân mình thì chặn hẳn hướng này.
    if (occ1.kind === 'legend' || occ1.side === trex.side) return null;
    // Quân thường địch ở ô 1: T-Rex đáp vào ô 1 (ô này phải là đất T-Rex đứng được).
    if (!stepLandable(state, c1.c, c1.r)) return null;
    if (canPushInto(state, occ1, c2.c, c2.r)) {
      return { type: 'skill', at, skill: 'lao', target: { ...c1 } };
    }
    // Không đẩy được → ăn (tính vào maxCaptures; hào quang chặn thì không lao hướng này).
    return canLegendCapture(state, trex, occ1)
      ? { type: 'skill', at, skill: 'lao', target: { ...c1 } }
      : null;
  }
  // Ô 1 trống: T-Rex phải bước qua được ô 1 và đáp được ô 2.
  if (!stepLandable(state, c1.c, c1.r)) return null;
  const occ2 = pieceAt(state, c2.c, c2.r);
  if (occ2) {
    if (occ2.kind === 'legend' || occ2.side === trex.side) return null;
    if (!stepLandable(state, c2.c, c2.r)) return null;
    const c3 = { c: trex.c + dc * 3, r: trex.r + dr * 3 };
    if (canPushInto(state, occ2, c3.c, c3.r)) {
      return { type: 'skill', at, skill: 'lao', target: { ...c2 } };
    }
    return canLegendCapture(state, trex, occ2)
      ? { type: 'skill', at, skill: 'lao', target: { ...c2 } }
      : null;
  }
  if (!stepLandable(state, c2.c, c2.r)) return null;
  return { type: 'skill', at, skill: 'lao', target: { ...c2 } };
}

/** Mọi hành động kỹ năng hợp lệ của một bá chủ (GDD §6.5). */
export function skillActionsFor(state: GameState, legend: PieceState): SkillAction[] {
  const out: SkillAction[] = [];
  const at = { c: legend.c, r: legend.r };
  const left = (skill: string): boolean => skillUsesLeft(state, legend, skill) > 0;

  switch (legend.slug) {
    case 'rong': {
      if (left('phun-lua')) {
        // 3 ô hàng ngang ngay phía trước (hướng về phe địch) — còn ít nhất 1 ô trên bàn.
        const frontR = legend.r + (legend.side === 'm' ? -1 : 1);
        if (frontR >= 0 && frontR < ROWS) {
          out.push({ type: 'skill', at, skill: 'phun-lua' });
        }
      }
      break;
    }
    case 'phuong-hoang': {
      if (left('hoi-sinh')) {
        const lost = [...new Set(state.lostPieces[legend.side])];
        const cells = denAdjacentCells(legend.side).filter(
          ({ c, r }) => !pieceAt(state, c, r) && !isBurningCell(state, c, r),
        );
        for (const species of lost) {
          for (const target of cells) {
            out.push({ type: 'skill', at, skill: 'hoi-sinh', species, target });
          }
        }
      }
      break;
    }
    case 't-rex': {
      for (const [dc, dr] of DIRS) {
        const a = chargeAction(state, legend, dc, dr);
        if (a) out.push(a);
      }
      break;
    }
    case 'thuong-long': {
      // Đớp: ăn quân thường địch ở ô ĐẤT kề, Thương long ở yên.
      for (const [dc, dr] of DIRS) {
        const c = legend.c + dc;
        const r = legend.r + dr;
        if (!inBounds(c, r) || isWaterCell(state, c, r)) continue;
        const occ = pieceAt(state, c, r);
        if (occ && canLegendCapture(state, legend, occ)) {
          out.push({ type: 'skill', at, skill: 'dop', target: { c, r } });
        }
      }
      // Dâng nước: cặp ô đất ngay trên (hàng 3) hoặc dưới (hàng 7) một nhánh sông.
      if (left('dang-nuoc')) {
        for (const branch of ['L', 'R'] as RiverBranch[]) {
          const def = riverCells(branch);
          const cols = [...new Set(def.map((p) => p.c))].sort((a, b) => a - b);
          for (const row of [3, 7]) {
            const cells = cols.map((c) => ({ c, r: row }));
            const ok = cells.every(({ c, r }) => {
              if (terrainAt(c, r) === 'song') return false;
              if (state.floods.some((f) => f.cells.includes(posKey(c, r)))) return false;
              const occ = pieceAt(state, c, r);
              return !occ || (occ.kind === 'normal' && occ.slug === 'chuot');
            });
            if (ok) {
              out.push({
                type: 'skill',
                at,
                skill: 'dang-nuoc',
                branch,
                target: { c: cols[0]!, r: row },
              });
            }
          }
        }
      }
      break;
    }
    case 'ma-mut-bang': {
      if (left('dong-bang-song')) {
        for (const branch of ['L', 'R'] as RiverBranch[]) {
          if (!state.frozen[branch]) {
            out.push({ type: 'skill', at, skill: 'dong-bang-song', branch });
          }
        }
      }
      if (left('dong-bang-quan')) {
        for (const [dc, dr] of DIRS) {
          const c = legend.c + dc;
          const r = legend.r + dr;
          if (!inBounds(c, r)) continue;
          const occ = pieceAt(state, c, r);
          if (occ && occ.kind === 'normal' && occ.side !== legend.side) {
            out.push({ type: 'skill', at, skill: 'dong-bang-quan', target: { c, r } });
          }
        }
      }
      break;
    }
    default:
      break; // Rùa không có kỹ năng chủ động (hào quang là bị động)
  }
  return out;
}

/**
 * Các hành động bá chủ KHÔNG phải 'move': triệu hồi, hiến tế, kỹ năng —
 * legalActions (moves.ts) cộng thêm vào ở mode 'beastmorph'.
 */
export function generateLegendActions(state: GameState): Action[] {
  const out: Action[] = [];
  const side = state.turn;
  // Triệu hồi (GDD §5.2)
  for (const species of Object.keys(LEGENDS)) {
    for (const at of spawnCells(state, side, species)) {
      out.push({ type: 'summon', species, at });
    }
  }
  // Hiến tế: quân thường của mình đứng trên tế đàn của mình (GDD §5.1)
  for (const p of state.pieces) {
    if (p.side !== side || p.kind !== 'normal') continue;
    if (altarOwnerAt(p.c, p.r) === side) {
      out.push({ type: 'sacrifice', at: { c: p.c, r: p.r } });
    }
  }
  // Kỹ năng của bá chủ phe mình đang trên bàn (bá chủ bị trói thì không dùng được)
  const legend = legendOnBoard(state, side);
  if (legend && !isImmobilized(state, legend)) {
    out.push(...skillActionsFor(state, legend));
  }
  return out;
}
