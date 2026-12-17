// Luật THẦN THÚ (bá chủ) — v0.2 (GDD §5–§6, thiết kế lại theo chốt chơi thử 2026-12-04).
// Sinh nước đi/ăn chuỗi, ô triệu hồi (+ hồi sinh của Phượng), hiến tế và kỹ năng.
// Engine thuần TypeScript, không DOM; mọi con số đọc từ config/rules.json qua rules.ts.
// Việc THỰC THI các hành động nằm ở apply.ts; file này chỉ SINH hành động hợp lệ.
//
// Nguyên tắc v0.2:
// - BỎ Uy lực / vòng khắc chế hệ / cơ chế đấu / maxCaptures / trừ tồn tại khi ăn.
//   Hệ chỉ còn là nhãn hiển thị. Thần thú ăn quân thường và ăn LẪN NHAU bằng cách
//   đáp lên ô đối thủ như nước ăn thường (không phân cấp).
// - Quân thường (kể cả biến hình) vẫn KHÔNG ăn được thần thú (xem moves.canCapture).
// - Rồng/Phượng bay thẳng ≤3 đáp ô đất; Ma Mút trượt thẳng ≤2; T-Rex trượt 8 hướng
//   ≤2 + ĂN CHUỖI (action mang `path`); Rùa bất động.
// - v0.6: Thương Long hết bất động — trượt CHÉO không giới hạn trong vùng nước +
//   ĐỚP LÊN BỜ (action mang `endAt`); Rồng: lửa dùng chung ĐÚNG 1 lần phun
//   (khóa chéo). v0.6.1 (đính chính): đòn diện rộng của Rồng là ĐƯỜNG THẲNG
//   chọn hướng (dọc 11×3 / ngang 3×9), KHÔNG phải thập tự như v0.6.0.

import {
  LEGENDS,
  altarCells,
  altarOwnerAt,
  boardCols,
  boardRows,
  denAdjacentCells,
  denCell,
  inBounds,
  isAncientLegend,
  isLegendDisabled,
  isOwnHalf,
  legendDef,
  legendDetailNumber,
  maxLegendsOnBoard,
  pieceDef,
  riverBranchAt,
  riverCells,
  terrainAt,
  type RiverBranch,
} from './rules';
import {
  isAnyForest,
  pieceAt,
  posKey,
  type Action,
  type BurrowAction,
  type BurrowState,
  type BurrowWaiting,
  type GameState,
  type MoveAction,
  type PieceState,
  type Pos,
  type Side,
  type SkillAction,
} from './state';
import {
  effectiveRank,
  isAbsolutelyProtected,
  isImmobilized,
  isWaterCell,
} from './moves';

const DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const DIRS8: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** Thần thú của phe `side` đang trên bàn (tối đa 1 theo GDD §5.2), nếu có. */
export function legendOnBoard(state: GameState, side: Side): PieceState | undefined {
  return state.pieces.find((p) => p.kind === 'legend' && p.side === side);
}

/**
 * Thần thú `legend` có ăn được quân `target` không (v0.2 + v0.3):
 * - target là THẦN THÚ địch: ăn được (đáp lên là hạ, không phân cấp).
 * - target là quân THƯỜNG địch: ăn bất kể cấp.
 * - NGOẠI LỆ CHUNG (v0.3): target đang được BẢO VỆ TUYỆT ĐỐI (hào quang Rùa
 *   của chính phe nó / bảo hộ Phượng) thì KHÔNG ăn được — áp cho cả 2 loại.
 */
export function canLegendCapture(
  state: GameState,
  legend: PieceState,
  target: PieceState,
): boolean {
  if (target.side === legend.side) return false;
  // v0.12.1 (Nguyen đính chính): Pesta và Nguyệt Lão KHÔNG ăn quân được.
  if (legend.slug === 'pesta' || legend.slug === 'nguyet-lao') return false;
  if (isAbsolutelyProtected(state, target)) return false;
  return true;
}

type Landing = 'empty' | 'capture';

/**
 * Phân loại ô đáp của một thần thú ĐI BỘ/BAY trên cạn: thần thú v0.2 chỉ đáp ô ĐẤT
 * (băng tính như đất; Thương Long đi theo luật nước riêng ở mosasaurActions),
 * không vào hang. Trả 'capture' nếu ô có địch ăn được.
 */
function classifyLanding(
  state: GameState,
  piece: PieceState,
  c: number,
  r: number,
): Landing | null {
  if (!inBounds(c, r, state.mode)) return null;
  if (terrainAt(c, r, state.mode) === 'hang') return null;
  if (isWaterCell(state, c, r)) return null;
  const occ = pieceAt(state, c, r);
  if (!occ) return 'empty';
  if (occ.side === piece.side) return null;
  return canLegendCapture(state, piece, occ) ? 'capture' : null;
}

