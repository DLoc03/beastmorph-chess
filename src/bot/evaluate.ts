// Hàm lượng giá thế cờ cho bot (GDD §9) — thuần TypeScript, không DOM.
// evaluate(state, side) trả điểm TỪ GÓC NHÌN của `side` (dương = có lợi cho side):
//   + tổng cấp quân thường (chất liệu)
//   + khoảng cách tới hang địch (quân mình càng gần hang địch càng tốt)
//   + an toàn hang mình (quân địch càng gần hang mình càng xấu)
//   + năng lượng ⚡ và linh khí 🔮 hiện có
//   + thần thú đang trên bàn (giá 🔮 + tồn tại còn lại — v0.2 bỏ Uy lực/khắc chế)
//   + giá trị "quyền chọn" của các loài thần thú chưa gọi (còn gọi được = còn bài).
// Thắng/thua chung cuộc KHÔNG chấm ở đây — search.ts xử lý bằng điểm cực trị.

import {
  LEGENDS,
  boardCols,
  boardRows,
  denCell,
  isFullMode,
  legendDef,
  maxLegendsOnBoard,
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
const W_LEGEND_COST = 18; // mỗi 🔮 giá của thần thú trên bàn (v0.2: thay Uy lực)
const W_LEGEND_LIFETIME = 25; // mỗi lượt tồn tại còn lại
const W_OPTION_COST = 2; // mỗi 🔮 giá của loài chưa gọi (đủ 🔮 thì tính đủ)

/** Khoảng cách Manhattan lớn nhất trên bàn của chế độ đang chơi (9×11 hoặc 11×13). */
function maxDist(state: GameState): number {
  return boardCols(state.mode) - 1 + (boardRows(state.mode) - 1);
}

function legendValue(p: PieceState): number {
  const def = legendDef(p.slug);
  if (!def) return 0;
  let v = def.cost * W_LEGEND_COST + (p.lifetimeLeft ?? 0) * W_LEGEND_LIFETIME;
  // v0.9.0: mỗi đuôi thế mạng còn lại của Hồ Ly là một lần thoát chết —
  // bot không nên phung phí đuôi như quân thường.
  if (p.slug === 'ho-ly') v += (p.tailsLeft ?? 3) * 30;
  return v;
}

/** Giá trị quyền chọn triệu hồi còn lại của một phe (loài chưa gọi; có thần thú rồi thì = 0). */
function summonOptionValue(state: GameState, side: Side): number {
  if (!isFullMode(state.mode)) return 0;
  // Đã chạm trần thần thú trên bàn của thời điểm này (Thần Thoại: 1 trước
  // điểm chuyển, 2 sau) thì quyền chọn triệu hồi thêm không còn giá trị.
  const onBoard = state.pieces.filter(
    (p) => p.kind === 'legend' && p.side === side,
  ).length;
  if (onBoard >= maxLegendsOnBoard(state.mode, state.escalated ?? false)) return 0;
  let sum = 0;
  for (const [slug, def] of Object.entries(LEGENDS)) {
    if (state.summonedSpecies[side].includes(slug)) continue;
    const afford = state.spirit[side] >= def.cost;
    sum += def.cost * W_OPTION_COST * (afford ? 1 : (state.spirit[side] / def.cost) * 0.4);
  }
  return sum;
}

export function evaluate(state: GameState, side: Side): number {
  const foe = otherSide(side);
  const myDen = denCell(side, state.mode);
  const foeDen = denCell(foe, state.mode);
  const MAX_DIST = maxDist(state);
  let score = 0;

  for (const p of state.pieces) {
    const sign = p.side === side ? 1 : -1;
    if (p.kind === 'legend') {
      score += sign * legendValue(p);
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

  if (isFullMode(state.mode)) {
    score += (state.energy[side] - state.energy[foe]) * W_ENERGY;
    score += (state.spirit[side] - state.spirit[foe]) * W_SPIRIT;
    score += summonOptionValue(state, side) - summonOptionValue(state, foe);
    // v0.8.0: rừng tạo của Ngưu Lộc — mỗi ô rừng còn sống là một phần giá
    // trị hạ tầng; đồng minh đang đứng trong rừng nhà đáng giá hơn (được
    // +1 cấp + miễn ăn bởi biến hình).
    for (const f of state.legendForests ?? []) {
      const sign = f.side === side ? 1 : -1;
      score += sign * f.cells.length * 3;
      const cellSet = new Set(f.cells);
      for (const p of state.pieces) {
        if (p.kind === 'normal' && p.side === f.side && cellSet.has(`${p.c},${p.r}`)) {
          score += sign * 15;
        }
      }
    }
    // v0.9.0: cặp miệng hang của Địa Long là hạ tầng di chuyển — giá trị
    // vừa phải cho chủ hang (cả hai phe chui được nên không chấm cao);
    // miệng xa nhất về phía hang địch càng đáng giá.
    for (const b of state.burrows ?? []) {
      const sign = b.side === side ? 1 : -1;
      const foeDenOfOwner = b.side === side ? foeDen : myDen;
      const nearest = Math.min(
        Math.abs(b.a.c - foeDenOfOwner.c) + Math.abs(b.a.r - foeDenOfOwner.r),
        Math.abs(b.b.c - foeDenOfOwner.c) + Math.abs(b.b.r - foeDenOfOwner.r),
      );
      score += sign * (24 + Math.max(0, 10 - nearest) * 2);
    }
  }
  return score;
}
