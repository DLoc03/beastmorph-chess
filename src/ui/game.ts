// ============================================================
// Điều khiển ván đấu: nối engine với bàn cờ hologram.
// - GĐ1: Cờ Thú cổ điển, 2 người cùng máy (Người vs Máy thuộc GĐ4).
// - GĐ2: chế độ Beastmorph — thanh năng lượng ⚡ 2 phe, nút Biến hình + menu
//   5 hình dạng, ô đích biến hình vàng kim, huy hiệu kiệt sức, nhật ký biến hình.
// - GĐ3: linh khí 🔮 2 phe, THANH BÁ CHỦ riêng (6 ô, 4 trạng thái), triệu hồi có
//   hiệu ứng/âm thanh (summonfx.ts), nút kỹ năng bá chủ + chế độ chọn đích,
//   hiến tế, đổi 2⚡ → 1🔮, nhật ký triệu hồi/kỹ năng/đấu, ô cháy/nước dâng.
// - GĐ4: chế độ Người vs Máy — bot (src/bot, Web Worker) cầm Đỏ ở 3 mức
//   Dễ/Vừa/Khó; người cầm Xanh đi trước; tới lượt máy thì khóa thao tác và
//   hiện "Máy đang nghĩ…"; hoàn tác ở chế độ này lùi 1 CẶP nước.
// - Engine (src/engine) là nguồn sự thật; file này chỉ giữ state hiện tại, lịch sử
//   hoàn tác và nhật ký, rồi đồng bộ DOM qua BoardView.
// ============================================================

import {
  applyAction,
  createInitialState,
  duelOutcome,
  legalActions,
  pieceAt,
  type Action,
  type GameMode,
  type GameState,
  type MoveAction,
  type Pos,
  type Side,
  type SkillAction,
  type SummonAction,
  type TransformAction,
  type WinReason,
} from '../engine';
import { BotClient, type BotLevelKey, type BotTurnPlan } from '../bot/client';
import type { BoardView } from './board';
import { elementName, pieceName, rules } from './rules';
import { createSummonFx } from './summonfx';

const SIDE_LABEL: Record<Side, string> = { m: 'Xanh', o: 'Đỏ' };

/** Khóa localStorage lưu lựa chọn âm thanh (GĐ5) — khôi phục khi mở lại trang. */
const SOUND_PREF_KEY = 'beastmorph.sound';

function loadSoundPref(): boolean {
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
  } catch {
    return true; // môi trường chặn localStorage — mặc định bật
  }
}

function saveSoundPref(on: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, on ? 'on' : 'off');
  } catch {
    /* chặn localStorage — bỏ qua, lựa chọn chỉ có hiệu lực trong phiên */
  }
}

const REASON_LABEL: Record<WinReason, string> = {
  den: 'Quân thường vào hang đối phương',
  'no-pieces': 'Đối phương hết quân thường',
  'no-moves': 'Đối phương không còn nước đi hợp lệ',
  'turn-limit': 'Hết giới hạn lượt — tính tổng cấp quân còn lại',
};

const SKILL_LABELS: Record<string, string> = {
  'phun-lua': 'Phun lửa',
  'hoi-sinh': 'Hồi sinh',
  lao: 'Lao',
  dop: 'Đớp',
  'dang-nuoc': 'Dâng nước',
  'dong-bang-song': 'Đóng băng sông',
  'dong-bang-quan': 'Đóng băng quân',
};

const BRANCH_LABEL: Record<string, string> = { L: 'Trái', R: 'Phải' };

/** Mốc năng lượng thấp nhất để biến hình (mốc rẻ nhất trong transform.tiers). */
const MIN_TF_COST = Math.min(...Object.values(rules.transform.tiers).map((t) => t.cost));
/** Tên ngắn của hình dạng để hiện trên token + nhật ký: "Mã (cờ vua)" → "Mã". */
const formShortName = (form: string): string =>
  (rules.transform.tiers[form]?.name ?? form).split(' (')[0]!;