const DIAG_DIRS: readonly (readonly [number, number])[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * Nước đi của Thương Long (v0.6 — thiết kế lại theo chốt Nguyen 2026-12-08):
 * TRƯỢT CHÉO THẲNG không giới hạn ô, CHỈ trong vùng nước (sông chưa đóng băng
 * hoặc ô nước dâng — isWaterCell); không lên bờ; bị quân đứng trong nước chặn
 * như quân trượt thường (quân mình / địch được BẢO VỆ TUYỆT ĐỐI chặn cứng;
 * địch ăn được thì đáp ăn và dừng tia).
 * Ăn quân là MỘT PHẦN của nước đi, tối đa 1 quân/lượt:
 *  (a) đáp xuống ô nước có quân địch (action thường, đứng tại ô đó);
 *  (b) ĐỚP LÊN BỜ: từ ô nước ĐỨNG CUỐI (gồm cả ô hiện tại — đứng yên vẫn đớp
 *      được), ăn 1 quân địch trên ô ĐẤT tiếp giáp 8 hướng với ô nước đó.
 *      Hành động mang `to` = ô bờ của nạn nhân + `endAt` = ô nước đứng cuối.
 *      Mỗi quân bờ chỉ sinh ĐÚNG 1 hành động: ô đứng cần ÍT bước trượt nhất
 *      thắng (đứng yên tại chỗ = 0 bước, thắng mọi ô phải trượt tới); hòa
 *      bước thì theo thứ tự đọc (r rồi c) — tất định để client/server khớp.
 * Vùng diệt + dâng nước KHÔNG đổi (xem mosasaurZoneCells / applyMosasaurZones).
 * v0.11.3: thay trượt chéo bằng BƠI XUYÊN LÃNH HẢI — BFS qua mọi ô nước
 * trống liên thông (8 hướng), tới bất kỳ ô nước liên thông nào một lượt;
 * đớp bờ từ ô đứng cuối như cũ, tối đa 1 quân/lượt.
 */
export function mosasaurActions(state: GameState, piece: PieceState): MoveAction[] {
  const from = { c: piece.c, r: piece.r };
  const out: MoveAction[] = [];
  // v0.11.3 BƠI XUYÊN LÃNH HẢI: BFS qua mọi ô nước TRỐNG liên thông với ô
  // Thương Long đang đứng (sông + nước bành trướng nối nhau, kể cả sang
  // nhánh kia nếu nước đã nối) — tới bất kỳ ô nước liên thông nào trong
  // một lượt. Ô nước có quân địch ăn được là ô đáp ăn (không bơi xuyên
  // qua quân); quân mình/bảo vệ tuyệt đối chặn. Ô hang ngập vẫn không
  // đáp/đứng/bơi xuyên được (thần thú không vào hang, v0.11.2).
  const stands: { pos: Pos; steps: number }[] = [{ pos: from, steps: 0 }];
  const seen = new Set<string>([posKey(piece.c, piece.r)]);
  const queue: { pos: Pos; steps: number }[] = [{ pos: from, steps: 0 }];
  const captureCells = new Map<string, Pos>();
  while (queue.length > 0) {
    const { pos, steps } = queue.shift()!;
    for (const [dc, dr] of DIRS8) {
      const c = pos.c + dc;
      const r = pos.r + dr;
      if (!inBounds(c, r, state.mode)) continue;
      const k = posKey(c, r);
      if (seen.has(k)) continue;
      if (!isWaterCell(state, c, r)) continue;
      if (terrainAt(c, r, state.mode) === 'hang') continue;
      seen.add(k);
      const occ = pieceAt(state, c, r);
      if (!occ) {
        out.push({ type: 'move', from, to: { c, r } });
        stands.push({ pos: { c, r }, steps: steps + 1 });
        queue.push({ pos: { c, r }, steps: steps + 1 });
      } else if (occ.side !== piece.side && canLegendCapture(state, piece, occ)) {
        captureCells.set(k, { c, r });
      }
    }
  }
  for (const to of captureCells.values()) out.push({ type: 'move', from, to });
  // Đớp lên bờ từ mọi ô đứng được (kể cả ô hiện tại).
  const bank = new Map<string, { to: Pos; endAt: Pos; steps: number }>();
  for (const { pos, steps } of stands) {
    for (const [dc, dr] of DIRS8) {
      const c = pos.c + dc;
      const r = pos.r + dr;
      if (!inBounds(c, r, state.mode)) continue;
      if (isWaterCell(state, c, r)) continue; // chỉ đớp quân trên ĐẤT
      if (terrainAt(c, r, state.mode) === 'hang') continue; // thần thú không vào hang
      const occ = pieceAt(state, c, r);
      if (!occ || occ.side === piece.side) continue;
      if (!canLegendCapture(state, piece, occ)) continue; // bảo vệ tuyệt đối → không đớp được
      const key = posKey(c, r);
      const prev = bank.get(key);
      if (
        !prev ||
        steps < prev.steps ||
        (steps === prev.steps &&
          (pos.r < prev.endAt.r || (pos.r === prev.endAt.r && pos.c < prev.endAt.c)))
      ) {
        bank.set(key, { to: { c, r }, endAt: { ...pos }, steps });
      }
    }
  }
  for (const { to, endAt } of bank.values()) {
    out.push({ type: 'move', from, to, endAt });
  }
  return out;
}

/** Ô đích đi/ăn của một thần thú theo cách đi của loài nó (T-Rex: chỉ các ô `to` khả dĩ). */
export function legendMoveTargets(state: GameState, piece: PieceState): Pos[] {
  switch (piece.slug) {
    case 'rua-co-dai':
    case 'nguu-loc':
      return []; // Rùa + Ngưu Lộc bất động (move.type = 'immobile')
    case 'chim-lac-viet': {
      // v0.8.0: bay tối đa maxSteps ô theo cả 8 hướng (kể cả chéo), bay qua
      // sông + mọi vật cản, đáp được xuống ô sông — nhưng KHÔNG ăn quân:
      // chỉ đáp ô TRỐNG, không vào hang.
      const maxSteps = legendDetailNumber('chim-lac-viet', 'move', 'maxSteps') ?? 3;
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS8) {
        for (let s = 1; s <= maxSteps; s++) {
          const c = piece.c + dc * s;
          const r = piece.r + dr * s;
          if (!inBounds(c, r, state.mode)) continue;
          if (terrainAt(c, r, state.mode) === 'hang') continue;
          if (pieceAt(state, c, r)) continue; // không ăn quân — ô có quân là không đáp
          out.push({ c, r });
        }
      }
      return out;
    }
    case 'thuong-long':
      // v0.6: ô nước trượt tới được + ô bờ đớp được (các `to` của mosasaurActions)
      return [
        ...new Map(
          mosasaurActions(state, piece).map((a) => [posKey(a.to.c, a.to.r), a.to]),
        ).values(),
      ];
    case 'rong':
    case 'phuong-hoang': {
      // v0.11.1: bay ≤ maxSteps ô cả thẳng lẫn chéo (8 hướng), bay QUA
      // sông + mọi vật cản — chỉ ô đáp mới xét chặn; chỉ đáp ô đất.
      const maxSteps = legendDetailNumber(piece.slug, 'move', 'maxSteps') ?? 3;
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS8) {
        for (let s = 1; s <= maxSteps; s++) {
          const c = piece.c + dc * s;
          const r = piece.r + dr * s;
          if (classifyLanding(state, piece, c, r) !== null) out.push({ c, r });
        }
      }
      return out;
    }
    case 't-rex':
      return [...new Map(trexActions(state, piece).map((a) => [posKey(a.to.c, a.to.r), a.to])).values()];
    case 'ma-mut-bang': {
      // Trượt thẳng ≤ maxSteps ô như slider ngắn: bị quân chặn đường; đi trên băng được.
      const maxSteps = legendDetailNumber('ma-mut-bang', 'move', 'maxSteps') ?? 2;
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS) {
        for (let s = 1; s <= maxSteps; s++) {
          const c = piece.c + dc * s;
          const r = piece.r + dr * s;
          const landing = classifyLanding(state, piece, c, r);
          if (landing === null) break;
          out.push({ c, r });
          if (landing === 'capture') break;
        }
      }
      return out;
    }
    case 'ho-ly': {
      // v0.9.0 (hồ sơ KHÓA 2026-12-09): thẳng/ngang tối đa orthSteps ô,
      // chéo diagSteps ô, ĐƯỢC ĐI XUYÊN quân ở ô giữa — mỗi ô đáp xét độc
      // lập qua classifyLanding, không dừng tia khi gặp quân (kể cả khi ô
      // giữa là quân mình / quân được bảo vệ tuyệt đối). Chỉ đáp ô đất.
      const orth = legendDetailNumber('ho-ly', 'move', 'orthSteps') ?? 2;
      const diag = legendDetailNumber('ho-ly', 'move', 'diagSteps') ?? 1;
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS) {
        for (let s = 1; s <= orth; s++) {
          const c = piece.c + dc * s;
          const r = piece.r + dr * s;
          if (classifyLanding(state, piece, c, r) !== null) out.push({ c, r });
        }
      }
      for (const [dc, dr] of DIAG_DIRS) {
        for (let s = 1; s <= diag; s++) {
          const c = piece.c + dc * s;
          const r = piece.r + dr * s;
          if (classifyLanding(state, piece, c, r) !== null) out.push({ c, r });
        }
      }
      return out;
    }
    case 'dia-long': {
      // v0.10.9 (thiết kế lại): tối đa maxSteps ô thẳng/chéo (8 hướng),
      // XUYÊN qua mọi quân cờ — mỗi ô đáp xét độc lập, quân ở ô trung
      // gian không chặn tia. Nhưng đường đi phải là ĐẤT liền: ô trung
      // gian là sông/nước dâng hoặc hang chính thì tia dừng tại đó
      // (không băng sông, không vào hang — băng sông tính như đất).
      const maxSteps = legendDetailNumber('dia-long', 'move', 'maxSteps') ?? 3;
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS8) {
        for (let s = 1; s <= maxSteps; s++) {
          const c = piece.c + dc * s;
          const r = piece.r + dr * s;
          if (!inBounds(c, r, state.mode)) break;
          if (terrainAt(c, r, state.mode) === 'hang') break;
          if (isWaterCell(state, c, r)) break;
          if (classifyLanding(state, piece, c, r) !== null) out.push({ c, r });
        }
      }
      return out;
    }
    case 'de-giang': {
      // v0.10.0 Đế Giang LĂN 1 ô 8 hướng, đáp đất (không xuống sông,
      // không vào hang), ăn quân như thần thú thường.
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS8) {
        const c = piece.c + dc;
        const r = piece.r + dr;
        if (classifyLanding(state, piece, c, r) !== null) out.push({ c, r });
      }
      return out;
    }
    case 'nhan-su':
    case 'nguyet-lao': {
      // v0.12.0: đi 1 ô mọi hướng (8 hướng), đáp đất. Nhân Sư ăn như
      // thần thú; Nguyệt Lão KHÔNG ăn quân (v0.12.1, classifyLanding chặn).
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS8) {
        const c = piece.c + dc;
        const r = piece.r + dr;
        if (classifyLanding(state, piece, c, r) !== null) out.push({ c, r });
      }
      return out;
    }
    case 'than-suong':
    case 'pesta': {
      // v0.12.0: trượt tối đa 2 ô 8 hướng, bị quân chặn đường như slider;
      // đáp đất (không xuống sông, không vào hang). Thần Sương ăn như thần
      // thú; Pesta KHÔNG ăn quân (v0.12.1, classifyLanding chặn ô địch).
      const maxSteps = legendDetailNumber(piece.slug, 'move', 'maxSteps') ?? 2;
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS8) {
        for (let step = 1; step <= maxSteps; step++) {
          const c = piece.c + dc * step;
          const r = piece.r + step * dr;
          const landing = classifyLanding(state, piece, c, r);
          if (landing === null) break;
          out.push({ c, r });
          if (landing === 'capture') break;
        }
      }
      return out;
    }
    default:
      return [];
  }
}

