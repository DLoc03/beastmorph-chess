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
  inBounds,
  isAncientLegend,
  isOwnHalf,
  legendDef,
  legendDetailNumber,
  maxLegendsOnBoard,
  riverBranchAt,
  riverCells,
  terrainAt,
  type RiverBranch,
} from './rules';
import {
  pieceAt,
  posKey,
  type Action,
  type GameState,
  type MoveAction,
  type PieceState,
  type Pos,
  type Side,
  type SkillAction,
} from './state';
import {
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
 */
export function mosasaurActions(state: GameState, piece: PieceState): MoveAction[] {
  const from = { c: piece.c, r: piece.r };
  const out: MoveAction[] = [];
  // Các ô nước Thương Long ĐỨNG ĐƯỢC sau nước đi mà chưa ăn con nào: ô hiện
  // tại (0 bước) + mọi ô nước trống trượt tới được — nguồn cho nước đớp bờ.
  const stands: { pos: Pos; steps: number }[] = [{ pos: from, steps: 0 }];
  for (const [dc, dr] of DIAG_DIRS) {
    let steps = 0;
    let c = piece.c + dc;
    let r = piece.r + dr;
    while (inBounds(c, r, state.mode) && isWaterCell(state, c, r)) {
      steps += 1;
      const occ = pieceAt(state, c, r);
      if (!occ) {
        out.push({ type: 'move', from, to: { c, r } });
        stands.push({ pos: { c, r }, steps });
        c += dc;
        r += dr;
        continue;
      }
      // Ô nước có quân: địch ăn được → đáp ăn (đứng tại ô đó, tia dừng, và ô
      // này KHÔNG vào `stands` — đã ăn 1 quân là hết phần ăn của lượt).
      if (occ.side !== piece.side && canLegendCapture(state, piece, occ)) {
        out.push({ type: 'move', from, to: { c, r } });
      }
      break; // mọi quân trong nước đều chặn tia trượt
    }
  }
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
      return []; // Rùa bất động (move.type = 'immobile')
    case 'thuong-long':
      // v0.6: ô nước trượt tới được + ô bờ đớp được (các `to` của mosasaurActions)
      return [
        ...new Map(
          mosasaurActions(state, piece).map((a) => [posKey(a.to.c, a.to.r), a.to]),
        ).values(),
      ];
    case 'rong':
    case 'phuong-hoang': {
      // Bay thẳng ≤ maxSteps ô, bay QUA mọi vật cản — chỉ ô đáp mới xét chặn; chỉ đáp ô đất.
      const maxSteps = legendDetailNumber(piece.slug, 'move', 'maxSteps') ?? 3;
      const out: Pos[] = [];
      for (const [dc, dr] of DIRS) {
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
    return [...altarCells(side, state.mode), ...denAdjacentCells(side, state.mode)].filter(({ c, r }) => free(c, r));
  }
  return altarCells(side, state.mode).filter(({ c, r }) => free(c, r));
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
      case 'dang-nuoc':
        return legendDetailNumber('thuong-long', 'flood', 'uses');
      case 'dong-bang-song':
        return legendDetailNumber('ma-mut-bang', 'freezeRiver', 'uses');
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
      // Dâng nước: chỉ dâng quanh nhánh sông của chính nó.
      if (left('dang-nuoc')) {
        const branch = legendBranch(state, legend);
        if (branch) out.push({ type: 'skill', at, skill: 'dang-nuoc', branch });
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
      break;
    }
    default:
      break; // Rùa / Phượng / T-Rex không có kỹ năng chủ động ở v0.2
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
    if (altarOwnerAt(p.c, p.r, state.mode) === side) {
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
  return out;
}