export interface GameController {
  /** Bắt đầu ván mới với chế độ luật hiện tại (2 người cùng máy). */
  newGame: () => void;
  /** Bắt đầu ván Người vs Máy: người cầm Xanh, bot cầm Đỏ ở mức `level` (GĐ4). */
  startVsBot: (mode: GameMode, level: BotLevelKey) => void;
  /** Hoàn tác: 1 nước ở chế độ 2 người, 1 CẶP nước ở chế độ Người vs Máy. */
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
  const sfillM = $('sfillM');
  const sfillO = $('sfillO');
  const snumM = $('snumM');
  const snumO = $('snumO');
  const legendPanel = $('legendPanel');
  const legendTitle = $('legendTitle');
  const legendSlots = $('legendSlots');
  const skillbar = $('skillbar');
  const tfBtn = $('tfBtn') as HTMLButtonElement | null;
  const tfmenu = $('tfmenu');
  const convertBtn = $('convertBtn') as HTMLButtonElement | null;
  const sndBtn = $('sndBtn') as HTMLButtonElement | null;

  // Hiệu ứng triệu hồi (GĐ3) — nút Âm thanh điều khiển cả hệ thống âm thanh này
  const fx = createSummonFx({
    board: view.element,
    cells: view.cells,
    soundOn: () => !sndBtn || sndBtn.getAttribute('aria-pressed') === 'true',
  });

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
  /** logs.length TRƯỚC mỗi hành động trong history — để hoàn tác cắt nhật ký đúng chỗ. */
  let logMarks: number[] = [];
  /** Số thứ tự nước đi đã ghi (dòng đổi ⚡→🔮 không đánh số); hoàn tác khôi phục theo mốc. */
  let moveNo = 0;
  let moveMarks: number[] = [];
  let animating = false;
  let selected: { c: number; r: number; slug: string; side: Side } | null = null;
  let tfForm: string | null = null;
  /** Chế độ chọn đích đang mở (triệu hồi / kỹ năng cần chọn ô): ô → hành động. */
  let targeting: { map: Map<string, Action> } | null = null;
  /** Đang chọn loài cho Hồi sinh của Phượng (bước 1 của kỹ năng 2 bước). */
  let revivePick: { at: Pos } | null = null;

  // ——— Người vs Máy (GĐ4): bot cầm Đỏ, suy nghĩ trong Web Worker qua BotClient ———
  const botClient = new BotClient();
  let opponent: 'human' | 'bot' = 'human';
  let botLevel: BotLevelKey = 'vua';
  let botThinking = false;
  /** Thế hệ yêu cầu bot: tăng mỗi lần hủy (ván mới/hoàn tác) để bỏ kết quả lỗi thời. */
  let botGen = 0;

  const posKey = (c: number, r: number): string => `${c},${r}`;

  function rankSum(side: Side): number {
    return state.pieces
      .filter((p) => p.side === side && p.kind === 'normal')
      .reduce((s, p) => s + (rules.pieces[p.slug]?.rank ?? 0), 0);
  }

  function renderTurn(): void {
    if (turnDot) {
      turnDot.className = state.winner ? '' : state.turn;
    }
    if (turnText) {
      turnText.textContent = state.winner
        ? 'Ván đã kết thúc'
        : botThinking
          ? 'Máy đang nghĩ…'
          : `Lượt của ${SIDE_LABEL[state.turn]}`;
    }
  }