// ============================================================
// T-Rex — trượt 8 hướng ≤2 ô + ĂN CHUỖI (v0.2)
// Nước đầu: trượt theo 1 trong 8 hướng tối đa maxSteps ô (bị quân chặn như slider).
// Nếu nước đầu là ĂN, T-Rex được ăn tiếp: từ ô đáp, mọi quân địch trong tầm 1 ô
// (8 hướng, ô phải đáp được) đều có thể là mắt xích tiếp theo — sinh bằng DFS,
// mỗi tiền tố của chuỗi là một hành động riêng; không quay lại ô đã qua trong chuỗi.
// ============================================================

export function trexActions(state: GameState, trex: PieceState): MoveAction[] {
  const maxSteps = legendDetailNumber('t-rex', 'move', 'maxSteps') ?? 2;
  const out: MoveAction[] = [];
  const from = { c: trex.c, r: trex.r };

  /** Kéo dài chuỗi ăn từ ô hiện tại `cur` (đã ăn các quân trong `capturedIds`). */
  const extendChain = (cur: Pos, path: Pos[], capturedIds: Set<string>): void => {
    for (const [dc, dr] of DIRS8) {
      const c = cur.c + dc;
      const r = cur.r + dr;
      if (!inBounds(c, r, state.mode)) continue;
      if (path.some((p) => p.c === c && p.r === r)) continue; // không quay lại ô đã qua
      if (terrainAt(c, r, state.mode) === 'hang' || isWaterCell(state, c, r)) continue; // ô phải đáp được
      const occ = pieceAt(state, c, r);
      if (!occ || occ.side === trex.side || capturedIds.has(occ.id)) continue;
      if (!canLegendCapture(state, trex, occ)) continue;
      const nextPath = [...path, { c, r }];
      out.push({ type: 'move', from, to: { c, r }, path: nextPath });
      extendChain({ c, r }, nextPath, new Set([...capturedIds, occ.id]));
    }
  };

  for (const [dc, dr] of DIRS8) {
    for (let s = 1; s <= maxSteps; s++) {
      const c = trex.c + dc * s;
      const r = trex.r + dr * s;
      const landing = classifyLanding(state, trex, c, r);
      if (landing === null) break; // bị chặn (quân mình / địa hình / nước / hang)
      if (landing === 'capture') {
        const occ = pieceAt(state, c, r)!;
        const path = [{ c, r }];
        out.push({ type: 'move', from, to: { c, r }, path });
        extendChain({ c, r }, path, new Set([occ.id]));
        break; // không trượt qua quân vừa ăn
      }
      out.push({ type: 'move', from, to: { c, r } }); // đi thường, không mang path
    }
  }
  return out;
}

/** Mọi hành động 'move' hợp lệ của một thần thú (T-Rex kèm các chuỗi ăn trong `path`). */
export function legendMoveActions(state: GameState, piece: PieceState): MoveAction[] {
  if (piece.slug === 't-rex') return trexActions(state, piece);
  // v0.6: Thương Long sinh hành động riêng (nước đớp bờ mang `endAt`)
  if (piece.slug === 'thuong-long') return mosasaurActions(state, piece);
  const from = { c: piece.c, r: piece.r };
  return legendMoveTargets(state, piece).map((to) => ({ type: 'move' as const, from, to }));
}

/**
 * Các ô xuất hiện hợp lệ của một loài thần thú cho phe `side` (GDD §5.2 + v0.2):
 * rỗng nếu loài đã gọi, phe đã có thần thú trên bàn, hoặc không đủ linh khí.
 * Mặc định: tế đàn trống của mình; Rùa thêm ô trống kề hang mình;
 * Thương Long: ô GIỮA (hàng 5) của một nhánh sông chưa đóng băng, ô trống.
 */
export function spawnCells(state: GameState, side: Side, species: string): Pos[] {
  const def = legendDef(species);
  if (!def) return [];
  // v0.11.4: loài tạm ngưng khỏi roster (Thương Long) không triệu hồi
  // được ở mọi chế độ — chặn ngay tại nguồn sinh hành động nên cả UI,
  // bot lẫn server online (validate theo legalActions) đều không gọi được.
  if (isLegendDisabled(species)) return [];
  if (state.summonedSpecies[side].includes(species)) return [];
  // v0.7.0 (Thần Thoại, PLAN-v070 mục G): CỔ THẦN bị khóa trước điểm chuyển.
  if (state.mode === 'than-thoai' && !state.escalated && isAncientLegend(species)) return [];
  // Giới hạn thần thú trên bàn của phe: Classic/Beastmorph = 1 (config dùng
  // chung); Thần Thoại = 1 trước điểm chuyển, 2 sau điểm chuyển.
  const onBoard = state.pieces.filter(
    (p) => p.kind === 'legend' && p.side === side,
  ).length;
  if (onBoard >= maxLegendsOnBoard(state.mode, state.escalated ?? false)) return [];
  if (state.spirit[side] < def.cost) return [];
  const free = (c: number, r: number): boolean => !pieceAt(state, c, r);
  if (species === 'thuong-long') {
    // Ô giữa của nhánh: hàng chính giữa của dải sông (hàng 5 trên bàn 11 hàng).
    const riverRows = [...new Set(riverCells(undefined, state.mode).map((p) => p.r))].sort((a, b) => a - b);
    const midRow = riverRows[Math.floor(riverRows.length / 2)]!;
    return riverCells(undefined, state.mode).filter(
      ({ c, r }) => r === midRow && isWaterCell(state, c, r) && free(c, r),
    );
  }
  if (species === 'rua-co-dai') {
    return [...altarCells(side, state.mode), ...denAdjacentCells(side, state.mode)].filter(
      ({ c, r }) => free(c, r) && !isWaterCell(state, c, r),
    );
  }
  // v0.11.2: tế đàn bị nước bành trướng ngập thì mất tác dụng — không
  // xuất hiện trên ô nước được.
  return altarCells(side, state.mode).filter(
    ({ c, r }) => free(c, r) && !isWaterCell(state, c, r),
  );
}

/**
 * Các ô HỒI SINH hợp lệ khi triệu hồi Phượng hoàng (v0.2): ô trống thuộc nửa bàn
 * của `side`, TRỪ ô sông (ô hang/bẫy/tế đàn/rừng của mình được phép nếu trống).
 */
export function reviveCells(state: GameState, side: Side): Pos[] {
  const out: Pos[] = [];
  for (let r = 0; r < boardRows(state.mode); r++) {
    if (!isOwnHalf(side, r, state.mode)) continue;
    for (let c = 0; c < boardCols(state.mode); c++) {
      if (terrainAt(c, r, state.mode) === 'song') continue;
      if (isWaterCell(state, c, r)) continue; // ô nước dâng cũng là sông với luật này
      if (pieceAt(state, c, r)) continue;
      out.push({ c, r });
    }
  }
  return out;
}

