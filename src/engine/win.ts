// Kiểm tra thắng/thua theo GDD §8. Thứ tự: vào hang địch → hết quân → hết lượt (tính điểm).
// v0.3: BỎ điều kiện "phe tới lượt không còn hành động hợp lệ thì thua" — phe bí
// nước nay được BỎ QUA LƯỢT (hành động 'pass' ở apply.ts); hai bên cùng bí kéo
// dài tới PASS_DRAW_LIMIT pass liên tiếp thì hòa ('pass-draw', chốt ở applyPass).

import { pieceDef, turnLimitFor } from './rules';
import { denOwnerOf } from './state';
import { type GameState, type Side, type WinnerInfo } from './state';

function rankSum(state: GameState, side: Side): number {
  return state.pieces
    .filter((p) => p.side === side && p.kind === 'normal')
    .reduce((s, p) => s + (pieceDef(p.slug)?.rank ?? 0), 0);
}

/** Kết quả ván nếu đã kết thúc, null nếu ván còn tiếp tục. */
export function getWinner(state: GameState): WinnerInfo | null {
  if (state.winner) return state.winner;

  // 1. Quân thường vào hang đối phương thì thắng ngay (bá chủ không vào hang được).
  for (const p of state.pieces) {
    if (p.kind !== 'normal') continue;
    const den = denOwnerOf(state, p.c, p.r);
    if (den && den !== p.side) return { winner: p.side, reason: 'den' };
  }

  // 2. Một phe hết quân thường thì phe còn lại thắng (bá chủ không tính — GDD §8).
  const hasM = state.pieces.some((p) => p.side === 'm' && p.kind === 'normal');
  const hasO = state.pieces.some((p) => p.side === 'o' && p.kind === 'normal');
  if (!hasM && !hasO) return { winner: 'draw', reason: 'no-pieces' };
  if (!hasM) return { winner: 'o', reason: 'no-pieces' };
  if (!hasO) return { winner: 'm', reason: 'no-pieces' };

  // 3. Hết giới hạn lượt mỗi bên: so tổng cấp quân thường còn lại, bằng nhau thì hòa.
  if (
    state.turnsPlayed.m >= turnLimitFor(state.mode) &&
    state.turnsPlayed.o >= turnLimitFor(state.mode)
  ) {
    const sm = rankSum(state, 'm');
    const so = rankSum(state, 'o');
    if (sm === so) return { winner: 'draw', reason: 'turn-limit' };
    return { winner: sm > so ? 'm' : 'o', reason: 'turn-limit' };
  }

  // (v0.3: không còn điều kiện hết-nước-đi-thua — xem ghi chú đầu file.)
  return null;
}
