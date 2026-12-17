// SƯƠNG MÙ của Thần Sương (v0.12.0) — lọc trạng thái theo người xem.
//
// Luật: khi Thần Sương còn trên bàn, đối thủ CHỈ THẤY QUÂN CỦA MÌNH —
// quân của chủ sương, nước đi và nhật ký của chủ sương bị che; chủ sương
// thấy toàn bàn. Chỉ Kỳ Lân giải được sương (miễn sương cho phe gọi tới
// khi con Thần Sương đó rời bàn), ngoài hết hạn/bị hạ.
//
// Đây là điểm lọc DUY NHẤT: server online (room-core) phát snapshot qua
// filterStateForViewer cho từng ghế nên vị trí quân chủ sương không bao
// giờ xuống client đối thủ; UI offline dùng cùng hàm để vẽ bàn cho người
// bị sương và để bot "mù" khi bị sương. Mù tuyệt đối kẻ tấn công: quân
// bị ăn chỉ biến mất khỏi màn hình chủ nó, sự kiện của chủ sương bị thay
// bằng dòng chung chung không lộ ô/quân.

import { otherSide, type GameState, type PieceState, type Side } from './state';

/** Các Thần Sương của đối thủ đang gây sương lên `viewer` (chưa bị Kỳ Lân giải). */
export function fogSourcesAgainst(state: GameState, viewer: Side): PieceState[] {
  const dispelled = new Set(
    (state.dispels ?? [])
      .filter((d) => d.side === viewer && d.kind === 'fog')
      .map((d) => d.legendId),
  );
  return state.pieces.filter(
    (p) =>
      p.kind === 'legend' &&
      p.slug === 'than-suong' &&
      p.side !== viewer &&
      !dispelled.has(p.id),
  );
}

export function isFogged(state: GameState, viewer: Side): boolean {
  return fogSourcesAgainst(state, viewer).length > 0;
}

/** Phe chủ sương đang che `viewer`, nếu có. */
export function fogOwnerAgainst(state: GameState, viewer: Side): Side | null {
  const src = fogSourcesAgainst(state, viewer)[0];
  return src ? src.side : null;
}

/**
 * Bản trạng thái `viewer` được phép thấy. Không bị sương: trả state gần
 * như nguyên vẹn (chỉ che đáp án câu đố + RNG để client online không
 * đoán trước được). Bị sương: chỉ còn quân của viewer, sự kiện của chủ
 * sương bị làm chung chung, trạng thái gắn theo id quân địch bị gỡ.
 * Địa hình/hiệu ứng mặt đất (ô cháy, nước dâng, rừng tạo, miệng hang)
 * vẫn hiện — đó là mặt đất ai cũng thấy, không lộ vị trí quân.
 */
export function filterStateForViewer(state: GameState, viewer: Side): GameState {
  const fogOwner = fogOwnerAgainst(state, viewer);
  const pending = state.pendingRiddle
    ? { ...state.pendingRiddle, correctIndex: -1, answers: undefined }
    : state.pendingRiddle;
  if (!fogOwner) {
    return { ...state, pendingRiddle: pending, rngState: 0 };
  }
  const ownIds = new Set(
    state.pieces.filter((p) => p.side === viewer).map((p) => p.id),
  );
  return {
    ...state,
    pieces: state.pieces.filter((p) => p.side === viewer),
    exhausted: state.exhausted.filter((id) => ownIds.has(id)),
    rooted: state.rooted.filter((id) => ownIds.has(id)),
    frozenTurns: Object.fromEntries(
      Object.entries(state.frozenTurns).filter(([id]) => ownIds.has(id)),
    ),
    burrowWaiting: (state.burrowWaiting ?? []).filter((w) => ownIds.has(w.pieceId)),
    chaosEvents: (state.chaosEvents ?? []).filter((ev) => ev.side !== fogOwner),
    legendEvents: (state.legendEvents ?? []).map((ev) =>
      ev.side === fogOwner
        ? {
            ...ev,
            legendId: undefined,
            legendSlug: '',
            branch: undefined,
            title: 'SƯƠNG MÙ CHE PHỦ',
            lines: ['Đối thủ vừa hành động trong sương — bạn không thấy quân của họ.'],
            logText: 'Sương mù che phủ — đối thủ vừa hành động trong sương.',
            highlights: [],
          }
        : ev,
    ),
    pendingRiddle: pending,
    rngState: 0,
  };
}

export { otherSide };
