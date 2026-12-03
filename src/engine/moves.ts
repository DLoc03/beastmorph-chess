// Sinh nước đi hợp lệ cho Cờ Thú cổ điển (GDD §2–§3): đi 1 ô ngang/dọc, ăn quân,
// Chuột bơi, Sư tử/Hổ nhảy sông, bẫy làm cấp hiệu lực = 0, cấm vào núi và hang của mình.

import {
  ELEPHANT_SLUG,
  RAT_SLUG,
  TURN_LIMIT_PER_SIDE,
  denOwnerAt,
  inBounds,
  pieceDef,
  riverBranchAt,
  terrainAt,
  trapOwnerAt,
} from './rules';
import {
  pieceAt,
  type GameState,
  type MoveAction,
  type PieceState,
  type Pos,
} from './state';

/** Ô (c, r) có đang là NƯỚC thật không (sông chưa đóng băng). Ô băng tính như đất. */
export function isWaterCell(state: GameState, c: number, r: number): boolean {
  if (terrainAt(c, r) !== 'song') return false;
  const branch = riverBranchAt(c, r);
  return !(branch !== null && state.frozen[branch]);
}

/**
 * Cấp hiệu lực khi xét ăn quân (GDD §3): quân đứng trên bẫy của địch thì cấp = 0.
 * (Ô cháy −2 cấp thuộc GĐ3 — lửa của Rồng, chưa có ở GĐ1.)
 */
export function effectiveRank(state: GameState, piece: PieceState): number {
  const trapOwner = trapOwnerAt(piece.c, piece.r);
  if (trapOwner && trapOwner !== piece.side) return 0;
  return pieceDef(piece.slug)?.rank ?? 0;
}

/** Quân `attacker` có ăn được quân `defender` không, theo GDD §3. */
export function canCapture(state: GameState, attacker: PieceState, defender: PieceState): boolean {
  if (defender.side === attacker.side) return false;
  // Luật nước/bờ: một quân dưới nước và một quân trên bờ không ăn được nhau (GDD §3.4).
  const atkWater = isWaterCell(state, attacker.c, attacker.r);
  const defWater = isWaterCell(state, defender.c, defender.r);
  if (atkWater !== defWater) return false;
  // Luật đặc biệt theo loài, không theo cấp hiệu lực (GDD §3.3).
  if (attacker.slug === RAT_SLUG && defender.slug === ELEPHANT_SLUG) return true;
  if (attacker.slug === ELEPHANT_SLUG && defender.slug === RAT_SLUG) return false;
  return effectiveRank(state, attacker) >= effectiveRank(state, defender);
}

const DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Mọi ô đích hợp lệ của một quân trong trạng thái hiện tại. */
export function movesForPiece(state: GameState, piece: PieceState): Pos[] {
  const def = pieceDef(piece.slug);
  if (!def) return [];
  const out: Pos[] = [];

  // Ô đất (hoặc băng): trống thì đi vào, có địch thì xét ăn.
  const tryLand = (c: number, r: number): void => {
    const occ = pieceAt(state, c, r);
    if (!occ) out.push({ c, r });
    else if (occ.side !== piece.side && canCapture(state, piece, occ)) out.push({ c, r });
  };
  // Ô có phải ô cấm vào vì địa hình (núi, hang của mình) không.
  const isForbiddenTerrain = (c: number, r: number): boolean => {
    if (terrainAt(c, r) === 'nui') return true;
    if (terrainAt(c, r) === 'hang' && denOwnerAt(c, r) === piece.side) return true;
    return false;
  };

  // Đi 1 ô ngang/dọc
  for (const [dc, dr] of DIRS) {
    const nc = piece.c + dc;
    const nr = piece.r + dr;
    if (!inBounds(nc, nr) || isForbiddenTerrain(nc, nr)) continue;
    if (isWaterCell(state, nc, nr)) {
      // Chỉ quân biết bơi (Chuột) mới xuống nước; Sư tử/Hổ xử lý bằng nước nhảy bên dưới.
      if (def.swim) tryLand(nc, nr);
      continue;
    }
    tryLand(nc, nr);
  }

  // Sư tử/Hổ nhảy qua sông (GDD §3.5): quét thẳng qua các ô nước liên tiếp,
  // bị chặn nếu có Chuột (bất kỳ phe nào) nằm trên đường nhảy.
  if (def.jumpRiver) {
    for (const [dc, dr] of DIRS) {
      let c = piece.c + dc;
      let r = piece.r + dr;
      if (!inBounds(c, r) || !isWaterCell(state, c, r)) continue;
      let blocked = false;
      while (inBounds(c, r) && isWaterCell(state, c, r)) {
        const p = pieceAt(state, c, r);
        if (p && p.slug === RAT_SLUG) blocked = true;
        c += dc;
        r += dr;
      }
      // (c, r) giờ là ô đáp sau sông
      if (blocked || !inBounds(c, r) || isForbiddenTerrain(c, r) || isWaterCell(state, c, r)) {
        continue;
      }
      tryLand(c, r);
    }
  }

  return out;
}

/** Vị trí đã kết thúc ván (chưa cần biết ai thắng) — dùng để legalActions trả []. */
function isTerminal(state: GameState): boolean {
  let hasM = false;
  let hasO = false;
  for (const p of state.pieces) {
    if (p.side === 'm') hasM = true;
    else hasO = true;
    const den = denOwnerAt(p.c, p.r);
    if (den && den !== p.side) return true; // đã có quân vào hang địch
  }
  if (!hasM || !hasO) return true;
  if (
    state.turnsPlayed.m >= TURN_LIMIT_PER_SIDE &&
    state.turnsPlayed.o >= TURN_LIMIT_PER_SIDE
  ) {
    return true;
  }
  return false;
}

/** Mọi hành động hợp lệ của phe đang tới lượt. GĐ1 chỉ sinh hành động 'move'. */
export function legalActions(state: GameState): MoveAction[] {
  if (state.winner || isTerminal(state)) return [];
  const out: MoveAction[] = [];
  for (const p of state.pieces) {
    if (p.side !== state.turn) continue;
    for (const to of movesForPiece(state, p)) {
      out.push({ type: 'move', from: { c: p.c, r: p.r }, to });
    }
  }
  return out;
}