/** Số lần còn dùng của 1 kỹ năng có giới hạn; Infinity nếu kỹ năng không giới hạn lần. */
export function skillUsesLeft(state: GameState, legend: PieceState, skill: string): number {
  void state;
  const used = legend.skillsUsed?.[skill] ?? 0;
  const limit = ((): number | undefined => {
    switch (skill) {
      case 'phun-lua':
        return legendDetailNumber('rong', 'fireBreath', 'uses');
      case 'buoc-chi-do':
        // v0.12.1: Nguyệt Lão buộc chỉ đỏ ĐÚNG 1 lần duy nhất trong đời.
        return legendDetailNumber('nguyet-lao', 'fateLink', 'uses');
      case 'gieo-benh':
        // v0.12.1: Pesta gieo bệnh ĐÚNG 1 lần duy nhất trong đời.
        return legendDetailNumber('pesta', 'plague', 'uses');
      case 'dang-nuoc':
        // v0.11.2: dâng nước bành trướng 1 ô mỗi lượt, không giới hạn
        // số lần — config không còn flood.uses nên trả Infinity.
        return legendDetailNumber('thuong-long', 'flood', 'uses');
      default:
        return undefined;
    }
  })();
  return limit === undefined ? Infinity : Math.max(0, limit - used);
}

/** Nhánh sông mà một thần thú (Thương Long) đang đứng trên, nếu có. */
export function legendBranch(state: GameState, legend: PieceState): RiverBranch | null {
  return riverBranchAt(legend.c, legend.r, state.mode);
}

/**
 * Vùng diệt của một Thương Long (v0.2): mọi ô sông của NHÁNH nó đang ở + các ô
 * nước dâng của chính nó. Mọi quân KHÁC đứng trong vùng đều bị tiêu diệt
 * (áp dụng ở apply.ts sau mọi hành động).
 */
export function mosasaurZoneCells(state: GameState, legend: PieceState): Pos[] {
  const branch = legendBranch(state, legend);
  const cells = branch ? [...riverCells(branch, state.mode)] : [];
  const seen = new Set(cells.map((p) => posKey(p.c, p.r)));
  for (const f of state.floods) {
    if (f.legendId !== legend.id) continue;
    for (const key of f.cells) {
      if (seen.has(key)) continue;
      seen.add(key);
      const [c, r] = key.split(',').map(Number) as [number, number];
      cells.push({ c, r });
    }
  }
  return cells;
}

/**
 * Các ô Thương Long DÂNG NƯỚC BÀNH TRƯỚNG được lượt này (v0.11.2 —
 * Nguyen đính chính 2026-12-15, thay cơ chế chọn nhánh của v0.11.1):
 * mọi ô kề 8 hướng với VÙNG NƯỚC của nó (nhánh sông nó đang ở + các ô
 * nước đã bành trướng của chính nó), trừ ô đã là nước (sông/nước dâng)
 * và CHỈ ô BẪY bất khả xâm phạm. Hang, tế đàn, rừng tạo, rừng nguyên
 * thủy đều ngập được và mất tác dụng trong lúc ngập. Mỗi lượt dâng
 * đúng 1 ô, tốn lượt của Thương Long, không giới hạn số lần.
 */
export function floodExpandCells(state: GameState, legend: PieceState): Pos[] {
  const territory = new Set(
    mosasaurZoneCells(state, legend).map((p) => posKey(p.c, p.r)),
  );
  const out = new Map<string, Pos>();
  for (const key of territory) {
    const [c0, r0] = key.split(',').map(Number) as [number, number];
    for (const [dc, dr] of DIRS8) {
      const c = c0 + dc;
      const r = r0 + dr;
      if (!inBounds(c, r, state.mode)) continue;
      const k = posKey(c, r);
      if (territory.has(k) || out.has(k)) continue;
      if (terrainAt(c, r, state.mode) === 'bay') continue; // bẫy bất khả xâm phạm
      if (isWaterCell(state, c, r)) continue; // sông / nước dâng của con khác
      out.set(k, { c, r });
    }
  }
  return [...out.values()].sort((a, b) => a.r - b.r || a.c - b.c);
}

/**
 * v0.11.3 THỦY TRIỀU DÂNG ĐOẠN BỜ (Nguyen chốt hướng 1+3): các ô THÀNH
 * NƯỚC DÂNG khi dâng đoạn bờ 3 ô tâm `center`, hướng `dir` ('ngang' =
 * đoạn theo hàng, 'doc' = đoạn theo cột). Ô bẫy trong đoạn BẤT KHẢ XÂM
 * PHẠM — giữ nguyên, các ô còn lại vẫn ngập; ô đã là nước/ngoài bàn
 * bỏ qua. Trả danh sách ô ngập MỚI (rỗng nếu đoạn không ngập thêm ô nào).
 */
export function floodSegmentCells(
  state: GameState,
  legend: PieceState,
  center: Pos,
  dir: 'ngang' | 'doc',
): Pos[] {
  void legend;
  const out: Pos[] = [];
  for (let i = -1; i <= 1; i++) {
    const c = dir === 'ngang' ? center.c + i : center.c;
    const r = dir === 'ngang' ? center.r : center.r + i;
    if (!inBounds(c, r, state.mode)) continue;
    if (terrainAt(c, r, state.mode) === 'bay') continue; // bẫy bất khả xâm phạm
    if (isWaterCell(state, c, r)) continue; // đã là nước
    out.push({ c, r });
  }
  return out;
}

/**
 * Mọi ĐOẠN BỜ dâng được lượt này: tâm đoạn là ô kề 8 hướng với vùng nước
 * của Thương Long (chưa là nước, không phải bẫy — tâm phải ngập được),
 * hướng ngang hoặc dọc; đoạn phải ngập thêm ít nhất 1 ô mới. Đoạn trùng
 * tập ô ngập (tâm khác nhau cho cùng 3 ô) chỉ giữ một hành động tất định
 * (tâm theo thứ tự đọc, 'ngang' trước 'doc').
 */
export function floodSegments(
  state: GameState,
  legend: PieceState,
): { center: Pos; dir: 'ngang' | 'doc'; cells: Pos[] }[] {
  const out: { center: Pos; dir: 'ngang' | 'doc'; cells: Pos[] }[] = [];
  const seenSets = new Set<string>();
  for (const center of floodExpandCells(state, legend)) {
    for (const dir of ['ngang', 'doc'] as const) {
      const cells = floodSegmentCells(state, legend, center, dir);
      if (cells.length === 0) continue;
      const sig = cells.map((p) => posKey(p.c, p.r)).sort().join('|');
      if (seenSets.has(sig)) continue;
      seenSets.add(sig);
      out.push({ center, dir, cells });
    }
  }
  return out;
}

/**
 * v0.11.3 KÉO MỒI XUỐNG NƯỚC: quân địch THƯỜNG (kể cả biến hình/kiệt
 * sức, KHÔNG thần thú) đứng kề 8 hướng với bất kỳ ô nào thuộc vùng
 * nước của Thương Long, không được bảo vệ tuyệt đối, không đứng trong
 * hang — bị kéo xuống nước chết đuối, tốn lượt của Thương Long.
 */
export function dragPreyTargets(state: GameState, legend: PieceState): PieceState[] {
  const territory = new Set(
    mosasaurZoneCells(state, legend).map((p) => posKey(p.c, p.r)),
  );
  return state.pieces.filter((p) => {
    if (p.kind !== 'normal' || p.side === legend.side) return false;
    if (terrainAt(p.c, p.r, state.mode) === 'hang') return false;
    if (isAbsolutelyProtected(state, p)) return false;
    for (const [dc, dr] of DIRS8) {
      if (territory.has(posKey(p.c + dc, p.r + dr))) return true;
    }
    return false;
  });
}

