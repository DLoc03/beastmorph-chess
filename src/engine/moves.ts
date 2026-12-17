// Sinh nước đi hợp lệ cho Cờ Thú cổ điển (GDD §2–§3): đi 1 ô ngang/dọc, ăn quân,
// Chuột bơi, Sư tử/Hổ nhảy sông, bẫy làm cấp hiệu lực = 0, cấm vào hang của mình.
// v0.2: bỏ địa hình núi; biến hình thêm rào cản môi trường nước/đất (A2) + 3 hình mới.
// v0.5: roster 12 hình (thêm Vua, Tượng tướng, Sĩ, Hương Xa, Alfil; Kim rút
// khỏi roster nhưng luật đi của Kim vẫn sinh ở đây cho ván đang dở) + A1:
// quân trượt vô hạn bị BẪY ĐỊCH chặn (không đáp, không trượt qua).

import {
  ELEPHANT_SLUG,
  PHAO_FLIES_OVER_RIVER,
  RAT_SLUG,
  TRANSFORM_SAME_ENV_REQUIRED,
  TRANSFORM_TIERS,
  denOwnerAt,
  forestRankBonus,
  inBounds,
  isFullMode,
  isOwnHalf,
  legendDetailNumber,
  pieceDef,
  riverBranchAt,
  terrainAt,
  transformTierWithLegacy,
  trapOwnerAt,
  turnLimitFor,
} from './rules';
import {
  isAnyForest,
  isNaturalForest,
  otherSide,
  pieceAt,
  posKey,
  stateIndex,
  type Action,
  type GameState,
  type PieceState,
  type Pos,
} from './state';
import {
  burrowTeleportAction,
  generateLegendActions,
  legendMoveActions,
  legendMoveTargets,
} from './legends';

/** Ô (c, r) có đang là NƯỚC thật không (sông chưa đóng băng, hoặc ô nước dâng). Ô băng tính như đất. */
export function isWaterCell(state: GameState, c: number, r: number): boolean {
  if (isFloodedCell(state, c, r)) return true;
  if (terrainAt(c, r, state.mode) !== 'song') return false;
  const branch = riverBranchAt(c, r, state.mode);
  return !(branch !== null && state.frozen[branch]);
}

/** Ô (c, r) có đang là ô NƯỚC DÂNG của Thương long không (GDD §6.5). */
export function isFloodedCell(state: GameState, c: number, r: number): boolean {
  return stateIndex(state).flooded.has(posKey(c, r));
}

/**
 * Hào quang Rùa cổ đại (v0.3 — THIẾT KẾ LẠI): quân ĐỒNG MINH này (thường +
 * thần thú, TRỪ chính con Rùa) có đang đứng trong 8 ô quanh một Rùa cổ đại
 * phe mình không. Từ v0.3 hào quang là BẢO VỆ TUYỆT ĐỐI — xem
 * isAbsolutelyProtected. Tính theo vị trí hiện tại: rời vùng hoặc Rùa rời
 * bàn là mất bảo vệ ngay.
 */
export function isProtectedByAura(state: GameState, piece: PieceState): boolean {
  // v0.11.1: bán kính bảo hộ Rùa 1 → 2 ô (vùng 5×5 quanh Rùa).
  return stateIndex(state).auraSources['rua-co-dai'].some(
    (p) =>
      p.id !== piece.id &&
      p.side === piece.side &&
      Math.max(Math.abs(p.c - piece.c), Math.abs(p.r - piece.r)) <= 2,
  );
}

/**
 * Bảo hộ Phượng (v0.2.1): quân này có đang được Phượng hoàng bảo hộ không.
 * Bảo hộ KHÔNG tính theo thời gian: còn hiệu lực chừng nào chính con Phượng
 * đã hồi sinh quân này (piece.guardedById) còn trên bàn; Phượng rời bàn là
 * mất ngay. Từ v0.3 bảo hộ Phượng hưởng CHUẨN TUYỆT ĐỐI — xem
 * isAbsolutelyProtected.
 */
export function isPhoenixGuarded(state: GameState, piece: PieceState): boolean {
  if (piece.guardedById === undefined) return false;
  return stateIndex(state).byId.has(piece.guardedById);
}

/**
 * CHUẨN BẢO VỆ TUYỆT ĐỐI (v0.3): quân được bảo vệ bởi hào quang Rùa phe mình
 * HOẶC bảo hộ Phượng thì KHÔNG THỂ BỊ TIÊU DIỆT bởi bất cứ thứ gì — ăn trực
 * tiếp (thường + thần thú), lửa Rồng (kể cả ô cháy kéo dài), đóng băng sông
 * Ma Mút, vùng diệt + dâng nước Thương Long, tan băng, nước rút, ô cháy —
 * và miễn nhiễm cả aura đóng băng giữ chân của Ma Mút. Mọi điểm xét tiêu
 * diệt trong engine đều phải đi qua hàm này (hoặc bản trên-draft ở apply.ts).
 */
export function isAbsolutelyProtected(state: GameState, piece: PieceState): boolean {
  return isPhoenixGuarded(state, piece) || isProtectedByAura(state, piece);
}

/** Thần thú miễn đóng băng vùng của Ma Mút (v0.11.1): biết bay + Đế Giang. */
const FREEZE_IMMUNE_LEGENDS = new Set([
  'chim-lac-viet',
  'phuong-hoang',
  'rong',
  'de-giang',
]);

