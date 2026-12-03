// ============================================================
// Điều khiển ván đấu: nối engine với bàn cờ hologram.
// - GĐ1: Cờ Thú cổ điển, 2 người cùng máy (Người vs Máy thuộc GĐ4).
// - GĐ2: chế độ Beastmorph — thanh năng lượng ⚡ 2 phe, nút Biến hình + menu
//   5 hình dạng, ô đích biến hình vàng kim, huy hiệu kiệt sức, nhật ký biến hình.
// - Engine (src/engine) là nguồn sự thật; file này chỉ giữ state hiện tại, lịch sử
//   hoàn tác và nhật ký, rồi đồng bộ DOM qua BoardView.
// ============================================================

import {
  applyAction,
  createInitialState,
  legalActions,
  pieceAt,
  type Action,
  type GameMode,
  type GameState,
  type Pos,
  type Side,
  type TransformAction,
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

/** Mốc năng lượng thấp nhất để biến hình (mốc rẻ nhất trong transform.tiers). */
const MIN_TF_COST = Math.min(...Object.values(rules.transform.tiers).map((t) => t.cost));
/** Tên ngắn của hình dạng để hiện trên token + nhật ký: "Mã (cờ vua)" → "Mã". */
const formShortName = (form: string): string =>
  (rules.transform.tiers[form]?.name ?? form).split(' (')[0]!;

export interface GameController {
  /** Bắt đầu ván mới với chế độ luật hiện tại (2 người cùng máy). */
  newGame: () => void;
  /** Hoàn tác 1 nước (chế độ 2 người cùng máy). */
  undo: () => void;
  getState: () => GameState;
  /**
   * Nạp một state tùy ý (công cụ dev/test: dùng cho tham số URL `?bmstate=` và test) —
   * không dùng trong ván thường.
   */
  loadState: (s: GameState) => void;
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
  const energyPanel = $('energyPanel');
  const ebarM = $('ebarM');
  const ebarO = $('ebarO');
  const enumM = $('enumM');
  const enumO = $('enumO');
  const tfBtn = $('tfBtn') as HTMLButtonElement | null;
  const tfmenu = $('tfmenu');

  // Dựng sẵn các vạch của 2 thanh năng lượng (số vạch = energy.max trong rules.json;
  // vạch mốc đạt cost của từng mốc biến hình được đánh dấu vàng kim)
  const tierCosts = new Set(Object.values(rules.transform.tiers).map((t) => t.cost));
  for (const bar of [ebarM, ebarO]) {
    if (!bar) continue;
    for (let i = 1; i <= rules.energy.max; i++) {
      const seg = document.createElement('i');
      if (tierCosts.has(i)) seg.className = 'mile';
      bar.appendChild(seg);
    }
  }

  let state: GameState = createInitialState('classic');
  let history: GameState[] = [];
  let logs: string[] = [];
  let animating = false;
  let selected: { c: number; r: number; slug: string; side: Side } | null = null;
  let tfForm: string | null = null;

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

  function renderEnergy(): void {
    if (energyPanel) {
      // Chế độ Cổ điển: ẩn hẳn thanh năng lượng (luật cổ điển không có năng lượng)
      energyPanel.hidden = state.mode !== 'beastmorph';
    }
    const paint = (bar: HTMLElement | null, num: HTMLElement | null, side: Side): void => {
      const value = state.energy[side];
      if (num) num.textContent = `${value}/${rules.energy.max}`;
      if (bar) {
        [...bar.children].forEach((seg, i) => {
          seg.classList.toggle('on', i < value);
        });
      }
    };
    paint(ebarM, enumM, 'm');
    paint(ebarO, enumO, 'o');
  }

  function refreshTfBtn(): void {
    if (!tfBtn) return;
    const p = selected ? pieceAt(state, selected.c, selected.r) : undefined;
    const exhaustedSel = p ? state.exhausted.includes(p.id) : false;
    const can =
      state.mode === 'beastmorph' &&
      !state.winner &&
      !animating &&
      !!p &&
      p.side === state.turn &&
      !exhaustedSel &&
      state.energy[state.turn] >= MIN_TF_COST;
    tfBtn.disabled = !can;
    tfBtn.classList.toggle('active', tfForm !== null);
    tfBtn.title = exhaustedSel
      ? 'Quân này đang kiệt sức — không đi được ở lượt này'
      : state.mode !== 'beastmorph'
        ? 'Biến hình chỉ có ở chế độ Beastmorph'
        : state.energy[state.turn] < MIN_TF_COST
          ? `Cần ít nhất ⚡${MIN_TF_COST} để biến hình`
          : 'Biến hình: đi 1 nước theo cách của Mã/Tượng/Xe/Pháo (⚡ về 0 sau khi dùng)';
  }

  function renderHud(): void {
    renderTurn();
    renderEnergy();
    refreshTfBtn();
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
    view.syncPieces(
      state.pieces.map((p) => ({
        slug: p.slug,
        side: p.side,
        c: p.c,
        r: p.r,
        exhausted: state.exhausted.includes(p.id),
      })),
    );
    view.setRiverFrozen('L', state.frozen.L);
    view.setRiverFrozen('R', state.frozen.R);
  }

  function closeTfMenu(): void {
    if (tfmenu) tfmenu.hidden = true;
  }

  /** Hủy chế độ chọn hình biến hình (menu + ô vàng kim), quay lại ô đi thường. */
  function cancelTransformMode(restoreTargets = true): void {
    if (tfForm !== null) {
      tfForm = null;
      if (restoreTargets) view.showTransformTargets(null);
    }
    closeTfMenu();
    refreshTfBtn();
  }

  function openTfMenu(): void {
    if (!tfmenu || !selected) return;
    const energy = state.energy[state.turn];
    tfmenu.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'tft';
    head.textContent = 'CHỌN HÌNH BIẾN HÌNH';
    tfmenu.appendChild(head);
    for (const [key, tier] of Object.entries(rules.transform.tiers)) {
      const enough = energy >= tier.cost;
      const b = document.createElement('button');
      b.className = 'tf-opt' + (tfForm === key ? ' sel' : '') + (enough ? '' : ' dis');
      b.disabled = !enough;
      const name = document.createElement('span');
      name.textContent = tier.name;
      const cost = document.createElement('span');
      cost.className = 'cost';
      cost.textContent = enough ? `⚡${tier.cost}` : `cần ⚡${tier.cost}`;
      b.append(name, cost);
      b.addEventListener('click', () => {
        tfForm = key;
        closeTfMenu();
        view.showTransformTargets(key);
        refreshTfBtn();
      });
      tfmenu.appendChild(b);
    }
    tfmenu.hidden = false;
  }

  function start(mode: GameMode): void {
    state = createInitialState(mode);
    history = [];
    logs = [];
    animating = false;
    selected = null;
    tfForm = null;
    closeTfMenu();
    view.clearSelection();
    view.drawer.close();
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
  }

  function loadState(s: GameState): void {
    const base = createInitialState(s.mode === 'beastmorph' ? 'beastmorph' : 'classic');
    state = {
      ...base,
      ...s,
      energy: { ...base.energy, ...(s.energy ?? {}) },
      frozen: { ...base.frozen, ...(s.frozen ?? {}) },
      turnsPlayed: { ...base.turnsPlayed, ...(s.turnsPlayed ?? {}) },
      exhausted: s.exhausted ?? [],
      energyGainedThisTurn: s.energyGainedThisTurn ?? 0,
    };
    history = [];
    logs = [];
    animating = false;
    selected = null;
    tfForm = null;
    closeTfMenu();
    view.clearSelection();
    view.drawer.close();
    syncBoard();
    renderHud();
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
    syncBoard();
    animating = false;
    renderHud();
    renderLog();
    renderBanner();
  }

  async function doTransform(from: Pos, to: Pos, form: string): Promise<void> {
    if (animating || state.winner) return;
    const moving = pieceAt(state, from.c, from.r);
    if (!moving) return;
    const captured = pieceAt(state, to.c, to.r);
    const action: Action = { type: 'transform', from, to, form };
    let next: GameState;
    try {
      next = applyAction(state, action);
    } catch {
      return; // Nước biến hình không hợp lệ — engine đã chặn, UI không đổi
    }
    animating = true;
    history.push(state);
    state = next;
    logs.push(
      `${logs.length + 1}. ${SIDE_LABEL[moving.side]} · ${pieceName(moving.slug)} ` +
        `biến hình ${formShortName(form)} (${from.c},${from.r}) → (${to.c},${to.r})` +
        (captured ? ` ăn ${pieceName(captured.slug)}` : ''),
    );
    await view.animateMove(from, to);
    syncBoard();
    // Chớp vàng kim + nhãn hình dạng trên token (UI_SPEC §6), quân trở lại hình cũ ngay
    view.flashTransform(to.c, to.r, formShortName(form));
    animating = false;
    renderHud();
    renderLog();
    renderBanner();
  }

  function undo(): void {
    if (animating || history.length === 0) return;
    state = history.pop()!;
    logs.pop();
    tfForm = null;
    closeTfMenu();
    view.clearSelection();
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
  }

  view.setGameHooks({
    canSelect: (_slug, side) => !animating && !state.winner && side === state.turn,
    targetsFor: (c, r) =>
      legalActions(state)
        .filter((a) => a.type === 'move' && a.from.c === c && a.from.r === r)
        .map((a) => a.to),
    onMove: (from, to) => {
      void doMove(from, to);
    },
    onSelectionChange: (sel) => {
      selected = sel;
      // Đổi/bỏ lựa chọn quân → hủy chế độ chọn hình (bàn đã tự khôi phục ô đi thường)
      tfForm = null;
      closeTfMenu();
      refreshTfBtn();
    },
    transformTargetsFor: (c, r, form) =>
      legalActions(state)
        .filter(
          (a): a is TransformAction =>
            a.type === 'transform' && a.form === form && a.from.c === c && a.from.r === r,
        )
        .map((a) => a.to),
    onTransform: (from, to, form) => {
      void doTransform(from, to, form);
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
    const checked = document.querySelector(
      'input[name="ng-mode"]:checked',
    ) as HTMLInputElement | null;
    start(checked?.value === 'beastmorph' ? 'beastmorph' : 'classic');
  });
  $('undoBtn')?.addEventListener('click', undo);
  tfBtn?.addEventListener('click', () => {
    if (tfForm !== null || (tfmenu && !tfmenu.hidden)) {
      cancelTransformMode();
      return;
    }
    openTfMenu();
  });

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

  start('classic');

  // Công cụ dev/test: nạp state qua tham số URL ?bmstate=<base64 JSON của GameState>
  // để dựng thế cờ chụp ảnh kiểm chứng. Ván thường không có tham số này nên không đổi.
  try {
    const raw = new URLSearchParams(window.location.search).get('bmstate');
    if (raw) {
      const bytes = Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
      const parsed = JSON.parse(new TextDecoder().decode(bytes)) as GameState;
      if (parsed && Array.isArray(parsed.pieces)) loadState(parsed);
    }
  } catch {
    /* tham số hỏng — bỏ qua, chơi ván thường */
  }

  return {
    newGame: () => start(state.mode),
    undo,
    getState: () => state,
    loadState,
  };
}