// ============================================================
// Ngưu Lộc (v0.8.0) — rừng tạo 3×3 một lần khi triệu hồi
// ============================================================

/**
 * Các ô THÀNH RỪNG TẠO nếu tâm rừng đặt tại `center`: khối size×size quanh
 * tâm, loại ô ngoài bàn, ô sông/nước dâng (chỉ ô đất) và ô hang; phủ lên
 * ô bẫy + ô rừng tự nhiên được (lớp tạo chồng lên địa hình).
 */
export function createdForestCells(state: GameState, center: Pos): Pos[] {
  const size = legendDetailNumber('nguu-loc', 'forest', 'size') ?? 3;
  const half = Math.floor(size / 2);
  const out: Pos[] = [];
  for (let dc = -half; dc <= half; dc++) {
    for (let dr = -half; dr <= half; dr++) {
      const c = center.c + dc;
      const r = center.r + dr;
      if (!inBounds(c, r, state.mode)) continue;
      const t = terrainAt(c, r, state.mode);
      if (t === 'hang' || t === 'song') continue;
      if (isWaterCell(state, c, r)) continue; // ô nước dâng cũng không thành rừng
      out.push({ c, r });
    }
  }
  return out;
}

/**
 * Mọi TÂM RỪNG hợp lệ khi triệu hồi Ngưu Lộc. v0.10.5 nâng sức mạnh:
 * tâm rừng đặt ở BẤT KỲ ĐÂU trên bàn, không còn giới hạn bán kính quanh
 * Ngưu Lộc; chỉ cần khu rừng 3×3 tạo ra có ít nhất một ô đất thành rừng.
 * `spawnAt` giữ trong chữ ký để các nơi gọi cũ không phải đổi, nhưng không
 * còn ảnh hưởng danh sách tâm.
 */
export function forestCenterCells(state: GameState, spawnAt: Pos): Pos[] {
  void spawnAt;
  const size = legendDetailNumber('nguu-loc', 'forest', 'size') ?? 3;
  const half = Math.floor(size / 2);
  const eligible = new Set<string>();
  for (let r = 0; r < boardRows(state.mode); r++) {
    for (let c = 0; c < boardCols(state.mode); c++) {
      const t = terrainAt(c, r, state.mode);
      if (t === 'hang' || t === 'song' || isWaterCell(state, c, r)) continue;
      eligible.add(`${c},${r}`);
    }
  }
  const out: Pos[] = [];
  for (let r = 0; r < boardRows(state.mode); r++) {
    for (let c = 0; c < boardCols(state.mode); c++) {
      let creates = false;
      for (let dc = -half; dc <= half && !creates; dc++) {
        for (let dr = -half; dr <= half; dr++) {
          if (eligible.has(`${c + dc},${r + dr}`)) {
            creates = true;
            break;
          }
        }
      }
      if (creates) out.push({ c, r });
    }
  }
  return out;
}

// ============================================================
// Chim Lạc Việt (v0.8.0) — kỹ năng DỊCH CHUYỂN đồng minh
// ============================================================

/**
 * Mọi ô ĐÍCH dịch chuyển hợp lệ cho quân đồng minh `passenger` (hồ sơ
 * KHÓA 2026-12-14): ô trống bất kỳ TRỪ hang, bẫy (mọi phe) và ô địch
 * đang đứng (ô trống nên tự thỏa); cùng môi trường với quân được chở
 * (đất→đất, nước→nước); quân đang kiệt sức (vừa biến hình) không được
 * thả vào ô rừng (tự nhiên lẫn rừng tạo).
 */
export function teleportDestinations(state: GameState, passenger: PieceState): Pos[] {
  const out: Pos[] = [];
  const passengerInWater = isWaterCell(state, passenger.c, passenger.r);
  const passengerExhausted = state.exhausted.includes(passenger.id);
  for (let r = 0; r < boardRows(state.mode); r++) {
    for (let c = 0; c < boardCols(state.mode); c++) {
      if (c === passenger.c && r === passenger.r) continue;
      const t = terrainAt(c, r, state.mode);
      if (t === 'hang' || t === 'bay') continue;
      if (pieceAt(state, c, r)) continue; // đích phải trống (không ăn quân)
      if (isWaterCell(state, c, r) !== passengerInWater) continue;
      // v0.11.2: rừng ngập nước bành trướng coi như đã biến mất.
      if (passengerExhausted && isAnyForest(state, c, r) && !isWaterCell(state, c, r)) continue;
      out.push({ c, r });
    }
  }
  return out;
}

/** Quân đồng minh mà Chim Lạc Việt chở được: quân thường của phe nó (kể cả kiệt sức), không thần thú. */
export function teleportPassengers(state: GameState, legend: PieceState): PieceState[] {
  return state.pieces.filter(
    (p) => p.kind === 'normal' && p.side === legend.side,
  );
}

// ============================================================
// Hồ Ly Chín Đuôi (v0.9.0) — kỹ năng HOÁN ĐỔI vị trí
// ============================================================

/**
 * Mọi quân Hồ Ly hoán đổi vị trí được (v0.11.0, Nguyen chốt cân bằng):
 * CHỈ quân ĐỒNG MINH trên toàn bàn (quân thường lẫn thần thú khác cùng
 * phe) — không còn bốc quân địch (bỏ trò bốc quân canh hang). Hai điều
 * kiện còn lại giữ nguyên: CÙNG MÔI TRƯỜNG với Hồ Ly (đất↔đất; không
 * đổi với quân đang ở sông/nước dâng khi nó ở đất và ngược lại) và quân
 * đích KHÔNG đứng trong hang của bất kỳ phe nào. Bảo vệ tuyệt đối KHÔNG
 * chặn hoán đổi (Nguyen chốt: hoán đổi không phải tác động ngoại lực).
 */
export function swapTargets(state: GameState, legend: PieceState): PieceState[] {
  const legendInWater = isWaterCell(state, legend.c, legend.r);
  return state.pieces.filter((p) => {
    if (p.id === legend.id) return false;
    if (p.side !== legend.side) return false; // v0.11.0: chỉ đồng minh
    if (terrainAt(p.c, p.r, state.mode) === 'hang') return false;
    if (isWaterCell(state, p.c, p.r) !== legendInWater) return false;
    return true;
  });
}

// ============================================================
// Địa Long (v0.9.0; thiết kế lại v0.10.9) — ĐÀO HANG + chờ/chui hang
// ============================================================

/** Cặp miệng hang mà ô (c, r) là một trong hai miệng, nếu có. */
export function burrowAt(
  state: GameState,
  c: number,
  r: number,
): BurrowState | undefined {
  return (state.burrows ?? []).find(
    (b) => (b.a.c === c && b.a.r === r) || (b.b.c === c && b.b.r === r),
  );
}

/** Ô miệng còn lại của cặp hang khi bước vào miệng (c, r); null nếu (c, r) không phải miệng. */
export function burrowExit(
  state: GameState,
  c: number,
  r: number,
): Pos | null {
  const pair = burrowAt(state, c, r);
  if (!pair) return null;
  return pair.a.c === c && pair.a.r === r ? pair.b : pair.a;
}

/**
 * Mọi ô MIỆNG HANG hợp lệ khi Địa Long đào hang (v0.11.0, Nguyen chốt
 * cân bằng): người chơi chọn CẢ miệng vào LẪN miệng đích — mỗi miệng là
 * BẤT KỲ ô đất nào trên bàn, trừ ô bẫy, hang chính và sông/nước dâng,
 * và KHÔNG trùng ô Địa Long đang đứng (miệng vào tại chân nó cho nó tự
 * đột kích sau lưng địch — quá mạnh; Địa Long cũng không tự chui qua
 * hang của mình). Kể cả ô đang có quân đứng — quân đó thành quân chặn
 * miệng theo luật chui hang. Một ô chỉ là miệng của tối đa một cặp: ô
 * đang là miệng của cặp KHÁC không chọn được; miệng của cặp cũ của
 * chính nó chọn lại được (đào cặp mới thay cặp cũ). Hai miệng phải
 * khác nhau (skillActionsFor ghép cặp).
 */
