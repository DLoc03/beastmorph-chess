// Hàm lượng giá thế cờ cho bot (GDD §9) — thuần TypeScript, không DOM.
// evaluate(state, side) trả điểm TỪ GÓC NHÌN của `side` (dương = có lợi cho side):
//   + tổng cấp quân thường (chất liệu)
//   + khoảng cách tới hang địch (quân mình càng gần hang địch càng tốt)
//   + an toàn hang mình (quân địch càng gần hang mình càng xấu)
//   + năng lượng ⚡ và linh khí 🔮 hiện có
//   + bá chủ đang trên bàn (Uy lực + tồn tại còn lại + lượt ăn còn lại)
//   + quan hệ KHẮC CHẾ giữa hai bá chủ đang trên bàn (bá chủ của mình khắc
//     bá chủ đối thủ = điểm cộng lớn — đây là cơ chế khiến bot biết gọi bá chủ
//     khắc chế và biết dùng bá chủ khắc chế để đấu)
//   + giá trị "quyền chọn" của các loài bá chủ chưa gọi (còn gọi được = còn bài).
// Thắng/thua chung cuộc KHÔNG chấm ở đây — search.ts xử lý bằng điểm cực trị.

import {
  COLS,
  LEGENDS,
  ROWS,
  denCell,
  elementBeats,
  legendDef,
  otherSide,
  pieceDef,
  type GameState,
  type PieceState,
  type Side,
} from '../engine';

// Trọng số lượng giá (điểm nội bộ của bot, không phải số cân bằng trong rules.json).
const W_RANK = 100; // mỗi cấp của quân thường
const W_ADVANCE = 8; // mỗi bước gần hang địch hơn (quân mình)
const W_DANGER = 11; // mỗi bước gần hang mình hơn (quân địch)
const W_ENERGY = 6; // mỗi ⚡
const W_SPIRIT = 4; // mỗi 🔮
const W_LEGEND_POWER = 130; // mỗi điểm Uy lực của bá chủ trên bàn
const W_LEGEND_LIFETIME = 22; // mỗi lượt tồn tại còn lại
const W_LEGEND_CAPTURES = 8; // mỗi lượt ăn còn lại
const W_COUNTER = 260; // bá chủ mình KHẮC bá chủ địch (hoặc ngược lại, trừ)
const W_OPTION_POWER = 10; // mỗi điểm Uy lực của loài chưa gọi (đủ 🔮 thì tính đủ)

const MAX_DIST = COLS - 1 + (ROWS - 1); // khoảng cách Manhattan lớn nhất trên bàn

function legendValue(p: PieceState): number {
  const def = legendDef(p.slug);
  if (!def) return 0;
  const capturesLeft = Math.max(0, def.maxCaptures - (p.capturesUsed ?? 0));
  return (
    def.power * W_LEGEND_POWER +
    (p.lifetimeLeft ?? 0) * W_LEGEND_LIFETIME +
    capturesLeft * W_LEGEND_CAPTURES
  );
}

/** Giá trị quyền chọn triệu hồi còn lại của một phe (loài chưa gọi; có bá chủ rồi thì = 0). */
function summonOptionValue(state: GameState, side: Side): number {
  if (state.mode !== 'beastmorph') return 0;
  if (state.pieces.some((p) => p.kind === 'legend' && p.side === side)) return 0;
  if (state.pendingRebirths.some((p) => p.side === side)) return 0;
  let sum = 0;
  for (const [slug, def] of Object.entries(LEGENDS)) {
    if (state.summonedSpecies[side].includes(slug)) continue;
    const afford = state.spirit[side] >= def.cost;
    sum += def.power * W_OPTION_POWER * (afford ? 1 : (state.spirit[side] / def.cost) * 0.4);
  }
  return sum;
}

export function evaluate(state: GameState, side: Side): number {
  const foe = otherSide(side);
  const myDen = denCell(side);
  const foeDen = denCell(foe);
  let score = 0;
  let myLegend: PieceState | undefined;
  let foeLegend: PieceState | undefined;

  for (const p of state.pieces) {
    const sign = p.side === side ? 1 : -1;
    if (p.kind === 'legend') {
      score += sign * legendValue(p);
      if (p.side === side) myLegend = p;
      else foeLegend = p;
      continue;
    }
    const rank = pieceDef(p.slug)?.rank ?? 0;
    score += sign * rank * W_RANK;
    if (p.side === side) {
      const d = Math.abs(p.c - foeDen.c) + Math.abs(p.r - foeDen.r);
      score += (MAX_DIST - d) * W_ADVANCE;
    } else {
      const d = Math.abs(p.c - myDen.c) + Math.abs(p.r - myDen.r);
      score -= (MAX_DIST - d) * W_DANGER;
    }
  }

  // Khắc chế giữa hai bá chủ đang trên bàn: bá chủ khắc được bá chủ kia là
  // lợi thế chiến thuật lớn (đấu là thắng chắc, bất kể Uy lực — GDD §6.4).
  if (myLegend && foeLegend) {
    const myDef = legendDef(myLegend.slug);
    const foeDef = legendDef(foeLegend.slug);
    if (myDef && foeDef) {
      if (elementBeats(myDef.element, foeDef.element)) score += W_COUNTER;
      else if (elementBeats(foeDef.element, myDef.element)) score -= W_COUNTER;
    }
  }

  if (state.mode === 'beastmorph') {
    score += (state.energy[side] - state.energy[foe]) * W_ENERGY;
    score += (state.spirit[side] - state.spirit[foe]) * W_SPIRIT;
    score += summonOptionValue(state, side) - summonOptionValue(state, foe);
  }
  return score;
}