/**
 * VÙNG BĂNG của Ma Mút Băng (v0.11.1 thiết kế lại): quân này có đang
 * trong bán kính băng (freezeRadius, 1→4) của một Ma Mút nào không —
 * CẢ HAI PHE, trừ chính con Ma Mút đó, thần thú bay (Chim Lạc/Phượng/
 * Rồng) và Đế Giang. Quân bị đóng băng không di chuyển/dùng kỹ năng
 * được (isImmobilized) và quân thường -1 cấp hiệu dụng (effectiveRank).
 * Bảo vệ tuyệt đối vẫn miễn nhiễm (luật lõi). Theo vị trí hiện tại:
 * ra khỏi vùng hoặc Ma Mút rời bàn là tan băng ngay.
 */
export function isAuraFrozen(state: GameState, piece: PieceState): boolean {
  if (piece.kind === 'legend' && FREEZE_IMMUNE_LEGENDS.has(piece.slug)) {
    return false;
  }
  if (isAbsolutelyProtected(state, piece)) return false;
  // v0.12.0: Kỳ Lân đã giải đóng băng của đúng con Ma Mút này cho phe của quân.
  const dispelled = new Set(
    (state.dispels ?? [])
      .filter((d) => d.side === piece.side && d.kind === 'freeze')
      .map((d) => d.legendId),
  );
  return stateIndex(state).auraSources['ma-mut-bang'].some(
    (p) =>
      p.id !== piece.id &&
      !dispelled.has(p.id) &&
      Math.max(Math.abs(p.c - piece.c), Math.abs(p.r - piece.r)) <=
        (p.freezeRadius ?? 1),
  );
}

/** Có Ma Mút Băng nào đang sống không — rừng bị đóng băng mất +1 (v0.11.1). */
export function mammothAlive(state: GameState): boolean {
  return stateIndex(state).auraSources['ma-mut-bang'].length > 0;
}

/**
 * Quân thường này có đang nhận +cấp của NGƯU LỘC không (v0.8.0): đứng
 * trong RỪNG TẠO của phe mình, HOẶC đứng kề (8 ô) một Ngưu Lộc đồng minh.
 * Chỉ đồng minh của chủ rừng mới được hưởng — quân địch đứng trong rừng
 * tạo của đối phương không được cộng gì.
 */
export function hasNguuLocBonus(state: GameState, piece: PieceState): boolean {
  if (piece.kind !== 'normal') return false;
  const key = posKey(piece.c, piece.r);
  // v0.11.2: ô rừng tạo bị nước bành trướng ngập thì mất +1 trong lúc ngập.
  const inOwnForest =
    !isFloodedCell(state, piece.c, piece.r) &&
    (state.legendForests ?? []).some(
      (f) => f.side === piece.side && f.cells.includes(key),
    );
  if (inOwnForest) return true;
  return stateIndex(state).auraSources['nguu-loc'].some(
    (p) =>
      p.side === piece.side &&
      Math.max(Math.abs(p.c - piece.c), Math.abs(p.r - piece.r)) <= 1,
  );
}

/**
 * Quân này có đang NHIỄM BỆNH Pesta không (v0.12.0; v0.12.3 độc chỉ
 * tác dụng quân thường — thần thú không nhiễm, không giảm cấp): là
 * vật chủ, hoặc đang đứng trong vùng nhiễm mà còn sống. Pesta không
 * nhiễm; quân bảo vệ tuyệt đối có từ trước miễn nhiễm nên không tính
 * (vật chủ được bảo hộ SAU khi nhiễm vẫn nhiễm). Bệnh hết khi vật chủ
 * chết, Kỳ Lân chữa, hoặc Pesta rời bàn — cấp hồi ngay.
 */