export function burrowMouthCells(state: GameState, legend: PieceState): Pos[] {
  const out: Pos[] = [];
  for (let r = 0; r < boardRows(state.mode); r++) {
    for (let c = 0; c < boardCols(state.mode); c++) {
      if (c === legend.c && r === legend.r) continue; // v0.11.0: miệng không trùng ô Địa Long đứng
      const t = terrainAt(c, r, state.mode);
      if (t === 'hang' || t === 'bay') continue;
      if (isWaterCell(state, c, r)) continue; // chỉ ô đất (sông/nước dâng không đào được)
      const existing = burrowAt(state, c, r);
      if (existing && existing.legendId !== legend.id) continue;
      out.push({ c, r });
    }
  }
  return out;
}

/** Trạng thái chờ chui hang của quân `pieceId`, nếu có (v0.10.9). */
export function burrowWaitingFor(
  state: GameState,
  pieceId: string,
): BurrowWaiting | undefined {
  return (state.burrowWaiting ?? []).find((w) => w.pieceId === pieceId);
}

export type BurrowBlockReason =
  | 'flooded'
  | 'ally'
  | 'legend'
  | 'protected'
  | 'stronger';

export interface BurrowTeleportInfo {
  waiting: BurrowWaiting;
  pair: BurrowState;
  exit: Pos;
  /** Quân đang đứng tại miệng đích, nếu có. */
  blocker?: PieceState;
  /** Chui sang được không (trống, hoặc ăn được quân chặn). */
  can: boolean;
  /** Lý do bị chặn cứng khi `can` = false. */
  reason?: BurrowBlockReason;
  /** Cấp so sánh của quân chờ tại ô đích (quân biến hình: cấp gốc loài). */
  waiterRank: number;
  /** Cấp hiệu dụng của quân chặn tại miệng đích, nếu là quân thường. */
  blockerRank?: number;
}

/**
 * Xét nước CHUI HANG của một quân đang chờ (v0.10.9): hai miệng bị nước
 * dâng phủ thì tạm không dùng được; miệng đích trống thì chui sang;
 * quân đồng minh / thần thú / quân địch bảo vệ tuyệt đối chặn cứng;
 * quân địch thường cấp hiệu dụng CAO HƠN quân chờ chặn được, bằng/thấp
 * hơn thì bị ăn khi chui sang. So cấp theo cấp hiệu dụng TẠI Ô ĐÍCH
 * (rừng +1 tính cho cả hai phía theo phe của từng quân; miệng hang
 * không nằm trên bẫy) — riêng quân chờ vào hang bằng biến hình dùng cấp
 * GỐC của loài. v0.11.0: chỉ quân thường/biến hình hai phe chui được —
 * Địa Long không tự chui qua hang của mình, thần thú khác cũng không.
 * Trả null nếu quân không đang chờ hoặc cặp hang không còn/không khớp
 * vị trí.
 */
export function burrowTeleportInfo(
  state: GameState,
  piece: PieceState,
): BurrowTeleportInfo | null {
  const waiting = burrowWaitingFor(state, piece.id);
  if (!waiting) return null;
  if (waiting.entry.c !== piece.c || waiting.entry.r !== piece.r) return null;
  const pair = (state.burrows ?? []).find((b) => b.legendId === waiting.legendId);
  if (!pair) return null;
  const mouths = [pair.a, pair.b];
  const entryOk = mouths.some((m) => m.c === waiting.entry.c && m.r === waiting.entry.r);
  const exitOk = mouths.some((m) => m.c === waiting.exit.c && m.r === waiting.exit.r);
  if (!entryOk || !exitOk) return null;
  const exit = waiting.exit;
  const blocker = pieceAt(state, exit.c, exit.r);
  const waiterRank =
    piece.kind === 'legend'
      ? Infinity
      : waiting.transformed
        ? (pieceDef(piece.slug)?.rank ?? 0)
        : effectiveRank(state, { ...piece, c: exit.c, r: exit.r });
  const base: BurrowTeleportInfo = {
    waiting,
    pair,
    exit,
    blocker,
    can: false,
    waiterRank,
    blockerRank:
      blocker && blocker.kind === 'normal'
        ? effectiveRank(state, blocker)
        : undefined,
  };
  if (isWaterCell(state, waiting.entry.c, waiting.entry.r) || isWaterCell(state, exit.c, exit.r)) {
    return { ...base, reason: 'flooded' };
  }
  if (!blocker) return { ...base, can: true };
  if (blocker.side === piece.side) return { ...base, reason: 'ally' };
  if (blocker.kind === 'legend') return { ...base, reason: 'legend' };
  if (isAbsolutelyProtected(state, blocker)) return { ...base, reason: 'protected' };
  if ((base.blockerRank ?? 0) > waiterRank) return { ...base, reason: 'stronger' };
  return { ...base, can: true };
}

/** Hành động chui hang hợp lệ của quân đang chờ, hoặc null nếu bị chặn/không chờ. */
export function burrowTeleportAction(
  state: GameState,
  piece: PieceState,
): BurrowAction | null {
  const info = burrowTeleportInfo(state, piece);
  if (!info || !info.can) return null;
  return {
    type: 'burrow',
    from: { c: piece.c, r: piece.r },
    to: { c: info.exit.c, r: info.exit.r },
  };
}


// ============================================================
// v0.12.0 — Kỳ Lân / Nhân Sư / Djinn / Thần Sương / Nguyệt Lão / Pesta
// ============================================================

/**
 * Ô hồi sinh của điều ước Djinn: ô ĐẤT trống gần hang nhà nhất
 * (Chebyshev, rồi Manhattan, rồi thứ tự đọc) — người chơi KHÔNG chọn
 * vị trí. Tránh hang, sông/nước dâng và ô đang cháy. null nếu không còn ô.
 */