  function renderEnergy(): void {
    if (energyPanel) {
      // Chế độ Cổ điển: ẩn hẳn thanh năng lượng/linh khí (luật cổ điển không có)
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
    // Linh khí: thanh nạp tỉ lệ + số x/30
    const paintSpirit = (
      fill: HTMLElement | null,
      num: HTMLElement | null,
      side: Side,
    ): void => {
      const value = state.spirit[side];
      if (num) num.textContent = `${value}/${rules.spirit.max}`;
      if (fill) fill.style.width = `${(value / rules.spirit.max) * 100}%`;
    };
    paintSpirit(sfillM, snumM, 'm');
    paintSpirit(sfillO, snumO, 'o');
  }

  function refreshTfBtn(): void {
    if (!tfBtn) return;
    const p = selected ? pieceAt(state, selected.c, selected.r) : undefined;
    const exhaustedSel = p ? state.exhausted.includes(p.id) : false;
    const can =
      state.mode === 'beastmorph' &&
      !state.winner &&
      !animating &&
      !botThinking &&
      !!p &&
      p.kind === 'normal' &&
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

  function refreshConvertBtn(): void {
    if (!convertBtn) return;
    const cost = rules.spirit.gain.convertEnergyToSpirit.energy;
    const can =
      state.mode === 'beastmorph' &&
      !state.winner &&
      !animating &&
      !botThinking &&
      state.energy[state.turn] >= cost &&
      state.spirit[state.turn] < rules.spirit.max;
    convertBtn.disabled = !can;
    convertBtn.title =
      state.mode !== 'beastmorph'
        ? 'Đổi năng lượng chỉ có ở chế độ Beastmorph'
        : state.spirit[state.turn] >= rules.spirit.max
          ? 'Linh khí đã đầy'
          : state.energy[state.turn] < cost
            ? `Cần ⚡${cost} để đổi 1 linh khí`
            : 'Đổi 2 năng lượng lấy 1 linh khí — thao tác miễn phí, không tốn lượt';
  }

  // ——— Thanh bá chủ (GĐ3): 6 ô theo phe đang tới lượt, 4 trạng thái của UI_SPEC §5 ———
  function renderLegendBar(): void {
    if (legendPanel) legendPanel.hidden = state.mode !== 'beastmorph';
    if (!legendSlots || state.mode !== 'beastmorph') return;
    const side = state.turn;
    if (legendTitle) {
      legendTitle.textContent = `BÁ CHỦ — LƯỢT ${SIDE_LABEL[side].toUpperCase()}`;
    }
    legendSlots.innerHTML = '';
    const sideHasLegend = state.pieces.some((p) => p.kind === 'legend' && p.side === side);
    const sidePending = state.pendingRebirths.some((p) => p.side === side);
    for (const [slug, def] of Object.entries(rules.legends)) {
      const onBoard = state.pieces.find(
        (p) => p.kind === 'legend' && p.side === side && p.slug === slug,
      );
      const pending =
        slug === 'phuong-hoang'
          ? state.pendingRebirths.find((p) => p.side === side)
          : undefined;
      const used = state.summonedSpecies[side].includes(slug);
      const lack = def.cost - state.spirit[side];
      const slot = document.createElement('button');
      slot.className = 'lgslot';
      slot.dataset.species = slug;
      const img = document.createElement('img');
      img.src = `assets/legends/${slug}_${side === 'o' ? 'front' : 'back'}_${side}.png?v=4`;
      img.alt = def.name;
      const nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = def.name;
      const meta = document.createElement('span');
      meta.className = 'meta';
      meta.textContent = `🔮${def.cost} · ${elementName(def.element)}`;
      const st = document.createElement('span');
      st.className = 'st';
      slot.append(img, nm, meta, st);
      if (onBoard) {
        slot.classList.add('onboard');
        const capsLeft = def.maxCaptures - (onBoard.capturesUsed ?? 0);
        st.textContent = `⏳ ${onBoard.lifetimeLeft ?? 0} · ăn còn ${capsLeft}`;
        slot.disabled = true;
      } else if (pending) {
        slot.classList.add('onboard');
        st.textContent = `tái sinh sau ${pending.turnsLeft} lượt`;
        slot.disabled = true;
      } else if (used) {
        slot.classList.add('used');
        st.textContent = 'đã dùng';
        slot.disabled = true;
      } else if (sideHasLegend || sidePending) {
        slot.classList.add('lack');
        st.textContent = 'đang có bá chủ';
        slot.disabled = true;
      } else if (lack > 0) {
        slot.classList.add('lack');
        st.textContent = `thiếu ${lack}🔮`;
        slot.disabled = true;
      } else {
        slot.classList.add('avail');
        st.textContent = 'khả dụng';
        slot.disabled = !!state.winner || animating || botThinking;
        slot.addEventListener('click', () => startSummonTargeting(slug));
      }
      legendSlots.appendChild(slot);
    }
  }

  // ——— Thanh kỹ năng / hiến tế (GĐ3) ———
  function renderSkillbar(): void {
    if (!skillbar) return;
    skillbar.innerHTML = '';
    const show = (): void => {
      skillbar.hidden = false;
    };
    if (state.mode !== 'beastmorph' || state.winner || botThinking) {
      skillbar.hidden = true;
      return;
    }
    if (targeting) {
      const hint = document.createElement('span');
      hint.className = 'sk-hint';
      hint.textContent = 'Đang chọn đích — bấm ô sáng vàng trên bàn, hoặc bấm Hủy.';
      const cancel = document.createElement('button');
      cancel.textContent = 'Hủy';
      cancel.addEventListener('click', () => cancelTargeting());
      skillbar.append(hint, cancel);
      show();
      return;
    }
    if (revivePick) {
      const at = revivePick.at;
      const head = document.createElement('span');
      head.className = 'sk-hint';
      head.textContent = 'Hồi sinh quân nào?';
      skillbar.appendChild(head);
      const lost = [...new Set(state.lostPieces[state.turn])];
      for (const slug of lost) {
        const b = document.createElement('button');
        b.textContent = pieceName(slug);
        b.dataset.reviveSpecies = slug;
        b.addEventListener('click', () => {
          const actions = legalActions(state).filter(
            (a): a is SkillAction =>
              a.type === 'skill' &&
              a.skill === 'hoi-sinh' &&
              a.species === slug &&
              a.at.c === at.c &&
              a.at.r === at.r,
          );
          revivePick = null;
          startCellTargeting(actions);
        });
        skillbar.appendChild(b);
      }
      const cancel = document.createElement('button');
      cancel.textContent = 'Hủy';
      cancel.addEventListener('click', () => {
        revivePick = null;
        renderSkillbar();
      });
      skillbar.appendChild(cancel);
      show();
      return;
    }
    const p = selected ? pieceAt(state, selected.c, selected.r) : undefined;
    if (!p || p.side !== state.turn || animating) {
      skillbar.hidden = true;
      return;
    }
    if (p.kind === 'legend') {
      const def = rules.legends[p.slug];
      const info = document.createElement('span');
      info.className = 'sk-hint';
      if (def) {
        const capsLeft = def.maxCaptures - (p.capturesUsed ?? 0);
        info.textContent = `${def.name} · tồn tại còn ${p.lifetimeLeft ?? 0} · ăn còn ${capsLeft}/${def.maxCaptures}`;
      }
      skillbar.appendChild(info);
      const actions = legalActions(state).filter(
        (a): a is SkillAction => a.type === 'skill' && a.at.c === p.c && a.at.r === p.r,
      );
      const bySkill = new Map<string, SkillAction[]>();
      for (const a of actions) {
        const list = bySkill.get(a.skill) ?? [];
        list.push(a);
        bySkill.set(a.skill, list);
      }
      for (const [skill, list] of bySkill) {
        const label = SKILL_LABELS[skill] ?? skill;
        if (skill === 'phun-lua') {
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (1 lần)`;
          b.addEventListener('click', () => void doSkill(list[0]!));
          skillbar.appendChild(b);
        } else if (skill === 'dong-bang-song') {
          for (const a of list) {
            const b = document.createElement('button');
            b.dataset.skill = skill;
            b.dataset.branch = a.branch ?? '';
            b.textContent = `${label} ${BRANCH_LABEL[a.branch ?? ''] ?? ''} (1 lần)`;
            b.addEventListener('click', () => void doSkill(a));
            skillbar.appendChild(b);
          }
        } else if (skill === 'hoi-sinh') {
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (1 lần)`;
          b.addEventListener('click', () => {
            revivePick = { at: { c: p.c, r: p.r } };
            renderSkillbar();
          });
          skillbar.appendChild(b);
        } else {
          // Kỹ năng cần chọn đích trên bàn: lao / đớp / dâng nước / đóng băng quân
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent =
            skill === 'dang-nuoc' || skill === 'dong-bang-quan'
              ? `${label} (1 lần)`
              : label;
          b.addEventListener('click', () => startCellTargeting(list));
          skillbar.appendChild(b);
        }
      }
      show();
      return;
    }
    // Quân thường đang chọn đứng trên tế đàn mình → nút Hiến tế
    const sac = legalActions(state).find(
      (a) => a.type === 'sacrifice' && a.at.c === p.c && a.at.r === p.r,
    );
    if (sac) {
      const rank = rules.pieces[p.slug]?.rank ?? 0;
      const b = document.createElement('button');
      b.className = 'sac-btn';
      b.textContent = `Hiến tế ${pieceName(p.slug)} (+${rank}🔮)`;
      b.addEventListener('click', () => void doSacrifice());
      skillbar.appendChild(b);
      show();
      return;
    }
    skillbar.hidden = true;
  }

  function renderHud(): void {
    renderTurn();
    renderEnergy();
    refreshTfBtn();
    refreshConvertBtn();
    renderLegendBar();
    renderSkillbar();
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
    // GĐ5: ghi phe thắng lên banner để CSS nhuộm màu glitch theo phe (Xanh/Đỏ)
    banner.dataset.winner = w.winner;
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
        frozen: (state.frozenTurns[p.id] ?? 0) > 0,
        rooted: state.rooted.includes(p.id),
      })),
    );
    view.setRiverFrozen('L', state.frozen.L);
    view.setRiverFrozen('R', state.frozen.R);
    view.syncFieldEffects({
      burning: state.burning.map((b) => ({ c: b.c, r: b.r, turnsLeft: b.turnsLeft })),
      flooded: state.floods.flatMap((f) =>
        f.cells.map((k) => {
          const [c, r] = k.split(',').map(Number) as [number, number];
          return { c, r };
        }),
      ),
    });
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

  function cancelTargeting(): void {
    if (!targeting) return;
    targeting = null;
    view.clearHighlights();
    renderSkillbar();
  }

  /** Mở chế độ chọn ô trên bàn cho một nhóm hành động (triệu hồi / kỹ năng có đích). */
  function startCellTargeting(actions: Action[]): void {
    if (actions.length === 0) return;
    cancelTransformMode();
    view.clearSelection();
    selected = null;
    const map = new Map<string, Action>();
    const cells: Pos[] = [];
    for (const a of actions) {
      const cell =
        a.type === 'summon'
          ? a.at
          : a.type === 'skill'
            ? a.target
            : undefined;
      if (!cell) continue;
      map.set(posKey(cell.c, cell.r), a);
      cells.push(cell);
    }
    // Dâng nước: tô cả 2 ô của cặp (hành động chỉ mang ô đầu)
    if (actions[0]?.type === 'skill' && actions[0].skill === 'dang-nuoc') {
      for (const a of actions) {
        if (a.type !== 'skill' || !a.target || !a.branch) continue;
        const cols = rules.board.river_branches[a.branch].cols;
        for (const c of cols) {
          map.set(posKey(c, a.target.r), a);
          cells.push({ c, r: a.target.r });
        }
      }
    }
    targeting = { map };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  function startSummonTargeting(species: string): void {
    if (animating || state.winner) return;
    const actions = legalActions(state).filter(
      (a): a is SummonAction => a.type === 'summon' && a.species === species,
    );
    startCellTargeting(actions);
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

  function resetInteraction(): void {
    targeting = null;
    revivePick = null;
    selected = null;
    tfForm = null;
    closeTfMenu();
    view.clearHighlights();
    view.clearSelection();
    view.drawer.close();
  }

  function start(mode: GameMode, opp: 'human' | 'bot' = 'human', level: BotLevelKey = 'vua'): void {
    // Ván mới: hủy mọi yêu cầu bot đang treo của ván cũ
    opponent = opp;
    botLevel = level;
    botGen += 1;
    botClient.cancelAll();
    botThinking = false;
    fx.skip();
    state = createInitialState(mode);
    history = [];
    logs = [];
    logMarks = [];
    moveNo = 0;
    moveMarks = [];
    animating = false;
    resetInteraction();
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
    if (mode === 'beastmorph') void fx.preload();
  }

  function loadState(s: GameState): void {
    botGen += 1;
    botClient.cancelAll();
    botThinking = false;
    fx.skip();
    const base = createInitialState(s.mode === 'beastmorph' ? 'beastmorph' : 'classic');
    state = {
      ...base,
      ...s,
      energy: { ...base.energy, ...(s.energy ?? {}) },
      spirit: { ...base.spirit, ...(s.spirit ?? {}) },
      frozen: { ...base.frozen, ...(s.frozen ?? {}) },
      turnsPlayed: { ...base.turnsPlayed, ...(s.turnsPlayed ?? {}) },
      exhausted: s.exhausted ?? [],
      energyGainedThisTurn: s.energyGainedThisTurn ?? 0,
      summonedSpecies: {
        m: [...(s.summonedSpecies?.m ?? [])],
        o: [...(s.summonedSpecies?.o ?? [])],
      },
      lostPieces: {
        m: [...(s.lostPieces?.m ?? [])],
        o: [...(s.lostPieces?.o ?? [])],
      },
      burning: s.burning ?? [],
      floods: s.floods ?? [],
      frozenBy: { ...base.frozenBy, ...(s.frozenBy ?? {}) },
      frozenTurns: { ...(s.frozenTurns ?? {}) },
      rooted: s.rooted ?? [],
      pendingRebirths: s.pendingRebirths ?? [],
    };
    history = [];
    logs = [];
    logMarks = [];
    moveNo = 0;
    moveMarks = [];
    animating = false;
    resetInteraction();
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
    if (state.mode === 'beastmorph') void fx.preload();
  }

  /** Ghi nhận điểm bắt đầu 1 hành động tốn lượt (hoàn tác + cắt nhật ký dùng chung). */
  function pushHistory(): void {
    history.push(state);
    logMarks.push(logs.length);
    moveMarks.push(moveNo);
  }

  function logLine(text: string): void {
    moveNo += 1;
    logs.push(`${moveNo}. ${text}`);
    renderLog();
  }

  async function doMove(from: Pos, to: Pos, recordHistory = true): Promise<void> {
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
    // Đấu bá chủ mà kẻ tấn công chết/cùng chết: không trượt quân, chốt bàn ngay
    const duelDeath =
      moving.kind === 'legend' &&
      captured?.kind === 'legend' &&
      duelOutcome(moving, captured) !== 'attacker-wins';
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    const who =
      moving.kind === 'legend'
        ? `Bá chủ ${pieceName(moving.slug)}`
        : pieceName(moving.slug);
    logLine(
      `${SIDE_LABEL[moving.side]} · ${who} (${from.c},${from.r}) → (${to.c},${to.r})` +
        (captured
          ? captured.kind === 'legend'
            ? ` hạ bá chủ ${pieceName(captured.slug)} (đấu)`
            : ` ăn ${pieceName(captured.slug)}`
          : ''),
    );
    if (!duelDeath) await view.animateMove(from, to);
    syncBoard();
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) maybeBotTurn();
  }

  async function doTransform(from: Pos, to: Pos, form: string, recordHistory = true): Promise<void> {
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
    if (recordHistory) pushHistory();
    state = next;
    logLine(
      `${SIDE_LABEL[moving.side]} · ${pieceName(moving.slug)} ` +
        `biến hình ${formShortName(form)} (${from.c},${from.r}) → (${to.c},${to.r})` +
        (captured ? ` ăn ${pieceName(captured.slug)}` : ''),
    );
    await view.animateMove(from, to);
    syncBoard();
    // Chớp vàng kim + nhãn hình dạng trên token (UI_SPEC §6), quân trở lại hình cũ ngay
    view.flashTransform(to.c, to.r, formShortName(form));
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) maybeBotTurn();
  }

  async function doSummon(action: SummonAction, recordHistory = true): Promise<void> {
    if (animating || state.winner) return;
    const side = state.turn;
    let next: GameState;
    try {
      next = applyAction(state, action);
    } catch {
      return;
    }
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    logLine(
      `${SIDE_LABEL[side]} triệu hồi ${pieceName(action.species)} tại (${action.at.c},${action.at.r})`,
    );
    // Hiệu ứng triệu hồi đầy đủ; quân chỉ xuất hiện trên bàn ở khoảnh khắc giáng xuống
    await fx.summon(action.species, side, action.at, () => {
      syncBoard();
      renderHud();
      return view.cells[action.at.r]?.[action.at.c]?.querySelector('.tok') ?? null;
    });
    syncBoard();
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) maybeBotTurn();
  }

  async function doSkill(action: SkillAction, recordHistory = true): Promise<void> {
    if (animating || state.winner) return;
    const before = state;
    const legend = pieceAt(state, action.at.c, action.at.r);
    if (!legend) return;
    let next: GameState;
    try {
      next = applyAction(state, action);
    } catch {
      return;
    }
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    const side = legend.side;
    const name = pieceName(legend.slug);
    const label = SKILL_LABELS[action.skill] ?? action.skill;
    let extra = '';
    if (action.skill === 'lao' || action.skill === 'dop') {
      // Phân biệt ăn / đẩy qua chênh lệch quân địch trước–sau
      const gone = before.pieces.find(
        (p) =>
          p.kind === 'normal' &&
          p.side !== side &&
          !next.pieces.some((q) => q.id === p.id),
      );
      const pushed = before.pieces.find(
        (p) =>
          p.kind === 'normal' &&
          p.side !== side &&
          next.pieces.some((q) => q.id === p.id && (q.c !== p.c || q.r !== p.r)),
      );
      if (gone) extra = ` ăn ${pieceName(gone.slug)}`;
      else if (pushed) extra = ` đẩy ${pieceName(pushed.slug)}`;
    }
    const detail =
      action.skill === 'hoi-sinh' && action.species && action.target
        ? ` ${pieceName(action.species)} tại (${action.target.c},${action.target.r})`
        : action.skill === 'dong-bang-song' && action.branch
          ? ` nhánh ${BRANCH_LABEL[action.branch]}`
          : action.skill === 'dang-nuoc' && action.branch && action.target
            ? ` nhánh ${BRANCH_LABEL[action.branch]} hàng ${action.target.r === 3 ? 'trên' : 'dưới'}`
            : action.skill === 'dong-bang-quan' && action.target
              ? ` tại (${action.target.c},${action.target.r})`
              : action.skill === 'phun-lua'
                ? ` tại hàng ${action.at.r + (side === 'm' ? -1 : 1)}`
                : '';
    logLine(`${SIDE_LABEL[side]} · ${name} dùng ${label}${detail}${extra}`);
    if (action.skill === 'lao' && action.target) {
      await view.animateMove(action.at, action.target);
    }
    syncBoard();
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) maybeBotTurn();
  }

  async function doSacrifice(at?: Pos, recordHistory = true): Promise<void> {
    const from = at ?? selected;
    if (animating || state.winner || !from) return;
    const piece = pieceAt(state, from.c, from.r);
    if (!piece) return;
    const action: Action = { type: 'sacrifice', at: { c: piece.c, r: piece.r } };
    let next: GameState;
    try {
      next = applyAction(state, action);
    } catch {
      return;
    }
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    const rank = rules.pieces[piece.slug]?.rank ?? 0;
    logLine(
      `${SIDE_LABEL[piece.side]} hiến tế ${pieceName(piece.slug)} tại tế đàn (+${rank}🔮)`,
    );
    view.clearSelection();
    selected = null;
    syncBoard();
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) maybeBotTurn();
  }

  // ——— Lượt của máy (GĐ4) ———

  /**
   * Nếu đang ở chế độ Người vs Máy và tới lượt Đỏ: khóa thao tác, xin bot chọn
   * nước (Worker), rồi áp dụng qua đúng đường animation/hiệu ứng như nước người.
   * Kết quả lỗi thời (ván mới / hoàn tác trong lúc máy nghĩ) bị bỏ qua theo botGen.
   */
  function maybeBotTurn(): void {
    if (opponent !== 'bot' || botThinking || state.winner || state.turn !== 'o') return;
    botThinking = true;
    renderHud();
    const gen = ++botGen;
    void botClient.think(state, botLevel).then((plan) => {
      if (gen !== botGen) return; // yêu cầu đã bị hủy — bỏ qua kết quả
      if (!plan) {
        botThinking = false;
        renderHud();
        renderBanner();
        return;
      }
      void applyBotPlan(plan, gen);
    });
  }

  /** Áp dụng kế hoạch của bot: đổi ⚡ (thầm lặng, có ghi nhật ký) rồi hành động chính. */
  async function applyBotPlan(plan: BotTurnPlan, gen: number): Promise<void> {
    // Cả lượt máy là MỘT mốc lịch sử — hoàn tác ở chế độ vs Máy lùi theo cặp nước.
    pushHistory();
    const botSide = state.turn;
    if (plan.converts > 0) {
      let done = 0;
      for (let i = 0; i < plan.converts; i++) {
        try {
          state = applyAction(state, { type: 'convert' });
          done += 1;
        } catch {
          break;
        }
      }
      if (done > 0) {
        logs.push(`— ${SIDE_LABEL[botSide]} (máy) đổi 2⚡ → +1🔮 ×${done}`);
        renderLog();
        syncBoard();
        renderEnergy();
      }
    }
    const a = plan.action;
    if (a.type === 'move') await doMove(a.from, a.to, false);
    else if (a.type === 'transform') await doTransform(a.from, a.to, a.form, false);
    else if (a.type === 'summon') await doSummon(a, false);
    else if (a.type === 'skill') await doSkill(a, false);
    else if (a.type === 'sacrifice') await doSacrifice(a.at, false);
    if (gen !== botGen) return;
    botThinking = false;
    renderHud();
    renderBanner();
  }

  function doConvert(): void {
    if (animating || botThinking || state.winner) return;
    const side = state.turn;
    try {
      state = applyAction(state, { type: 'convert' });
    } catch {
      return;
    }
    logs.push(`— ${SIDE_LABEL[side]} đổi 2⚡ → +1🔮`);
    renderLog();
    renderHud();
  }

  function undo(): void {
    if (animating || botThinking || history.length === 0) return;
    fx.skip();
    // Hủy yêu cầu bot đang treo (nếu có) trước khi lùi lịch sử
    botGen += 1;
    botClient.cancelAll();
    // Người vs Máy: lùi 1 CẶP nước (nước máy + nước người ngay trước) để lượt
    // quay về người; 2 người cùng máy: lùi đúng 1 nước như cũ.
    const steps = opponent === 'bot' ? Math.min(2, history.length) : 1;
    for (let i = 0; i < steps; i++) {
      state = history.pop()!;
      logs.length = logMarks.pop() ?? 0;
      moveNo = moveMarks.pop() ?? 0;
    }
    targeting = null;
    revivePick = null;
    tfForm = null;
    closeTfMenu();
    view.clearHighlights();
    view.clearSelection();
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
    maybeBotTurn();
  }

  view.setGameHooks({
    canSelect: (_slug, side) =>
      !animating && !botThinking && !state.winner && side === state.turn,
    targetsFor: (c, r) =>
      legalActions(state)
        .filter(
          (a): a is MoveAction => a.type === 'move' && a.from.c === c && a.from.r === r,
        )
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
      renderSkillbar();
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
    onCellAction: (c, r) => {
      if (!targeting) return false;
      const a = targeting.map.get(posKey(c, r));
      if (!a) {
        cancelTargeting();
        return false;
      }
      targeting = null;
      view.clearHighlights();
      if (a.type === 'summon') void doSummon(a);
      else if (a.type === 'skill') void doSkill(a);
      return true;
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
  // Chọn "Người vs Máy" thì hiện thêm fieldset mức máy (Dễ/Vừa/Khó)
  const levelFs = $('ngLevelFs');
  document.querySelectorAll('input[name="ng-opp"]').forEach((el) => {
    el.addEventListener('change', () => {
      const cur = document.querySelector(
        'input[name="ng-opp"]:checked',
      ) as HTMLInputElement | null;
      if (levelFs) levelFs.hidden = cur?.value !== 'bot';
    });
  });
  $('ngStart')?.addEventListener('click', () => {
    closeDialog();
    const checked = document.querySelector(
      'input[name="ng-mode"]:checked',
    ) as HTMLInputElement | null;
    const mode: GameMode = checked?.value === 'beastmorph' ? 'beastmorph' : 'classic';
    const oppChecked = document.querySelector(
      'input[name="ng-opp"]:checked',
    ) as HTMLInputElement | null;
    if (oppChecked?.value === 'bot') {
      const lvlChecked = document.querySelector(
        'input[name="ng-level"]:checked',
      ) as HTMLInputElement | null;
      const lvl = lvlChecked?.value ?? 'vua';
      start(mode, 'bot', lvl === 'de' || lvl === 'kho' ? lvl : 'vua');
    } else {
      start(mode);
    }
  });
  $('undoBtn')?.addEventListener('click', undo);
  tfBtn?.addEventListener('click', () => {
    if (tfForm !== null || (tfmenu && !tfmenu.hidden)) {
      cancelTransformMode();
      return;
    }
    openTfMenu();
  });
  convertBtn?.addEventListener('click', doConvert);
  $('skipBtn')?.addEventListener('click', () => fx.skip());
  const slowBtn = $('slowBtn') as HTMLButtonElement | null;
  slowBtn?.addEventListener('click', () => {
    const on = slowBtn.getAttribute('aria-pressed') !== 'true';
    slowBtn.setAttribute('aria-pressed', String(on));
    fx.setSlowMo(on);
  });

  // Âm thanh: điều khiển MỌI âm thanh của game (tiếng gầm + tiếng tổng hợp
  // charge/impact/glitch của hiệu ứng triệu hồi — toàn bộ đều đi qua cổng
  // soundOn của summonfx). GĐ5: lựa chọn được lưu localStorage và khôi phục
  // khi mở lại trang.
  if (sndBtn) {
    const saved = loadSoundPref();
    sndBtn.setAttribute('aria-pressed', String(saved));
    sndBtn.textContent = 'Âm thanh: ' + (saved ? 'bật' : 'tắt');
  }
  sndBtn?.addEventListener('click', () => {
    const on = sndBtn.getAttribute('aria-pressed') !== 'true';
    sndBtn.setAttribute('aria-pressed', String(on));
    sndBtn.textContent = 'Âm thanh: ' + (on ? 'bật' : 'tắt');
    saveSoundPref(on);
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
    startVsBot: (mode, level) => start(mode, 'bot', level),
    undo,
    getState: () => state,
    loadState,
  };
}
