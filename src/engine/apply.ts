// Thực thi hành động lên state — luôn trả state MỚI, không mutate state cũ (GDD §10).
// GĐ2: cộng năng lượng theo GDD §4.1 và hành động 'transform' theo §4.2.

import { isExhausted, movesForPiece, transformMovesForPiece } from './moves';
import {
  ENERGY_GAIN_MOVE,
  ENERGY_GAIN_ON_LOSS,
  ENERGY_MAX,
  ENERGY_MAX_GAIN_PER_TURN,
  captureEnergyGain,
  pieceDef,
  transformTier,
} from './rules';
import { getWinner } from './win';
import {
  otherSide,
  pieceAt,
  type Action,
  type GameState,
  type MoveAction,
  type PieceState,
  type TransformAction,
} from './state';

/**
 * Danh sách kiệt sức cho state mới: bỏ các quân của phe VỪA ĐI (chúng đã "chịu" xong
 * lượt kiệt sức của mình) và các quân không còn trên bàn; giữ quân kiệt sức của đối thủ
 * (sẽ hiệu lực ở lượt tới của họ). Nếu nước vừa đi là biến hình, cộng quân vừa biến hình.
 */
function nextExhausted(
  state: GameState,
  pieces: readonly PieceState[],
  mover: PieceState['side'],
  transformedId?: string,
): string[] {
  const kept = state.exhausted.filter((id) => {
    const p = pieces.find((x) => x.id === id);
    return p !== undefined && p.side !== mover;
  });
  return transformedId ? [...kept, transformedId] : kept;
}

/** Khoản đền +1 năng lượng cho phe bị mất 1 quân thường (GDD §4.1 — cộng ngay, không tính vào trần +3 của người đi). */
function compensateLoss(energy: Record<'m' | 'o', number>, captured?: PieceState): void {
  if (captured && captured.kind === 'normal') {
    energy[captured.side] = Math.min(ENERGY_MAX, energy[captured.side] + ENERGY_GAIN_ON_LOSS);
  }
}

/** Khung state sau khi phe `state.turn` đã hành động xong: đổi lượt, đếm lượt, tính thắng/thua. */
function finishTurn(
  state: GameState,
  pieces: readonly PieceState[],
  energy: Readonly<Record<'m' | 'o', number>>,
  gained: number,
  exhausted: string[],
): GameState {
  const next: GameState = {
    ...state,
    pieces,
    energy,
    exhausted,
    energyGainedThisTurn: gained,
    turn: otherSide(state.turn),
    turnsPlayed: {
      ...state.turnsPlayed,
      [state.turn]: state.turnsPlayed[state.turn] + 1,
    },
    ply: state.ply + 1,
    winner: null,
  };
  return { ...next, winner: getWinner(next) };
}

function applyMove(state: GameState, action: MoveAction): GameState {
  const piece = pieceAt(state, action.from.c, action.from.r);
  if (!piece) {
    throw new Error(`Không có quân ở ô (${action.from.c},${action.from.r}).`);
  }
  if (piece.side !== state.turn) {
    throw new Error('Chưa tới lượt của quân này.');
  }
  if (isExhausted(state, piece)) {
    throw new Error('Quân này đang kiệt sức, không đi được ở lượt này.');
  }
  const legal = movesForPiece(state, piece).some(
    (p) => p.c === action.to.c && p.r === action.to.r,
  );
  if (!legal) {
    throw new Error(
      `Nước đi (${action.from.c},${action.from.r}) → (${action.to.c},${action.to.r}) không hợp lệ.`,
    );
  }
  const captured = pieceAt(state, action.to.c, action.to.r);
  const pieces = state.pieces
    .filter((p) => !captured || p.id !== captured.id)
    .map((p) => (p.id === piece.id ? { ...p, c: action.to.c, r: action.to.r } : p));

  // Năng lượng (chỉ mode 'beastmorph'; 'classic' không tích năng lượng):
  // nước ăn quân được tính theo khoản ăn (ceil(cấp quân bị ăn / 2)) THAY cho khoản đi
  // thường +1; tổng cộng trong lượt bị chặn bởi trần maxGainPerOwnTurn (+3) và trần thanh 9.
  const energy: Record<'m' | 'o', number> = { ...state.energy };
  let gained = 0;
  if (state.mode === 'beastmorph') {
    const raw = captured
      ? captureEnergyGain(pieceDef(captured.slug)?.rank ?? 0)
      : ENERGY_GAIN_MOVE;
    const before = energy[piece.side];
    energy[piece.side] = Math.min(ENERGY_MAX, before + Math.min(raw, ENERGY_MAX_GAIN_PER_TURN));
    gained = energy[piece.side] - before;
    compensateLoss(energy, captured);
  }
  return finishTurn(state, pieces, energy, gained, nextExhausted(state, pieces, piece.side));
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
  const captured = pieceAt(state, action.to.c, action.to.r);
  const pieces = state.pieces
    .filter((p) => !captured || p.id !== captured.id)
    .map((p) => (p.id === piece.id ? { ...p, c: action.to.c, r: action.to.r } : p));

  // Dùng biến hình: năng lượng của phe đi VỀ 0 (energy.resetOnUse), nước biến hình
  // KHÔNG cộng năng lượng kể cả khi ăn quân (energy.transformMoveGivesEnergy = false).
  // Phe bị mất quân vẫn được đền +1 như thường lệ.
  const energy: Record<'m' | 'o', number> = { ...state.energy, [piece.side]: 0 };
  compensateLoss(energy, captured);
  return finishTurn(
    state,
    pieces,
    energy,
    0,
    nextExhausted(state, pieces, piece.side, piece.id),
  );
}

/**
 * Áp dụng một hành động. Ném Error nếu hành động không hợp lệ
 * (ván đã kết thúc, không có quân ở ô đi, chưa tới lượt, ô đích không đi được,
 * quân kiệt sức, thiếu năng lượng/hình dạng sai khi biến hình).
 */
export function applyAction(state: GameState, action: Action): GameState {
  if (state.winner) throw new Error('Ván đã kết thúc, không đi thêm được.');
  switch (action.type) {
    case 'move':
      return applyMove(state, action);
    case 'transform':
      return applyTransform(state, action);
  }
}