export function djinnReviveCell(state: GameState, side: Side): Pos | null {
  const den = denCell(side, state.mode);
  const cells: Pos[] = [];
  for (let r = 0; r < boardRows(state.mode); r++) {
    for (let c = 0; c < boardCols(state.mode); c++) {
      if (terrainAt(c, r, state.mode) === 'hang') continue;
      if (isWaterCell(state, c, r)) continue;
      if (pieceAt(state, c, r)) continue;
      if (state.burning.some((b) => b.c === c && b.r === r)) continue;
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
  return cells[0] ?? null;
}

/**
 * Các cặp quân tráo vị trí được bằng điều ước Djinn: 2 quân bất kỳ trên
 * bàn (thường + thần thú, cả hai phe), CÙNG môi trường đất/nước, không
 * quân nào trong hang, không quân nào được bảo vệ tuyệt đối.
 */
export function wishSwapPairs(
  state: GameState,
): { a: PieceState; b: PieceState }[] {
  const eligible = state.pieces.filter(
    (p) =>
      terrainAt(p.c, p.r, state.mode) !== 'hang' &&
      !isAbsolutelyProtected(state, p),
  );
  const out: { a: PieceState; b: PieceState }[] = [];
  for (let i = 0; i < eligible.length; i++) {
    for (let j = i + 1; j < eligible.length; j++) {
      const a = eligible[i]!;
      const b = eligible[j]!;
      if (isWaterCell(state, a.c, a.r) !== isWaterCell(state, b.c, b.r)) continue;
      out.push({ a, b });
    }
  }
  return out;
}

/** Id các quân đang bị buộc chỉ đỏ. */
export function fateLinkedIds(state: GameState): Set<string> {
  const ids = new Set<string>();
  for (const link of state.fateLinks ?? []) {
    ids.add(link.allyId);
    ids.add(link.enemyId);
  }
  return ids;
}

/**
 * Các cặp (quân nhà, quân địch) Nguyệt Lão buộc chỉ được: quân THƯỜNG
 * hai phe chưa bị buộc; mỗi Nguyệt Lão tối đa 1 cặp đang hoạt động.
 */
export function fateLinkPairs(
  state: GameState,
  legend: PieceState,
): { ally: PieceState; enemy: PieceState }[] {
  const maxPairs =
    legendDetailNumber('nguyet-lao', 'fateLink', 'maxActivePairs') ?? 1;
  const active = (state.fateLinks ?? []).filter(
    (l) => l.legendId === legend.id,
  ).length;
  if (active >= maxPairs) return [];
  const linked = fateLinkedIds(state);
  // Bảo vệ tuyệt đối CÓ TỪ TRƯỚC thì miễn gắn dây (Nguyen chốt 2026-12-16);
  // bảo hộ đến sau khi đã gắn không gỡ được dây (xem removePiece).
  const allies = state.pieces.filter(
    (p) =>
      p.kind === 'normal' &&
      p.side === legend.side &&
      !linked.has(p.id) &&
      !isAbsolutelyProtected(state, p),
  );
  const enemies = state.pieces.filter(
    (p) =>
      p.kind === 'normal' &&
      p.side !== legend.side &&
      !linked.has(p.id) &&
      !isAbsolutelyProtected(state, p),
  );
  const out: { ally: PieceState; enemy: PieceState }[] = [];
  for (const ally of allies) {
    for (const enemy of enemies) out.push({ ally, enemy });
  }
  return out;
}

/**
 * Ô nước kề (8 hướng) quân nhà bị buộc chỉ lao xuống tự sát được.
 * Chuột biết bơi nên không tự sát bằng nước. Bảo hộ đến SAU khi gắn dây
 * không gỡ dây nên quân đã bị buộc vẫn lao xuống sông được. Chỉ quân nhà
 * của chủ chỉ mới có hành động này.
 */
export function suicideWaterCells(state: GameState, piece: PieceState): Pos[] {
  if (piece.kind !== 'normal') return [];
  const link = (state.fateLinks ?? []).find((l) => l.allyId === piece.id);
  if (!link || link.side !== piece.side) return [];
  if (pieceDef(piece.slug)?.swim === true) return [];
  const out: Pos[] = [];
  for (const [dc, dr] of DIRS8) {
    const c = piece.c + dc;
    const r = piece.r + dr;
    if (!inBounds(c, r, state.mode)) continue;
    if (isWaterCell(state, c, r)) out.push({ c, r });
  }
  return out;
}

/**
 * Ô thần thú địch kề (8 hướng) quân nhà bị buộc chỉ LAO ĐẦU VÀO tự sát
 * được (v0.12.1, Nguyen chốt): nước đi bình thường không khả dụng (quân
 * thường không ăn được thần thú), chỉ ngoại lệ cho quân nối dây định
 * mệnh. Quân tự sát chết, thần thú địch không hề hấn, chỉ đỏ kéo quân
 * địch bị buộc chết theo. Chuột cũng lao được (khác tự sát bằng nước).
 */
export function suicideLegendCells(state: GameState, piece: PieceState): Pos[] {
  if (piece.kind !== 'normal') return [];
  const link = (state.fateLinks ?? []).find((l) => l.allyId === piece.id);
  if (!link || link.side !== piece.side) return [];
  const out: Pos[] = [];
  for (const [dc, dr] of DIRS8) {
    const c = piece.c + dc;
    const r = piece.r + dr;
    if (!inBounds(c, r, state.mode)) continue;
    const occ = pieceAt(state, c, r);
    if (occ && occ.kind === 'legend' && occ.side !== piece.side) out.push({ c, r });
  }
  return out;
}

/**
 * Vật chủ Pesta gieo bệnh được (v0.12.3): CHỈ quân THƯỜNG địch —
 * độc Pesta không tác dụng thần thú. Không bảo vệ tuyệt đối, không
 * trong hang, chưa là vật chủ bệnh nào.
 */
export function plagueTargets(state: GameState, legend: PieceState): PieceState[] {
  const hosts = new Set((state.plagues ?? []).map((pl) => pl.hostId));
  return state.pieces.filter(
    (p) =>
      p.kind === 'normal' &&
      p.side !== legend.side &&
      !hosts.has(p.id) &&
      terrainAt(p.c, p.r, state.mode) !== 'hang' &&
      !isAbsolutelyProtected(state, p),
  );
}

/** Các ô thuộc vùng nhiễm của một bệnh (Chebyshev quanh vật chủ hiện tại). */
export function plagueZoneCells(state: GameState, host: PieceState, radius: number): Pos[] {
  const out: Pos[] = [];
  for (let dc = -radius; dc <= radius; dc++) {
    for (let dr = -radius; dr <= radius; dr++) {
      const c = host.c + dc;
      const r = host.r + dr;
      if (inBounds(c, r, state.mode)) out.push({ c, r });
    }
  }
  return out;
}

/** Mọi hành động kỹ năng hợp lệ của một thần thú (v0.2). */
export function skillActionsFor(state: GameState, legend: PieceState): SkillAction[] {
  const out: SkillAction[] = [];
  const at = { c: legend.c, r: legend.r };
  const left = (skill: string): boolean => skillUsesLeft(state, legend, skill) > 0;

  switch (legend.slug) {
    case 'rong': {
      // Phun lửa (v0.6.1): 3 LỰA CHỌN dùng chung ĐÚNG 1 lần phun (rules:
      // fireBreath.uses = 1) — 'vung-quanh' thiêu 8 ô xung quanh (kèm ô
      // cháy); 'duong-thang' = MỘT dải thẳng rộng fireBreath.crossWidth ô
      // suốt bàn theo hướng dir ('doc' = 3 cột × 11 hàng / 'ngang' = 3 hàng
      // × 9 cột), Rồng ở tâm dải, không ô cháy. Dùng một lựa chọn là lần
      // phun duy nhất hết → các lựa chọn còn lại tự khóa (khóa chéo).
      if (left('phun-lua')) {
        out.push({ type: 'skill', at, skill: 'phun-lua', mode: 'vung-quanh' });
        out.push({ type: 'skill', at, skill: 'phun-lua', mode: 'duong-thang', dir: 'doc' });
        out.push({ type: 'skill', at, skill: 'phun-lua', mode: 'duong-thang', dir: 'ngang' });
      }
      break;
    }
    case 'thuong-long': {
      // v0.11.3: THỦY TRIỀU DÂNG ĐOẠN BỜ 3 Ô — mỗi đoạn (tâm kề vùng
      // nước + hướng ngang/dọc) là một hành động riêng; ô bẫy trong
      // đoạn giữ nguyên. KÉO MỒI: mỗi quân địch thường kề vùng nước là
      // một hành động riêng. Cả hai tốn lượt, không giới hạn số lần.
      if (left('dang-nuoc')) {
        for (const seg of floodSegments(state, legend)) {
          out.push({
            type: 'skill',
            at,
            skill: 'dang-nuoc',
            target: seg.center,
            dir: seg.dir,
          });
        }
      }
      for (const prey of dragPreyTargets(state, legend)) {
        out.push({
          type: 'skill',
          at,
          skill: 'keo-moi',
          target: { c: prey.c, r: prey.r },
        });
      }
      break;
    }
    case 'ma-mut-bang':
      // v0.11.1: không còn kỹ năng chủ động — đóng băng cả hai nhánh +
      // vùng băng lan tỏa là bị động khi xuất hiện/di chuyển.
      break;
    case 'chim-lac-viet': {
      // v0.8.0: DỊCH CHUYỂN — mỗi quân đồng minh chở được × mỗi ô đích hợp
      // lệ là một hành động riêng (passenger = ô quân được chở, target =
      // ô đích). Dùng xong Chim Lạc Việt biến mất (apply.ts xử lý).
      for (const passenger of teleportPassengers(state, legend)) {
        for (const dest of teleportDestinations(state, passenger)) {
          out.push({
            type: 'skill',
            at,
            skill: 'dich-chuyen',
            passenger: { c: passenger.c, r: passenger.r },
            target: dest,
          });
        }
      }
      break;
    }
    case 'ho-ly': {
      // v0.9.0: HOÁN ĐỔI — mỗi quân đổi chỗ được (toàn bàn, cùng môi
      // trường, trừ quân trong hang) là một hành động riêng
      // (target = ô của quân đó). Không giới hạn số lần dùng.
      for (const target of swapTargets(state, legend)) {
        out.push({
          type: 'skill',
          at,
          skill: 'hoan-doi',
          target: { c: target.c, r: target.r },
        });
      }
      break;
    }
    case 'de-giang': {
      // v0.10.0: tự phân giải — đúng 1 hành động, không chọn mục tiêu.
      // legalActions (moves.ts) khóa lượt của chủ vào hành động này hoặc
      // nước lăn của chính nó.
      out.push({ type: 'skill', at, skill: 'hon-mang' });
      break;
    }
    case 'dia-long': {
      // v0.11.0: ĐÀO HANG — người chơi chọn CẢ miệng vào (entry) LẪN
      // miệng đích (target), mỗi cặp miệng khác nhau là một hành động
      // riêng. Mỗi lượt được CHỌN đào cặp mới (cặp cũ sập, quân đang chờ
      // mất trạng thái chờ) hoặc giữ cặp cũ để đi/làm việc khác. Không
      // giới hạn số lần đào. Địa Long không tự chui qua hang của mình.
      const mouths = burrowMouthCells(state, legend);
      for (const entry of mouths) {
        for (const target of mouths) {
          if (entry.c === target.c && entry.r === target.r) continue;
          out.push({ type: 'skill', at, skill: 'dao-hang', entry, target });
        }
      }
      break;
    }
    case 'nhan-su': {
      // v0.12.0: RA CÂU ĐỐ — tốn lượt của Nhân Sư, đối thủ trả lời ngắt lượt.
      out.push({ type: 'skill', at, skill: 'ra-cau-do' });
      break;
    }
    case 'nguyet-lao': {
      // v0.12.1: BUỘC CHỈ ĐỎ đúng 1 lần duy nhất — target = quân nhà,
      // passenger = quân địch. Sau khi buộc chỉ di chuyển.
      if (!left('buoc-chi-do')) break;
      for (const { ally, enemy } of fateLinkPairs(state, legend)) {
        out.push({
          type: 'skill',
          at,
          skill: 'buoc-chi-do',
          target: { c: ally.c, r: ally.r },
          passenger: { c: enemy.c, r: enemy.r },
        });
      }
      break;
    }
    case 'pesta': {
      // v0.12.1: GIEO BỆNH đúng 1 lần duy nhất — sau khi gieo chỉ di chuyển.
      if (!left('gieo-benh')) break;
      for (const host of plagueTargets(state, legend)) {
        out.push({
          type: 'skill',
          at,
          skill: 'gieo-benh',
          target: { c: host.c, r: host.r },
        });
      }
      break;
    }
    default:
      break; // Rùa / Phượng / T-Rex / Ngưu Lộc / Thần Sương không có kỹ năng chủ động
  }
  return out;
}

/**
 * Các hành động thần thú KHÔNG phải 'move': triệu hồi (+ hồi sinh của Phượng),
 * hiến tế, kỹ năng — legalActions (moves.ts) cộng thêm vào ở mode 'beastmorph'.
 */
export function generateLegendActions(state: GameState): Action[] {
  const out: Action[] = [];
  const side = state.turn;
  // Triệu hồi (GDD §5.2)
  for (const species of Object.keys(LEGENDS)) {
    const cells = spawnCells(state, side, species);
    if (species === 'nguu-loc') {
      // v0.8.0: triệu hồi Ngưu Lộc BẮT BUỘC kèm tâm rừng — mỗi ô xuất hiện
      // × mỗi tâm rừng hợp lệ là một hành động triệu hồi riêng.
      for (const at of cells) {
        for (const forestCenter of forestCenterCells(state, at)) {
          out.push({ type: 'summon', species, at, forestCenter });
        }
      }
      continue;
    }
    if (species === 'djinn') {
      // v0.12.0: triệu hồi Djinn BẮT BUỘC kèm đúng 1 điều ước.
      const lost = [...new Set(state.lostPieces[side])];
      const reviveCell = lost.length > 0 ? djinnReviveCell(state, side) : null;
      const pairs = wishSwapPairs(state);
      for (const at of cells) {
        out.push({ type: 'summon', species, at, wish: 'tai-nguyen' });
        if (reviveCell) {
          for (const slug of lost) {
            out.push({
              type: 'summon',
              species,
              at,
              wish: 'hoi-sinh',
              wishSpecies: slug,
            });
          }
        }
        for (const { a, b } of pairs) {
          out.push({
            type: 'summon',
            species,
            at,
            wish: 'trao-vi-tri',
            wishTarget: { c: a.c, r: a.r },
            wishPassenger: { c: b.c, r: b.r },
          });
        }
      }
      continue;
    }
    for (const at of cells) {
      out.push({ type: 'summon', species, at });
    }
    // Phượng hoàng: mỗi ô triệu hồi × mỗi loài quân thường đã mất × mỗi ô hồi sinh
    // là một hành động summon kèm `revive` riêng.
    if (species === 'phuong-hoang' && cells.length > 0) {
      const lost = [...new Set(state.lostPieces[side])];
      if (lost.length > 0) {
        const targets = reviveCells(state, side);
        for (const at of cells) {
          for (const slug of lost) {
            for (const cell of targets) {
              // Ô hồi sinh không được trùng ô Phượng đáp (2 quân không chung 1 ô).
              if (cell.c === at.c && cell.r === at.r) continue;
              out.push({ type: 'summon', species, at, revive: { species: slug, at: cell } });
            }
          }
        }
      }
    }
  }
  // Hiến tế: quân thường của mình đứng trên tế đàn của mình (GDD §5.1);
  // quân đang bị cấm đi (kiệt sức / aura băng) thì không hiến tế được.
  for (const p of state.pieces) {
    if (p.side !== side || p.kind !== 'normal') continue;
    if (isImmobilized(state, p)) continue;
    // v0.11.2: tế đàn ngập nước bành trướng thì mất tác dụng hiến tế.
    if (
      altarOwnerAt(p.c, p.r, state.mode) === side &&
      !isWaterCell(state, p.c, p.r)
    ) {
      out.push({ type: 'sacrifice', at: { c: p.c, r: p.r } });
    }
  }
  // Kỹ năng của MỌI thần thú phe mình đang trên bàn (bị trói/aura băng thì
  // không dùng được). v0.7.0: Thần Thoại sau điểm chuyển có thể có 2 thần
  // thú/phe — cả hai đều phải sinh được hành động kỹ năng.
  for (const legend of state.pieces) {
    if (legend.kind !== 'legend' || legend.side !== side) continue;
    if (isImmobilized(state, legend)) continue;
    out.push(...skillActionsFor(state, legend));
  }
  // v0.12.0: quân nhà bị buộc chỉ đỏ lao xuống sông tự sát kéo địch chết
  // cùng — hành động của chính quân đó (skill 'lao-xuong-song').
  for (const p of state.pieces) {
    if (p.side !== side || p.kind !== 'normal') continue;
    if (isImmobilized(state, p)) continue;
    for (const target of suicideWaterCells(state, p)) {
      out.push({
        type: 'skill',
        at: { c: p.c, r: p.r },
        skill: 'lao-xuong-song',
        target,
      });
    }
    // v0.12.1: hoặc lao đầu vào thần thú địch kề bên để chết.
    for (const target of suicideLegendCells(state, p)) {
      out.push({
        type: 'skill',
        at: { c: p.c, r: p.r },
        skill: 'lao-vao-than-thu',
        target,
      });
    }
  }
  return out;
}
