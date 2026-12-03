// ============================================================
// Điều khiển ván đấu (GĐ1): nối engine Cờ Thú cổ điển với bàn cờ hologram.
// - Chế độ chơi: 2 người cùng máy (Người vs Máy thuộc GĐ4, Beastmorph đầy đủ thuộc GĐ2–GĐ3).
// - Engine (src/engine) là nguồn sự thật; file này chỉ giữ state hiện tại, lịch sử
//   hoàn tác và nhật ký, rồi đồng bộ DOM qua BoardView.
// ============================================================

import {
  applyAction,
  createInitialState,
  legalActions,
  pieceAt,
  type Action,
  type GameState,
  type Pos,
  type Side,
  type WinReason,
} from '../engine';
import type { BoardView } from './board';
import { pieceName, rules } from './rules';

const SIDE_LABEL: Record<Side, string> = { m: 'Xanh', o: 'Đỏ' };

const REASON_LABEL: Record<WinReason, string> = {
  den: 'Quân thường vào hang đối phương',
  'no-pieces': 'Đối phương hết quân thường',
  'no-moves': 'Đối phương không còn nước đi hợp lệ',
  'turn-limit': 'Hết giới hạn lượt — tính tổng cấp quân còn lại',
};

export interface GameController {
  /** Bắt đầu ván mới (Cổ điển, 2 người cùng máy). */
  newGame: () => void;
  /** Hoàn tác 1 nước (chế độ 2 người cùng máy). */
  undo: () => void;
  getState: () => GameState;
}

export function createGame(view: BoardView): GameController {
  const $ = (id: string) => document.getElementById(id);
  const turnText = $('turnText');
  const turnDot = $('turnDot');
  const logEl = $('movelog') as HTMLOListElement | null;
  const banner = $('banner');
  const bannerTitle = $('bannerTitle');
  const bannerReason = $('bannerReason');
  const dlg = $('ngdlg');

  let state: GameState = createInitialState('classic');
  let history: GameState[] = [];
  let logs: string[] = [];
  let animating = false;

  function rankSum(side: Side): number {
    return state.pieces
      .filter((p) => p.side === side)
      .reduce((s, p) => s + (rules.pieces[p.slug]?.rank ?? 0), 0);
  }

  function renderTurn(): void {
    if (turnDot) {
      turnDot.className = state.winner ? '' : state.turn;
    }
    if (turnText) {
      turnText.textContent = state.winner
        ? 'Ván đã kết thúc'
        : `Lượt của ${SIDE_LABEL[state.turn]}`;
    }
  }

  function renderLog(): void {
    if (!logEl) return;
    logEl.innerHTML = logs.map((t) => `<li>${t}</li>`).join('');
    logEl.scrollTop = logEl.scrollHeight;
  }

  function renderBanner(): void {
    if (!banner || !bannerTitle || !bannerReason) return;
    const w = state.winner;
    if (!w) {
      banner.hidden = true;
      return;
    }
    bannerTitle.textContent =
      w.winner === 'draw' ? 'HÒA' : `${SIDE_LABEL[w.winner].toUpperCase()} THẮNG`;
    bannerReason.textContent =
      w.reason === 'turn-limit'
        ? `${REASON_LABEL[w.reason]}: Xanh ${rankSum('m')} · Đỏ ${rankSum('o')}`
        : REASON_LABEL[w.reason];
    banner.hidden = false;
  }

  function syncBoard(): void {
    view.syncPieces(state.pieces);
    view.setRiverFrozen('L', state.frozen.L);
    view.setRiverFrozen('R', state.frozen.R);
  }

  function start(): void {
    state = createInitialState('classic');
    history = [];
    logs = [];
    animating = false;
    view.clearSelection();
    view.drawer.close();
    syncBoard();
    renderTurn();
    renderLog();
    renderBanner();
  }

  async function doMove(from: Pos, to: Pos): Promise<void> {
    if (animating || state.winner) return;
    const moving = pieceAt(state, from.c, from.r);
    if (!moving) return;
    const captured = pieceAt(state, to.c, to.r);
    const action: Action = { type: 'move', from, to };
    let next: GameState;
    try {
      next = applyAction(state, action);
    } catch {
      return; // Nước đi không hợp lệ — engine đã chặn, UI không đổi
    }
    animating = true;
    history.push(state);
    state = next;
    logs.push(
      `${logs.length + 1}. ${SIDE_LABEL[moving.side]} · ${pieceName(moving.slug)} ` +
        `(${from.c},${from.r}) → (${to.c},${to.r})` +
        (captured ? ` ăn ${pieceName(captured.slug)}` : ''),
    );
    await view.animateMove(from, to);
    view.syncPieces(state.pieces);
    animating = false;
    renderTurn();
    renderLog();
    renderBanner();
  }

  function undo(): void {
    if (animating || history.length === 0) return;
    state = history.pop()!;
    logs.pop();
    view.clearSelection();
    view.syncPieces(state.pieces);
    renderTurn();
    renderLog();
    renderBanner();
  }

  view.setGameHooks({
    canSelect: (_slug, side) => !animating && !state.winner && side === state.turn,
    targetsFor: (c, r) =>
      legalActions(state)
        .filter((a) => a.from.c === c && a.from.r === r)
        .map((a) => a.to),
    onMove: (from, to) => {
      void doMove(from, to);
    },
  });

  // ——— Thanh điều khiển + hộp thoại Ván mới ———
  const openDialog = (): void => {
    if (dlg) dlg.hidden = false;
  };
  const closeDialog = (): void => {
    if (dlg) dlg.hidden = true;
  };
  $('newGameBtn')?.addEventListener('click', openDialog);
  $('bannerNew')?.addEventListener('click', openDialog);
  $('ngCancel')?.addEventListener('click', closeDialog);
  $('ngStart')?.addEventListener('click', () => {
    closeDialog();
    start();
  });
  $('undoBtn')?.addEventListener('click', undo);

  // Âm thanh: GĐ1 chưa có âm thanh nước đi (âm thanh triệu hồi thuộc GĐ3) —
  // nút chỉ giữ trạng thái bật/tắt để GĐ3 nối vào.
  const sndBtn = $('sndBtn') as HTMLButtonElement | null;
  sndBtn?.addEventListener('click', () => {
    const on = sndBtn.getAttribute('aria-pressed') !== 'true';
    sndBtn.setAttribute('aria-pressed', String(on));
    sndBtn.textContent = 'Âm thanh: ' + (on ? 'bật' : 'tắt');
  });

  // Nhật ký thu gọn được
  const logToggle = $('logToggle') as HTMLButtonElement | null;
  logToggle?.addEventListener('click', () => {
    if (!logEl) return;
    const collapse = logEl.style.display !== 'none';
    logEl.style.display = collapse ? 'none' : '';
    logToggle.setAttribute('aria-expanded', String(!collapse));
  });

  start();

  return {
    newGame: start,
    undo,
    getState: () => state,
  };
}