export function isPlagueInfected(state: GameState, piece: PieceState): boolean {
  if (piece.kind !== 'normal') return false;
  for (const plague of state.plagues ?? []) {
    if (plague.hostId === piece.id) return true;
    if (plague.legendId === piece.id) continue;
    const host = state.pieces.find((p) => p.id === plague.hostId);
    if (!host) continue;
    if (
      Math.max(Math.abs(piece.c - host.c), Math.abs(piece.r - host.r)) <=
        plague.radius &&
      !isAbsolutelyProtected(state, piece)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Cấp hiệu lực khi xét ăn quân (GDD §3): quân đứng trên bẫy của địch thì cấp = 0.
 * Quân NHIỄM BỆNH Pesta cấp hiệu dụng = 0 trong lúc nhiễm (v0.12.0).
 * v0.7.0 (chỉ Thần Thoại, PLAN-v070 mục E1): quân đứng trong RỪNG TỰ NHIÊN
 * được +forest.naturalRankBonus cấp (địa hình trung tính — áp cho cả hai phe).
 * v0.8.0 (Ngưu Lộc): đồng minh trong RỪNG TẠO hoặc kề Ngưu Lộc được
 * +forest.rankBonus cấp — KHÔNG cộng dồn với rừng tự nhiên hay với nhau
 * (tổng cộng rừng tối đa một lần +). BẪY THẮNG RỪNG: quân đứng trên bẫy
 * của địch thì mọi +cấp rừng bị vô hiệu, cấp hiệu dụng vẫn là 0.
 * Luật đặc biệt Chuột–Voi KHÔNG đi qua hàm này (xét theo loài ở canCapture)
 * nên Chuột trong rừng vẫn ăn được Voi như chốt câu 5 của PLAN.
 */
export function effectiveRank(state: GameState, piece: PieceState): number {
  if (piece.kind === 'normal' && isPlagueInfected(state, piece)) return 0;
  let rank = pieceDef(piece.slug)?.rank ?? 0;
  const trapOwner = trapOwnerAt(piece.c, piece.r, state.mode);
  if (trapOwner && trapOwner !== piece.side) return 0; // bẫy thắng rừng
  let bonus = 0;
  // v0.11.1: Ma Mút Băng sống → rừng (tự nhiên + tạo) bị đóng băng, mất
  // +1 cấp của ô rừng. Bonus đứng kề Ngưu Lộc không phải ô rừng nên
  // vẫn còn (diễn giải — báo Nguyen).
  const forestFrozen = mammothAlive(state);
  // v0.11.2: rừng nguyên thủy bị nước Thương Long ngập thì biến mất
  // trong lúc ngập (tác động duy nhất được phép lên nó) — mất +1,
  // nước rút thì trở về như cũ.
  if (
    !forestFrozen &&
    !isFloodedCell(state, piece.c, piece.r) &&
    isNaturalForest(state, piece.c, piece.r)
  ) {
    bonus = Math.max(bonus, forestRankBonus(state.mode));
  }
  if (hasNguuLocBonus(state, piece)) {
    const adjacentNguuLoc = stateIndex(state).auraSources['nguu-loc'].some(
      (p) =>
        p.side === piece.side &&
        Math.max(Math.abs(p.c - piece.c), Math.abs(p.r - piece.r)) <= 1,
    );
    if (!forestFrozen || adjacentNguuLoc) {
      bonus = Math.max(bonus, legendDetailNumber('nguu-loc', 'forest', 'rankBonus') ?? 1);
    }
  }
  // v0.11.1: quân thường trong vùng băng Ma Mút giảm 1 cấp hiệu dụng.
  const freezePenalty =
    piece.kind === 'normal' && isAuraFrozen(state, piece) ? 1 : 0;
  return Math.max(0, rank + bonus - freezePenalty);
}

/** Quân `attacker` có ăn được quân `defender` không, theo GDD §3. */
export function canCapture(state: GameState, attacker: PieceState, defender: PieceState): boolean {
  if (defender.side === attacker.side) return false;
  // Bảo vệ tuyệt đối (hào quang Rùa / bảo hộ Phượng): không ai ăn được (v0.3).
  if (isAbsolutelyProtected(state, defender)) return false;
  // Luật nước/bờ: một quân dưới nước và một quân trên bờ không ăn được nhau (GDD §3.4).
  const atkWater = isWaterCell(state, attacker.c, attacker.r);
  const defWater = isWaterCell(state, defender.c, defender.r);
  if (atkWater !== defWater) return false;
  if (defender.kind === 'legend') {
    // Quân thường TUYỆT ĐỐI không ăn được bá chủ (GDD §6.2) — NGOẠI LỆ
    // DUY NHẤT (v0.9.0, hồ sơ KHÓA 2026-12-09): Hồ Ly Chín Đuôi bị quân
    // thường cấp ≥ captureException.minRankToBeCapturedByNormal ăn được
    // (xét cấp GỐC của loài tấn công — Chó/Báo/Hổ/Sư tử/Voi; cấp 1–3
    // không ăn được nó). Quân biến hình vẫn không ăn được nó
    // (transformLand chặn mọi thần thú). Bá chủ ăn nhau ở legends.ts.
    if (attacker.kind !== 'normal' || defender.slug !== 'ho-ly') return false;
    const minRank =
      legendDetailNumber('ho-ly', 'captureException', 'minRankToBeCapturedByNormal') ?? 4;
    return (pieceDef(attacker.slug)?.rank ?? 0) >= minRank;
  }
  if (attacker.kind !== 'normal') return false;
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
  // Bá chủ đi theo luật riêng (GDD §6) — sinh ở legends.ts.
  if (piece.kind === 'legend') return legendMoveTargets(state, piece);
  const def = pieceDef(piece.slug);
  if (!def) return [];
  const out: Pos[] = [];

  // Ô đất (hoặc băng): trống thì đi vào, có địch thì xét ăn.
  const tryLand = (c: number, r: number): void => {
    const occ = pieceAt(state, c, r);
    if (!occ) out.push({ c, r });
    else if (occ.side !== piece.side && canCapture(state, piece, occ)) out.push({ c, r });
  };
  // Ô có phải ô cấm vào vì địa hình (hang của mình) không — v0.2 đã bỏ núi.
  const isForbiddenTerrain = (c: number, r: number): boolean => {
    if (terrainAt(c, r, state.mode) === 'hang' && denOwnerAt(c, r, state.mode) === piece.side) return true;
    return false;
  };

  // Đi 1 ô ngang/dọc
  for (const [dc, dr] of DIRS) {
    const nc = piece.c + dc;
    const nr = piece.r + dr;
    if (!inBounds(nc, nr, state.mode) || isForbiddenTerrain(nc, nr)) continue;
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
      if (!inBounds(c, r, state.mode) || !isWaterCell(state, c, r)) continue;
      let blocked = false;
      while (inBounds(c, r, state.mode) && isWaterCell(state, c, r)) {
        const p = pieceAt(state, c, r);
        if (p && p.slug === RAT_SLUG) blocked = true;
        c += dc;
        r += dr;
      }
      // (c, r) giờ là ô đáp sau sông
      if (blocked || !inBounds(c, r, state.mode) || isForbiddenTerrain(c, r) || isWaterCell(state, c, r)) {
        continue;
      }
      tryLand(c, r);
    }
  }

  return out;
}

/** Quân này có đang kiệt sức không (GDD §4.2 — vừa biến hình ở lượt trước của chủ nó). */
export function isExhausted(state: GameState, piece: PieceState): boolean {
  return stateIndex(state).exhausted.has(piece.id);
}

/**
 * Quân này có đang bị CẤM ĐI ở lượt này của chủ không — hợp nhất mọi trạng thái đứng im:
 * kiệt sức (biến hình, GDD §4.2), đóng băng quân (field frozenTurns — v0.2 không còn
 * nguồn mới, giữ cho tương thích), trói (bá chủ vào bẫy địch, §6.3),
 * và AURA BĂNG của Ma Mút địch (v0.2 — theo vị trí hiện tại).
 */
export function isImmobilized(state: GameState, piece: PieceState): boolean {
  const index = stateIndex(state);
  if (index.exhausted.has(piece.id)) return true;
  if ((state.frozenTurns[piece.id] ?? 0) > 0) return true;
  if (piece.kind === 'legend' && index.rooted.has(piece.id)) return true;
  if (isAuraFrozen(state, piece)) return true;
  return false;
}

// ============================================================
// Biến hình (GDD §4.2 + v0.2 + v0.3 + v0.5) — cách đi của 12 hình dạng trong
// transform.tiers (v0.5 thêm Vua 'vua', Tượng tướng 'tuong-tuong', Sĩ 'si',
// Hương Xa 'huong-xa', Alfil 'alfil'; Kim 'kim' rút khỏi tiers nhưng luật đi
// vẫn sinh qua LEGACY_TRANSFORM_TIERS cho ván đang dở).
// Ràng buộc chung: bỏ qua cấp (ăn mọi quân thường địch); KHÔNG ăn thần thú
// (transform.canCaptureLegends = false); KHÔNG vào hang (cả hai hang đều cấm);
// hào quang Rùa + bảo hộ Phượng chặn ăn như luật thường.
// RÀO CẢN MÔI TRƯỜNG (v0.2, bug A2): ô đích phải CÙNG môi trường (nước/đất) với
// ô xuất phát của quân, và đường trượt của Xe/Tượng không được băng qua ô khác
// môi trường — sông là rào cản tuyệt đối cho biến hình cả hai chiều.
// NGOẠI LỆ DUY NHẤT: Pháo bay được qua sông (cả đi thường lẫn ăn qua ngòi),
// đáp ở bất kỳ môi trường nào (transform.phaoFliesOverRiver = true).
// A1 (v0.5): hình TRƯỢT VÔ HẠN (Xe, Tượng vua, Hương Xa, và Pháo ở pha đi
// thường) KHÔNG đáp vào và KHÔNG trượt qua ô BẪY CỦA ĐỐI PHƯƠNG — đường
// trượt dừng ngay trước ô bẫy. Bẫy phe mình không ảnh hưởng. Pha ĂN của Pháo
// (nhảy qua ngòi) KHÔNG đổi. Quân bước/nhảy (Vua, Sĩ, Mã, Đam, Tốt, Alfil…)
// và quân thường/thần thú không chịu A1.
// ============================================================

type LandKind = 'empty' | 'capture';

/** Môi trường hiện tại của quân: đang đứng trên ô nước (sông chưa đóng băng / nước dâng) hay đất. */
function pieceInWater(state: GameState, piece: PieceState): boolean {
  return isWaterCell(state, piece.c, piece.r);
}

/** Ô (c, r) có vi phạm rào cản môi trường với quân `piece` khi biến hình thành `form` không. */
function envBlocked(state: GameState, piece: PieceState, form: string, c: number, r: number): boolean {
  if (!TRANSFORM_SAME_ENV_REQUIRED) return false;
  if (form === 'phao' && PHAO_FLIES_OVER_RIVER) return false; // Pháo bay qua sông
  return isWaterCell(state, c, r) !== pieceInWater(state, piece);
}

/** Ô đích của một nước biến hình có hợp lệ không; 'capture' nếu ăn được quân ở đó. */
function transformLand(
  state: GameState,
  piece: PieceState,
  form: string,
  c: number,
  r: number,
): LandKind | null {
  if (!inBounds(c, r, state.mode)) return null;
  if (terrainAt(c, r, state.mode) === 'hang') return null; // cả hai hang đều không vào được bằng biến hình
  // v0.7.0 (PLAN-v070 mục E1) + v0.8.0 (Ngưu Lộc): quân biến hình KHÔNG di
  // chuyển vào ô RỪNG (tự nhiên lẫn rừng tạo) và KHÔNG ăn được quân đang
  // đứng trong rừng — một check duy nhất ở ô đích xử lý cả hai.
  // v0.11.2: rừng ngập nước bành trướng coi như biến mất — chỉ còn
  // rào cản môi trường nước/đất xét ô đó.
  if (isAnyForest(state, c, r) && !isWaterCell(state, c, r)) return null;
  if (envBlocked(state, piece, form, c, r)) return null; // rào cản nước↔đất (v0.2)
  const occ = pieceAt(state, c, r);
  if (!occ) return 'empty';
  if (occ.side === piece.side) return null;
  // v0.11.0 (Nguyen chốt cân bằng Hồ Ly): quân biến hình ăn được Hồ Ly
  // Chín Đuôi (mọi hình, đáp xuống ô nó — đuôi thế mạng vẫn kích hoạt
  // như luật cũ); thần thú khác vẫn không ăn được bằng biến hình.
  if (occ.kind !== 'normal' && occ.slug !== 'ho-ly') return null;
  if (isAbsolutelyProtected(state, occ)) return null; // bảo vệ tuyệt đối chặn cả ăn bằng biến hình
  return 'capture';
}

/** Ô (c, r) có cho quân trượt ĐI QUA không (không xét quân đứng trên ô — xử lý riêng). */
function sliderPassable(
  state: GameState,
  piece: PieceState,
  form: string,
  c: number,
  r: number,
): boolean {
  if (terrainAt(c, r, state.mode) === 'hang') return false;
  if (isAnyForest(state, c, r) && !isWaterCell(state, c, r)) return false; // v0.7.0+v0.8.0 (+v0.11.2 rừng ngập coi như mất)
  if (envBlocked(state, piece, form, c, r)) return false;
  return true;
}

/**
 * A1 (v0.5): ô (c, r) có phải BẪY CỦA ĐỐI PHƯƠNG của `piece` không. Chỉ các
 * hình trượt vô hạn mới bị chặn bởi ô này (xem rayTargets / cannonTargets);
 * bẫy phe mình và ô không phải bẫy trả false.
 */
function isEnemyTrapCell(state: GameState, piece: PieceState, c: number, r: number): boolean {
  const owner = trapOwnerAt(c, r, state.mode);
  return owner !== null && owner !== piece.side;
}

/** Tượng/Xe/Hương Xa: trượt, dừng trước vật cản; gặp địch thường đầu tiên thì ăn được. */
function rayTargets(
  state: GameState,
  piece: PieceState,
  form: string,
  dirs: readonly (readonly [number, number])[],
): Pos[] {
  const out: Pos[] = [];
  for (const [dc, dr] of dirs) {
    let c = piece.c + dc;
    let r = piece.r + dr;
    while (inBounds(c, r, state.mode)) {
      // A1 (v0.5): bẫy địch chặn cứng — không đáp (kể cả ăn quân đứng trên
      // bẫy), không trượt qua; xét TRƯỚC mọi xử lý khác trên ô này.
      if (isEnemyTrapCell(state, piece, c, r)) break;
      const occ = pieceAt(state, c, r);
      if (occ) {
        if (transformLand(state, piece, form, c, r) === 'capture') out.push({ c, r });
        break; // quân bất kỳ đều chặn đường trượt
      }
      if (transformLand(state, piece, form, c, r) === null) break; // địa hình cấm: sông/hang
      out.push({ c, r });
      c += dc;
      r += dr;
    }
  }
  return out;
}

/** Pháo: đi như Xe khi không ăn; ăn thì phải nhảy qua đúng 1 ngòi (quân bất kỳ phe nào).
 *  Pháo là ngoại lệ duy nhất bay được qua sông — cả hai pha đều bỏ qua rào cản môi trường. */
function cannonTargets(state: GameState, piece: PieceState): Pos[] {
  const out: Pos[] = [];
  for (const [dc, dr] of DIRS) {
    let c = piece.c + dc;
    let r = piece.r + dr;
    // Pha 1 — trượt như Xe (không ăn) cho tới trước quân đầu tiên hoặc địa hình cấm.
    // A1 (v0.5): ô bẫy địch TRỐNG cũng chặn pha 1 như địa hình cấm (không đáp,
    // không trượt qua, không dùng ô phía sau làm ngòi theo hướng này). Quân
    // đứng TRÊN ô bẫy địch vẫn là ngòi bình thường — vòng lặp dừng ở quân đó
    // trước khi xét bẫy. Pha 2 (đường ăn) KHÔNG đổi theo quyết định v0.5.
    while (inBounds(c, r, state.mode) && !pieceAt(state, c, r)) {
      if (isEnemyTrapCell(state, piece, c, r) || transformLand(state, piece, 'phao', c, r) === null) {
        c = -1; // địa hình cấm / bẫy địch — hướng này dừng hẳn, không có ngòi phía sau
        break;
      }
      out.push({ c, r });
      c += dc;
      r += dr;
    }
    if (!inBounds(c, r, state.mode) || c < 0) continue;
    // (c, r) là quân đầu tiên trên đường = ngòi; nhảy qua nó
    c += dc;
    r += dr;
    // Pha 2 — trượt tiếp; quân đầu tiên gặp được: địch thường thì ăn, còn lại thì dừng
    while (inBounds(c, r, state.mode)) {
      const occ = pieceAt(state, c, r);
      if (occ) {
        if (transformLand(state, piece, 'phao', c, r) === 'capture') out.push({ c, r });
        break;
      }
      if (!sliderPassable(state, piece, 'phao', c, r)) break;
      c += dc;
      r += dr;
    }
  }
  return out;
}

const KNIGHT_JUMPS: readonly (readonly [number, number])[] = [
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [1, -2],
  [2, -1],
  [-1, -2],
  [-2, -1],
];

/** Mã (cờ vua): nhảy chữ L, không bị cản chân. (Mã cờ tướng đã bị xóa ở v0.2.) */
function knightTargets(state: GameState, piece: PieceState): Pos[] {
  const out: Pos[] = [];
  for (const [dc, dr] of KNIGHT_JUMPS) {
    const c = piece.c + dc;
    const r = piece.r + dr;
    if (!inBounds(c, r, state.mode)) continue;
    if (transformLand(state, piece, 'ma-co-vua', c, r) !== null) out.push({ c, r });
  }
  return out;
}

const DIAG_DIRS: readonly (readonly [number, number])[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** Các bước 1 ô (Tốt / Kim Tướng): ăn bằng chính bước đi của mình như quân thường. */
function stepTargets(
  state: GameState,
  piece: PieceState,
  form: string,
  dirs: readonly (readonly [number, number])[],
): Pos[] {
  const out: Pos[] = [];
  for (const [dc, dr] of dirs) {
    const c = piece.c + dc;
    const r = piece.r + dr;
    if (transformLand(state, piece, form, c, r) !== null) out.push({ c, r });
  }
  return out;
}

/**
 * Đam (cờ đam): đi thường bước 1 ô chéo tới ô TRỐNG; ăn CHỈ bằng cách nhảy qua
 * đầu một quân địch ở ô chéo kề, đáp xuống ô ngay sau nó (cùng hướng chéo) nếu
 * ô đó trống. Ô đáp vẫn chịu rào cản môi trường A2 (xử lý trong transformLand).
 * Lưu ý: nước ăn của Đam có ô đích là ô đáp SAU quân địch — quân bị ăn nằm ở ô
 * giữa, apply.ts xử lý riêng (xem applyTransform).
 */
function damTargets(state: GameState, piece: PieceState): Pos[] {
  const out: Pos[] = [];
  for (const [dc, dr] of DIAG_DIRS) {
    const c1 = piece.c + dc;
    const r1 = piece.r + dr;
    // Đi thường: 1 ô chéo tới ô trống
    if (transformLand(state, piece, 'dam', c1, r1) === 'empty') out.push({ c: c1, r: r1 });
    // Ăn: ô kề có địch thường ăn được + ô đáp ngay sau nó trống
    const mid = pieceAt(state, c1, r1);
    if (
      mid &&
      mid.side !== piece.side &&
      mid.kind === 'normal' &&
      !isAbsolutelyProtected(state, mid) &&
      !(isAnyForest(state, mid.c, mid.r) && !isWaterCell(state, mid.c, mid.r)) // v0.7.0+v0.8.0 (+v0.11.2 rừng ngập coi như mất)
    ) {
      const c2 = piece.c + dc * 2;
      const r2 = piece.r + dr * 2;
      if (transformLand(state, piece, 'dam', c2, r2) === 'empty') out.push({ c: c2, r: r2 });
    }
  }
  return out;
}

/**
 * Tốt vua (cờ vua — v0.3): đi THẲNG về phía địch 1 ô vào ô TRỐNG (không ăn
 * thẳng); ĂN CHÉO về phía trước 1 ô. Không đi 2 ô, không bắt qua đường,
 * không phong cấp. Hướng tiến theo phe (Xanh tiến về hàng nhỏ, Đỏ tiến xuống).
 */
function chessPawnTargets(state: GameState, piece: PieceState): Pos[] {
  const out: Pos[] = [];
  const fwd = piece.side === 'm' ? -1 : 1;
  // Đi thẳng: chỉ vào ô trống
  if (
    transformLand(state, piece, 'tot-vua', piece.c, piece.r + fwd) === 'empty'
  ) {
    out.push({ c: piece.c, r: piece.r + fwd });
  }
  // Ăn chéo trước: chỉ khi ô đích là nước ăn
  for (const dc of [-1, 1]) {
    const c = piece.c + dc;
    const r = piece.r + fwd;
    if (transformLand(state, piece, 'tot-vua', c, r) === 'capture') {
      out.push({ c, r });
    }
  }
  return out;
}

const DIRS8: readonly (readonly [number, number])[] = [...DIRS, ...DIAG_DIRS];

/** Vua (cờ vua — v0.5): đi/ăn 1 ô theo cả 8 hướng. */
function kingTargets(state: GameState, piece: PieceState): Pos[] {
  return stepTargets(state, piece, 'vua', DIRS8);
}

/**
 * Sĩ (cờ tướng — v0.5): đi/ăn 1 ô chéo theo cả 4 hướng chéo (gồm chéo lùi),
 * NHƯNG chỉ đáp trong NỬA BÀN PHE MÌNH (5 hàng nhà của phe sở hữu quân;
 * hàng giữa 5 không thuộc nửa nào — isOwnHalf lo phần này).
 */
function siTargets(state: GameState, piece: PieceState): Pos[] {
  return stepTargets(state, piece, 'si', DIAG_DIRS).filter((p) =>
    isOwnHalf(piece.side, p.r, state.mode),
  );
}

/**
 * Tượng (cờ tướng — v0.5): đi ĐÚNG 2 ô chéo; bị chặn nếu ô chéo ở giữa có
 * quân bất kỳ (điểm tượng); chỉ đáp trong NỬA BÀN PHE MÌNH như Sĩ.
 */
function xiangqiElephantTargets(state: GameState, piece: PieceState): Pos[] {
  const out: Pos[] = [];
  for (const [dc, dr] of DIAG_DIRS) {
    const mc = piece.c + dc;
    const mr = piece.r + dr;
    if (!inBounds(mc, mr, state.mode)) continue;
    if (pieceAt(state, mc, mr)) continue; // điểm tượng: ô giữa có quân → chặn
    const c = piece.c + dc * 2;
    const r = piece.r + dr * 2;
    if (!isOwnHalf(piece.side, r, state.mode)) continue; // không qua sông — chỉ nửa bàn mình
    if (transformLand(state, piece, 'tuong-tuong', c, r) !== null) out.push({ c, r });
  }
  return out;
}

/**
 * Hương Xa (Shogi — v0.5): trượt THẲNG VỀ PHÍA TRƯỚC (hướng tiến của phe
 * mình) không giới hạn, ăn như đi; không đi ngang/lùi. Là quân trượt nên
 * chịu A1 (bẫy địch chặn) qua rayTargets. Tới hàng cuối hết nước đi thì thôi
 * — không phong cấp (biến hình tự hết hạn như mọi hình).
 */
function lanceTargets(state: GameState, piece: PieceState): Pos[] {
  const fwd = piece.side === 'm' ? -1 : 1;
  return rayTargets(state, piece, 'huong-xa', [[0, fwd]]);
}

/**
 * Alfil (Voi cổ / Shatranj — v0.5, TẠM THÊM): NHẢY đúng 2 ô chéo — ô giữa
 * KHÔNG quan trọng (nhảy qua, không bị chặn điểm như Tượng tướng). Ô đích
 * vẫn phải thỏa luật biến hình chung qua transformLand (cùng môi trường —
 * không đáp xuống sông, không ăn thần thú…).
 */
function alfilTargets(state: GameState, piece: PieceState): Pos[] {
  const out: Pos[] = [];
  for (const [dc, dr] of DIAG_DIRS) {
    const c = piece.c + dc * 2;
    const r = piece.r + dr * 2;
    if (transformLand(state, piece, 'alfil', c, r) !== null) out.push({ c, r });
  }
  return out;
}

/**
 * Mọi ô đích hợp lệ khi `piece` biến hình thành `form`.
 * Hình phải có tier trong roster hiện tại HOẶC trong LEGACY_TRANSFORM_TIERS
 * (v0.5: Kim đã rút khỏi roster nhưng ván đang dở vẫn sinh được nước Kim;
 * legalActions chỉ lặp TRANSFORM_TIERS nên Kim không bao giờ được ĐỀ XUẤT).
 */
export function transformMovesForPiece(
  state: GameState,
  piece: PieceState,
  form: string,
): Pos[] {
  if (!transformTierWithLegacy(form)) return [];
  switch (form) {
    case 'tot-vua':
      return chessPawnTargets(state, piece);
    case 'ma-co-vua':
      return knightTargets(state, piece);
    case 'tuong_CONFIRM':
      return rayTargets(state, piece, form, DIAG_DIRS);
    case 'xe':
      return rayTargets(state, piece, form, DIRS);
    case 'phao':
      return cannonTargets(state, piece);
    case 'vua':
      return kingTargets(state, piece);
    case 'tuong-tuong':
      return xiangqiElephantTargets(state, piece);
    case 'si':
      return siTargets(state, piece);
    case 'huong-xa':
      return lanceTargets(state, piece);
    case 'alfil':
      return alfilTargets(state, piece);
    case 'tot': {
      // Tốt (cờ tướng): 1 ô THẲNG về phía địch; đứng ở nửa bàn địch thì thêm 2 ô NGANG.
      const fwd = piece.side === 'm' ? -1 : 1;
      const dirs: (readonly [number, number])[] = [[0, fwd]];
      if (isOwnHalf(otherSide(piece.side), piece.r, state.mode)) {
        dirs.push([-1, 0], [1, 0]);
      }
      return stepTargets(state, piece, form, dirs);
    }
    case 'kim': {
      // LEGACY (v0.5): Kim Tướng (Shogi) đã rút khỏi roster được chọn — luật đi
      // này chỉ còn phục vụ ván đang dở (xem LEGACY_TRANSFORM_TIERS).
      // 6 hướng theo hướng phe mình — tiến, 2 chéo trước, 2 ngang, lùi thẳng.
      const fwd = piece.side === 'm' ? -1 : 1;
      const dirs: (readonly [number, number])[] = [
        [0, fwd],
        [-1, fwd],
        [1, fwd],
        [-1, 0],
        [1, 0],
        [0, -fwd],
      ];
      return stepTargets(state, piece, form, dirs);
    }
    case 'dam':
      return damTargets(state, piece);
    default:
      return [];
  }
}

/** Vị trí đã kết thúc ván (chưa cần biết ai thắng) — dùng để legalActions trả []. */
function isTerminal(state: GameState): boolean {
  let hasM = false;
  let hasO = false;
  for (const p of state.pieces) {
    // Thắng/thua chỉ tính QUÂN THƯỜNG (GDD §8) — bá chủ không tính.
    if (p.kind === 'normal') {
      if (p.side === 'm') hasM = true;
      else hasO = true;
      const den = denOwnerAt(p.c, p.r, state.mode);
      if (den && den !== p.side) return true; // đã có quân vào hang địch
    }
  }
  if (!hasM || !hasO) return true;
  if (
    state.turnsPlayed.m >= turnLimitFor(state.mode) &&
    state.turnsPlayed.o >= turnLimitFor(state.mode)
  ) {
    return true;
  }
  return false;
}

/**
 * Mọi hành động hợp lệ của phe đang tới lượt.
 * - Quân bị cấm đi (kiệt sức / đóng băng / trói — isImmobilized) không sinh hành động nào.
 * - Mode 'beastmorph': thêm 'transform' (GDD §4.2) và các hành động bá chủ của GĐ3
 *   ('summon' | 'sacrifice' | 'skill' + nước đi của bá chủ, sinh ở legends.ts).
 *   Hành động 'convert' (đổi ⚡→🔮) là thao tác miễn phí nên KHÔNG nằm ở đây.
 * - Mode 'classic': chỉ có 'move' của quân thường (không năng lượng/linh khí/bá chủ).
 */
/**
 * v0.10.0 — CỔNG LƯỢT ĐẾ GIANG: ở đầu mỗi lượt của chủ, nếu Đế Giang đang
 * trên bàn, không bị đứng im và không phải vừa triệu hồi trong chính ply
 * này, lượt bị khóa vào đúng hai lựa chọn của nó: tự phân giải ('hon-mang')
 * hoặc lăn 1 ô (lăn thì mất lần phân giải của lượt đó). Convert miễn phí
 * không nằm trong legalActions nên vẫn làm được. Đế Giang bị trói/aura
 * băng/kiệt sức thì không có cổng — chủ đi lượt thường và mất lần đó.
 */
export function deGiangGatePiece(state: GameState): PieceState | undefined {
  if (!isFullMode(state.mode)) return undefined;
  return state.pieces.find(
    (p) =>
      p.kind === 'legend' &&
      p.slug === 'de-giang' &&
      p.side === state.turn &&
      p.summonedPly !== state.ply &&
      !isImmobilized(state, p),
  );
}

/** Danh sách [hình, bậc] biến hình tính một lần (tránh Object.entries mỗi quân mỗi nút). */
const TRANSFORM_TIER_ENTRIES = Object.entries(TRANSFORM_TIERS);

export function legalActions(state: GameState): Action[] {
  if (state.winner || isTerminal(state)) return [];
  // v0.12.0: câu đố Nhân Sư đang chờ — lượt bị khóa vào việc trả lời /
  // chọn quân bị ăn của người bị đố (không tốn lượt của họ).
  const riddle = state.pendingRiddle;
  if (riddle && riddle.answerSide === state.turn) {
    if (riddle.phase === 'answer') {
      return [-1, 0, 1, 2].map((choice) => ({ type: 'riddle' as const, choice }));
    }
    const candidates = state.pieces.filter(
      (p) => p.side === state.turn && !isAbsolutelyProtected(state, p),
    );
    if (candidates.length === 0) return [{ type: 'riddle' }];
    return candidates.map((p) => ({
      type: 'riddle' as const,
      sacrificeAt: { c: p.c, r: p.r },
    }));
  }
  const gate = deGiangGatePiece(state);
  if (gate) {
    return [
      { type: 'skill', at: { c: gate.c, r: gate.r }, skill: 'hon-mang' },
      ...legendMoveActions(state, gate),
    ];
  }
  const out: Action[] = [];
  for (const p of state.pieces) {
    if (p.side !== state.turn) continue;
    if (isImmobilized(state, p)) continue;
    // v0.10.9: quân đang chờ tại miệng hang được chọn CHUI sang miệng
    // kia (hành động 'burrow') thay cho đi bình thường từ miệng vào.
    if (isFullMode(state.mode)) {
      const burrow = burrowTeleportAction(state, p);
      if (burrow) out.push(burrow);
    }
    if (p.kind === 'legend') {
      // Thần thú: hành động 'move' sinh ở legends.ts (T-Rex kèm chuỗi ăn trong `path`).
      out.push(...legendMoveActions(state, p));
      continue;
    }
    for (const to of movesForPiece(state, p)) {
      out.push({ type: 'move', from: { c: p.c, r: p.r }, to });
    }
    if (isFullMode(state.mode) && p.kind === 'normal') {
      for (const [form, tier] of TRANSFORM_TIER_ENTRIES) {
        if (state.energy[state.turn] < tier.cost) continue;
        for (const to of transformMovesForPiece(state, p, form)) {
          out.push({ type: 'transform', from: { c: p.c, r: p.r }, to, form });
        }
      }
    }
  }
  if (isFullMode(state.mode)) {
    out.push(...generateLegendActions(state));
  }
  return out;
}
