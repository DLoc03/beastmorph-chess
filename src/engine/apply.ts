// Thực thi hành động lên state — luôn trả state MỚI, không mutate state cũ (GDD §10).

import { movesForPiece } from './moves';
import { getWinner } from './win';
import { otherSide, pieceAt, type Action, type GameState } from './state';

/**
 * Áp dụng một hành động. Ném Error nếu hành động không hợp lệ
 * (ván đã kết thúc, không có quân ở ô đi, chưa tới lượt, ô đích không đi được).
 */
export function applyAction(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'move': {
      if (state.winner) throw new Error('Ván đã kết thúc, không đi thêm được.');
      const piece = pieceAt(state, action.from.c, action.from.r);
      if (!piece) {
        throw new Error(`Không có quân ở ô (${action.from.c},${action.from.r}).`);
      }
      if (piece.side !== state.turn) {
        throw new Error('Chưa tới lượt của quân này.');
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
      const next: GameState = {
        ...state,
        pieces,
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
  }
}
