// ============================================================
// Điều khiển ván đấu: nối engine với bàn cờ hologram.
// - GĐ1: Cờ Thú cổ điển, 2 người cùng máy (Người vs Máy thuộc GĐ4).
// - GĐ2: chế độ Beastmorph — thanh năng lượng ⚡ 2 phe, nút Biến hình + menu
//   hình dạng, ô đích biến hình vàng kim, huy hiệu kiệt sức, nhật ký biến hình.
// - GĐ3: linh khí 🔮 2 phe, thanh bá chủ, triệu hồi có hiệu ứng/âm thanh
//   (summonfx.ts), nút kỹ năng bá chủ, hiến tế, đổi 2⚡ → 1🔮.
// - GĐ4: chế độ Người vs Máy — bot (src/bot, Web Worker) cầm Đỏ ở 3 mức
//   Dễ/Vừa/Khó; người cầm Xanh đi trước; hoàn tác lùi 1 CẶP nước.
// - GĐ5: banner thắng glitch + lý do, âm thanh ghi nhớ localStorage.
// - v0.2 (đợt 2): luật thần thoại/biến hình MỚI của đợt 1 — thanh thần thoại ngang
//   (bỏ "ăn còn"), kỹ năng còn Phun lửa / Dâng nước / Đóng băng sông, triệu hồi
//   Phượng 3 bước kèm hồi sinh, T-Rex ăn chuỗi (MoveAction.path); THÔNG BÁO +
//   huy hiệu biến hình trên token; TOAST nêu lý do khi nước đi không khả dụng;
//   âm thanh tùy chỉnh assets/audio/*.mp3 (audio.ts); Cẩm nang (book.ts);
//   màn hình mở đầu thay hộp thoại Ván mới (cùng id #ngdlg cho tương thích).
// - Engine (src/engine) là nguồn sự thật; file này chỉ giữ state hiện tại, lịch sử
//   hoàn tác và nhật ký, rồi đồng bộ DOM qua BoardView.
// ============================================================

import {
  applyAction,
  boardProfile,
  burrowTeleportInfo,
  burrowWaitingFor,
  denCell,
  denCellOf,
  createInitialState,
  deGiangGatePiece,
  djinnReviveCell,
  filterStateForViewer,
  fogOwnerAgainst,
  hasNguuLocBonus,
  isAbsolutelyProtected,
  isAuraFrozen,
  isFogged,
  isPlagueInfected,
  mammothAlive,
  floodSegmentCells,
  isFullMode,
  isNaturalForest,
  isPhoenixGuarded,
  isProtectedByAura,
  isWaterCell,
  legalActions,
  legendDetailNumber,
  maxLegendsOnBoard,
  pieceAt,
  skillUsesLeft,
  reviveCells,
  trapOwnerAt,
  type Action,
  type BurrowAction,
  type ChaosEvent,
  type GameMode,
  type GameState,
  type LegendEvent,
  type MoveAction,
  type PieceState,
  type Pos,
  type RiddleAction,
  type Side,
  type SkillAction,
  type SummonAction,
  type WinReason,
} from '../engine';
import { BotClient, type BotLevelKey, type BotTurnPlan } from '../bot/client';
import {
  OnlineClient,
  createRoomOnline,
  loadPlayerName,
  loadSeatToken,
  savePlayerName,
  saveSeatToken,
} from '../online/client';
import { sideOfColor, type RoomResult, type StateMessage } from '../online/protocol';
import { isMobileViewport, type BoardView } from './board';
import {
  ancientLegendSlugs,
  disabledLegendSlugs,
  elementName,
  pieceName,
  rules,
} from './rules';
import { createSummonFx } from './summonfx';
import { createCustomAudio } from './audio';
import { createBook, type BookModal } from './book';
import {
  chaosEventLogText,
  chaosEventsNotice,
  chaosExecutionPlan,
  chaosPreparationNotice,
  type ChaosFxPlan,
  type ChaosNoticeContent,
  type ChaosPreparationContent,
} from './chaosNotice';

const SIDE_LABEL: Record<Side, string> = { m: 'Xanh', o: 'Đỏ' };
const LEVEL_LABEL: Record<BotLevelKey, string> = {
  de: 'Dễ',
  vua: 'Vừa',
  kho: 'Khó',
  'cao-thu': 'Cao thủ',
};

/** Khóa localStorage lưu mức máy đã chọn (v0.11.0) — khôi phục khi mở lại trang. */
const LEVEL_PREF_KEY = 'beastmorph.botLevel';

function loadLevelPref(): BotLevelKey {
  try {
    const v = localStorage.getItem(LEVEL_PREF_KEY);
    return v === 'de' || v === 'kho' || v === 'cao-thu' ? v : 'vua';
  } catch {
    return 'vua';
  }
}

function saveLevelPref(level: BotLevelKey): void {
  try {
    localStorage.setItem(LEVEL_PREF_KEY, level);
  } catch {
    /* chặn localStorage — bỏ qua, lựa chọn chỉ có hiệu lực trong phiên */
  }
}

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
  // v0.7.0: ở Thần Thoại, lý do này hiển thị theo đúng tên đường thắng thứ hai
  // (xem winReasonLabel trong createGame — ghi đè theo chế độ).
  'no-moves': 'Đối phương không còn nước đi hợp lệ',
  'turn-limit': 'Hết giới hạn lượt — tính tổng cấp quân còn lại',
  'pass-draw': 'Hai bên cùng bí nước — hòa sau 6 lượt bỏ qua liên tiếp',
};

/** v0.3 (mục G): nhãn NGẮN của từng hình trên dải gợi ý biến hình. v0.5: roster 12 hình (bỏ Kim, thêm Sĩ/Alfil/Vua/Tượng tướng/Hương Xa). */
const TF_STRIP_LABELS: Record<string, string> = {
  'tot-vua': 'Tốt vua',
  tot: 'Tốt tướng',
  si: 'Sĩ',
  alfil: 'Alfil',
  dam: 'Đam',
  vua: 'Vua',
  'tuong-tuong': 'Tượng tướng',
  'ma-co-vua': 'Mã',
  'huong-xa': 'Hương Xa',
  tuong_CONFIRM: 'Tượng',
  xe: 'Xe',
  phao: 'Pháo',
};

/** Nhãn kỹ năng thần thoại còn lại ở v0.2 (+ Dịch chuyển v0.8.0; Hoán đổi/Đào hang v0.9.0). */
const SKILL_LABELS: Record<string, string> = {
  'phun-lua': 'Phun lửa',
  'dang-nuoc': 'Dâng thủy triều',
  'keo-moi': 'Kéo mồi xuống nước',
  'dich-chuyen': 'Dịch chuyển đồng minh',
  'hoan-doi': 'Hoán đổi vị trí',
  'dao-hang': 'Đào hang',
  'hon-mang': 'Hỗn Mang tự phân giải',
  'ra-cau-do': 'Ra câu đố',
  'buoc-chi-do': 'Buộc chỉ đỏ',
  'gieo-benh': 'Gieo bệnh',
  'lao-xuong-song': 'Lao xuống sông tự sát',
  'lao-vao-than-thu': 'Lao đầu vào thần thoại địch tự sát',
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
  const resText = $('resText');
  const resChip = $('resChip');
  const modeText = $('modeText');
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
  const summonbar = $('summonbar');
  const tfBtn = $('tfBtn') as HTMLButtonElement | null;
  const infoBtn = $('infoBtn') as HTMLButtonElement | null;
  const tfmenu = $('tfmenu');
  const convertBtn = $('convertBtn') as HTMLButtonElement | null;
  const sndBtn = $('sndBtn') as HTMLButtonElement | null;
  const toastEl = $('toast');
  const toastText = $('toastText');
  const tfHintsEl = $('tfHints');
  const tfHintList = $('tfHintList');
  const tfHintSide = $('tfHintSide');
  const trackerEl = $('legendTracker');
  const trackerList = $('legendTrackerList');
  const tfbEl = $('tfbanner');
  const tfbText = $('tfbText');
  const chaosNoticeEl = $('chaosNotice');
  const chaosKickerEl = $('chaosKicker');
  const chaosTitleEl = $('chaosTitle');
  const chaosBodyEl = $('chaosBody');
  const chaosCloseBtn = $('chaosClose') as HTMLButtonElement | null;
  const chaosStageEl = $('chaosStage');
  const chaosStageKickerEl = $('chaosStageKicker');
  const chaosStageTitleEl = $('chaosStageTitle');
  const chaosStageBodyEl = $('chaosStageBody');
  const chaosStageDetailEl = $('chaosStageDetail');
  const chaosStageNextBtn = $('chaosStageNext') as HTMLButtonElement | null;
  const chaosStageSkipBtn = $('chaosStageSkip') as HTMLButtonElement | null;
  const chaosLineEl = $('chaosLine');
  const chaosLineTextEl = $('chaosLineText');

  const soundOn = (): boolean =>
    !sndBtn || sndBtn.getAttribute('aria-pressed') === 'true';

  // Hiệu ứng triệu hồi (GĐ3) — nút Âm thanh điều khiển cả hệ thống âm thanh này
  const fx = createSummonFx({
    board: view.element,
    cells: view.cells,
    soundOn,
  });
  // Âm thanh tùy chỉnh assets/audio/*.mp3 (v0.2) — cùng công tắc Âm thanh
  const audio = createCustomAudio({ enabled: soundOn });

  // ——— Toast lý do (v0.2): hiện ~3s ở cạnh trên bàn, kèm invalid.mp3 ———
  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  function showToast(message: string): void {
    if (!toastEl || !toastText) return;
    toastText.textContent = message;
    toastEl.hidden = false;
    // Khởi động lại animation hiện toast
    toastEl.classList.remove('show');
    void (toastEl as HTMLElement).offsetWidth;
    toastEl.classList.add('show');
    audio.play('invalid');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
      toastEl.classList.remove('show');
    }, 3000);
  }

  // ——— Thông báo biến hình (v0.2): băng rôn nhỏ vàng kim giữa bàn ———
  let tfbTimer: ReturnType<typeof setTimeout> | null = null;
  function showTransformBanner(text: string): void {
    if (!tfbEl || !tfbText) return;
    tfbText.textContent = text;
    tfbEl.hidden = false;
    tfbEl.classList.remove('show');
    void (tfbEl as HTMLElement).offsetWidth;
    tfbEl.classList.add('show');
    if (tfbTimer) clearTimeout(tfbTimer);
    tfbTimer = setTimeout(() => {
      tfbEl.hidden = true;
      tfbEl.classList.remove('show');
    }, 2100);
  }

  /**
   * v0.7.0: banner ĐIỂM CHUYỂN — dùng lại băng rôn giữa bàn của thông báo
   * biến hình (#tfbanner, đã giới hạn chiều cao + tự ẩn) với nội dung riêng,
   * hiển thị lâu hơn một chút vì đây là bước ngoặt của cả ván.
   */
  function showEscalationBanner(): void {
    if (!tfbEl || !tfbText) return;
    tfbText.textContent =
      'ĐIỂM CHUYỂN — Linh khí ×2 · Mở khóa Cổ Thần · 2 thần thoại/phe';
    tfbEl.hidden = false;
    tfbEl.classList.remove('show');
    void (tfbEl as HTMLElement).offsetWidth;
    tfbEl.classList.add('show');
    if (tfbTimer) clearTimeout(tfbTimer);
    tfbTimer = setTimeout(() => {
      tfbEl.hidden = true;
      tfbEl.classList.remove('show');
    }, 3400);
  }

  // ——— v0.10.2: thẻ hậu quả Đế Giang — hiện đủ lâu để đọc, bấm × đóng,
  // highlight trên bàn/thanh tài nguyên đi kèm và tắt cùng thẻ. ———
  let chaosNoticeTimer: ReturnType<typeof setTimeout> | null = null;
  let chaosNoticeFadeTimer: ReturnType<typeof setTimeout> | null = null;
  function hideChaosNotice(fade = false): void {
    if (chaosNoticeTimer) clearTimeout(chaosNoticeTimer);
    chaosNoticeTimer = null;
    if (chaosNoticeFadeTimer) clearTimeout(chaosNoticeFadeTimer);
    chaosNoticeFadeTimer = null;
    if (chaosNoticeEl && fade && !chaosNoticeEl.hidden) {
      // v0.12.2: tự đóng bằng fade out thay vì biến mất đột ngột.
      chaosNoticeEl.classList.remove('show');
      chaosNoticeEl.classList.add('fading');
      chaosNoticeFadeTimer = setTimeout(() => {
        if (chaosNoticeEl) {
          chaosNoticeEl.hidden = true;
          chaosNoticeEl.classList.remove('fading');
        }
      }, 400);
    } else if (chaosNoticeEl) {
      chaosNoticeEl.hidden = true;
      chaosNoticeEl.classList.remove('show', 'fading');
    }
    view.clearChaosHighlights();
    view.clearChaosExecution();
    document
      .querySelectorAll('.erow.chaos-resource-flash')
      .forEach((el) => el.classList.remove('chaos-resource-flash'));
  }
  chaosCloseBtn?.addEventListener('click', () => hideChaosNotice(true));
  // v0.12.2: bấm ra ngoài thẻ hậu quả là đóng luôn; rê chuột/giữ trên thẻ
  // thì tạm dừng đếm tự đóng để đọc cho hết.
  document.addEventListener('pointerdown', (e) => {
    if (!chaosNoticeEl || chaosNoticeEl.hidden) return;
    if (!chaosNoticeEl.contains(e.target as Node)) hideChaosNotice(true);
  });
  chaosNoticeEl?.addEventListener('mouseenter', () => {
    if (chaosNoticeTimer) clearTimeout(chaosNoticeTimer);
    chaosNoticeTimer = null;
  });
  chaosNoticeEl?.addEventListener('mouseleave', () => {
    if (!chaosNoticeEl || chaosNoticeEl.hidden || chaosNoticeTimer) return;
    chaosNoticeTimer = setTimeout(() => hideChaosNotice(true), 2500);
  });

  function flashChaosResources(notice: ChaosNoticeContent): void {
    document
      .querySelectorAll('.erow.chaos-resource-flash')
      .forEach((el) => el.classList.remove('chaos-resource-flash'));
    for (const resource of notice.resources) {
      document
        .querySelector(`[data-resource="${resource.kind}-${resource.side}"]`)
        ?.classList.add('chaos-resource-flash');
    }
  }

  /**
   * v0.10.7: Kho trời — cột sáng hỗn mang đổ xuống thanh 🔮 của phe hưởng
   * lợi + số thực nhận bay lên tại thanh (thanh dâng khi đồng bộ state ở
   * khoảnh khắc va chạm). Năng lượng đại loạn: số ⚡ bay lên tại thanh ⚡.
   */
  function chaosResourceBeam(plan: ChaosFxPlan): void {
    const kind =
      plan.effect === 'kho-troi'
        ? 'spirit'
        : plan.effect === 'nang-luong-dai-loan'
          ? 'energy'
          : null;
    if (!kind) return;
    const row = document.querySelector(
      `[data-resource="${kind}-${plan.targetSide}"]`,
    ) as HTMLElement | null;
    if (!row) return;
    const rect = row.getBoundingClientRect();
    if (rect.width === 0) return;
    const cx = rect.left + rect.width / 2;
    if (kind === 'spirit' && plan.amount > 0) {
      const beam = document.createElement('div');
      beam.className = `chaos-resource-beam${plan.face === 'tails' ? ' tails' : ''}`;
      beam.setAttribute('aria-hidden', 'true');
      beam.style.left = `${cx}px`;
      beam.style.top = '0px';
      beam.style.height = `${Math.max(0, rect.top + rect.height / 2)}px`;
      document.body.appendChild(beam);
      setTimeout(() => beam.remove(), 1000);
    }
    const label = document.createElement('div');
    label.className = `chaos-resource-float${plan.face === 'tails' ? ' tails' : ''}`;
    label.setAttribute('aria-hidden', 'true');
    label.textContent =
      kind === 'spirit'
        ? plan.amount > 0
          ? `+${plan.amount}🔮`
          : '🔮 đầy trần'
        : plan.resourceAfter > plan.resourceBefore
          ? `⚡ ${plan.resourceBefore} → ${plan.resourceAfter}`
          : plan.resourceAfter < plan.resourceBefore
            ? `⚡ ${plan.resourceBefore} → 0`
            : `⚡ ${plan.resourceAfter}`;
    label.style.left = `${cx}px`;
    label.style.top = `${Math.max(4, rect.top - 30)}px`;
    document.body.appendChild(label);
    setTimeout(() => label.remove(), 1250);
  }

  interface EventNoticeContent {
    kicker: string;
    title: string;
    lines: string[];
    highlights: ChaosNoticeContent['highlights'];
    resources?: ChaosNoticeContent['resources'];
    durationMs: number;
  }

  function showEventNotice(notice: EventNoticeContent): void {
    view.showChaosHighlights(notice.highlights);
    if (notice.resources) {
      flashChaosResources({
        title: notice.title,
        lines: notice.lines,
        highlights: notice.highlights,
        resources: notice.resources,
      });
    }
    if (!chaosNoticeEl || !chaosTitleEl || !chaosBodyEl) return;
    if (chaosKickerEl) chaosKickerEl.textContent = notice.kicker;
    chaosTitleEl.textContent = notice.title;
    chaosBodyEl.replaceChildren(
      ...notice.lines.map((line) => {
        const li = document.createElement('li');
        li.textContent = line;
        return li;
      }),
    );
    chaosNoticeEl.hidden = false;
    chaosNoticeEl.scrollTop = 0;
    chaosNoticeEl.classList.remove('show', 'fading');
    void (chaosNoticeEl as HTMLElement).offsetWidth;
    chaosNoticeEl.classList.add('show');
    if (chaosNoticeTimer) clearTimeout(chaosNoticeTimer);
    chaosNoticeTimer = setTimeout(() => hideChaosNotice(true), notice.durationMs);
  }

  function legendEventText(ev: LegendEvent, text: string): string {
    return text.replaceAll('{branch}', branchLabelForView(ev.branch));
  }

  function legendEventsNotice(
    events: readonly LegendEvent[],
  ): EventNoticeContent | null {
    if (events.length === 0) return null;
    const hasTail = events.some(
      (e) => e.kind === 'tail-escape' || e.kind === 'tail-death',
    );
    return {
      kicker: 'THẦN THOẠI VỪA THỰC THI KHẢ NĂNG',
      title:
        events.length === 1
          ? legendEventText(events[0]!, events[0]!.title)
          : 'CÁC HẬU QUẢ THẦN THOẠI VỪA XẢY RA',
      lines:
        events.length === 1
          ? events[0]!.lines.map((line) => legendEventText(events[0]!, line))
          : events.flatMap((ev) => [
              legendEventText(ev, ev.title),
              ...ev.lines.map((line) => legendEventText(ev, line)),
            ]),
      highlights: events.flatMap((ev) => [...ev.highlights]),
      durationMs: hasTail || events.length > 1 ? 8500 : 6000,
    };
  }

  function showChaosNotice(
    events: readonly ChaosEvent[],
    isStage3 = false,
    legendEvents: readonly LegendEvent[] = [],
  ): void {
    const notice = chaosEventsNotice(events);
    const legendNotice = legendEventsNotice(legendEvents);
    if (!notice) {
      if (legendNotice) showEventNotice(legendNotice);
      return;
    }
    showEventNotice({
      kicker: isStage3
        ? 'HẬU QUẢ'
        : 'ĐẾ GIANG VỪA TÁC ĐỘNG LÊN BÀN CỜ',
      title: notice.title,
      lines: [
        ...notice.lines,
        ...(legendNotice
          ? legendEvents.flatMap((ev) => [
              legendEventText(ev, ev.title),
              ...ev.lines.map((line) => legendEventText(ev, line)),
            ])
          : []),
      ],
      highlights: [
        ...notice.highlights,
        ...(legendNotice?.highlights ?? []),
      ],
      resources: notice.resources,
      durationMs: 6000,
    });
  }

  // ——— v0.10.5: Đế Giang trình diễn 3 giai đoạn ———
  // 1) Dialog giữa màn hình công bố mặt/hiệu ứng sắp xảy ra.
  // 2) Dialog thu gọn xuống đáy, hiệu ứng diễn ra trực quan trên bàn
  //    TRƯỚC khi state mới được đồng bộ (quân bị hại tan, quân bị ném bay,
  //    quân hồi sinh hiện lên, thanh tài nguyên đổi).
  // 3) Thẻ hậu quả chi tiết như v0.10.2.
  // Dữ kiện Đế Giang lấy từ ChaosEvent; sự kiện thần thoại kèm theo lấy từ
  // LegendEvent mới của cùng hành động.
  type ChaosStageAction = 'next' | 'skip' | 'timeout' | 'cancel';
  let chaosStageGen = 0;
  let chaosStageWaiter: ((action: ChaosStageAction) => void) | null = null;
  let chaosStageTimer: ReturnType<typeof setTimeout> | null = null;
  let chaosPendingOnline = false;
  let chaosSkipNextOnline = false;
  // v0.12.2: tự phân giải Đế Giang — tới lượt chủ, chờ ngắn để giữ quyền
  // lăn thay thế rồi tự triển khai, không bắt bấm nút phân giải nữa.
  let chaosAutoTimer: ReturnType<typeof setTimeout> | null = null;
  let chaosAutoKey: string | null = null;
  function cancelChaosAuto(): void {
    if (chaosAutoTimer) clearTimeout(chaosAutoTimer);
    chaosAutoTimer = null;
    chaosAutoKey = null;
  }

  function chaosReducedMotion(): boolean {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  function settleChaosStage(action: ChaosStageAction): void {
    if (chaosStageTimer) clearTimeout(chaosStageTimer);
    chaosStageTimer = null;
    const waiter = chaosStageWaiter;
    chaosStageWaiter = null;
    waiter?.(action);
  }

  function waitChaosStage(
    ms: number,
    gen: number,
  ): Promise<ChaosStageAction> {
    if (gen !== chaosStageGen) return Promise.resolve('cancel');
    return new Promise((resolve) => {
      chaosStageWaiter = (action) => {
        resolve(gen === chaosStageGen ? action : 'cancel');
      };
      chaosStageTimer = setTimeout(() => settleChaosStage('timeout'), ms);
    });
  }



  // v0.12.2: dòng chữ nhẹ fade in/out báo Đế Giang chuẩn bị thi triển gì,
  // thay dialog chuẩn bị giữa màn hình. Bấm vào dòng chữ = bỏ qua trình diễn.
  function showChaosLine(text: string): void {
    if (!chaosLineEl) return;
    if (chaosLineTextEl) chaosLineTextEl.textContent = text;
    chaosLineEl.hidden = false;
    chaosLineEl.classList.remove('show', 'fading');
    void (chaosLineEl as HTMLElement).offsetWidth;
    chaosLineEl.classList.add('show');
  }
  function fadeChaosLine(): void {
    if (!chaosLineEl || chaosLineEl.hidden) return;
    chaosLineEl.classList.remove('show');
    chaosLineEl.classList.add('fading');
    setTimeout(() => {
      if (chaosLineEl) {
        chaosLineEl.hidden = true;
        chaosLineEl.classList.remove('fading');
      }
    }, 460);
  }
  function hideChaosLine(): void {
    if (chaosLineEl) {
      chaosLineEl.hidden = true;
      chaosLineEl.classList.remove('show', 'fading');
    }
  }
  chaosLineEl?.addEventListener('click', () => {
    if (chaosPendingOnline) {
      chaosSkipNextOnline = true;
      chaosPendingOnline = false;
      hideChaosLine();
      return;
    }
    settleChaosStage('skip');
  });



  function showChaosPendingOnline(): void {
    chaosPendingOnline = true;
    chaosSkipNextOnline = false;
    showChaosLine('Đế Giang chuẩn bị thi triển kỹ năng…');
  }

  function hideChaosStage(): void {
    if (chaosStageEl) {
      chaosStageEl.hidden = true;
      chaosStageEl.classList.remove('executing');
    }
    hideChaosLine();
  }

  function cancelChaosStage(): void {
    cancelChaosAuto();
    chaosStageGen += 1;
    chaosPendingOnline = false;
    chaosSkipNextOnline = false;
    settleChaosStage('cancel');
    hideChaosStage();
    view.clearChaosExecution();
  }

  chaosStageNextBtn?.addEventListener('click', () => {
    if (chaosPendingOnline) return;
    settleChaosStage('next');
  });
  chaosStageSkipBtn?.addEventListener('click', () => {
    if (chaosPendingOnline) {
      // Online: hành động đã gửi, không hủy được; ghi nhớ để snapshot tới
      // thì nhảy thẳng tới thẻ hậu quả.
      chaosSkipNextOnline = true;
      chaosPendingOnline = false;
      hideChaosStage();
      return;
    }
    settleChaosStage('skip');
  });

  /**
   * Trình diễn một lần phân giải Đế Giang. `syncAftermath` là điểm duy nhất
   * đồng bộ state mới + nhật ký + HUD, được gọi ở khoảnh khắc va chạm của
   * giai đoạn 2 (hoặc ngay khi người chơi bỏ qua). Trả false nếu bị hủy bởi
   * ván mới/nạp state/reconnect — nơi gọi không được chạy tiếp lượt cũ.
   */
  async function presentChaosSequence(
    fresh: readonly ChaosEvent[],
    syncAftermath: () => void,
    legendEvents: readonly LegendEvent[] = [],
    ownerNormalPieces: readonly Pos[] = [],
  ): Promise<boolean> {
    const flip = fresh.find((e) => e.kind === 'flip');
    if (!flip) {
      syncAftermath();
      showChaosNotice(fresh, false, legendEvents);
      return true;
    }
    const prep = chaosPreparationNotice(flip);
    const notice = chaosEventsNotice(fresh);
    const plan = chaosExecutionPlan(fresh, ownerNormalPieces);
    if (!prep || !notice) {
      syncAftermath();
      showChaosNotice(fresh, true, legendEvents);
      return true;
    }

    const gen = ++chaosStageGen;
    const reduced = chaosReducedMotion();
    let skipAll = chaosSkipNextOnline;
    chaosSkipNextOnline = false;
    chaosPendingOnline = false;
    hideChaosNotice();

    if (!skipAll) {
      // v0.12.2: thông báo nhẹ fade in/out + nhiễu sóng, không dialog chặn.
      showChaosLine(
        `Đế Giang chuẩn bị thi triển: ${prep.effectLabel} (${prep.faceLabel})`,
      );
      audio.play('summon');
      const action = await waitChaosStage(reduced ? 700 : 1500, gen);
      if (action === 'cancel' || gen !== chaosStageGen) return false;
      skipAll = action === 'skip';
      fadeChaosLine();
    }

    if (!skipAll) {
      view.markChaosExecution(notice.highlights);
      flashChaosResources(notice);
      if (plan) view.playChaosExecution(plan, 'charge');
      const charge = await waitChaosStage(reduced ? 260 : 540, gen);
      if (charge === 'cancel' || gen !== chaosStageGen) return false;
      skipAll = charge === 'skip';
    }

    if (!skipAll) {
      const thrown =
        flip.kind === 'flip' ? flip.detail.thrown : undefined;
      if (thrown) {
        audio.play('capture');
        if (plan) view.playChaosExecution(plan, 'impact');
        const thrownWait = waitChaosStage(reduced ? 300 : 780, gen);
        const thrownAction = await Promise.race([
          view
            .animateChaosThrow(thrown.from, thrown.to, thrown.died, {
              source: plan?.legendAt,
              face: plan?.face,
              cause: thrown.cause,
            })
            .then(() => 'timeout' as ChaosStageAction),
          thrownWait,
        ]);
        // Nếu animation kết thúc trước timer, gỡ waiter để nút bấm ở nhịp
        // sau không resolve nhầm promise đã qua.
        if (chaosStageTimer) clearTimeout(chaosStageTimer);
        chaosStageTimer = null;
        chaosStageWaiter = null;
        if (thrownAction === 'cancel' || gen !== chaosStageGen) return false;
        skipAll = thrownAction === 'skip';
        view.impactChaosExecution(notice.highlights);
      } else {
        if (plan) {
          view.playChaosExecution(plan, 'impact');
          chaosResourceBeam(plan);
        }
        view.impactChaosExecution(notice.highlights);
        audio.play(
          notice.highlights.some((h) => h.kind === 'harm')
            ? 'capture'
            : 'transformation',
        );
        const impact = await waitChaosStage(reduced ? 300 : 740, gen);
        if (impact === 'cancel' || gen !== chaosStageGen) return false;
        skipAll = impact === 'skip';
      }
    }

    if (gen !== chaosStageGen) return false;
    syncAftermath();
    view.clearChaosExecution(true);
    const arrivals = notice.highlights
      .filter((h) => h.kind === 'benefit')
      .map((h) => ({ c: h.c, r: h.r }));
    if (arrivals.length > 0) view.flashChaosArrivals(arrivals);
    if (plan && plan.revived.length > 0) {
      view.playChaosExecution(plan, 'arrive');
    }

    if (!skipAll) {
      const settle = await waitChaosStage(reduced ? 180 : 430, gen);
      if (settle === 'cancel' || gen !== chaosStageGen) return false;
    }

    hideChaosStage();
    showChaosNotice(fresh, true, legendEvents);
    return true;
  }

  // ——— Cẩm nang (v0.2): tạo lười ở lần mở đầu tiên ———
  let book: BookModal | null = null;
  function openBook(): void {
    book ??= createBook();
    book.open('overview');
  }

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
  /** Quân vừa click/xem gần nhất — nút ⓘ ngoài bàn mở lại đúng quân này. */
  let lastInfoPiece: { slug: string; side: Side } | null = null;
  let tfForm: string | null = null;
  /**
   * v0.5.1 (E3): id quân → hình biến hình gần nhất của nó, ghi ở lớp trình
   * diễn mỗi khi một nước biến hình được áp (người chơi / bot / snapshot
   * online đều qua doTransform). syncBoard chỉ hiện hình quân đích khi id
   * còn nằm trong state.exhausted — đúng khoảng "biến hình + kiệt sức";
   * hết kiệt sức là tự dọn mục và figure trở lại hình thú. Engine không
   * lưu hình đang mang (nước biến hình là tức thời) nên đây là dữ liệu
   * hiển thị thuần; nạp state từ ngoài (loadState/reconnect) thì bản đồ
   * trống và quân kiệt sức hiện hình thú như trước v0.5.1.
   */
  const lastFormByPieceId = new Map<string, string>();
  /** Chế độ chọn đích đang mở (triệu hồi / kỹ năng cần chọn ô): ô → hành động hoặc bước tiếp. */
  let targeting: { map: Map<string, Action | (() => void)> } | null = null;
  /**
   * v0.10.5: chỉ dẫn từng bước thống nhất cho mọi kỹ năng nhiều bước.
   * `step/total` hiện thành huy hiệu "Bước x/y"; `title` là việc phải làm
   * NGAY BÂY GIỜ; `detail` là điều kiện/hậu quả cần biết trước khi bấm.
   * Dọn cùng targeting ở cancelTargeting/resetInteraction.
   */
  interface StepGuide {
    step: number;
    total: number;
    title: string;
    detail: string;
  }
  let targetingGuide: StepGuide | null = null;
  // v0.11.3: đang chọn HƯỚNG đoạn bờ thủy triều (sau khi chọn tâm đoạn).
  let floodChoice: { legend: PieceState; center: Pos } | null = null;

  function guideText(guide: StepGuide): string {
    return `Bước ${guide.step}/${guide.total} — ${guide.title}. ${guide.detail}`;
  }
  /**
   * v0.8.0: các listener rê chuột xem trước rừng 5×5 đang gắn lên ô tâm
   * rừng ứng viên — gỡ sạch khi hủy/hoàn tất bước chọn tâm rừng.
   */
  let forestPreviewCleanups: (() => void)[] = [];
  /** Luồng triệu hồi Phượng nhiều bước (chọn hồi sinh → ô đáp → ô đặt quân hồi sinh). */
  let summonFlow: {
    species: string;
    reviveSpecies: string | null;
    spawnAt: Pos | null;
  } | null = null;
  /**
   * v0.2.1: vị trí Rồng đang mở LỰA CHỌN CHẾ ĐỘ phun lửa trong thanh kỹ năng
   * (chưa chọn chế độ thì chỉ hiện nút "Phun lửa"); null = chưa mở lựa chọn.
   */
  let fireChoice: Pos | null = null;
  /** v0.12.0: tế đàn đã chọn cho Djinn, đang chờ chọn điều ước. */
  let djinnSpawn: Pos | null = null;
  /** v0.12.0: đồng hồ đếm ngược trả lời câu đố Nhân Sư (30 giây). */
  let riddleTimer: ReturnType<typeof setInterval> | null = null;
  let riddleShownKey: string | null = null;
  let riddleDeadline = 0;
  /**
   * v0.6.2: nút chọn lửa đang được XEM TRƯỚC (hover/focus) — dùng làm khóa
   * để sự kiện rời chuột/mất focus của nút CŨ không xóa nhầm preview của
   * nút MỚI khi người chơi di chuyển thẳng giữa các nút.
   */
  let firePreviewBtn: HTMLElement | null = null;
  /**
   * v0.3: khóa XÁC NHẬN Ô CHÁY đang "gài" — người chơi đã bấm 1 lần vào ô đích
   * đang cháy (đã nhận toast cảnh báo) và phải bấm LẦN 2 đúng ô đó mới đi vào
   * thật. Khóa dạng "move:c,r>c,r" / "tf:form:c,r>c,r" / "cell:c,r".
   */
  let burnArm: string | null = null;

  /** Ô (c, r) có đang cháy trong state hiện tại không (lửa Rồng kéo dài, v0.3). */
  function isBurningCell(c: number, r: number): boolean {
    return state.burning.some((b) => b.c === c && b.r === r);
  }

  /**
   * Cổng xác nhận ô cháy (v0.3): trả true = cứ đi tiếp; false = vừa cảnh báo
   * xong, chặn nước đi lần này. Quân được BẢO VỆ TUYỆT ĐỐI bước vào ô cháy vô
   * sự nên nơi gọi tự bỏ qua cổng khi quân được bảo vệ.
   */
  function burnConfirm(key: string): boolean {
    if (burnArm === key) {
      burnArm = null;
      return true;
    }
    burnArm = key;
    showToast('Ô đang cháy — quân bước vào sẽ bị tiêu diệt ngay! Bấm lại vào ô đó để xác nhận.');
    return false;
  }
  /**
   * v0.2.2: mốc thời gian (Date.now) mà các cú click vào thẻ thần thoại bị NUỐT —
   * đặt khi NHẤN GIỮ thẻ thần thoại trên mobile vừa mở drawer thông tin, để cú
   * click theo sau pointerup không chạy tiếp luồng triệu hồi / toast.
   */
  let legendLpSwallowUntil = 0;
  /** Khóa ván đã phát tiếng thắng/thua (tránh phát lại mỗi lần render). */
  let endSoundKey: string | null = null;
  /**
   * v0.7.0 (Thần Thoại): cờ điểm chuyển ĐÃ được thông báo cho người chơi —
   * banner + dòng nhật ký chỉ hiện MỘT lần khi cờ vừa lật trong ván này.
   */
  let seenEscalated = false;

  // ——— Người vs Máy (GĐ4): bot cầm Đỏ, suy nghĩ trong Web Worker qua BotClient ———
  const botClient = new BotClient();
  let opponent: 'human' | 'bot' | 'online' = 'human';
  let botLevel: BotLevelKey = 'vua';
  let botThinking = false;
  /** Thế hệ yêu cầu bot: tăng mỗi lần hủy (ván mới/hoàn tác) để bỏ kết quả lỗi thời. */
  let botGen = 0;

  // ——— Chơi online (v0.4): server-authoritative qua Worker + Durable Object.
  // Client chỉ GỬI Action; snapshot từ máy chủ là nguồn sự thật. Các hàm do*
  // được dùng lại để TRÌNH DIỄN hành động từ snapshot (tham số presetNext),
  // nên hiệu ứng/nhật ký/âm thanh online đi đúng đường như offline. ———
  let online: OnlineClient | null = null;
  /** Ghế của người chơi này trong phòng online ('m' = Xanh chủ phòng, 'o' = Đỏ khách). */
  let mySide: Side | null = null;
  let roomCode = '';
  /** Đã vào phòng trong phiên này chưa (phân biệt reconnect giữa chừng với vào lần đầu). */
  let onlineEntered = false;
  /** Đang chờ snapshot xác nhận cho hành động vừa gửi — khóa thao tác thêm. */
  let netPending = false;
  /** Snapshot đầu tiên sau mỗi lần (re)kết nối phải ĐỒNG BỘ TOÀN BỘ, không trình diễn. */
  let netNeedsSync = true;
  let netSeq = -1;
  let netActionSeq = -1;
  let onlineResult: RoomResult | null = null;
  let rematchOfferState: Record<Side, boolean> = { m: false, o: false };
  let presence: Record<Side, boolean> = { m: false, o: false };
  let disconnectedSince: Record<Side, number | null> = { m: null, o: null };
  let onlineNames: Record<Side, string> = { m: '', o: '' };
  let onlineConnected = false;
  /** Chuỗi promise để trình diễn snapshot theo đúng thứ tự (chờ animation xong). */
  let netChain: Promise<void> = Promise.resolve();
  let onlineUiTimer: ReturnType<typeof setInterval> | null = null;
  let endOnlineSoundKey: string | null = null;

  const posKey = (c: number, r: number): string => `${c},${r}`;

  // v0.12.0 — SƯƠNG Thần Sương: người xem hiện tại (online: ghế mình;
  // vs Máy: người Xanh; 2 người cùng máy: phe tới lượt). displayState là
  // bản đã lọc sương để VẼ; state đầy đủ vẫn là nguồn luật offline.
  function viewerSide(): Side {
    if (online && mySide) return mySide;
    if (opponent === 'bot') return 'm';
    return state.turn;
  }
  function fogOwnerForViewer(): Side | null {
    return fogOwnerAgainst(state, viewerSide());
  }
  function displayState(): GameState {
    const viewer = viewerSide();
    return isFogged(state, viewer) ? filterStateForViewer(state, viewer) : state;
  }
  function syncFogBanner(): void {
    const el = $('fogBanner');
    if (!el) return;
    const owner = fogOwnerForViewer();
    el.hidden = !owner;
    if (owner) {
      el.textContent =
        `SƯƠNG MÙ của ${SIDE_LABEL[owner]} — bạn chỉ thấy quân của mình. ` +
        'Chỉ Kỳ Lân giải được sương (ngoài hết hạn/bị hạ).';
    }
  }

  /** Nhật ký hành động của chủ sương bị che thành dòng chung chung. */
  function actorLogText(before: GameState, actor: Side, text: string): string {
    const foe = actor === 'm' ? 'o' : 'm';
    return fogOwnerAgainst(before, foe) === actor
      ? `${SIDE_LABEL[actor]} hành động trong sương mù`
      : text;
  }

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
          : online && mySide
            ? state.turn === mySide
              ? `Lượt của bạn (${SIDE_LABEL[state.turn]})`
              : `Lượt của đối thủ (${SIDE_LABEL[state.turn]})`
            : `Lượt của ${SIDE_LABEL[state.turn]}`;
    }
    if (modeText) {
      const modeLabel =
        state.mode === 'than-thoai'
          ? 'Thần Thoại'
          : isFullMode(state.mode)
            ? 'Beastmorph'
            : 'Cổ điển';
      modeText.textContent =
        opponent === 'bot'
          ? `${modeLabel} · Người vs Máy (${LEVEL_LABEL[botLevel]})`
          : opponent === 'online'
            ? `${modeLabel} · Online · Phòng ${roomCode}`
            : `${modeLabel} · 2 người cùng máy`;
    }
  }

  function renderEnergy(): void {
    if (energyPanel) {
      // Chế độ Cổ điển: ẩn hẳn thanh năng lượng/linh khí (luật cổ điển không có)
      energyPanel.hidden = !isFullMode(state.mode);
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
    // Chip tài nguyên gọn ở thanh trên: số của phe ĐANG tới lượt
    if (resText) {
      resText.textContent =
        isFullMode(state.mode)
          ? `⚡ ${state.energy[state.turn]}/${rules.energy.max} · 🔮 ${state.spirit[state.turn]}/${rules.spirit.max}`
          : 'Luật cổ điển';
    }
    if (resChip) resChip.classList.toggle('dim', !isFullMode(state.mode));
  }

  function refreshTfBtn(): void {
    if (!tfBtn) return;
    const p = selected ? pieceAt(state, selected.c, selected.r) : undefined;
    const exhaustedSel = p ? state.exhausted.includes(p.id) : false;
    const gate = deGiangGatePiece(state);
    const can =
      !gate &&
      isFullMode(state.mode) &&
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
    tfBtn.title = gate
      ? 'Lượt này thuộc về Đế Giang — chỉ tự phân giải hoặc lăn chính nó'
      : exhaustedSel
      ? 'Quân này đang kiệt sức — không đi được ở lượt này'
      : !isFullMode(state.mode)
        ? 'Biến hình chỉ có ở chế độ Beastmorph'
        : state.energy[state.turn] < MIN_TF_COST
          ? `Cần ít nhất ⚡${MIN_TF_COST} để biến hình`
          : 'Bước 1/3 — Bấm Biến hình, rồi chọn hình và ô đích (⚡ về 0 sau khi dùng)';
  }

  // ——— Nút ⓘ Thông tin ngoài bàn (v0.10.0, mọi khổ màn) ———
  // v0.10.1: click quân không tự mở drawer nữa ở mọi khổ màn — nút này là
  // đường xem thông tin chính (mobile thêm nhấn giữ). Nút luôn hiện ở
  // thanh tác vụ: mở/đóng drawer của quân đang chọn, hoặc quân vừa
  // click/xem gần nhất nếu không còn lựa chọn.
  function infoTarget(): { slug: string; side: Side } | null {
    if (selected) return { slug: selected.slug, side: selected.side };
    if (lastInfoPiece) return lastInfoPiece;
    if (view.drawer.currentSlug && view.drawer.currentSide) {
      return { slug: view.drawer.currentSlug, side: view.drawer.currentSide };
    }
    return null;
  }
  function refreshInfoBtn(): void {
    if (!infoBtn) return;
    const target = infoTarget();
    infoBtn.hidden = false;
    infoBtn.disabled = !target;
    infoBtn.setAttribute(
      'aria-pressed',
      String(!!target && view.drawer.isOpen && view.drawer.currentSlug === target.slug),
    );
    infoBtn.title = target
      ? `Xem thông tin ${pieceName(target.slug)} (bấm lại để đóng)`
      : 'Bấm vào một quân cờ trước, rồi dùng nút này để xem thông tin';
  }

  function refreshConvertBtn(): void {
    if (!convertBtn) return;
    const cost = rules.spirit.gain.convertEnergyToSpirit.energy;
    const gate = deGiangGatePiece(state);
    const can =
      !gate &&
      isFullMode(state.mode) &&
      !state.winner &&
      !animating &&
      !botThinking &&
      state.energy[state.turn] >= cost &&
      state.spirit[state.turn] < rules.spirit.max;
    convertBtn.disabled = !can;
    convertBtn.title =
      !isFullMode(state.mode)
        ? 'Đổi năng lượng chỉ có ở chế độ Beastmorph'
        : state.spirit[state.turn] >= rules.spirit.max
          ? 'Linh khí đã đầy'
          : state.energy[state.turn] < cost
            ? `Cần ⚡${cost} để đổi 1 linh khí`
            : 'Đổi 2 năng lượng lấy 1 linh khí — thao tác miễn phí, không tốn lượt';
  }

  /**
   * v0.2.2: nhấn giữ (~450ms) trên thẻ thần thoại ở mobile → mở drawer thông
   * tin thần thoại đó. Tap thường của thẻ KHÔNG mở drawer (tap = bắt đầu luồng
   * triệu hồi / toast thiếu 🔮 như cũ ở mọi viewport) nên chỉ cần thêm đường
   * nhấn giữ này cho mobile; cú click theo sau khi nhấn giữ bị nuốt qua
   * `legendLpSwallowUntil`. Hủy khi nhả sớm / di chuyển quá ngưỡng / rời thẻ.
   */
  function armLegendLongPress(
    slot: HTMLButtonElement,
    slug: string,
    side: Side,
  ): void {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let ox = 0;
    let oy = 0;
    const cancel = (): void => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    slot.addEventListener('pointerdown', (e) => {
      if (!isMobileViewport()) return;
      ox = e.clientX;
      oy = e.clientY;
      cancel();
      timer = setTimeout(() => {
        timer = null;
        legendLpSwallowUntil = Date.now() + 700;
        lastInfoPiece = { slug, side };
        view.drawer.open(slug, side);
        refreshInfoBtn();
      }, 450);
    });
    slot.addEventListener('pointermove', (e) => {
      if (timer !== null && Math.hypot(e.clientX - ox, e.clientY - oy) > 10) {
        cancel();
      }
    });
    slot.addEventListener('pointerup', cancel);
    slot.addEventListener('pointercancel', cancel);
    slot.addEventListener('pointerleave', cancel);
  }

  // ——— Thanh thần thoại NGANG (v0.2): 6 ô theo phe đang tới lượt ———
  function renderLegendBar(): void {
    if (legendPanel) legendPanel.hidden = !isFullMode(state.mode);
    if (!legendSlots || !isFullMode(state.mode)) return;
    const side = state.turn;
    if (legendTitle) {
      legendTitle.textContent = `THẦN THOẠI — LƯỢT ${SIDE_LABEL[side].toUpperCase()}`;
    }
    legendSlots.innerHTML = '';
    // v0.12.0: người xem đang bị sương và chưa tới lượt mình — thanh thần
    // thú của chủ sương bị che để không lộ loài đã dùng/còn lại.
    if (fogOwnerForViewer() && side !== viewerSide()) {
      const fog = document.createElement('div');
      fog.className = 'lgslot lack';
      fog.textContent = 'Sương mù che phủ — không thấy thần thoại của đối thủ';
      legendSlots.appendChild(fog);
      return;
    }
    // v0.7.0: giới hạn thần thoại trên bàn theo thời điểm (Thần Thoại: 1 trước
    // điểm chuyển, 2 sau; hai chế độ còn lại luôn 1 — đọc từ engine/config).
    const sideLegendCount = state.pieces.filter(
      (p) => p.kind === 'legend' && p.side === side,
    ).length;
    const sideHasLegend =
      sideLegendCount >= maxLegendsOnBoard(state.mode, state.escalated ?? false);
    const gate = deGiangGatePiece(state);
    const ancientLocked =
      state.mode === 'than-thoai' && !state.escalated
        ? new Set(ancientLegendSlugs())
        : new Set<string>();
    // v0.11.4: loài tạm ngưng (Thương Long) ẩn khỏi thanh triệu hồi.
    const disabledLegends = new Set(disabledLegendSlugs());
    for (const [slug, def] of Object.entries(rules.legends)) {
      if (disabledLegends.has(slug)) continue;
      const onBoard = state.pieces.find(
        (p) => p.kind === 'legend' && p.side === side && p.slug === slug,
      );
      const used = state.summonedSpecies[side].includes(slug);
      const lack = def.cost - state.spirit[side];
      const slot = document.createElement('button');
      slot.className = 'lgslot';
      slot.dataset.species = slug;
      const img = document.createElement('img');
      img.src = `assets/legends/${slug}_${side === 'o' ? 'front' : 'back'}_${side}.png?v=5`;
      img.alt = def.name;
      const nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = def.name;
      const meta = document.createElement('span');
      meta.className = 'meta';
      meta.textContent = slug === 'de-giang' ? `🔮${def.cost} · ?` : `🔮${def.cost} · ${elementName(def.element)}`;
      const st = document.createElement('span');
      st.className = 'st';
      slot.append(img, nm, meta, st);
      if (gate && !onBoard && !used) {
        slot.classList.add('lack');
        st.textContent = 'lượt Đế Giang';
        slot.disabled = !!state.winner || animating || botThinking;
        armLegendLongPress(slot, slug, side);
        slot.addEventListener('click', () => {
          if (Date.now() < legendLpSwallowUntil) return;
          lastInfoPiece = { slug, side };
          refreshInfoBtn();
          showToast('Lượt này thuộc về Đế Giang — chỉ tự phân giải hoặc lăn chính nó.');
        });
      } else if (onBoard) {
        slot.classList.add('onboard');
        st.textContent = `⏳ ${onBoard.lifetimeLeft ?? 0}`;
        // v0.9.0: thẻ Hồ Ly đang trên bàn hiện thêm số đuôi thế mạng.
        if (slug === 'ho-ly') {
          st.textContent += ` · đuôi ×${onBoard.tailsLeft ?? 3}`;
        }
        slot.disabled = true;
      } else if (used) {
        slot.classList.add('used');
        st.textContent = 'đã dùng';
        slot.disabled = true;
      } else if (sideHasLegend) {
        slot.classList.add('lack');
        st.textContent = 'đang có thần thoại';
        slot.disabled = true;
      } else if (ancientLocked.has(slug)) {
        // v0.7.0: CỔ THẦN khóa trước điểm chuyển — ô vẫn bấm được để báo lý do.
        slot.classList.add('lack');
        slot.dataset.locked = 'ancient';
        st.textContent = '🔒 cổ thần';
        slot.disabled = !!state.winner || animating || botThinking;
        armLegendLongPress(slot, slug, side);
        slot.addEventListener('click', () => {
          if (Date.now() < legendLpSwallowUntil) return; // vừa nhấn giữ xem thông tin
          lastInfoPiece = { slug, side };
          refreshInfoBtn();
          showToast(
            `${def.name} là CỔ THẦN — chỉ triệu hồi được sau ĐIỂM CHUYỂN ` +
              '(khi thần thoại đầu tiên rời bàn).',
          );
        });
      } else if (lack > 0) {
        // Thiếu 🔮: ô vẫn bấm được để game báo lý do bằng toast (không khóa cứng)
        slot.classList.add('lack');
        st.textContent = `thiếu ${lack}🔮`;
        slot.disabled = !!state.winner || animating || botThinking;
        armLegendLongPress(slot, slug, side);
        slot.addEventListener('click', () => {
          if (Date.now() < legendLpSwallowUntil) return; // vừa nhấn giữ xem thông tin
          lastInfoPiece = { slug, side };
          refreshInfoBtn();
          showToast(
            `Chưa đủ 🔮 để triệu hồi ${def.name} — còn thiếu ${lack}🔮 (đang có ${state.spirit[side]}🔮).`,
          );
        });
      } else {
        slot.classList.add('avail');
        st.textContent = 'bấm để triệu hồi';
        slot.title = `Bước 1 — Bấm để bắt đầu triệu hồi ${def.name}; game sẽ chỉ dẫn từng bước tiếp theo.`;
        slot.disabled = !!state.winner || animating || botThinking;
        armLegendLongPress(slot, slug, side);
        slot.addEventListener('click', () => {
          if (Date.now() < legendLpSwallowUntil) return; // vừa nhấn giữ xem thông tin
          lastInfoPiece = { slug, side };
          refreshInfoBtn();
          startSummonTargeting(slug);
        });
      }
      legendSlots.appendChild(slot);
    }
  }

  // ——— Thanh triệu hồi Phượng nhiều bước (chọn quân hồi sinh) ———
  function renderSummonBar(): void {
    if (!summonbar) return;
    summonbar.innerHTML = '';
    if (!summonFlow || summonFlow.reviveSpecies !== null || summonFlow.spawnAt) {
      summonbar.hidden = true;
      return;
    }
    appendStepGuide(summonbar, {
      step: 1,
      total: 3,
      title: 'Chọn quân thường đã mất để Phượng Hoàng hồi sinh kèm',
      detail:
        'Sau đó bạn sẽ chọn tế đàn cho Phượng Hoàng rồi chọn nơi đặt quân cờ hồi sinh. Chọn Không hồi sinh nếu chỉ muốn triệu hồi Phượng Hoàng.',
    });
    const lost = [...new Set(state.lostPieces[state.turn])];
    for (const slug of lost) {
      const b = document.createElement('button');
      b.textContent = pieceName(slug);
      b.dataset.reviveSpecies = slug;
      b.addEventListener('click', () => pickReviveSpecies(slug));
      summonbar.appendChild(b);
    }
    const none = document.createElement('button');
    none.textContent = 'Không hồi sinh';
    none.dataset.reviveSpecies = '';
    none.addEventListener('click', () => pickReviveSpecies(null));
    summonbar.appendChild(none);
    const cancel = document.createElement('button');
    cancel.textContent = 'Hủy';
    cancel.addEventListener('click', () => cancelSummonFlow());
    summonbar.appendChild(cancel);
    summonbar.hidden = false;
  }

  /** v0.8.0: gỡ listener xem trước rừng + xóa lớp xem trước trên bàn. */
  function clearForestPreviewListeners(): void {
    for (const off of forestPreviewCleanups) off();
    forestPreviewCleanups = [];
    view.clearForestPreview();
  }

  function cancelSummonFlow(): void {
    summonFlow = null;
    djinnSpawn = null;
    targetingGuide = null;
    clearForestPreviewListeners();
    if (summonbar) summonbar.hidden = true;
    if (targeting) {
      targeting = null;
      view.clearHighlights();
    }
    renderSkillbar();
  }

  /** Sau khi chọn quân hồi sinh (hoặc không): mở bước chọn ô Phượng đáp. */
  function pickReviveSpecies(slug: string | null): void {
    if (!summonFlow) return;
    summonFlow.reviveSpecies = slug;
    if (summonbar) summonbar.hidden = true;
    const species = summonFlow.species;
    const actions = legalActions(state).filter(
      (a): a is SummonAction =>
        a.type === 'summon' &&
        a.species === species &&
        (slug === null ? !a.revive : a.revive?.species === slug),
    );
    if (slug === null) {
      targetingGuide = {
        step: 2,
        total: 2,
        title: 'Chọn tế đàn cho Phượng Hoàng xuất hiện',
        detail:
          'Bạn đã chọn không hồi sinh. Bấm một ô tế đàn sáng vàng của phe mình; triệu hồi tốn lượt và trừ linh khí ngay.',
      };
      startCellTargeting(actions);
      return;
    }
    // Bước 2: chọn ô đáp — mỗi ô là một bước tiếp (không phải hành động hoàn chỉnh)
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    const seen = new Set<string>();
    for (const a of actions) {
      const k = posKey(a.at.c, a.at.r);
      if (seen.has(k)) continue;
      seen.add(k);
      cells.push(a.at);
      map.set(k, () => pickReviveCell(a.at));
    }
    targeting = { map };
    targetingGuide = {
      step: 2,
      total: 3,
      title: 'Chọn tế đàn cho Phượng Hoàng xuất hiện',
      detail: `Bấm một ô tế đàn sáng vàng của phe mình. Sau đó bạn sẽ chọn nơi đặt ${pieceName(slug)} hồi sinh.`,
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** Sau khi chọn ô Phượng đáp: mở bước chọn ô đặt quân hồi sinh. */
  function pickReviveCell(spawnAt: Pos): void {
    if (!summonFlow || !summonFlow.reviveSpecies) return;
    summonFlow.spawnAt = spawnAt;
    const slug = summonFlow.reviveSpecies;
    const species = summonFlow.species;
    const actions = legalActions(state).filter(
      (a): a is SummonAction =>
        a.type === 'summon' &&
        a.species === species &&
        a.at.c === spawnAt.c &&
        a.at.r === spawnAt.r &&
        a.revive?.species === slug,
    );
    if (actions.length > 0) {
      // Ô sáng là ô ĐẶT quân hồi sinh (revive.at), không phải ô Phượng đáp
      const map = new Map<string, Action | (() => void)>();
      const cells: Pos[] = [];
      const seen = new Set<string>();
      for (const a of actions) {
        const cell = a.revive!.at;
        const k = posKey(cell.c, cell.r);
        if (seen.has(k)) continue;
        seen.add(k);
        map.set(k, a);
        cells.push(cell);
      }
      targeting = { map };
      targetingGuide = {
        step: 3,
        total: 3,
        title: 'Chọn nơi đặt quân cờ hồi sinh',
        detail: `Bấm ô sáng vàng để đặt ${pieceName(slug)}: chỉ ô trống ở nửa bàn của phe mình, không phải sông/nước dâng và không trùng ô Phượng Hoàng. Quân này được bảo vệ tuyệt đối khi Phượng còn trên bàn.`,
      };
      view.highlightCells(cells, true);
      renderSkillbar();
      return;
    }
    if (actions.length === 0) {
      // Dự phòng: dùng reviveCells của engine (trừ ô Phượng đáp)
      const cells = reviveCells(state, state.turn).filter(
        (cell) => !(cell.c === spawnAt.c && cell.r === spawnAt.r),
      );
      const map = new Map<string, Action | (() => void)>();
      for (const cell of cells) {
        map.set(posKey(cell.c, cell.r), {
          type: 'summon',
          species,
          at: spawnAt,
          revive: { species: slug, at: cell },
        } satisfies SummonAction);
      }
      targeting = { map };
      targetingGuide = {
        step: 3,
        total: 3,
        title: 'Chọn nơi đặt quân cờ hồi sinh',
        detail: `Bấm ô sáng vàng để đặt ${pieceName(slug)}: chỉ ô trống ở nửa bàn của phe mình, không phải sông/nước dâng và không trùng ô Phượng Hoàng. Quân này được bảo vệ tuyệt đối khi Phượng còn trên bàn.`,
      };
      view.highlightCells(cells, true);
      renderSkillbar();
      return;
    }
    startCellTargeting(actions);
  }

  // ——— A2 (v0.5): nhãn nhánh THEO GÓC NHÌN của người đang xem ———
  // Nhánh sông L/R là tọa độ TUYỆT ĐỐI của bàn; ở góc nhìn Đỏ (bàn lật 180°
  // từ v0.4.2) trái/phải trên MÀN HÌNH đảo ngược — nhãn phải dịch qua
  // viewSide rồi mới tra bảng nhãn. HÀNH ĐỘNG gửi đi vẫn giữ tọa độ tuyệt
  // đối (dataset.branch / a.branch không đổi) — chỉ chữ hiển thị đổi, để
  // người chơi Đỏ bấm "nhánh Phải" là đúng nhánh họ THẤY ở phải.
  // (v0.6: nhãn hướng phun lửa đã bỏ cùng chế độ Đường thẳng.)
  function branchLabelForView(branch: string | undefined): string {
    if (!branch) return '';
    const shown =
      view.getViewSide() === 'o' ? (branch === 'L' ? 'R' : 'L') : branch;
    return BRANCH_LABEL[shown] ?? '';
  }

  /**
   * v0.6.2: các ô mà một lựa chọn phun lửa `a` SẼ quét — tính THUẦN ở tầng
   * UI để XEM TRƯỚC khi rê chuột/focus nút chọn lửa (không sinh action,
   * không đổi luật). Hình học KHỚP engine (apply.ts, case 'phun-lua'):
   * Đốt xung quanh = 8 ô kề; Đường thẳng = MỘT dải rộng
   * fireBreath.crossWidth (config, hiện 3) chạy suốt bàn theo hướng đã
   * chọn, Rồng ở tâm dải, dải tự cắt ở biên; ô của chính Rồng KHÔNG nằm
   * trong vùng lửa.
   */
  function firePreviewCells(a: SkillAction): Pos[] {
    const { c, r } = a.at;
    // v0.7.0: dải lửa chạy theo kích thước bàn của chế độ đang chơi.
    const prof = boardProfile(state.mode);
    const out: Pos[] = [];
    const push = (cc: number, rr: number): void => {
      if (cc < 0 || cc >= prof.cols || rr < 0 || rr >= prof.rows) return;
      if (cc === c && rr === r) return; // ô của chính Rồng
      out.push({ c: cc, r: rr });
    };
    if (a.mode === 'duong-thang') {
      const width = legendDetailNumber('rong', 'fireBreath', 'crossWidth') ?? 3;
      const half = Math.floor(width / 2);
      if (a.dir === 'ngang') {
        for (let dr = -half; dr <= half; dr++)
          for (let cc = 0; cc < prof.cols; cc++) push(cc, r + dr);
      } else {
        for (let dc = -half; dc <= half; dc++)
          for (let rr = 0; rr < prof.rows; rr++) push(c + dc, rr);
      }
    } else {
      for (let dc = -1; dc <= 1; dc++)
        for (let dr = -1; dr <= 1; dr++) {
          if (dc === 0 && dr === 0) continue;
          push(c + dc, r + dr);
        }
    }
    return out;
  }

  /** v0.6.2: hiện xem trước vùng lửa cho nút đang hover/focus. */
  function showFirePreview(btn: HTMLElement, a: SkillAction): void {
    firePreviewBtn = btn;
    view.previewFireCells(firePreviewCells(a));
  }

  /** v0.6.2: ẩn xem trước — chỉ khi nó thuộc về chính nút vừa rời. */
  function hideFirePreview(btn: HTMLElement): void {
    if (firePreviewBtn !== btn) return;
    firePreviewBtn = null;
    view.clearFirePreview();
  }

  /** v0.10.5: huy hiệu Bước x/y + câu chỉ dẫn, dùng chung mọi luồng kỹ năng. */
  function appendStepGuide(parent: HTMLElement, guide: StepGuide): void {
    const badge = document.createElement('span');
    badge.className = 'sk-step';
    badge.textContent = `Bước ${guide.step}/${guide.total}`;
    const hint = document.createElement('span');
    hint.className = 'sk-hint sk-guide';
    hint.textContent = `${guide.title}. ${guide.detail}`;
    parent.append(badge, hint);
  }

  /**
   * v0.10.9: chỉ dẫn cho quân ĐANG CHỜ tại miệng hang — chọn chui sang
   * miệng đích (nút Chui hang / bấm miệng đích) hoặc đi bình thường từ
   * miệng vào; nếu miệng đích bị chặn cứng thì nêu rõ lý do chặn.
   */
  function burrowWaitGuide(p: PieceState): StepGuide | null {
    const waiting = burrowWaitingFor(state, p.id);
    if (!waiting) return null;
    const info = burrowTeleportInfo(state, p);
    const exit = waiting.exit;
    if (info?.can) {
      const blocker = info.blocker;
      return {
        step: 1,
        total: 1,
        title: `${pieceName(p.slug)} đang chờ tại miệng hang — chui sang (${exit.c},${exit.r}) hay đi thường?`,
        detail: blocker
          ? `Bấm nút Chui hang để sang (${exit.c},${exit.r}) và ăn luôn quân chặn ${pieceName(blocker.slug)} (cấp hiệu dụng ${info.blockerRank} ≤ cấp của quân chờ ${info.waiterRank}), hết lượt quân này; hoặc bấm ô sáng để đi bình thường từ miệng vào.`
          : `Bấm nút Chui hang (hoặc bấm miệng đích (${exit.c},${exit.r})) để chui sang, hết lượt quân này; hoặc bấm ô sáng để đi bình thường từ miệng vào. Khi chờ, quân này bị ăn được như thường.`,
      };
    }
    const reason =
      info?.reason === 'flooded'
        ? 'miệng hang đang bị nước dâng phủ, tạm không chui được'
        : info?.reason === 'ally'
          ? `miệng đích (${exit.c},${exit.r}) đang có quân nhà đứng`
          : info?.reason === 'legend'
            ? `miệng đích (${exit.c},${exit.r}) bị thần thoại ${info.blocker ? pieceName(info.blocker.slug) : ''} chặn cứng`
            : info?.reason === 'protected'
              ? `quân chặn ở miệng đích (${exit.c},${exit.r}) được bảo vệ tuyệt đối`
              : info?.reason === 'stronger'
                ? `quân chặn ${info.blocker ? pieceName(info.blocker.slug) : ''} ở miệng đích (${exit.c},${exit.r}) cấp hiệu dụng ${info.blockerRank} cao hơn quân chờ ${info.waiterRank}`
                : 'cặp hang không còn dùng được';
    return {
      step: 1,
      total: 1,
      title: `${pieceName(p.slug)} đang chờ nhưng chưa chui được — ${reason}`,
      detail:
        'Bấm ô sáng để đi bình thường từ miệng vào, hoặc đi quân khác và giữ trạng thái chờ tới lượt sau. Khi chờ, quân này bị ăn được như thường.',
    };
  }

  /**
   * v0.10.5: chỉ dẫn ngay khi chọn một thần thoại — bước đầu tiên của kỹ năng
   * chủ động, hoặc cách vận hành nếu kỹ năng là bị động/di chuyển.
   */
  function legendSelectionGuide(
    p: PieceState,
    skillNames: ReadonlySet<string>,
  ): StepGuide {
    switch (p.slug) {
      case 'rua-co-dai':
        return {
          step: 1,
          total: 1,
          title: 'Huyền Vũ tự bảo vệ đồng minh trong vùng 5×5',
          detail:
            'Nó không di chuyển và không có nút kỹ năng; giữ đồng minh trong bán kính 2 ô quanh nó để được bảo vệ tuyệt đối.',
        };
      case 'ma-mut-bang':
        return {
          step: 1,
          total: 1,
          title: `Vùng băng bán kính ${p.freezeRadius ?? 1} — bấm ô sáng để di chuyển/bắt quân, vùng băng lan thêm`,
          detail:
            'Cả hai nhánh sông đã đóng băng thành cầu băng, rừng mất +1 cấp. Quân trong vùng băng (cả hai phe, trừ thần thoại bay và Đế Giang) không đi được, quân thường -1 cấp. Mỗi lượt Ma Mút di chuyển vùng băng +1 bán kính (trần 4); đứng yên không tăng.',
        };
      case 'thuong-long':
        return skillNames.has('dang-nuoc')
          ? {
              step: 1,
              total: 3,
              title: 'Bấm Dâng thủy triều để ngập một đoạn bờ 3 ô, hoặc Kéo mồi',
              detail:
                'Dâng thủy triều: chọn ô tâm sáng vàng kề vùng nước rồi chọn hướng đoạn ngang/dọc — cả đoạn thành nước thuộc vùng diệt, lấn kể cả sân đối thủ; chỉ ô bẫy không ngập, quân trên ô ngập chết đuối cả hai phe trừ bảo vệ tuyệt đối. Kéo mồi: kéo quân địch thường kề vùng nước xuống nước chết đuối. Cả hai hết lượt. Hoặc bấm ô nước sáng để bơi xuyên lãnh hải/bắt quân, đớp quân địch ở ô đất kề ô nước cuối.',
            }
          : {
              step: 1,
              total: 1,
              title: 'Bấm ô nước sáng để Thương Long bơi hoặc bắt quân',
              detail:
                'Nó bơi tới bất kỳ ô nước liên thông nào trong một lượt, không lên đất; có thể đớp quân địch ở ô đất kề ô nước cuối.',
            };
      case 'phuong-hoang':
        return {
          step: 1,
          total: 1,
          title: 'Bấm ô sáng để Phượng Hoàng bay 3 ô 8 hướng hoặc bắt quân',
          detail:
            'Nó bay qua sông và mọi vật cản, đáp ô đất. Quân đã hồi sinh cùng nó được bảo vệ tuyệt đối cho tới khi Phượng Hoàng rời bàn.',
        };
      case 't-rex':
        return {
          step: 1,
          total: 1,
          title: 'Bấm quân địch trong ô sáng để T-Rex bắt quân',
          detail:
            'Sau mỗi lần bắt, nếu còn quân địch trong tầm trượt 2 ô, T-Rex được bắt tiếp ngay trong cùng lượt.',
        };
      case 'rong':
        return skillNames.has('phun-lua')
          ? {
              step: 1,
              total: 2,
              title: 'Bấm Phun lửa để chọn kiểu lửa',
              detail:
                'Hoặc bấm ô sáng để Rồng bay/bắt quân. Phun lửa chỉ dùng 1 lần trong lần triệu hồi này.',
            }
          : {
              step: 1,
              total: 1,
              title: 'Phun lửa đã dùng — bấm ô sáng để Rồng bay hoặc bắt quân',
              detail: 'Rồng bay tối đa 3 ô theo hướng ngang/dọc.',
            };
      case 'nguu-loc':
        return {
          step: 1,
          total: 1,
          title: 'Ngưu Lộc đứng yên giữ rừng đã tạo',
          detail:
            'Đồng minh trong rừng của nó hoặc đứng kề nó được +1 cấp hiệu dụng; rừng tan khi Ngưu Lộc rời bàn.',
        };
      case 'chim-lac-viet':
        return skillNames.has('dich-chuyen')
          ? {
              step: 1,
              total: 3,
              title: 'Bấm Dịch chuyển để bắt đầu chở một đồng minh',
              detail:
                'Sau đó bạn sẽ chọn quân được chở rồi chọn ô đích; dùng xong Chim Lạc Việt biến mất. Hoặc bấm ô sáng để nó bay, nhưng nó không bắt quân.',
            }
          : {
              step: 1,
              total: 1,
              title: 'Bấm ô sáng để Chim Lạc Việt bay',
              detail: 'Nó bay tối đa 3 ô mọi hướng và không bắt quân.',
            };
      case 'ho-ly':
        return {
          step: 1,
          total: 2,
          title: 'Bấm Hoán Đổi để chọn quân đồng minh đổi chỗ',
          detail:
            'Hoán đổi chỉ với đồng minh, không đổi quân địch. Hoặc bấm ô sáng để Hồ Ly di chuyển/bắt quân. Đuôi thế mạng tự kích hoạt khi nó sắp bị diệt, tối đa 3 lần.',
        };
      case 'dia-long': {
        const waitGuide = burrowWaitGuide(p);
        if (waitGuide) return waitGuide;
        const pair = (state.burrows ?? []).find((b) => b.legendId === p.id);
        return {
          step: 1,
          total: 3,
          title: pair
            ? 'Giữ cặp hang cũ, đào cặp mới, hay di chuyển?'
            : 'Bấm Đào hang để chọn miệng vào rồi miệng đích',
          detail: pair
            ? `Cặp hang hiện tại (${pair.a.c},${pair.a.r}) ↔ (${pair.b.c},${pair.b.r}) vẫn dùng được hai chiều cho quân thường/biến hình hai phe; Địa Long không tự chui. Bấm Đào hang để đào cặp mới thay cặp cũ (quân đang chờ mất trạng thái chờ), hoặc bấm ô đất sáng để Địa Long đi tối đa 3 ô xuyên quân/bắt quân. Nó không băng sông.`
            : 'Bạn chọn cả miệng vào lẫn miệng đích ở bất kỳ ô đất nào trừ bẫy, hang chính, sông và ô Địa Long đang đứng; Địa Long không tự chui qua hang của mình. Hoặc bấm ô đất sáng để nó đi tối đa 3 ô xuyên quân/bắt quân. Nó không băng sông.',
        };
      }
      case 'nhan-su':
        return {
          step: 1,
          total: 1,
          title: 'Bấm Ra câu đố để đố đối thủ, hoặc bấm ô sáng để di chuyển 1 ô',
          detail:
            'Câu đố phân tầng dễ/vừa/khó, đối thủ NHẬP TAY trả lời trong 30 giây (không tốn lượt của họ). Đúng: Nhân Sư tan biến. Sai: đối thủ tự chọn 1 quân của mình cho Nhân Sư ăn thịt.',
        };
      case 'than-suong':
        return {
          step: 1,
          total: 1,
          title: 'Sương mù đang che quân của bạn khỏi đối thủ — bấm ô sáng để trượt tối đa 2 ô',
          detail:
            'Đối thủ chỉ thấy quân của họ tới khi Thần Sương rời bàn hoặc bị Kỳ Lân giải sương. Bạn thấy toàn bàn.',
        };
      case 'nguyet-lao': {
        const linked = (state.fateLinks ?? []).some((l) => l.legendId === p.id);
        const used = (p.skillsUsed?.['buoc-chi-do'] ?? 0) >= 1;
        return {
          step: 1,
          total: used ? 1 : 3,
          title: linked
            ? 'Chỉ đỏ đang hoạt động — bấm ô sáng để di chuyển 1 ô (Nguyệt Lão không ăn quân được)'
            : used
              ? 'Đã buộc chỉ đỏ (chỉ 1 lần duy nhất) — bấm ô sáng để di chuyển 1 ô'
              : 'Bấm Buộc chỉ đỏ để nối 1 quân nhà với 1 quân địch (chỉ 1 lần duy nhất)',
          detail: linked
            ? 'Một trong hai quân bị buộc chết thì quân còn lại chết theo, kể cả bảo hộ đến sau. Quân nhà bị buộc được tự sát lao xuống sông hoặc lao đầu vào thần thoại địch kề bên.'
            : 'Sau đó chọn quân nhà rồi quân địch (quân thường chưa bị buộc, không bảo vệ tuyệt đối từ trước).',
        };
      }
      case 'pesta': {
        const seeded = (p.skillsUsed?.['gieo-benh'] ?? 0) >= 1;
        return {
          step: 1,
          total: seeded ? 1 : 2,
          title: seeded
            ? 'Đã gieo bệnh (chỉ 1 lần duy nhất) — bấm ô sáng để trượt tối đa 2 ô, Pesta không ăn quân được'
            : 'Bấm Gieo bệnh để chọn vật chủ địch (chỉ 1 lần duy nhất), hoặc bấm ô sáng để trượt tối đa 2 ô',
          detail:
            'Vùng nhiễm lan bán kính +1 mỗi lượt của bạn (tối đa 1, vùng bao quanh 3×3), quân thường trong vùng chết cả hai phe trừ bảo vệ tuyệt đối từ trước, thần thoại miễn độc; vật chủ chết sau 2 lượt của bạn.',
        };
      }
      case 'de-giang':
        return {
          step: 1,
          total: 1,
          title: 'Bấm ô kề để lăn Đế Giang, hoặc để nó tự phân giải',
          detail:
            'Không bấm gì thì Đế Giang tự thi triển kỹ năng sau ít giây. Lăn thì mất lần phân giải lượt này.',
        };
      default:
        return {
          step: 1,
          total: 1,
          title: 'Bấm ô sáng để di chuyển hoặc dùng nút kỹ năng',
          detail: 'Đọc điều kiện ở từng bước trước khi xác nhận.',
        };
    }
  }

  // ——— Thanh kỹ năng / hiến tế (v0.2: còn Phun lửa, Dâng nước, Đóng băng sông) ———
  function renderSkillbar(): void {
    if (!skillbar) return;
    // v0.6.2: các nút sắp bị dựng lại — preview vùng lửa (nếu đang hiện)
    // phải chết theo, tránh tô sáng mồ côi sau khi đóng thanh/đã bắn.
    firePreviewBtn = null;
    view.clearFirePreview();
    skillbar.innerHTML = '';
    const show = (): void => {
      skillbar.hidden = false;
    };
    if (!isFullMode(state.mode) || state.winner || botThinking) {
      skillbar.hidden = true;
      return;
    }
    if (targeting) {
      appendStepGuide(
        skillbar,
        targetingGuide ?? {
          step: 1,
          total: 1,
          title: 'Chọn một ô sáng vàng trên bàn',
          detail: 'Chỉ các ô sáng mới hợp lệ ở bước này; bấm Hủy để thoát mà không mất lượt.',
        },
      );
      if (floodChoice) {
        // v0.11.3 bước 3 dâng thủy triều: chọn hướng đoạn bờ; rê chuột/
        // focus xem trước 3 ô sẽ ngập, bấm là dâng ngay.
        const { legend, center } = floodChoice;
        for (const dir of ['ngang', 'doc'] as const) {
          const act = legalActions(state).find(
            (a): a is SkillAction =>
              a.type === 'skill' &&
              a.skill === 'dang-nuoc' &&
              a.at.c === legend.c &&
              a.at.r === legend.r &&
              a.target?.c === center.c &&
              a.target?.r === center.r &&
              a.dir === dir,
          );
          if (!act) continue;
          const b = document.createElement('button');
          b.dataset.skill = 'dang-nuoc';
          b.dataset.floodDir = dir;
          b.textContent =
            dir === 'ngang'
              ? 'Đoạn bờ NGANG (3 ô theo hàng)'
              : 'Đoạn bờ DỌC (3 ô theo cột)';
          const preview = (): void =>
            view.highlightCells(floodSegmentCells(state, legend, center, dir), true);
          b.addEventListener('mouseenter', preview);
          b.addEventListener('focus', preview);
          b.addEventListener('click', () => {
            floodChoice = null;
            targeting = null;
            targetingGuide = null;
            view.clearHighlights();
            void doSkill(act);
          });
          skillbar.appendChild(b);
        }
      }
      const cancel = document.createElement('button');
      cancel.textContent = 'Hủy';
      cancel.addEventListener('click', () => cancelTargeting());
      skillbar.appendChild(cancel);
      show();
      return;
    }
    const p = selected ? pieceAt(state, selected.c, selected.r) : undefined;
    const gate = deGiangGatePiece(state);
    const humanGateTurn =
      !!gate && !animating && (!online || mySide === state.turn);
    if (humanGateTurn && gate && (!p || p.id !== gate.id)) {
      appendStepGuide(skillbar, {
        step: 1,
        total: 1,
        title: 'Đế Giang sắp tự thi triển kỹ năng…',
        detail:
          'Không cần bấm gì — kỹ năng tự triển khai sau ít giây. Muốn lăn Đế Giang thay thế (mất lần phân giải lượt này) thì bấm nút bên dưới rồi chọn ô kề.',
      });
      const roll = document.createElement('button');
      roll.dataset.skill = 'lan-de-giang';
      roll.textContent = 'Lăn Đế Giang thay thế';
      roll.addEventListener('click', () => {
        cancelChaosAuto();
        const tok = view.cells[gate.r]?.[gate.c]?.querySelector('.tok') as
          | HTMLElement
          | null;
        tok?.click();
      });
      skillbar.appendChild(roll);
      const now = document.createElement('button');
      now.dataset.skill = 'hon-mang';
      now.textContent = 'Thi triển ngay';
      now.addEventListener('click', () => {
        cancelChaosAuto();
        void doSkill({ type: 'skill', at: { c: gate.c, r: gate.r }, skill: 'hon-mang' });
      });
      skillbar.appendChild(now);
      show();
      // Hẹn tự phân giải một lần cho đúng lượt này (khóa theo quân + số
      // nước + lượt sống còn lại để render lại không hẹn chồng).
      const key = `${gate.id}:${moveNo}:${gate.lifetimeLeft ?? 0}:${state.turn}`;
      if (chaosAutoKey !== key) {
        cancelChaosAuto();
        chaosAutoKey = key;
        const gatePos = { c: gate.c, r: gate.r };
        chaosAutoTimer = setTimeout(() => {
          chaosAutoTimer = null;
          const g = deGiangGatePiece(state);
          if (!g || g.c !== gatePos.c || g.r !== gatePos.r) return;
          if (animating || botThinking || state.winner) return;
          if (online && mySide !== state.turn) return;
          void doSkill({ type: 'skill', at: gatePos, skill: 'hon-mang' });
        }, chaosReducedMotion() ? 1600 : 3000);
      }
      return;
    }
    if (!gate || (p && p.id === gate.id)) cancelChaosAuto();
    if (!p || p.side !== state.turn || animating) {
      skillbar.hidden = true;
      return;
    }
    if (p.kind === 'legend') {
      const def = rules.legends[p.slug];
      const info = document.createElement('span');
      info.className = 'sk-hint';
      if (def) {
        info.textContent = `${def.name} · tồn tại còn ${p.lifetimeLeft ?? 0}`;
        // v0.9.0: Hồ Ly hiện số đuôi thế mạng; Địa Long hiện cặp miệng hang.
        if (p.slug === 'ho-ly') {
          info.textContent += ` · đuôi thế mạng còn ${p.tailsLeft ?? 3}`;
        }
        if (p.slug === 'dia-long') {
          const pair = (state.burrows ?? []).find((b) => b.legendId === p.id);
          if (pair) {
            info.textContent +=
              ` · hang (${pair.a.c},${pair.a.r}) ↔ (${pair.b.c},${pair.b.r})`;
          }
        }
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
      const fireChoiceOpen =
        p.slug === 'rong' &&
        !!fireChoice &&
        fireChoice.c === p.c &&
        fireChoice.r === p.r;
      if (!fireChoiceOpen) {
        appendStepGuide(
          skillbar,
          legendSelectionGuide(p, new Set(bySkill.keys())),
        );
      }
      for (const [skill, list] of bySkill) {
        const label = SKILL_LABELS[skill] ?? skill;
        if (skill === 'dang-nuoc') {
          // v0.11.3: thủy triều dâng đoạn bờ 3 ô — chọn tâm rồi hướng.
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (đoạn bờ 3 ô)`;
          b.addEventListener('click', () => startFloodTargeting(p));
          skillbar.appendChild(b);
        } else if (skill === 'keo-moi') {
          // v0.11.3: kéo quân địch thường kề vùng nước xuống nước.
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (${list.length} mồi kề vùng nước)`;
          b.addEventListener('click', () => startDragTargeting(p));
          skillbar.appendChild(b);
        } else if (skill === 'phun-lua' && fireChoice && fireChoice.c === p.c && fireChoice.r === p.r) {
          // v0.6.1: đang mở LỰA CHỌN phun lửa — 3 lựa chọn (Đốt xung quanh /
          // Đường thẳng DỌC / Đường thẳng NGANG), dùng lựa chọn nào thì các
          // lựa chọn còn lại bị KHÓA (chỉ 1 lần phun mỗi lần triệu hồi).
          // Thanh kỹ năng tuân quy ước đứng v0.5.2 (chặn chiều cao + cuộn
          // nội bộ ở #skillbar trong board.css).
          appendStepGuide(skillbar, {
            step: 2,
            total: 2,
            title: 'Chọn 1 trong 3 kiểu phun lửa',
            detail:
              'Rê chuột hoặc focus để xem trước vùng cháy; bấm là phun ngay, dùng 1 lần và khóa hai kiểu còn lại. Quân được bảo vệ tuyệt đối sống sót.',
          });
          for (const a of list) {
            const b = document.createElement('button');
            b.dataset.skill = skill;
            if (a.mode === 'duong-thang') {
              b.dataset.fireMode = 'duong-thang';
              b.dataset.fireDir = a.dir ?? '';
              b.textContent =
                a.dir === 'ngang'
                  ? 'Đường thẳng NGANG (dải 3 hàng, suốt bàn)'
                  : 'Đường thẳng DỌC (dải 3 cột, suốt bàn)';
            } else {
              b.dataset.fireMode = 'vung-quanh';
              b.textContent = 'Đốt xung quanh (8 ô kề)';
            }
            // v0.6.2: rê chuột / focus bàn phím lên nút → XEM TRƯỚC đúng
            // dải lửa lựa chọn này sẽ quét (và làm mờ highlight bay của
            // Rồng — xem board.css .fpv); rời chuột / mất focus → xóa.
            // Cảm ứng giữ nguyên: chạm nút là bắn ngay (không thêm bước
            // chạm-xem-trước nào).
            b.addEventListener('mouseenter', () => showFirePreview(b, a));
            b.addEventListener('mouseleave', () => hideFirePreview(b));
            b.addEventListener('focus', () => showFirePreview(b, a));
            b.addEventListener('blur', () => hideFirePreview(b));
            b.addEventListener('click', () => void doSkill(a));
            skillbar.appendChild(b);
          }
          const cancel = document.createElement('button');
          cancel.textContent = 'Hủy';
          cancel.addEventListener('click', () => {
            fireChoice = null;
            renderSkillbar();
          });
          skillbar.appendChild(cancel);
        } else if (skill === 'phun-lua') {
          // v0.2.1: bấm nút Phun lửa → mở lựa chọn 2 chế độ (chưa phun ngay).
          // v0.6: số lần còn lại đọc thật từ engine (fireBreath.uses = 1).
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (còn ${skillUsesLeft(state, p, 'phun-lua')} lần)`;
          b.addEventListener('click', () => {
            fireChoice = { c: p.c, r: p.r };
            renderSkillbar();
          });
          skillbar.appendChild(b);
        } else if (skill === 'dich-chuyen') {
          // v0.8.0: Chim Lạc Việt — bấm nút mở luồng 2 bước: chọn quân
          // đồng minh được chở → chọn ô đích (dùng xong nó biến mất).
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (dùng xong Chim Lạc Việt biến mất)`;
          b.addEventListener('click', () => startTeleportTargeting(p));
          skillbar.appendChild(b);
        } else if (skill === 'hoan-doi') {
          // v0.9.0: Hồ Ly — bấm nút mở luồng chọn quân đích trên toàn bàn
          // (ô sáng vàng là mọi quân đổi chỗ được).
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (chỉ đồng minh, không giới hạn số lần)`;
          b.addEventListener('click', () => startSwapTargeting(p));
          skillbar.appendChild(b);
        } else if (skill === 'hon-mang') {
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = label;
          b.addEventListener('click', () => void doSkill(list[0]!));
          skillbar.appendChild(b);
        } else if (skill === 'ra-cau-do') {
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (đối thủ trả lời trong 30 giây)`;
          b.addEventListener('click', () => void doSkill(list[0]!));
          skillbar.appendChild(b);
        } else if (skill === 'buoc-chi-do') {
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (chọn quân nhà rồi quân địch)`;
          b.addEventListener('click', () => startFateTargeting(p));
          skillbar.appendChild(b);
        } else if (skill === 'gieo-benh') {
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (${list.length} vật chủ quân thường địch)`;
          b.addEventListener('click', () => startPlagueTargeting(p));
          skillbar.appendChild(b);
        } else if (skill === 'dao-hang') {
          // v0.11.0: Địa Long — bấm nút mở luồng chọn miệng vào rồi
          // miệng đích (cả hai tự chọn; đào mới thì cặp cũ sập).
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (chọn cả miệng vào lẫn miệng đích)`;
          b.addEventListener('click', () => startDigTargeting(p));
          skillbar.appendChild(b);
        } else {
          // hành động không cần chọn đích — bấm là dùng
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (1 lần)`;
          b.addEventListener('click', () => void doSkill(list[0]!));
          skillbar.appendChild(b);
        }
      }
      // v0.10.9: Địa Long đang chờ tại miệng hang → nút Chui hang.
      const burrowAct = legalActions(state).find(
        (a): a is BurrowAction =>
          a.type === 'burrow' && a.from.c === p.c && a.from.r === p.r,
      );
      if (burrowAct) {
        const b = document.createElement('button');
        b.dataset.skill = 'chui-hang';
        b.textContent = `Chui hang sang (${burrowAct.to.c},${burrowAct.to.r})`;
        b.addEventListener('click', () => void doBurrow(burrowAct));
        skillbar.appendChild(b);
      }
      show();
      return;
    }
    if (tfForm) {
      const tier = rules.transform.tiers[tfForm];
      appendStepGuide(skillbar, {
        step: 3,
        total: 3,
        title: `Chọn ô đích cho ${pieceName(p.slug)} biến hình thành ${tier?.name ?? tfForm}`,
        detail:
          'Chỉ bấm ô sáng vàng; ô đích phải cùng môi trường đất/nước, không vào hang địch và không bắt thần thoại — trừ Hồ Ly Chín Đuôi, biến hình đáp xuống ô nó thì ăn được (đuôi thế mạng vẫn kích hoạt). Sau nước này ⚡ về 0 và quân kiệt sức lượt kế.',
      });
      const cancel = document.createElement('button');
      cancel.textContent = 'Hủy biến hình';
      cancel.addEventListener('click', () => {
        cancelTransformMode();
        renderSkillbar();
      });
      skillbar.appendChild(cancel);
      show();
      return;
    }
    // v0.10.9: quân thường đang chờ tại miệng hang → chỉ dẫn chọn chui
    // sang hay đi thường + nút Chui hang khi miệng đích không bị chặn.
    const waitGuide = burrowWaitGuide(p);
    const sac = legalActions(state).find(
      (a) => a.type === 'sacrifice' && a.at.c === p.c && a.at.r === p.r,
    );
    if (waitGuide) {
      appendStepGuide(skillbar, waitGuide);
      const burrowAct = legalActions(state).find(
        (a): a is BurrowAction =>
          a.type === 'burrow' && a.from.c === p.c && a.from.r === p.r,
      );
      if (burrowAct) {
        const b = document.createElement('button');
        b.dataset.skill = 'chui-hang';
        b.textContent = `Chui hang sang (${burrowAct.to.c},${burrowAct.to.r})`;
        b.addEventListener('click', () => void doBurrow(burrowAct));
        skillbar.appendChild(b);
      }
    }
    // Quân thường đang chọn đứng trên tế đàn mình → nút Hiến tế
    if (sac) {
      const rank = rules.pieces[p.slug]?.rank ?? 0;
      if (!waitGuide) {
        appendStepGuide(skillbar, {
          step: 1,
          total: 1,
          title: `Quân đang đứng trên tế đàn — bấm Hiến tế nếu muốn đổi lấy +${rank}🔮`,
          detail: 'Hiến tế làm quân rời bàn và kết thúc lượt; hoặc bấm ô sáng để đi như thường.',
        });
      }
      const b = document.createElement('button');
      b.className = 'sac-btn';
      b.textContent = `Hiến tế ${pieceName(p.slug)} (+${rank}🔮)`;
      b.addEventListener('click', () => void doSacrifice());
      skillbar.appendChild(b);
    }
    // v0.12.0/0.12.1: quân nhà bị buộc chỉ đỏ — nút tự sát lao xuống
    // sông hoặc lao đầu vào thần thoại địch kề bên.
    const suicideActs = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        (a.skill === 'lao-xuong-song' || a.skill === 'lao-vao-than-thu') &&
        a.at.c === p.c &&
        a.at.r === p.r,
    );
    if (suicideActs.length > 0) {
      const link = (state.fateLinks ?? []).find((l) => l.allyId === p.id);
      const enemy = link
        ? state.pieces.find((q) => q.id === link.enemyId)
        : undefined;
      appendStepGuide(skillbar, {
        step: 1,
        total: 1,
        title: `Quân này bị buộc chỉ đỏ với ${enemy ? pieceName(enemy.slug) : 'quân địch'} — tự sát kéo địch chết cùng?`,
        detail:
          'Bấm nút để chọn cách tự sát: lao xuống ô nước kề chết đuối, hoặc lao đầu vào thần thoại địch kề bên. Quân này chết và kéo quân địch bị buộc chết theo (bảo hộ đến sau không gỡ được dây). Hoặc bấm ô sáng để đi như thường.',
      });
      const b = document.createElement('button');
      b.dataset.skill = 'lao-xuong-song';
      b.textContent = 'Tự sát kéo địch chết cùng (lao xuống sông / lao vào thần thoại địch)';
      b.addEventListener('click', () => {
        targetingGuide = {
          step: 1,
          total: 1,
          title: 'Chọn ô nước kề hoặc thần thoại địch kề để tự sát',
          detail: 'Bấm ô sáng vàng: quân này chết, quân địch bị buộc chết theo. Thần thoại địch bị lao vào không hề hấn.',
        };
        startCellTargeting(suicideActs);
      });
      skillbar.appendChild(b);
      show();
      return;
    }
    if (waitGuide || sac) {
      show();
      return;
    }
    skillbar.hidden = true;
  }

  function renderHud(): void {
    renderTurn();
    renderEnergy();
    refreshTfBtn();
    refreshInfoBtn();
    refreshConvertBtn();
    renderLegendBar();
    renderSkillbar();
    renderTfHints();
    renderLegendTracker();
    renderRiddle();
  }

  /**
   * v0.3 (mục G VIẾT LẠI) — DẢI GỢI Ý BIẾN HÌNH: chỉ liệt kê TÊN CÁC HÌNH
   * BIẾN HÌNH dùng được NGAY ở lượt này — hình được hiện khi giá của nó ≤ ⚡
   * hiện tại của phe đang đi VÀ có ít nhất một quân của phe đó biến được
   * thành hình đó ngay (giao hai điều kiện, lấy từ legalActions), xếp theo
   * giá ⚡ tăng dần. KHÔNG liệt kê quân, không liệt kê cặp quân → hình.
   * Bấm một hình → chọn quân ĐẦU TIÊN biến được thành hình đó và mở menu
   * Biến hình cho quân đó. Không hình nào → dòng mờ "Chưa đủ ⚡ để biến
   * hình". Chế độ Cổ điển: ẩn toàn bộ dải.
   */
  function renderTfHints(): void {
    if (!tfHintsEl || !tfHintList) return;
    if (!isFullMode(state.mode)) {
      tfHintsEl.hidden = true;
      return;
    }
    tfHintsEl.hidden = false;
    // D (v0.5): ONLINE — dải gợi ý chỉ tính cho PHE CỦA NGƯỜI XEM (không lộ
    // gợi ý của đối thủ, không nhảy qua lại theo lượt). Chưa tới lượt mình
    // thì không có hình nào dùng được ngay → hiện dòng chờ. OFFLINE giữ
    // nguyên hành vi cũ: tính theo phe đang tới lượt.
    const hintSide: Side =
      online && mySide ? mySide : fogOwnerForViewer() ? viewerSide() : state.turn;
    if (tfHintSide) tfHintSide.textContent = SIDE_LABEL[hintSide].toUpperCase();
    const energy = state.energy[hintSide];
    const notMyTurn = online !== null && mySide !== null && state.turn !== mySide;
    // Hình → quân đầu tiên biến được thành hình đó (theo thứ tự legalActions).
    // legalActions luôn thuộc phe state.turn — chỉ thu thập khi phe đó chính
    // là phe cần gợi ý.
    const firstPieceByForm = new Map<string, PieceState>();
    if (state.turn === hintSide) {
      for (const a of legalActions(state)) {
        if (a.type !== 'transform') continue;
        if (firstPieceByForm.has(a.form)) continue;
        const p = pieceAt(state, a.from.c, a.from.r);
        if (p) firstPieceByForm.set(a.form, p);
      }
    }
    const gate = deGiangGatePiece(state);
    const forms = gate ? [] : [...firstPieceByForm.keys()]
      .filter((f) => (rules.transform.tiers[f]?.cost ?? Infinity) <= energy)
      .sort(
        (x, y) =>
          (rules.transform.tiers[x]?.cost ?? 99) - (rules.transform.tiers[y]?.cost ?? 99),
      );
    tfHintList.innerHTML = '';
    if (forms.length === 0) {
      const d = document.createElement('div');
      d.className = 'tfh-none';
      d.textContent = gate
        ? 'Lượt này thuộc về Đế Giang'
        : notMyTurn
          ? 'Chờ tới lượt của bạn'
          : 'Chưa đủ ⚡ để biến hình';
      tfHintList.appendChild(d);
      return;
    }
    for (const form of forms) {
      const piece = firstPieceByForm.get(form)!;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tfh-item';
      b.dataset.form = form;
      b.dataset.c = String(piece.c);
      b.dataset.r = String(piece.r);
      b.textContent = TF_STRIP_LABELS[form] ?? formShortName(form);
      b.title = `Có quân biến được thành ${rules.transform.tiers[form]?.name ?? form} (⚡${rules.transform.tiers[form]?.cost ?? '?'}) — bấm để chọn quân`;
      b.addEventListener('click', () => {
        if (animating || state.winner) return;
        // Tìm lại quân đầu tiên biến được thành hình này ở state HIỆN TẠI
        const act = legalActions(state).find(
          (a) => a.type === 'transform' && a.form === form,
        );
        if (!act || act.type !== 'transform') return;
        const tok = view.cells[act.from.r]?.[act.from.c]?.querySelector('.tok') as
          | HTMLElement
          | null;
        if (!tok) return;
        tok.click(); // chọn quân (hooks onSelectionChange cập nhật `selected`)
        openTfMenu();
      });
      tfHintList.appendChild(b);
    }
  }

  /**
   * v0.3 (mục F) — PANEL ĐẾM NGƯỢC THẦN THOẠI TRÊN BÀN: liệt kê thần thoại đang
   * sống — ảnh thu nhỏ, viền/nền theo màu phe, tên, badge số lượt còn lại
   * (cập nhật qua renderHud sau mỗi nước đi). v0.5 (mục D): ONLINE chỉ hiện
   * thần thoại của NGƯỜI XEM; OFFLINE hiện cả hai phe như cũ. Chưa có thần
   * thú nào (hoặc mode Cổ điển) → ẩn hẳn panel cho gọn. Bấm một mục = bấm
   * vào chính thần thoại đó trên bàn (chọn quân như thường; xem thông tin
   * qua nút ⓘ — v0.10.1 drawer không tự mở khi bấm quân).
   */
  function renderLegendTracker(): void {
    if (!trackerEl || !trackerList) return;
    // D (v0.5): ONLINE — panel chỉ hiện thần thoại CỦA NGƯỜI XEM (mySide);
    // OFFLINE giữ nguyên: hiện cả hai phe như v0.3.
    const legends = displayState().pieces.filter(
      (p) =>
        p.kind === 'legend' && (!online || !mySide || p.side === mySide),
    );
    trackerEl.hidden = !isFullMode(state.mode) || legends.length === 0;
    if (trackerEl.hidden) return;
    trackerList.innerHTML = '';
    for (const p of legends) {
      const def = rules.legends[p.slug];
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `lgtrk-item ${p.side}`;
      item.dataset.c = String(p.c);
      item.dataset.r = String(p.r);
      item.dataset.species = p.slug;
      const img = document.createElement('img');
      img.src = `assets/legends/${p.slug}_${p.side === 'o' ? 'front' : 'back'}_${p.side}.png?v=5`;
      img.alt = def?.name ?? p.slug;
      const nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = def?.name ?? p.slug;
      const badge = document.createElement('span');
      // E1 (v0.5): ping đếm ngược — còn ≤2 lượt thì badge pulse (CSS lo phần
      // chuyển động + reduced-motion); lượt cuối (≤1) dùng class 'crit' rõ hơn.
      const left = p.lifetimeLeft ?? 0;
      badge.className =
        'badge' + (left <= 1 ? ' crit' : left <= 2 ? ' warn' : '');
      badge.textContent = `⏳ ${left}`;
      badge.title = 'Số lượt tồn tại còn lại';
      item.append(img, nm, badge);
      // v0.9.0: Hồ Ly trong tracker hiện thêm huy hiệu đuôi thế mạng.
      if (p.slug === 'ho-ly') {
        const tail = document.createElement('span');
        const tails = p.tailsLeft ?? 3;
        tail.className = 'badge tail' + (tails <= 0 ? ' spent' : '');
        tail.textContent = `đuôi ×${tails}`;
        tail.title = 'Số đuôi thế mạng còn lại của Hồ Ly Chín Đuôi';
        item.appendChild(tail);
      }
      item.addEventListener('click', () => {
        if (animating) return;
        const tok = view.cells[p.r]?.[p.c]?.querySelector('.tok') as
          | HTMLElement
          | null;
        tok?.click(); // = bấm vào thần thoại trên bàn (chọn quân)
      });
      trackerList.appendChild(item);
    }
  }

  function renderLog(): void {
    if (!logEl) return;
    logEl.innerHTML = logs.map((t) => `<li>${t}</li>`).join('');
    logEl.scrollTop = logEl.scrollHeight;
  }

  function renderBanner(): void {
    if (!banner || !bannerTitle || !bannerReason) return;
    // v0.4: ván online kết thúc do ĐẦU HÀNG / MẤT KẾT NỐI — kết quả nằm ở
    // onlineResult (phòng ghi riêng), state engine không có winner.
    if (online && onlineResult && !state.winner) {
      const w = onlineResult;
      banner.dataset.winner = w.winner;
      bannerTitle.textContent = mySide
        ? w.winner === mySide
          ? 'BẠN THẮNG'
          : 'BẠN THUA'
        : `${SIDE_LABEL[w.winner].toUpperCase()} THẮNG`;
      bannerReason.textContent =
        w.reason === 'resign'
          ? w.winner === mySide
            ? 'Đối thủ đã đầu hàng.'
            : 'Bạn đã đầu hàng.'
          : w.winner === mySide
            ? 'Đối thủ mất kết nối quá 60 giây.'
            : 'Bạn bị mất kết nối quá 60 giây.';
      banner.hidden = false;
      const key = `online:${w.winner}:${w.reason}:${netSeq}`;
      if (endOnlineSoundKey !== key) {
        endOnlineSoundKey = key;
        audio.play(w.winner === mySide ? 'victory' : 'defeat');
      }
      return;
    }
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
        : // v0.7.0 (PLAN-v070 mục F2): ở Thần Thoại, hết quân thường là đường
          // thắng DIỆT SẠCH QUÂN THƯỜNG — ghi rõ tên đường thắng trên banner.
          w.reason === 'no-pieces' && state.mode === 'than-thoai'
          ? 'Diệt sạch quân thường của đối phương'
          : REASON_LABEL[w.reason];
    banner.hidden = false;
    // v0.2: tiếng thắng/thua tùy chỉnh — phát đúng 1 lần cho mỗi kết thúc ván
    const key = `${w.winner}:${state.ply}`;
    if (endSoundKey !== key) {
      endSoundKey = key;
      if (w.winner !== 'draw') {
        if (
          (opponent === 'bot' && w.winner === 'o') ||
          (opponent === 'online' && mySide !== null && w.winner !== mySide)
        )
          audio.play('defeat');
        else audio.play('victory');
      }
    }
  }

  let prevMammothCount = 0;
  let iceAgeSurgeTimer: ReturnType<typeof setTimeout> | null = null;
  /** v0.11.1 Kỷ Băng Hà: sương giá + tuyết toàn màn hình khi Ma Mút sống. */
  function syncIceAge(): void {
    let el = document.getElementById('iceage');
    if (!el) {
      el = document.createElement('div');
      el.id = 'iceage';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="frost"></div><div class="snow"></div><div class="snow b"></div>';
      document.body.appendChild(el);
    }
    const count = state.pieces.filter((p) => p.slug === 'ma-mut-bang').length;
    el.classList.toggle('on', count > 0);
    if (count > prevMammothCount) {
      el.classList.add('surge');
      if (iceAgeSurgeTimer) clearTimeout(iceAgeSurgeTimer);
      iceAgeSurgeTimer = setTimeout(() => el?.classList.remove('surge'), 2600);
    }
    prevMammothCount = count;
  }

  function syncBoard(): void {
    syncIceAge();
    syncFogBanner();
    const ds = displayState();
    // v0.10.7: hồ sơ bàn luôn khớp mode của state — snapshot online Thần
    // Thoại (13×13) tự đổi bàn, rematch/reconnect giữ đúng mode phòng.
    view.setBoardMode(state.mode);
    // v0.7.0 — ĐIỂM CHUYỂN (chỉ Thần Thoại): syncBoard là điểm đồng bộ chung
    // của mọi đường hành động (đi/ăn/biến hình/triệu hồi/kỹ năng/hiến tế…)
    // nên phát hiện cờ lật ở đây đảm bảo không sót đường nào; thông báo đúng
    // MỘT lần mỗi ván (hoàn tác không phát lại, nạp state đặt seenEscalated).
    if (state.mode === 'than-thoai' && state.escalated && !seenEscalated) {
      seenEscalated = true;
      logLine(
        '⚡ ĐIỂM CHUYỂN — Thần thoại đầu tiên rời bàn: linh khí thụ động ×2, ' +
          'mở khóa CỔ THẦN, mỗi phe được 2 thần thoại trên bàn!',
      );
      renderLog();
      showEscalationBanner();
    }
    view.syncPieces(
      ds.pieces.map((p) => {
        // v0.5.1 (E3): figure hiện hình quân đích trong đúng khoảng quân
        // còn kiệt sức sau nước biến hình; ngoài khoảng đó thì dọn bản đồ
        // (tự lành khi hoàn tác / quân bị ăn) và hiện hình thú.
        const form = state.exhausted.includes(p.id)
          ? lastFormByPieceId.get(p.id)
          : undefined;
        if (form === undefined) lastFormByPieceId.delete(p.id);
        return {
          slug: p.slug,
          side: p.side,
          c: p.c,
          r: p.r,
          exhausted: state.exhausted.includes(p.id),
          frozen: (state.frozenTurns[p.id] ?? 0) > 0 || isAuraFrozen(state, p),
          freezeMinus: p.kind === 'normal' && isAuraFrozen(state, p),
          rooted: state.rooted.includes(p.id),
          guarded: isPhoenixGuarded(state, p),
          auraProtected: isProtectedByAura(state, p),
          // v0.10.6: huy hiệu '+1' xanh khi quân thường đang nhận +1 cấp
          // từ rừng — cả ba nguồn nhất quán: rừng tạo của phe mình / kề
          // Ngưu Lộc đồng minh (hasNguuLocBonus) hoặc rừng tự nhiên (cả
          // hai phe); bẫy ĐỊCH thắng rừng nên đứng trên bẫy địch thì
          // không hiện +1 (khớp effectiveRank trong engine).
          forestBuff:
            p.kind === 'normal' &&
            trapOwnerAt(p.c, p.r, state.mode) !== (p.side === 'm' ? 'o' : 'm') &&
            !mammothAlive(state) &&
            (hasNguuLocBonus(state, p) ||
              (isNaturalForest(state, p.c, p.r) && !isWaterCell(state, p.c, p.r))),
          form,
          // v0.9.0: huy hiệu đuôi thế mạng trên token Hồ Ly.
          tailsLeft: p.slug === 'ho-ly' ? (p.tailsLeft ?? 3) : undefined,
          fateLinked: (state.fateLinks ?? []).some(
            (l) => l.allyId === p.id || l.enemyId === p.id,
          ),
          plagueHostTurns: (state.plagues ?? []).find(
            (pl) => pl.hostId === p.id,
          )?.turnsLeft,
          plagueInfected: isPlagueInfected(state, p),
        };
      }),
    );
    view.setRiverFrozen('L', state.frozen.L);
    view.setRiverFrozen('R', state.frozen.R);
    // v0.3: quầng sáng hào quang Huyền Vũ — mọi ô trong vùng 1 ô quanh mỗi Rùa
    // đang trên bàn, nhuộm theo phe của Rùa đó.
    const auraCells: { c: number; r: number; side: Side }[] = [];
    const auraSeen = new Set<string>();
    // v0.8.0: biên bàn theo hồ sơ của chế độ đang chơi (Thần Thoại 13×13) —
    // trước đây còn dùng rules.board 9×11 nên hào quang bị cắt ở Thần Thoại.
    const prof = boardProfile(state.mode);
    for (const t of ds.pieces) {
      if (t.kind !== 'legend' || t.slug !== 'rua-co-dai') continue;
      for (let dc = -2; dc <= 2; dc++) {
        for (let dr = -2; dr <= 2; dr++) {
          const c = t.c + dc;
          const r = t.r + dr;
          if (c < 0 || c >= prof.cols || r < 0 || r >= prof.rows) continue;
          const k = `${c},${r}:${t.side}`;
          if (auraSeen.has(k)) continue;
          auraSeen.add(k);
          auraCells.push({ c, r, side: t.side });
        }
      }
    }
    view.syncFieldEffects({
      // v0.3: ô cháy kéo dài của lửa Rồng — nay đồng bộ thật từ state
      burning: state.burning.map((b) => ({ c: b.c, r: b.r, turnsLeft: b.turnsLeft })),
      flooded: state.floods.flatMap((f) =>
        f.cells.map((k) => {
          const [c, r] = k.split(',').map(Number) as [number, number];
          return { c, r };
        }),
      ),
      aura: auraCells,
      dens: (['m', 'o'] as Side[]).map((side) => {
        const d = denCellOf(state, side);
        const orig = denCell(side, state.mode);
        return { c: d.c, r: d.r, side, moved: d.c !== orig.c || d.r !== orig.r };
      }),
      oldDens: (['m', 'o'] as Side[]).flatMap((side) => {
        const d = denCellOf(state, side);
        const orig = denCell(side, state.mode);
        return d.c !== orig.c || d.r !== orig.r ? [orig] : [];
      }),
      // v0.8.0: lớp RỪNG TẠO của Ngưu Lộc — nhuộm theo phe chủ rừng.
      createdForest: (state.legendForests ?? []).flatMap((f) =>
        f.cells.map((k) => {
          const [c, r] = k.split(',').map(Number) as [number, number];
          return { c, r, side: f.side };
        }),
      ),
      // v0.9.0: lớp MIỆNG HANG của Địa Long (A vòng đặc / B vòng đứt).
      burrows: (state.burrows ?? []).map((b) => ({
        side: b.side,
        a: b.a,
        b: b.b,
      })),
      // v0.10.9: nhãn CHỜ CHUI tại miệng vào đang có quân đứng chờ.
      burrowWaiting: (ds.burrowWaiting ?? []).flatMap((w) => {
        const piece = ds.pieces.find((p) => p.id === w.pieceId);
        return piece ? [{ c: w.entry.c, r: w.entry.r, side: piece.side }] : [];
      }),
      // v0.10.6: vị trí Rùa để board vẽ vòm mai đá phủ 5×5 quanh mỗi con.
      turtles: ds.pieces
        .filter((p) => p.kind === 'legend' && p.slug === 'rua-co-dai')
        .map((p) => ({ c: p.c, r: p.r, side: p.side })),
      // v0.10.7: vòng cảnh báo Đế Giang — alert khi quân địch trong bán
      // kính 2 ô (sắp bước vào vùng nuốt chửng kề bên).
      freezeZones: ds.pieces
        .filter((p) => p.kind === 'legend' && p.slug === 'ma-mut-bang')
        .map((p) => ({ c: p.c, r: p.r, side: p.side, radius: p.freezeRadius ?? 1 })),
      chaosGuards: ds.pieces
        .filter((p) => p.kind === 'legend' && p.slug === 'de-giang')
        .map((p) => ({
          c: p.c,
          r: p.r,
          side: p.side,
          alert: ds.pieces.some(
            (q) =>
              q.side !== p.side &&
              Math.max(Math.abs(q.c - p.c), Math.abs(q.r - p.r)) <= 2,
          ),
        })),
      // v0.12.0: vùng nhiễm Pesta (chỉ khi vật chủ nhìn thấy được) +
      // đường chỉ đỏ (chỉ khi cả hai đầu nhìn thấy được — không rò sương).
      plagueZones: (state.plagues ?? []).flatMap((pl) => {
        const host = ds.pieces.find((p) => p.id === pl.hostId);
        return host
          ? [{ c: host.c, r: host.r, side: pl.side, radius: pl.radius, turnsLeft: pl.turnsLeft }]
          : [];
      }),
      fateLinks: (state.fateLinks ?? []).flatMap((l) => {
        const ally = ds.pieces.find((p) => p.id === l.allyId);
        const enemy = ds.pieces.find((p) => p.id === l.enemyId);
        return ally && enemy
          ? [{ side: l.side, a: { c: ally.c, r: ally.r }, b: { c: enemy.c, r: enemy.r } }]
          : [];
      }),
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
    if (summonFlow) {
      cancelSummonFlow();
      return;
    }
    if (!targeting) return;
    targeting = null;
    targetingGuide = null;
    floodChoice = null;
    clearForestPreviewListeners();
    view.clearHighlights();
    renderSkillbar();
  }

  /** Mở chế độ chọn ô trên bàn cho một nhóm hành động (triệu hồi / kỹ năng có đích). */
  function startCellTargeting(actions: Action[]): void {
    if (actions.length === 0) return;
    cancelTransformMode();
    view.clearSelection();
    selected = null;
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    for (const a of actions) {
      const cell =
        a.type === 'summon' ? a.at : a.type === 'skill' ? a.target : undefined;
      if (!cell) continue;
      map.set(posKey(cell.c, cell.r), a);
      cells.push(cell);
    }
    targeting = { map };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** v0.10.5: điều kiện ô xuất hiện riêng của từng loài khi triệu hồi. */
  function summonGuide(species: string, step = 1, total = 1): StepGuide {
    const def = rules.legends[species];
    const name = def?.name ?? pieceName(species);
    const cost = def ? ` Triệu hồi tốn ${def.cost}🔮 và hết lượt.` : ' Triệu hồi hết lượt.';
    if (species === 'rua-co-dai') {
      return {
        step,
        total,
        title: `Chọn nơi ${name} xuất hiện`,
        detail:
          'Bấm ô sáng vàng: tế đàn trống của phe mình hoặc ô trống kề hang mình. Khi xuất hiện, Huyền Vũ đẩy lùi quân địch đứng kề.' +
          cost,
      };
    }
    if (species === 'thuong-long') {
      return {
        step,
        total,
        title: `Chọn ô giữa sông cho ${name} xuất hiện`,
        detail:
          'Bấm ô sáng vàng ở hàng giữa của một nhánh sông chưa đóng băng và đang trống.' + cost,
      };
    }
    if (species === 'phuong-hoang') {
      return {
        step,
        total,
        title: 'Chọn tế đàn cho Phượng Hoàng xuất hiện',
        detail: 'Bấm một ô tế đàn sáng vàng của phe mình.' + cost,
      };
    }
    if (species === 'ky-lan') {
      return {
        step,
        total,
        title: 'Chọn tế đàn cho Kỳ Lân xuất hiện rồi tan biến',
        detail:
          'Kỳ Lân giải toàn bộ hiệu ứng bất lợi địch gây lên phe mình (ô cháy, đóng băng/sương của đúng thần thoại địch, rừng/hang/nước dâng/chỉ đỏ/bệnh của địch) rồi tan biến ngay.' +
          cost,
      };
    }
    if (species === 'djinn') {
      return {
        step: 1,
        total: 3,
        title: 'Chọn tế đàn cho Thần Đèn Djinn xuất hiện',
        detail:
          'Sau đó bạn chọn đúng 1 trong 3 điều ước: hồi sinh quân đã mất, đầy ⚡ +8🔮, hoặc tráo vị trí 2 quân. Ban ước xong Djinn tan biến.' +
          cost,
      };
    }
    if (species === 'nguu-loc') {
      return {
        step,
        total,
        title: 'Chọn tế đàn cho Ngưu Lộc xuất hiện — rừng phủ toàn bàn',
        detail:
          'Rừng phủ mọi ô đất: toàn quân thường đồng minh +1 cấp, mọi quân biến hình mất hình và không biến hình mới được khi rừng còn. Rừng tan khi Ngưu Lộc rời bàn.' +
          cost,
      };
    }
    if (species === 'tho-dia') {
      return {
        step: 1,
        total: 2,
        title: 'Chọn tế đàn cho Thổ Địa xuất hiện',
        detail:
          'Sau đó chọn ô hang mới bất kỳ trên đất trừ rừng/mặt nước, kể cả sân địch; cấm ô có quân địch, ô có quân nhà thì quân đó coi như đã về hang. Dời xong Thổ Địa tan biến.' +
          cost,
      };
    }
    if (species === 'than-suong') {
      return {
        step,
        total,
        title: 'Chọn tế đàn cho Thần Sương xuất hiện',
        detail:
          'Khi Thần Sương còn trên bàn, đối thủ chỉ thấy quân của họ; chỉ Kỳ Lân giải được sương.' +
          cost,
      };
    }
    return {
      step,
      total,
      title: `Chọn tế đàn cho ${name} xuất hiện`,
      detail: 'Bấm một ô tế đàn sáng vàng đang trống của phe mình.' + cost,
    };
  }

  function startSummonTargeting(species: string): void {
    if (animating || state.winner) return;
    if (species === 'phuong-hoang') {
      // Phượng: nếu có quân đã mất và engine sinh được hành động hồi sinh → luồng 3 bước
      const lost = [...new Set(state.lostPieces[state.turn])];
      const canRevive = legalActions(state).some(
        (a) => a.type === 'summon' && a.species === species && a.revive,
      );
      if (lost.length > 0 && canRevive) {
        cancelTransformMode();
        view.clearSelection();
        selected = null;
        summonFlow = { species, reviveSpecies: null, spawnAt: null };
        renderSummonBar();
        renderSkillbar();
        return;
      }
    }
    if (species === 'tho-dia') {
      // v0.13.0: Thổ Địa 2 bước — chọn ô xuất hiện (tế đàn) rồi chọn TÂM
      // RỪNG 3×3 trong bán kính cho phép (rê chuột xem trước khu rừng).
      const spawns = legalActions(state).filter(
        (a): a is SummonAction => a.type === 'summon' && a.species === species,
      );
      if (spawns.length === 0) return;
      cancelTransformMode();
      view.clearSelection();
      selected = null;
      const map = new Map<string, Action | (() => void)>();
      const cells: Pos[] = [];
      const seen = new Set<string>();
      for (const a of spawns) {
        const k = posKey(a.at.c, a.at.r);
        if (seen.has(k)) continue;
        seen.add(k);
        cells.push(a.at);
        map.set(k, () => pickDenSpawn(a.at));
      }
      targeting = { map };
      targetingGuide = summonGuide(species);
      view.highlightCells(cells, true);
      renderSkillbar();
      return;
    }
    if (species === 'djinn') {
      const spawns = legalActions(state).filter(
        (a): a is SummonAction => a.type === 'summon' && a.species === species,
      );
      if (spawns.length === 0) return;
      cancelTransformMode();
      view.clearSelection();
      selected = null;
      const map = new Map<string, Action | (() => void)>();
      const cells: Pos[] = [];
      const seen = new Set<string>();
      for (const a of spawns) {
        const k = posKey(a.at.c, a.at.r);
        if (seen.has(k)) continue;
        seen.add(k);
        cells.push(a.at);
        map.set(k, () => pickDjinnSpawn(a.at));
      }
      targeting = { map };
      targetingGuide = summonGuide(species);
      view.highlightCells(cells, true);
      renderSkillbar();
      return;
    }
    const actions = legalActions(state).filter(
      (a): a is SummonAction => a.type === 'summon' && a.species === species && !a.revive,
    );
    targetingGuide = summonGuide(species);
    startCellTargeting(actions);
  }

  /** v0.13.0: bước 2 Thổ Địa — chọn ô hang mới. */
  function pickDenSpawn(spawnAt: Pos): void {
    const actions = legalActions(state).filter(
      (a): a is SummonAction =>
        a.type === 'summon' && a.species === 'tho-dia' && a.at.c === spawnAt.c && a.at.r === spawnAt.r && !!a.denTarget,
    );
    if (actions.length === 0) { cancelTargeting(); return; }
    view.clearHighlights();
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    for (const a of actions) {
      map.set(posKey(a.denTarget!.c, a.denTarget!.r), a);
      cells.push(a.denTarget!);
    }
    targeting = { map };
    targetingGuide = {
      step: 2,
      total: 2,
      title: 'Chọn ô hang mới cho Thổ Địa dời tới',
      detail:
        'Bất kỳ ô đất sáng vàng nào trừ rừng và mặt nước, kể cả sân địch. Cấm ô có quân địch; ô có quân nhà thì quân đó coi như đã về hang. Bẫy không đi theo, ô hang cũ thành đất thường. Bấm ô là dời hang ngay và Thổ Địa tan biến.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }


  /** v0.12.0: Djinn bước 2 — chọn 1 trong 3 điều ước trên thanh triệu hồi. */
  function pickDjinnSpawn(spawnAt: Pos): void {
    djinnSpawn = spawnAt;
    if (!summonbar) return;
    summonbar.innerHTML = '';
    appendStepGuide(summonbar, {
      step: 2,
      total: 3,
      title: 'Chọn đúng 1 điều ước của Thần Đèn Djinn',
      detail:
        'Hồi sinh: chọn loài đã mất, đặt tự động gần hang nhà, không bảo hộ. Tài nguyên: đầy 12⚡ và +8🔮 ngay. Tráo vị trí: chọn 2 quân cùng môi trường đất/nước, không quân trong hang/bảo vệ tuyệt đối. Ban ước xong Djinn tan biến và hết lượt.',
    });
    const actions = legalActions(state).filter(
      (a): a is SummonAction =>
        a.type === 'summon' &&
        a.species === 'djinn' &&
        a.at.c === spawnAt.c &&
        a.at.r === spawnAt.r,
    );
    const reviveSpecies = [
      ...new Set(
        actions
          .filter((a) => a.wish === 'hoi-sinh' && a.wishSpecies)
          .map((a) => a.wishSpecies!),
      ),
    ];
    if (reviveSpecies.length > 0) {
      const cell = djinnReviveCell(state, state.turn);
      const b = document.createElement('button');
      b.dataset.wish = 'hoi-sinh';
      b.textContent = `Ước hồi sinh (đặt gần hang nhà${cell ? ` tại (${cell.c},${cell.r})` : ''}, không bảo hộ)`;
      b.addEventListener('click', () => pickWishRevive(reviveSpecies));
      summonbar.appendChild(b);
    }
    const resource = actions.find((a) => a.wish === 'tai-nguyen');
    if (resource) {
      const b = document.createElement('button');
      b.dataset.wish = 'tai-nguyen';
      b.textContent = 'Ước tài nguyên (đầy 12⚡ và +8🔮)';
      b.addEventListener('click', () => {
        djinnSpawn = null;
        if (summonbar) summonbar.hidden = true;
        void doSummon(resource);
      });
      summonbar.appendChild(b);
    }
    if (actions.some((a) => a.wish === 'trao-vi-tri')) {
      const b = document.createElement('button');
      b.dataset.wish = 'trao-vi-tri';
      b.textContent = 'Ước tráo vị trí 2 quân bất kỳ';
      b.addEventListener('click', () => startWishSwap());
      summonbar.appendChild(b);
    }
    const cancel = document.createElement('button');
    cancel.textContent = 'Hủy';
    cancel.addEventListener('click', () => cancelSummonFlow());
    summonbar.appendChild(cancel);
    summonbar.hidden = false;
    renderSkillbar();
  }

  /** v0.12.0: Djinn ước hồi sinh bước 3 — chọn loài đã mất. */
  function pickWishRevive(speciesList: string[]): void {
    if (!summonbar || !djinnSpawn) return;
    const spawnAt = djinnSpawn;
    summonbar.innerHTML = '';
    appendStepGuide(summonbar, {
      step: 3,
      total: 3,
      title: 'Chọn quân thường đã mất để Djinn hồi sinh',
      detail:
        'Quân trở lại ở ô đất trống gần hang nhà nhất, không bảo hộ và không được chọn vị trí. Bấm loài là ban ước ngay.',
    });
    for (const slug of speciesList) {
      const b = document.createElement('button');
      b.dataset.wishSpecies = slug;
      b.textContent = pieceName(slug);
      b.addEventListener('click', () => {
        djinnSpawn = null;
        if (summonbar) summonbar.hidden = true;
        void doSummon({
          type: 'summon',
          species: 'djinn',
          at: spawnAt,
          wish: 'hoi-sinh',
          wishSpecies: slug,
        });
      });
      summonbar.appendChild(b);
    }
    const cancel = document.createElement('button');
    cancel.textContent = 'Hủy';
    cancel.addEventListener('click', () => cancelSummonFlow());
    summonbar.appendChild(cancel);
    summonbar.hidden = false;
  }

  /** v0.12.0: Djinn ước tráo vị trí bước 3 — chọn quân thứ nhất. */
  function startWishSwap(): void {
    if (!djinnSpawn) return;
    if (summonbar) summonbar.hidden = true;
    const spawnAt = djinnSpawn;
    const actions = legalActions(state).filter(
      (a): a is SummonAction =>
        a.type === 'summon' &&
        a.species === 'djinn' &&
        a.wish === 'trao-vi-tri' &&
        a.at.c === spawnAt.c &&
        a.at.r === spawnAt.r,
    );
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    const seen = new Set<string>();
    for (const a of actions) {
      for (const pos of [a.wishTarget, a.wishPassenger]) {
        if (!pos) continue;
        const k = posKey(pos.c, pos.r);
        if (seen.has(k)) continue;
        seen.add(k);
        cells.push(pos);
        map.set(k, () => pickWishFirst(pos));
      }
    }
    targeting = { map };
    targetingGuide = {
      step: 3,
      total: 4,
      title: 'Chọn quân thứ nhất để tráo vị trí',
      detail:
        'Bấm quân sáng vàng bất kỳ (thường/thần thoại, cả hai phe), trừ quân trong hang và bảo vệ tuyệt đối. Sau đó chọn quân thứ hai cùng môi trường đất/nước.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** v0.12.0: Djinn ước tráo vị trí bước 4 — chọn quân thứ hai. */
  function pickWishFirst(first: Pos): void {
    if (!djinnSpawn) return;
    const spawnAt = djinnSpawn;
    const actions = legalActions(state).filter(
      (a): a is SummonAction =>
        a.type === 'summon' &&
        a.species === 'djinn' &&
        a.wish === 'trao-vi-tri' &&
        a.at.c === spawnAt.c &&
        a.at.r === spawnAt.r &&
        ((a.wishTarget?.c === first.c && a.wishTarget?.r === first.r) ||
          (a.wishPassenger?.c === first.c && a.wishPassenger?.r === first.r)),
    );
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    for (const a of actions) {
      const second =
        a.wishTarget?.c === first.c && a.wishTarget?.r === first.r
          ? a.wishPassenger
          : a.wishTarget;
      if (!second) continue;
      map.set(posKey(second.c, second.r), a);
      cells.push(second);
    }
    targeting = { map };
    const p = pieceAt(state, first.c, first.r);
    targetingGuide = {
      step: 4,
      total: 4,
      title: `Chọn quân thứ hai tráo vị trí với ${p ? pieceName(p.slug) : 'quân đã chọn'}`,
      detail:
        'Bấm quân sáng vàng cùng môi trường đất/nước với quân thứ nhất; tráo xong Djinn tan biến và hết lượt. Đáp ô cháy xét như thường.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** v0.12.0: Nguyệt Lão buộc chỉ đỏ bước 2 — chọn quân nhà. */
  function startFateTargeting(legend: PieceState): void {
    if (animating || state.winner) return;
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'buoc-chi-do' &&
        a.at.c === legend.c &&
        a.at.r === legend.r,
    );
    if (actions.length === 0) {
      showToast('Không có cặp quân nào buộc chỉ đỏ được lúc này.');
      return;
    }
    cancelTransformMode();
    view.clearSelection();
    selected = null;
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    const seen = new Set<string>();
    for (const a of actions) {
      if (!a.target) continue;
      const k = posKey(a.target.c, a.target.r);
      if (seen.has(k)) continue;
      seen.add(k);
      cells.push(a.target);
      const ally = a.target;
      map.set(k, () => pickFateAlly(legend, ally));
    }
    targeting = { map };
    targetingGuide = {
      step: 2,
      total: 3,
      title: 'Chọn quân thường NHÀ để buộc chỉ đỏ',
      detail:
        'Bấm quân nhà sáng vàng chưa bị buộc và không bảo vệ tuyệt đối từ trước. Sau đó chọn quân địch bị nối cùng.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** v0.12.0: Nguyệt Lão buộc chỉ đỏ bước 3 — chọn quân địch. */
  function pickFateAlly(legend: PieceState, ally: Pos): void {
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'buoc-chi-do' &&
        a.at.c === legend.c &&
        a.at.r === legend.r &&
        a.target?.c === ally.c &&
        a.target?.r === ally.r,
    );
    if (actions.length === 0) {
      cancelTargeting();
      return;
    }
    view.clearHighlights();
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    for (const a of actions) {
      if (!a.passenger) continue;
      map.set(posKey(a.passenger.c, a.passenger.r), a);
      cells.push(a.passenger);
    }
    targeting = { map };
    const p = pieceAt(state, ally.c, ally.r);
    targetingGuide = {
      step: 3,
      total: 3,
      title: `Chọn quân địch nối chỉ đỏ với ${p ? pieceName(p.slug) : 'quân nhà'}`,
      detail:
        'Bấm quân địch sáng vàng: một trong hai chết thì quân còn lại chết theo, kể cả bảo hộ đến sau. Buộc chỉ hết lượt và thông báo rõ cả hai quân.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** v0.12.0: Pesta gieo bệnh — chọn vật chủ địch. */
  function startPlagueTargeting(legend: PieceState): void {
    if (animating || state.winner) return;
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'gieo-benh' &&
        a.at.c === legend.c &&
        a.at.r === legend.r,
    );
    if (actions.length === 0) {
      showToast('Không có quân thường địch nào gieo bệnh được lúc này.');
      return;
    }
    targetingGuide = {
      step: 2,
      total: 2,
      title: 'Chọn quân thường địch làm vật chủ bệnh',
      detail:
        'Bấm quân THƯỜNG địch sáng vàng (không bảo vệ tuyệt đối từ trước, không trong hang; thần thoại miễn độc). Chỉ gieo được 1 lần duy nhất. Vùng nhiễm lan bán kính +1 mỗi lượt của bạn tới tối đa 1 (3×3); quân thường trong vùng chết cả hai phe; vật chủ chết sau 2 lượt của bạn.',
    };
    startCellTargeting(actions);
  }

  /**
   * v0.8.0: kỹ năng Dịch chuyển của Chim Lạc Việt — bước 1 chọn quân đồng
   * minh được chở (ô sáng vàng), bước 2 chọn ô đích hợp lệ cho quân đó.
   * Dùng xong Chim Lạc Việt biến mất (engine xử lý).
   */
  function startTeleportTargeting(legend: PieceState): void {
    if (animating || state.winner) return;
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'dich-chuyen' &&
        a.at.c === legend.c &&
        a.at.r === legend.r,
    );
    if (actions.length === 0) {
      showToast('Không có quân đồng minh nào chở được lúc này.');
      return;
    }
    cancelTransformMode();
    view.clearSelection();
    selected = null;
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    const seen = new Set<string>();
    for (const a of actions) {
      if (!a.passenger) continue;
      const k = posKey(a.passenger.c, a.passenger.r);
      if (seen.has(k)) continue;
      seen.add(k);
      cells.push(a.passenger);
      const passenger = a.passenger;
      map.set(k, () => pickTeleportPassenger(legend, passenger));
    }
    targeting = { map };
    targetingGuide = {
      step: 2,
      total: 3,
      title: 'Chọn quân đồng minh được Chim Lạc Việt chở',
      detail:
        'Bấm quân sáng vàng: quân thường, quân đang biến hình/kiệt sức đều chở được; không chở thần thoại. Sau đó bạn sẽ chọn ô đích.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** v0.8.0: bước 2 dịch chuyển — chọn ô đích cho quân đã chọn. */
  function pickTeleportPassenger(legend: PieceState, passenger: Pos): void {
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'dich-chuyen' &&
        a.at.c === legend.c &&
        a.at.r === legend.r &&
        a.passenger?.c === passenger.c &&
        a.passenger?.r === passenger.r,
    );
    if (actions.length === 0) {
      cancelTargeting();
      return;
    }
    view.clearHighlights();
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    for (const a of actions) {
      if (!a.target) continue;
      map.set(posKey(a.target.c, a.target.r), a);
      cells.push(a.target);
    }
    targeting = { map };
    const p = pieceAt(state, passenger.c, passenger.r);
    targetingGuide = {
      step: 3,
      total: 3,
      title: `Chọn ô đích cho ${p ? pieceName(p.slug) : 'quân đồng minh'} đáp xuống`,
      detail:
        'Bấm ô sáng vàng cùng môi trường đất/nước với quân được chở; không đáp vào hang, bẫy hoặc ô địch đang đứng. Quân biến hình/kiệt sức không đáp vào rừng. Dùng xong Chim Lạc Việt biến mất và hết lượt.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /**
   * v0.11.0: kỹ năng Hoán đổi của Hồ Ly — ô sáng vàng là quân ĐỒNG MINH
   * đổi chỗ được trên toàn bàn (kể cả thần thoại cùng phe; cùng môi trường,
   * trừ quân trong hang; xuyên cả bảo vệ tuyệt đối; không đổi quân địch).
   * Bấm quân đích = đổi chỗ ngay, tốn lượt của Hồ Ly.
   */
  /**
   * v0.11.2: kỹ năng Dâng nước của Thương Long — bước 2 chọn ô kề vùng
   * nước của nó để bành trướng thêm 1 ô (trừ ô bẫy). Bấm ô sáng vàng =
   * dâng ngay, hết lượt; quân trên ô đó chết đuối cả hai phe trừ bảo
   * vệ tuyệt đối, địa hình bị ngập mất tác dụng trong lúc ngập.
   */
  function startFloodTargeting(legend: PieceState): void {
    if (animating || state.winner) return;
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'dang-nuoc' &&
        a.at.c === legend.c &&
        a.at.r === legend.r,
    );
    if (actions.length === 0) {
      showToast('Không còn đoạn bờ nào dâng thủy triều được lúc này.');
      return;
    }
    cancelTransformMode();
    view.clearSelection();
    selected = null;
    floodChoice = null;
    const centers = new Map<string, Pos>();
    for (const a of actions) {
      if (a.target) centers.set(posKey(a.target.c, a.target.r), a.target);
    }
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    for (const center of centers.values()) {
      map.set(posKey(center.c, center.r), () =>
        pickFloodCenter(legend, center),
      );
      cells.push(center);
    }
    targeting = { map };
    targetingGuide = {
      step: 2,
      total: 3,
      title: 'Chọn ô TRUNG TÂM của đoạn bờ 3 ô',
      detail:
        'Bấm ô sáng vàng kề vùng nước của Thương Long, sau đó chọn hướng đoạn ngang hoặc dọc. Cả đoạn thành nước thuộc vùng diệt — chỉ ô bẫy trong đoạn giữ nguyên; rừng/tế đàn/hang bị ngập mất tác dụng, quân trên ô ngập chết đuối cả hai phe trừ bảo vệ tuyệt đối.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** v0.11.3: bước 3 dâng thủy triều — chọn hướng đoạn bờ. */
  function pickFloodCenter(legend: PieceState, center: Pos): void {
    floodChoice = { legend, center };
    targetingGuide = {
      step: 3,
      total: 3,
      title: `Chọn hướng đoạn bờ (tâm (${center.c},${center.r}))`,
      detail:
        'Rê chuột lên nút để xem trước 3 ô sẽ ngập; bấm nút là dâng ngay và hết lượt. Ô bẫy trong đoạn không ngập, các ô còn lại vẫn thành nước.',
    };
    view.highlightCells(
      floodSegmentCells(state, legend, center, 'ngang'),
      true,
    );
    renderSkillbar();
  }

  /**
   * v0.11.3: kỹ năng Kéo mồi của Thương Long — ô sáng vàng là quân địch
   * thường kề vùng nước của nó; bấm quân đó là kéo xuống nước chết
   * đuối ngay, hết lượt.
   */
  function startDragTargeting(legend: PieceState): void {
    if (animating || state.winner) return;
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'keo-moi' &&
        a.at.c === legend.c &&
        a.at.r === legend.r,
    );
    if (actions.length === 0) {
      showToast('Không có quân địch thường nào kề vùng nước để kéo lúc này.');
      return;
    }
    targetingGuide = {
      step: 2,
      total: 2,
      title: 'Chọn quân địch kéo xuống nước',
      detail:
        'Bấm quân địch sáng vàng đứng kề vùng nước của Thương Long: nó bị kéo xuống nước chết đuối ngay. Chỉ quân thường/biến hình, không thần thoại; bảo vệ tuyệt đối miễn. Kéo mồi hết lượt.',
    };
    startCellTargeting(actions);
  }

  function startSwapTargeting(legend: PieceState): void {
    if (animating || state.winner) return;
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'hoan-doi' &&
        a.at.c === legend.c &&
        a.at.r === legend.r,
    );
    if (actions.length === 0) {
      showToast('Không có quân nào hoán đổi được lúc này.');
      return;
    }
    targetingGuide = {
      step: 2,
      total: 2,
      title: 'Chọn quân ĐỒNG MINH đổi chỗ với Hồ Ly',
      detail:
        'Bấm quân nhà sáng vàng ở bất kỳ đâu trên bàn: phải cùng môi trường đất/nước với Hồ Ly và không ở trong hang; không đổi được quân địch. Hoán đổi xuyên bảo vệ tuyệt đối, tốn lượt và không giới hạn số lần.',
    };
    startCellTargeting(actions);
  }

  /**
   * v0.11.0: kỹ năng Đào hang của Địa Long — luồng 2 bước chọn: bước 2
   * chọn MIỆNG VÀO, bước 3 chọn MIỆNG ĐÍCH (cả hai ở bất kỳ ô đất nào
   * trừ bẫy/hang chính/sông-nước dâng và ô Địa Long đang đứng). Bấm ô
   * đích = đào ngay; cặp hang cũ của nó (nếu có) sập. Địa Long không tự
   * chui qua hang của mình.
   */
  function startDigTargeting(legend: PieceState): void {
    if (animating || state.winner) return;
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'dao-hang' &&
        a.at.c === legend.c &&
        a.at.r === legend.r,
    );
    if (actions.length === 0) {
      showToast('Không đào hang được ở vị trí này.');
      return;
    }
    const entries = new Map<string, Pos>();
    for (const a of actions) {
      if (a.entry) entries.set(posKey(a.entry.c, a.entry.r), a.entry);
    }
    const map = new Map<string, Action | (() => void)>();
    const cells: Pos[] = [];
    for (const entry of entries.values()) {
      map.set(posKey(entry.c, entry.r), () =>
        pickDigEntry(legend, entry),
      );
      cells.push(entry);
    }
    targeting = { map };
    targetingGuide = {
      step: 2,
      total: 3,
      title: 'Chọn miệng hang VÀO ở bất kỳ đâu trên bàn',
      detail:
        'Bấm ô đất sáng vàng bất kỳ trừ bẫy, hang chính, sông/nước dâng và ô Địa Long đang đứng. Quân thường/biến hình hai phe đi vào miệng này sẽ chờ một lượt rồi chui sang miệng đích; Địa Long không tự chui. Sau đó bạn sẽ chọn miệng đích.',
    };
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /** v0.11.0: bước 3 đào hang — chọn miệng đích cho miệng vào đã chọn. */
  function pickDigEntry(legend: PieceState, entry: Pos): void {
    const actions = legalActions(state).filter(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'dao-hang' &&
        a.at.c === legend.c &&
        a.at.r === legend.r &&
        a.entry?.c === entry.c &&
        a.entry?.r === entry.r,
    );
    if (actions.length === 0) {
      cancelTargeting();
      return;
    }
    view.clearHighlights();
    targetingGuide = {
      step: 3,
      total: 3,
      title: `Chọn miệng hang ĐÍCH (miệng vào (${entry.c},${entry.r}))`,
      detail:
        'Bấm ô đất sáng vàng bất kỳ trừ bẫy, hang chính, sông/nước dâng, ô Địa Long đang đứng và miệng vào — kể cả ô đang có quân đứng chặn. Cả hai phe đều chui được hai chiều; đào cặp mới thì cặp cũ sập, quân đang chờ mất trạng thái chờ và hết lượt của Địa Long.',
    };
    startCellTargeting(actions);
  }

  function openTfMenu(): void {
    if (!tfmenu || !selected) return;
    const energy = state.energy[state.turn];
    tfmenu.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'tft';
    head.textContent = 'BƯỚC 2/3 — CHỌN HÌNH BIẾN HÌNH';
    const guide = document.createElement('div');
    guide.className = 'tf-guide';
    guide.textContent =
      `Đang có ⚡${energy}. Chọn một hình đủ ⚡; sau đó game sẽ sáng các ô đích hợp lệ để bạn chọn ở bước 3.`;
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'tf-cancel';
    cancel.textContent = 'Hủy biến hình';
    cancel.addEventListener('click', () => {
      cancelTransformMode();
      renderSkillbar();
    });
    tfmenu.append(head, guide, cancel);
    for (const [key, tier] of Object.entries(rules.transform.tiers)) {
      const enough = energy >= tier.cost;
      const wrap = document.createElement('span');
      wrap.className = 'tf-opt-wrap';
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
        renderSkillbar();
      });
      wrap.appendChild(b);
      if (!enough) {
        // Lớp phủ bấm được trên nút bị khóa — để báo lý do bằng toast (nút disabled không nhận click)
        const cover = document.createElement('span');
        cover.className = 'tf-opt-cover';
        cover.addEventListener('click', () => {
          showToast(
            `Chưa đủ ⚡ để biến hình thành ${tier.name} — cần ⚡${tier.cost}, đang có ⚡${energy}.`,
          );
        });
        wrap.appendChild(cover);
      }
      tfmenu.appendChild(wrap);
    }
    tfmenu.hidden = false;
  }

  function resetInteraction(): void {
    targeting = null;
    targetingGuide = null;
    // v0.10.6: resetInteraction chỉ chạy ở ván mới / nạp state / vào
    // phòng / snapshot reconnect / rematch — quên dấu vết hiệu ứng mặt
    // đất để lần sync kế không phát lại mọc rừng hay lửa Rồng.
    view.resetFieldEffectTracking();
    clearForestPreviewListeners();
    summonFlow = null;
    fireChoice = null;
    firePreviewBtn = null; // v0.6.2: dọn cả xem trước vùng lửa
    view.clearFirePreview();
    burnArm = null;
    if (summonbar) summonbar.hidden = true;
    selected = null;
    lastInfoPiece = null;
    tfForm = null;
    closeTfMenu();
    view.clearHighlights();
    view.clearSelection();
    view.drawer.close();
    cancelChaosStage();
    hideChaosNotice();
    stopRiddleTimer();
    riddleShownKey = null;
    const riddleDlg = $('riddleDlg');
    if (riddleDlg) riddleDlg.hidden = true;
    const fogEl = $('fogBanner');
    if (fogEl) fogEl.hidden = true;
    refreshInfoBtn();
  }

  function start(mode: GameMode, opp: 'human' | 'bot' = 'human', level: BotLevelKey = 'vua'): void {
    // Bắt đầu ván offline thì rời phòng online (nếu đang ở trong phòng).
    if (online) leaveOnlineRoom();
    // Ván mới: hủy mọi yêu cầu bot đang treo của ván cũ
    opponent = opp;
    botLevel = level;
    botGen += 1;
    botClient.cancelAll();
    botThinking = false;
    fx.skip();
    state = createInitialState(mode, Math.floor(Math.random() * 4294967296));
    view.setBoardMode(mode); // v0.7.0: bàn 13×13 cho Thần Thoại, 9×11 cho hai chế độ còn lại
    seenEscalated = false;
    history = [];
    logs = [];
    logMarks = [];
    moveNo = 0;
    moveMarks = [];
    animating = false;
    lastFormByPieceId.clear(); // v0.5.1: ván mới — không còn quân nào đang mang hình
    endSoundKey = null;
    resetInteraction();
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
    if (isFullMode(mode)) void fx.preload();
  }

  function loadState(s: GameState): void {
    botGen += 1;
    botClient.cancelAll();
    botThinking = false;
    fx.skip();
    const base = createInitialState(
      s.mode === 'than-thoai' ? 'than-thoai' : isFullMode(s.mode) ? 'beastmorph' : 'classic',
    );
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
      consecutivePasses: s.consecutivePasses ?? 0,
      floods: s.floods ?? [],
      frozenBy: { ...base.frozenBy, ...(s.frozenBy ?? {}) },
      frozenTurns: { ...(s.frozenTurns ?? {}) },
      rooted: s.rooted ?? [],
      pendingRebirths: s.pendingRebirths ?? [],
      legendForests: s.legendForests ?? [],
      forestOrigins: s.forestOrigins ?? base.forestOrigins,
      burrows: s.burrows ?? [],
      burrowWaiting: s.burrowWaiting ?? [],
      rngState: s.rngState ?? base.rngState,
      chaosEvents: s.chaosEvents ?? [],
      legendEvents: s.legendEvents ?? [],
      fateLinks: s.fateLinks ?? [],
      plagues: s.plagues ?? [],
      dispels: s.dispels ?? [],
      pendingRiddle: s.pendingRiddle ?? null,
      usedRiddleIds: s.usedRiddleIds ?? [],
    };
    history = [];
    logs = [];
    logMarks = [];
    moveNo = 0;
    moveMarks = [];
    animating = false;
    view.setBoardMode(state.mode);
    seenEscalated = state.escalated ?? false;
    lastFormByPieceId.clear(); // v0.5.1: state nạp từ ngoài không kèm lịch sử biến hình
    // Nạp state dev/test: không phát tiếng thắng/thua cho ván đã kết thúc sẵn
    endSoundKey = state.winner ? `${state.winner.winner}:${state.ply}` : null;
    resetInteraction();
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
    if (isFullMode(state.mode)) void fx.preload();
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

  function freshChaosEvents(before: GameState, after: GameState): ChaosEvent[] {
    const seen = new Set((before.chaosEvents ?? []).map((e) => e.id));
    return (after.chaosEvents ?? []).filter((e) => !seen.has(e.id));
  }

  function freshLegendEvents(before: GameState, after: GameState): LegendEvent[] {
    const seen = new Set((before.legendEvents ?? []).map((e) => e.id));
    return (after.legendEvents ?? []).filter((e) => !seen.has(e.id));
  }

  /**
   * v0.10.5: nhật ký + thẻ thông báo + highlight cho MỌI sự kiện thần thoại
   * mới của một hành động thật. So id trước/sau nên convert/reconnect/nạp
   * state không phát lại; snapshot online của cả hai ghế đều đi qua đây.
   */
  function noteActionEvents(before: GameState, after: GameState): void {
    const chaos = freshChaosEvents(before, after);
    const viewer = viewerSide();
    const legend = freshLegendEvents(before, after).map((ev) =>
      ev.side !== viewer &&
      (fogOwnerAgainst(before, viewer) === ev.side ||
        fogOwnerAgainst(after, viewer) === ev.side)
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
    );
    if (chaos.length === 0 && legend.length === 0) return;
    for (const ev of legend) {
      logs.push(`— ${legendEventText(ev, ev.logText)}`);
    }
    for (const ev of chaos) logs.push(`— ${chaosEventLogText(ev)}`);
    renderLog();
    for (const ev of legend) {
      if (ev.kind === 'tail-escape') {
        const escape = ev.highlights.find((h) => h.kind === 'benefit');
        showTransformBanner(legendEventText(ev, ev.title));
        if (escape) view.flashTailEscape(escape.c, escape.r);
      } else if (ev.kind === 'tail-death') {
        showTransformBanner(legendEventText(ev, ev.title));
      } else if (ev.kind === 'dragon-fire') {
        // v0.10.6: lửa Rồng mẫu B trên canvas — ô lửa + ô Rồng lấy từ
        // highlights của event; nạn nhân suy từ before/after (quân đứng
        // trong vùng lửa mà biến mất — Hồ Ly thoát bằng đuôi còn id nên
        // không tính là nạn nhân). Đi qua noteActionEvents nên cả hai
        // ghế online đều thấy, reconnect không phát lại (so id event).
        const source = ev.highlights.find((h) => h.kind === 'source');
        const fireCells = ev.highlights
          .filter((h) => h.kind === 'harm' && h.label === 'Ô trong vùng lửa')
          .map((h) => ({ c: h.c, r: h.r }));
        if (source && fireCells.length > 0) {
          const fireKeys = new Set(fireCells.map((p) => `${p.c},${p.r}`));
          const victims = before.pieces
            .filter(
              (p) =>
                fireKeys.has(`${p.c},${p.r}`) &&
                !after.pieces.some((q) => q.id === p.id),
            )
            .map((p) => ({ c: p.c, r: p.r, side: p.side }));
          view.playDragonFire(fireCells, { c: source.c, r: source.r }, victims);
        }
      }
    }
    // v0.10.7: nuốt chửng kề bên ngoài lần phân giải — vòi khói kéo nạn
    // nhân vào Đế Giang (cả hai ghế online qua noteActionEvents).
    for (const ev of chaos) {
      if (ev.kind === 'swallow') view.playChaosSwallow(ev.at, ev.legendAt);
    }
    showChaosNotice(chaos, false, legend);
  }

  async function doMove(
    from: Pos,
    to: Pos,
    recordHistory = true,
    actionOverride?: MoveAction,
    presetNext?: GameState,
  ): Promise<void> {
    if (animating || state.winner) return;
    const moving = pieceAt(state, from.c, from.r);
    if (!moving) return;
    const action: Action = actionOverride ?? { type: 'move', from, to };
    // v0.4 online: hành động của NGƯỜI CHƠI chỉ GỬI lên máy chủ — snapshot
    // trả về mới là sự thật (đường trình diễn đi qua presetNext).
    if (online && !presetNext) {
      submitOnline(action);
      return;
    }
    // Quân bị ăn (theo state TRƯỚC nước đi) — cho nhật ký + tiếng ăn quân + chuỗi T-Rex
    const chainCells: Pos[] =
      action.type === 'move' && action.path ? action.path : [to];
    const capturedList = chainCells
      .map((cell) => pieceAt(state, cell.c, cell.r))
      .filter((p): p is PieceState => !!p && p.side !== moving.side);
    const captured = capturedList[0];
    let next: GameState;
    try {
      next = presetNext ?? applyAction(state, action);
    } catch {
      return; // Nước đi không hợp lệ — engine đã chặn, UI không đổi
    }
    const before = state;
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    const who =
      moving.kind === 'legend'
        ? `Thần thoại ${pieceName(moving.slug)}`
        : pieceName(moving.slug);
    // v0.6: Thương Long ĐỚP LÊN BỜ — `to` là ô bờ của nạn nhân, ô nó thực
    // đứng lại là `endAt` (ô nước); nhật ký + hoạt họa đi theo `endAt`.
    const endPos =
      action.type === 'move' && action.endAt ? action.endAt : to;
    // v0.10.9: quân kết thúc nước đi trên miệng hang thì ĐỨNG CHỜ tại
    // miệng đó (nhật ký ghi rõ; sự kiện burrow-wait hiện thẻ thông báo).
    const waitingNow = (next.burrowWaiting ?? []).some(
      (w) => w.pieceId === moving.id,
    );
    // v0.9.0: Hồ Ly bị "ăn" nhưng thoát bằng đuôi thì nhật ký không ghi hạ.
    const capturedGone = capturedList.filter(
      (p) => !next.pieces.some((q) => q.id === p.id),
    );
    logLine(
      actorLogText(
        before,
        moving.side,
        `${SIDE_LABEL[moving.side]} · ${who} (${from.c},${from.r}) → (${endPos.c},${endPos.r})` +
        (capturedGone.length > 1
          ? ` ăn chuỗi ${capturedGone.map((p) => pieceName(p.slug)).join(', ')}`
          : capturedGone[0]
            ? capturedGone[0].kind === 'legend'
              ? ` hạ thần thoại ${pieceName(capturedGone[0].slug)}`
              : ` ăn ${pieceName(capturedGone[0].slug)}`
            : '') +
        (waitingNow ? ' — vào hang đứng chờ' : ''),
      ),
    );
    audio.play(capturedGone.length > 0 ? 'capture' : 'move');
    // Animation: đi thường 1 đoạn; ăn chuỗi T-Rex trượt qua từng ô đáp của path
    if (chainCells.length > 1) {
      let prev = from;
      for (const cell of chainCells) {
        await view.animateMove(prev, cell);
        prev = cell;
      }
      if (prev.c !== to.c || prev.r !== to.r) await view.animateMove(prev, to);
    } else {
      await view.animateMove(from, endPos);
    }
    syncBoard();
    noteActionEvents(before, next);
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) advanceGame();
  }

  async function doTransform(
    from: Pos,
    to: Pos,
    form: string,
    recordHistory = true,
    presetNext?: GameState,
  ): Promise<void> {
    if (animating || state.winner) return;
    const moving = pieceAt(state, from.c, from.r);
    if (!moving) return;
    const captured = pieceAt(state, to.c, to.r);
    const action: Action = { type: 'transform', from, to, form };
    if (online && !presetNext) {
      submitOnline(action);
      return;
    }
    let next: GameState;
    try {
      next = presetNext ?? applyAction(state, action);
    } catch {
      return; // Nước biến hình không hợp lệ — engine đã chặn, UI không đổi
    }
    const before = state;
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    // v0.5.1 (E3): ghi hình vừa biến thành cho quân này — syncBoard ngay
    // dưới sẽ dựng figure quân đích và giữ suốt thời gian kiệt sức.
    lastFormByPieceId.set(moving.id, form);
    // v0.10.9: biến hình đáp lên miệng hang thì ĐỨNG CHỜ tại miệng.
    const waitingNow = (next.burrowWaiting ?? []).some(
      (w) => w.pieceId === moving.id,
    );
    logLine(
      actorLogText(
        before,
        moving.side,
        `${SIDE_LABEL[moving.side]} · ${pieceName(moving.slug)} ` +
          `biến hình ${formShortName(form)} (${from.c},${from.r}) → (${to.c},${to.r})` +
          (captured ? ` ăn ${pieceName(captured.slug)}` : '') +
          (waitingNow ? ' — vào hang đứng chờ' : ''),
      ),
    );
    // v0.2: thông báo biến hình trên màn hình + tiếng transformation.mp3
    showTransformBanner(
      `${pieceName(moving.slug)} của ${SIDE_LABEL[moving.side]} biến hình thành ${formShortName(form).toUpperCase()}!`,
    );
    audio.play('transformation');
    await view.animateMove(from, to);
    syncBoard();
    noteActionEvents(before, next);
    // v0.2.1: huy hiệu + nhãn hình chỉ hiện THOÁNG QUA (~1,2s) cùng thông báo
    // biến hình rồi token trở lại nguyên dạng thú (chỉ còn kiệt sức như cũ) —
    // KHÔNG còn huy hiệu bền trên token như v0.2.
    view.flashTransform(to.c, to.r, form);
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) advanceGame();
  }

  async function doSummon(
    action: SummonAction,
    recordHistory = true,
    presetNext?: GameState,
  ): Promise<void> {
    if (animating || state.winner) return;
    const side = state.turn;
    if (online && !presetNext) {
      // Gửi triệu hồi (kèm hồi sinh Phượng nếu có) lên máy chủ rồi chờ snapshot.
      summonFlow = null;
      if (summonbar) summonbar.hidden = true;
      submitOnline(action);
      return;
    }
    let next: GameState;
    try {
      next = presetNext ?? applyAction(state, action);
    } catch {
      return;
    }
    summonFlow = null;
    if (summonbar) summonbar.hidden = true;
    const before = state;
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    logLine(
      actorLogText(
        before,
        side,
        `${SIDE_LABEL[side]} triệu hồi ${pieceName(action.species)} tại (${action.at.c},${action.at.r})` +
          (action.revive
            ? ` + hồi sinh ${pieceName(action.revive.species)} tại (${action.revive.at.c},${action.revive.at.r})`
            : '') +
          (action.species === 'nguu-loc'
            ? ' + rừng phủ toàn bàn'
            : action.denTarget
              ? ` + dời hang tới (${action.denTarget.c},${action.denTarget.r})`
            : '') +
          (action.wish === 'hoi-sinh'
            ? ` + ước hồi sinh ${pieceName(action.wishSpecies ?? '')} gần hang nhà`
            : action.wish === 'tai-nguyen'
              ? ' + ước tài nguyên (đầy ⚡, +8🔮)'
              : action.wish === 'trao-vi-tri'
                ? ' + ước tráo vị trí 2 quân'
                : ''),
      ),
    );
    if (action.species !== 'de-giang') audio.play('summon');
    // Hiệu ứng triệu hồi đầy đủ; quân chỉ xuất hiện trên bàn ở khoảnh khắc giáng xuống
    await fx.summon(action.species, side, action.at, () => {
      syncBoard();
      renderHud();
      return view.cells[action.at.r]?.[action.at.c]?.querySelector('.tok') ?? null;
    });
    syncBoard();
    noteActionEvents(before, next);
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) advanceGame();
  }

  async function doSkill(
    action: SkillAction,
    recordHistory = true,
    presetNext?: GameState,
  ): Promise<void> {
    if (animating || state.winner) return;
    fireChoice = null; // đã chốt kỹ năng — đóng lựa chọn chế độ phun lửa nếu đang mở
    const before = state;
    const legend = pieceAt(state, action.at.c, action.at.r);
    if (!legend) return;
    if (online && !presetNext) {
      submitOnline(action);
      return;
    }
    let next: GameState;
    try {
      next = presetNext ?? applyAction(state, action);
    } catch {
      return;
    }
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    const side = legend.side;
    const name = pieceName(legend.slug);
    const label = SKILL_LABELS[action.skill] ?? action.skill;
    // Các quân bị tiêu diệt bởi kỹ năng (phun lửa / đóng băng sông / dâng nước)
    const gone = before.pieces.filter(
      (p) => p.id !== legend.id && !next.pieces.some((q) => q.id === p.id),
    );
    // A2 (v0.5): nhật ký cũng ghi nhánh/hướng THEO GÓC NHÌN của người vừa
    // bấm (người đọc nhật ký ở ghế Đỏ thấy đúng phía họ đã chọn trên màn hình).
    const detail =
      action.skill === 'dang-nuoc' && action.target
          ? ` đoạn bờ ${action.dir === 'doc' ? 'dọc' : 'ngang'} tâm (${action.target.c},${action.target.r})`
          : action.skill === 'keo-moi' && action.target
            ? ` ${pieceName(pieceAt(before, action.target.c, action.target.r)?.slug ?? '')} ở (${action.target.c},${action.target.r})`
          : action.skill === 'phun-lua'
            ? action.mode === 'duong-thang'
              ? action.dir === 'ngang'
                ? ' (đường thẳng ngang)'
                : ' (đường thẳng dọc)'
              : ' (đốt xung quanh)'
            : action.skill === 'dich-chuyen' && action.passenger && action.target
              ? ` ${pieceName(pieceAt(before, action.passenger.c, action.passenger.r)?.slug ?? '')} ` +
                `(${action.passenger.c},${action.passenger.r}) → (${action.target.c},${action.target.r})` +
                ' — Chim Lạc Việt biến mất'
              : action.skill === 'hoan-doi' && action.target
                ? ` với ${pieceName(pieceAt(before, action.target.c, action.target.r)?.slug ?? '')} ` +
                  `ở (${action.target.c},${action.target.r})`
                : action.skill === 'dao-hang' && action.target
                  ? ` — miệng vào (${action.entry?.c},${action.entry?.r}) ↔ miệng đích (${action.target.c},${action.target.r})`
                  : action.skill === 'buoc-chi-do' && action.target && action.passenger
                    ? ` ${pieceName(pieceAt(before, action.target.c, action.target.r)?.slug ?? '')} ↔ ${pieceName(pieceAt(before, action.passenger.c, action.passenger.r)?.slug ?? '')}`
                    : action.skill === 'gieo-benh' && action.target
                      ? ` lên ${pieceName(pieceAt(before, action.target.c, action.target.r)?.slug ?? '')} ở (${action.target.c},${action.target.r})`
                      : action.skill === 'lao-xuong-song' && action.target
                        ? ` xuống nước (${action.target.c},${action.target.r})`
                        : action.skill === 'lao-vao-than-thu' && action.target
                          ? ` vào ${pieceName(pieceAt(before, action.target.c, action.target.r)?.slug ?? '')} ở (${action.target.c},${action.target.r})`
                        : '';
    const goneText =
      action.skill !== 'hon-mang' && gone.length > 0
        ? ` — tiêu diệt ${gone.map((p) => pieceName(p.slug)).join(', ')}`
        : '';
    if (action.skill === 'hon-mang') {
      const fresh = freshChaosEvents(before, next);
      const legendFresh = freshLegendEvents(before, next);
      const completed = await presentChaosSequence(
        fresh,
        () => {
          logLine(`${SIDE_LABEL[side]} · ${name} dùng ${label}${detail}`);
          syncBoard();
          renderEnergy();
          for (const ev of legendFresh) {
            logs.push(`— ${legendEventText(ev, ev.logText)}`);
            if (ev.kind === 'tail-escape' || ev.kind === 'tail-death') {
              showTransformBanner(legendEventText(ev, ev.title));
              const escape = ev.highlights.find((h) => h.kind === 'benefit');
              if (escape) view.flashTailEscape(escape.c, escape.r);
            }
          }
          for (const ev of fresh) logs.push(`— ${chaosEventLogText(ev)}`);
          renderLog();
        },
        legendFresh,
        before.pieces
          .filter((p) => p.side === side && p.kind === 'normal')
          .map((p) => ({ c: p.c, r: p.r })),
      );
      if (!completed) return;
    } else {
      logLine(actorLogText(before, side, `${SIDE_LABEL[side]} · ${name} dùng ${label}${detail}${goneText}`));
      if (gone.length > 0) audio.play('capture');
      syncBoard();
      noteActionEvents(before, next);
    }
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) advanceGame();
  }

  /** v0.10.9: quân đang chờ chui sang miệng đích (ăn luôn quân chặn nếu có). */
  async function doBurrow(
    action: BurrowAction,
    recordHistory = true,
    presetNext?: GameState,
  ): Promise<void> {
    if (animating || state.winner) return;
    const moving = pieceAt(state, action.from.c, action.from.r);
    if (!moving) return;
    if (online && !presetNext) {
      submitOnline(action);
      return;
    }
    const blocker = pieceAt(state, action.to.c, action.to.r);
    let next: GameState;
    try {
      next = presetNext ?? applyAction(state, action);
    } catch {
      return;
    }
    const before = state;
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    const blockerGone =
      blocker && !next.pieces.some((p) => p.id === blocker.id)
        ? blocker
        : null;
    logLine(
      actorLogText(
        before,
        moving.side,
        `${SIDE_LABEL[moving.side]} · ${pieceName(moving.slug)} chui hang ` +
          `(${action.from.c},${action.from.r}) → (${action.to.c},${action.to.r})` +
          (blockerGone ? ` ăn luôn quân chặn ${pieceName(blockerGone.slug)}` : ''),
      ),
    );
    audio.play(blockerGone ? 'capture' : 'move');
    await view.animateMove(action.from, action.to);
    syncBoard();
    noteActionEvents(before, next);
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) advanceGame();
  }

  async function doSacrifice(
    at?: Pos,
    recordHistory = true,
    presetNext?: GameState,
  ): Promise<void> {
    const from = at ?? selected;
    if (animating || state.winner || !from) return;
    const piece = pieceAt(state, from.c, from.r);
    if (!piece) return;
    const action: Action = { type: 'sacrifice', at: { c: piece.c, r: piece.r } };
    if (online && !presetNext) {
      submitOnline(action);
      return;
    }
    let next: GameState;
    try {
      next = presetNext ?? applyAction(state, action);
    } catch {
      return;
    }
    const before = state;
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    const rank = rules.pieces[piece.slug]?.rank ?? 0;
    logLine(
      actorLogText(
        before,
        piece.side,
        `${SIDE_LABEL[piece.side]} hiến tế ${pieceName(piece.slug)} tại tế đàn (+${rank}🔮)`,
      ),
    );
    view.clearSelection();
    selected = null;
    syncBoard();
    noteActionEvents(before, next);
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) advanceGame();
  }


  // ——— v0.12.0: dialog câu đố Nhân Sư ———
  function stopRiddleTimer(): void {
    if (riddleTimer) clearInterval(riddleTimer);
    riddleTimer = null;
  }

  function renderRiddle(): void {
    const dlgEl = $('riddleDlg');
    if (!dlgEl) return;
    const pending = state.pendingRiddle;
    const viewer = viewerSide();
    const humanAnswerer =
      pending &&
      pending.answerSide === viewer &&
      !(opponent === 'bot' && pending.answerSide === 'o');
    if (!pending || state.winner) {
      dlgEl.hidden = true;
      stopRiddleTimer();
      riddleShownKey = null;
      return;
    }
    const title = $('riddleTitle');
    const question = $('riddleQuestion');
    const timerEl = $('riddleTimer');
    const opts = $('riddleOpts');
    if (!title || !question || !timerEl || !opts) return;
    if (!humanAnswerer) {
      // Người ra đố chờ đối thủ trả lời (online/vs Máy); máy bị đố thì
      // bot tự trả lời theo xác suất mức máy, không hiện dialog.
      if (opponent === 'bot' && pending.answerSide === 'o') {
        dlgEl.hidden = true;
        stopRiddleTimer();
        riddleShownKey = null;
        return;
      }
      title.textContent = 'Đang chờ đối thủ trả lời câu đố Nhân Sư';
      question.textContent = `“${pending.question}”`;
      timerEl.textContent =
        pending.phase === 'answer'
          ? 'Đối thủ có 30 giây; đáp đúng Nhân Sư tan biến, đáp sai phải chọn 1 quân cho nó ăn thịt.'
          : 'Đối thủ đáp sai — đang chọn 1 quân của họ cho Nhân Sư ăn thịt.';
      opts.innerHTML = '';
      dlgEl.hidden = false;
      return;
    }
    if (pending.phase === 'sacrifice') {
      stopRiddleTimer();
      riddleShownKey = null;
      title.textContent = 'Đáp sai — chọn 1 quân của bạn cho Nhân Sư ăn thịt';
      question.textContent = `“${pending.question}” Chọn quân hy sinh (không bảo vệ tuyệt đối); chọn xong bạn đi lượt thường của mình.`;
      timerEl.textContent = 'Bước 2/2 — chọn quân bị ăn thịt';
      opts.innerHTML = '';
      const candidates = legalActions(state).filter(
        (a): a is RiddleAction => a.type === 'riddle' && !!a.sacrificeAt,
      );
      if (candidates.length === 0) {
        const b = document.createElement('button');
        b.textContent = 'Không còn quân nào để Nhân Sư ăn';
        b.addEventListener('click', () => void doRiddle({ type: 'riddle' }));
        opts.appendChild(b);
      }
      for (const a of candidates) {
        const piece = pieceAt(state, a.sacrificeAt!.c, a.sacrificeAt!.r);
        const b = document.createElement('button');
        b.dataset.sacrificeAt = `${a.sacrificeAt!.c},${a.sacrificeAt!.r}`;
        b.textContent = `${piece ? pieceName(piece.slug) : 'Quân'} tại (${a.sacrificeAt!.c},${a.sacrificeAt!.r})`;
        b.addEventListener('click', () => void doRiddle(a));
        opts.appendChild(b);
      }
      dlgEl.hidden = false;
      return;
    }
    const key = `${pending.riddleId}:${pending.askerSide}:${(state.usedRiddleIds ?? []).length}`;
    title.textContent = 'Trả lời đúng để Nhân Sư tan biến';
    question.textContent = `“${pending.question}”`;
    if (riddleShownKey !== key) {
      riddleShownKey = key;
      riddleDeadline = Date.now() + 30_000;
      opts.innerHTML = '';
      const input = document.createElement('input');
      input.type = 'text';
      input.dataset.riddleAnswer = '1';
      input.placeholder = 'Nhập câu trả lời của bạn…';
      input.autocomplete = 'off';
      const submit = document.createElement('button');
      submit.dataset.riddleSubmit = '1';
      submit.textContent = 'Trả lời';
      const send = (): void => {
        stopRiddleTimer();
        void doRiddle({ type: 'riddle', answer: input.value });
      };
      submit.addEventListener('click', send);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
      opts.appendChild(input);
      opts.appendChild(submit);
      setTimeout(() => input.focus(), 50);
      stopRiddleTimer();
      riddleTimer = setInterval(() => {
        const left = Math.max(0, Math.ceil((riddleDeadline - Date.now()) / 1000));
        timerEl.textContent = `Bước 1/2 — còn ${left} giây (hết giờ tính sai)`;
        if (left <= 0) {
          stopRiddleTimer();
          void doRiddle({ type: 'riddle', answer: '' });
        }
      }, 250);
    }
    const left = Math.max(0, Math.ceil((riddleDeadline - Date.now()) / 1000));
    timerEl.textContent = `Bước 1/2 — còn ${left} giây (hết giờ tính sai)`;
    dlgEl.hidden = false;
  }

  async function doRiddle(
    action: RiddleAction,
    recordHistory = true,
    presetNext?: GameState,
  ): Promise<void> {
    if (animating || state.winner) return;
    if (online && !presetNext) {
      stopRiddleTimer();
      submitOnline(action);
      return;
    }
    let next: GameState;
    try {
      next = presetNext ?? applyAction(state, action);
    } catch {
      return;
    }
    stopRiddleTimer();
    riddleShownKey = null;
    const before = state;
    animating = true;
    if (recordHistory) pushHistory();
    state = next;
    logLine(
      actorLogText(
        before,
        before.turn,
        action.sacrificeAt
          ? `${SIDE_LABEL[before.turn]} chọn quân tại (${action.sacrificeAt.c},${action.sacrificeAt.r}) cho Nhân Sư ăn thịt`
          : `${SIDE_LABEL[before.turn]} trả lời câu đố Nhân Sư`,
      ),
    );
    syncBoard();
    noteActionEvents(before, next);
    animating = false;
    renderHud();
    renderBanner();
    if (recordHistory) advanceGame();
  }

  // ——— Lượt của máy (GĐ4) ———

  /**
   * v0.3 — TỰ ĐỘNG BỎ QUA LƯỢT khi bí nước: sau mỗi hành động, nếu phe đang
   * tới lượt có 0 hành động hợp lệ mà ván chưa kết thúc thì TỰ ĐỘNG pass
   * (engine vẫn chạy đủ xử lý cuối lượt), ghi nhật ký + toast, lặp tới khi có
   * phe đi được hoặc ván hòa vì 6 pass liên tiếp. Xong mới tới lượt máy (nếu có).
   */
  function advanceGame(): void {
    while (!state.winner && legalActions(state).length === 0) {
      const side = state.turn;
      const before = state;
      pushHistory();
      try {
        state = applyAction(state, { type: 'pass' });
      } catch {
        break; // engine từ chối pass (không nên xảy ra) — dừng để không treo vòng lặp
      }
      logLine(`${SIDE_LABEL[side]} không có nước đi khả dụng — bỏ qua lượt`);
      showToast(`${SIDE_LABEL[side]} không có nước đi khả dụng — bỏ qua lượt`);
      syncBoard();
      noteActionEvents(before, state);
      renderHud();
      renderBanner();
    }
    maybeBotTurn();
  }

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
    // v0.12.0: máy bị sương thì nghĩ trên bản đã lọc (chỉ thấy quân mình)
    // — đánh giá mù/suy giảm; nước chọn ra được kiểm hợp lệ trên state
    // thật ở applyBotPlan, không dùng vị trí ẩn để tối ưu.
    const thinkState = isFogged(state, 'o')
      ? filterStateForViewer(state, 'o')
      : state;
    void botClient.think(thinkState, botLevel).then((plan) => {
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
    let a = plan.action;
    // v0.12.0: nước máy chọn trong sương có thể không hợp lệ trên bàn
    // thật (ô đích có quân ẩn) — thay bằng một nước hợp lệ ngẫu nhiên,
    // chỉ kiểm tính hợp lệ chứ không tối ưu theo vị trí ẩn.
    if (
      a.type !== 'convert' &&
      !(a.type === 'pass' && legalActions(state).length === 0) &&
      !legalActions(state).some(
        (x) => JSON.stringify(x) === JSON.stringify(a),
      )
    ) {
      const legal = legalActions(state);
      const pool = legal.filter((x) => x.type !== 'summon');
      a = (pool.length > 0 ? pool : legal)[
        Math.floor(Math.random() * (pool.length > 0 ? pool.length : legal.length))
      ] ?? { type: 'pass' };
    }
    if (a.type === 'riddle') await doRiddle(a, false);
    else if (a.type === 'move') await doMove(a.from, a.to, false, a);
    else if (a.type === 'transform') await doTransform(a.from, a.to, a.form, false);
    else if (a.type === 'summon') await doSummon(a, false);
    else if (a.type === 'skill') await doSkill(a, false);
    else if (a.type === 'burrow') await doBurrow(a, false);
    else if (a.type === 'sacrifice') await doSacrifice(a.at, false);
    else if (a.type === 'pass') {
      // v0.3: bot bí nước → pass như người (lịch sử đã push ở đầu applyBotPlan)
      const before = state;
      try {
        state = applyAction(state, a);
        logLine(`${SIDE_LABEL[botSide]} không có nước đi khả dụng — bỏ qua lượt`);
      } catch {
        /* ván đã đổi trong lúc máy nghĩ — bỏ qua */
      }
      syncBoard();
      noteActionEvents(before, state);
    }
    if (gen !== botGen) return;
    botThinking = false;
    renderHud();
    renderBanner();
    // Sau lượt máy, nếu NGƯỜI bị bí nước thì cũng tự động pass luôn (v0.3)
    advanceGame();
  }

  function doConvert(): void {
    if (animating || botThinking || state.winner) return;
    // v0.4 online: convert là hành động đặc biệt (không có trong legalActions)
    // — gửi lên máy chủ như mọi hành động khác, chờ snapshot xác nhận.
    if (online) {
      submitOnline({ type: 'convert' });
      return;
    }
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
    // v0.4: ván online do máy chủ giữ — không hoàn tác được.
    if (online) {
      showToast('Ván online không hoàn tác được — máy chủ đang giữ ván.');
      return;
    }
    if (animating || botThinking || history.length === 0) return;
    fx.skip();
    hideChaosNotice();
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
    targetingGuide = null;
    clearForestPreviewListeners();
    summonFlow = null;
    if (summonbar) summonbar.hidden = true;
    tfForm = null;
    closeTfMenu();
    view.clearHighlights();
    view.clearSelection();
    view.resetFieldEffectTracking(); // v0.10.6: hoàn tác không phát lại mọc rừng/lửa
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
    maybeBotTurn();
  }

  // ——— Toast lý do (v0.2): suy lý do từ state cho các cú bấm không đi được ———

  /** Lý do một quân không đi được (kiệt sức / đóng băng / trói / aura / bất động). */
  function blockedReason(p: PieceState): string {
    const name = pieceName(p.slug);
    const gate = deGiangGatePiece(state);
    if (gate && p.id !== gate.id) {
      return 'Lượt này thuộc về Đế Giang — chỉ tự phân giải hoặc lăn chính nó.';
    }
    if (state.exhausted.includes(p.id)) {
      return `${name} đang kiệt sức sau biến hình — phải nghỉ lượt này.`;
    }
    if ((state.frozenTurns[p.id] ?? 0) > 0) {
      return `${name} đang bị đóng băng — không đi được.`;
    }
    if (state.rooted.includes(p.id)) {
      return `${name} đang bị trói ở bẫy địch — phải nghỉ lượt này.`;
    }
    if (isAuraFrozen(state, p)) {
      return `${name} đang bị đóng băng trong vùng băng của Ma Mút — nó đi lại được khi ra khỏi vùng hoặc Ma Mút rời bàn.`;
    }
    if (p.kind === 'legend' && (p.slug === 'rua-co-dai' || p.slug === 'nguu-loc')) {
      return `${name} không di chuyển được — nó trấn giữ vị trí của mình.`;
    }
    if (p.kind === 'legend' && p.slug === 'thuong-long') {
      return `${name} chỉ bơi trong vùng nước liên thông và đớp quân địch trên bờ kề ô nước — hiện không có ô nước/ô bờ nào tới được.`;
    }
    return `${name} không có nước đi hợp lệ ở vị trí này.`;
  }

  /** Đường thẳng/hàng/chéo giữa 2 ô có ô nước khác môi trường xuất phát không (cho Tượng/Xe). */
  function lineCrossesEnv(from: Pos, to: Pos, fromWater: boolean): boolean {
    const dc = Math.sign(to.c - from.c);
    const dr = Math.sign(to.r - from.r);
    if (dc === 0 && dr === 0) return false;
    // Chỉ xét khi 2 ô thẳng hàng (ngang/dọc/chéo)
    if (!(from.c === to.c || from.r === to.r || Math.abs(to.c - from.c) === Math.abs(to.r - from.r))) {
      return false;
    }
    let c = from.c + dc;
    let r = from.r + dr;
    while (c !== to.c || r !== to.r) {
      if (isWaterCell(state, c, r) !== fromWater) return true;
      c += dc;
      r += dr;
    }
    return false;
  }

  view.setGameHooks({
    canSelect: (_slug, side) =>
      !animating &&
      !botThinking &&
      !state.winner &&
      side === state.turn &&
      // v0.4 online: chỉ chọn được quân của GHẾ MÌNH, đúng lượt mình, khi
      // không có hành động nào đang chờ máy chủ xác nhận và ván chưa bị
      // phòng kết thúc (đầu hàng / mất kết nối).
      (!online || (side === mySide && !netPending && !onlineResult)),
    targetsFor: (c, r) =>
      legalActions(state)
        .filter(
          (a): a is MoveAction | BurrowAction =>
            (a.type === 'move' || a.type === 'burrow') &&
            a.from.c === c &&
            a.from.r === r,
        )
        .map((a) => a.to),
    onMove: (from, to) => {
      // T-Rex ăn chuỗi: chọn hành động có path dài nhất kết thúc đúng ô đã bấm
      const cands = legalActions(state).filter(
        (a): a is MoveAction =>
          a.type === 'move' &&
          a.from.c === from.c &&
          a.from.r === from.r &&
          a.to.c === to.c &&
          a.to.r === to.r,
      );
      cands.sort((a, b) => (b.path?.length ?? 0) - (a.path?.length ?? 0));
      // v0.10.9: bấm miệng đích của quân đang chờ mà không trùng nước đi
      // thường nào → chui hang (nút Chui hang trên thanh kỹ năng là
      // đường chính, bấm ô là đường tắt).
      if (cands.length === 0) {
        const burrowAct = legalActions(state).find(
          (a): a is BurrowAction =>
            a.type === 'burrow' &&
            a.from.c === from.c &&
            a.from.r === from.r &&
            a.to.c === to.c &&
            a.to.r === to.r,
        );
        if (burrowAct) {
          const mover0 = pieceAt(state, from.c, from.r);
          if (
            mover0 &&
            !isAbsolutelyProtected(state, mover0) &&
            isBurningCell(to.c, to.r) &&
            !burnConfirm(`burrow:${from.c},${from.r}>${to.c},${to.r}`)
          ) {
            const tok = view.cells[from.r]?.[from.c]?.querySelector('.tok') as
              | HTMLElement
              | null;
            tok?.click();
            burnArm = `burrow:${from.c},${from.r}>${to.c},${to.r}`;
            return;
          }
          void doBurrow(burrowAct);
          return;
        }
      }
      // v0.3 — CẢNH BÁO Ô CHÁY: ô đích (hoặc bất kỳ ô đáp nào trong chuỗi ăn
      // T-Rex) đang cháy và quân đi KHÔNG được bảo vệ tuyệt đối → toast cảnh
      // báo ở lần bấm 1, bấm LẦN 2 mới đi thật. Sau cảnh báo, chọn lại quân
      // để người chơi bấm tiếp (bàn đã bỏ chọn khi gọi hook này).
      const chosen = cands[0];
      const mover = pieceAt(state, from.c, from.r);
      if (chosen && mover && !isAbsolutelyProtected(state, mover)) {
        // v0.6: Thương Long đớp bờ đứng ở `endAt` (ô nước, không cháy) — ô
        // bờ `to` nó không bước vào nên không cảnh báo cháy ở đó.
        const cells =
          chosen.path && chosen.path.length > 0
            ? chosen.path
            : [chosen.endAt ?? chosen.to];
        if (cells.some((p) => isBurningCell(p.c, p.r))) {
          const key = `move:${from.c},${from.r}>${to.c},${to.r}`;
          if (!burnConfirm(key)) {
            const tok = view.cells[from.r]?.[from.c]?.querySelector('.tok') as
              | HTMLElement
              | null;
            tok?.click();
            burnArm = key; // chọn lại quân đã kích onSelectionChange (tự xóa gài) — gài lại
            return;
          }
        }
      }
      void doMove(from, to, true, chosen);
    },
    onSelectionChange: (sel) => {
      selected = sel;
      if (sel) lastInfoPiece = { slug: sel.slug, side: sel.side };
      // Đổi/bỏ lựa chọn quân → hủy chế độ chọn hình (bàn đã tự khôi phục ô đi thường)
      tfForm = null;
      fireChoice = null;
      // v0.3: CHỌN MỘT QUÂN (sel khác null) thì hủy gài xác nhận ô cháy; còn
      // BỎ chọn (sel = null) thì GIỮ gài — vì bàn luôn bỏ chọn ngay trước khi
      // gọi onMove/onTransform, nếu xóa ở đây thì lần bấm 2 không bao giờ qua
      // được cổng cảnh báo.
      if (sel) burnArm = null;
      closeTfMenu();
      refreshTfBtn();
      refreshInfoBtn();
      renderSkillbar();
    },
    transformTargetsFor: (c, r, form) =>
      legalActions(state)
        .filter(
          (a): a is Extract<Action, { type: 'transform' }> =>
            a.type === 'transform' && a.form === form && a.from.c === c && a.from.r === r,
        )
        .map((a) => a.to),
    onTransform: (from, to, form) => {
      // v0.3 — cảnh báo ô cháy như onMove (biến hình đáp vào ô cháy cũng bị thiêu)
      const mover = pieceAt(state, from.c, from.r);
      if (mover && !isAbsolutelyProtected(state, mover) && isBurningCell(to.c, to.r)) {
        const key = `tf:${form}:${from.c},${from.r}>${to.c},${to.r}`;
        if (!burnConfirm(key)) {
          const tok = view.cells[from.r]?.[from.c]?.querySelector('.tok') as
            | HTMLElement
            | null;
          tok?.click();
          burnArm = key; // chọn lại quân đã kích onSelectionChange (tự xóa gài) — gài lại
          // Mở lại chế độ biến hình cho quân vừa chọn lại để bấm tiếp ô đích
          view.showTransformTargets(form);
          tfForm = form;
          refreshTfBtn();
          return;
        }
      }
      void doTransform(from, to, form);
    },
    onCellAction: (c, r) => {
      if (!targeting) return false;
      const entry = targeting.map.get(posKey(c, r));
      if (!entry) {
        cancelTargeting();
        return false;
      }
      // v0.3 — cảnh báo ô cháy cho ô XUẤT HIỆN của triệu hồi (thần thoại đáp
      // xuống ô cháy cũng bị thiêu): bấm lần 1 chỉ cảnh báo và GIỮ chế độ
      // chọn đích, bấm lần 2 mới triệu hồi. (Ô đặt quân hồi sinh của Phượng
      // không qua cổng này — quân hồi sinh có bảo hộ Phượng, đứng lửa vô sự.)
      const isSpawnPick =
        typeof entry === 'function' ||
        (entry.type === 'summon' && entry.at.c === c && entry.at.r === r);
      // v0.8.0: ô đích dịch chuyển của Chim Lạc Việt đang cháy cũng phải
      // qua cổng xác nhận — quân được chở đáp xuống lửa sẽ bị thiêu.
      const isTeleportDest =
        typeof entry !== 'function' &&
        entry.type === 'skill' &&
        entry.skill === 'dich-chuyen';
      if ((isSpawnPick || isTeleportDest) && isBurningCell(c, r)) {
        if (!burnConfirm(`cell:${c},${r}`)) return true;
      }
      targeting = null;
      targetingGuide = null;
      clearForestPreviewListeners();
      view.clearHighlights();
      if (typeof entry === 'function') {
        entry();
        return true;
      }
      if (entry.type === 'summon') void doSummon(entry);
      else if (entry.type === 'skill') void doSkill(entry);
      return true;
    },
    onPieceBlocked: (c, r) => {
      const p = pieceAt(state, c, r);
      if (!p || p.side !== state.turn || state.winner) return;
      // Quân không có nước đi thường nhưng BIẾN HÌNH được thì không báo "bị
      // chặn" — người chơi vẫn còn đường biến hình (dải gợi ý/mục 5 dẫn tới).
      const hasTf = legalActions(state).some(
        (a) => a.type === 'transform' && a.from.c === c && a.from.r === r,
      );
      if (!hasTf) showToast(blockedReason(p));
    },
    onTargetRejected: (from, c, r) => {
      const attacker = pieceAt(state, from.c, from.r);
      if (!attacker || state.winner) return;
      // Biến hình (không phải Pháo): sông là rào cản tuyệt đối cả 2 chiều —
      // kiểm tra trước cả khi ô đích trống.
      if (tfForm && tfForm !== 'phao') {
        const fromWater = isWaterCell(state, from.c, from.r);
        const toWater = isWaterCell(state, c, r);
        if (
          fromWater !== toWater ||
          ((tfForm === 'tuong_CONFIRM' || tfForm === 'xe' || tfForm === 'huong-xa') &&
            lineCrossesEnv(from, { c, r }, fromWater))
        ) {
          showToast('Sông cản đường biến hình — chỉ Pháo mới bay qua được sông.');
          return;
        }
      }
      const target = pieceAt(state, c, r);
      if (!target || target.side === attacker.side) return;
      const tName = pieceName(target.slug);
      if (isPhoenixGuarded(state, target)) {
        showToast(`${tName} đang có bảo hộ Phượng — bất khả xâm phạm, không ăn được.`);
        return;
      }
      if (isProtectedByAura(state, target)) {
        showToast(`${tName} đang được Huyền Vũ bảo vệ — không ăn được.`);
        return;
      }
      if (target.kind === 'legend' && attacker.kind === 'normal') {
        // v0.11.0: Hồ Ly là ngoại lệ duy nhất — quân thường cấp ≥4 ăn
        // được nó, cấp 1–3 thì không; quân biến hình ăn được nó khi đáp
        // xuống ô nó (nước hợp lệ thì không vào nhánh toast này).
        if (target.slug === 'ho-ly' && !tfForm) {
          const minRank =
            legendDetailNumber(
              'ho-ly',
              'captureException',
              'minRankToBeCapturedByNormal',
            ) ?? 4;
          showToast(
            `Chỉ quân thường cấp ≥${minRank} mới ăn được Hồ Ly Chín Đuôi — ${pieceName(attacker.slug)} chưa đủ cấp.`,
          );
        } else {
          showToast(`Quân thường không ăn được thần thoại ${tName}.`);
        }
        return;
      }
    },
    onPickDenied: (slug, side) => {
      lastInfoPiece = { slug, side };
      refreshInfoBtn();
      if (botThinking) showToast('Máy đang nghĩ… — đợi máy đi xong đã.');
    },
    interactionLocked: () => targeting !== null || summonFlow !== null,
  });

  // ============================================================
  // Chơi online (v0.4): gửi hành động + nhận snapshot từ máy chủ
  // ============================================================

  /** Gửi một hành động lên máy chủ (kèm khóa chờ xác nhận + chặn sai lượt ở client). */
  function submitOnline(action: Action): void {
    if (!online || !mySide) return;
    if (onlineResult || state.winner) return;
    if (state.turn !== mySide) {
      showToast('Chưa tới lượt của bạn — đang chờ đối thủ đi.');
      return;
    }
    if (netPending) return;
    netPending = true;
    online.sendAction(action);
    // v0.10.5: bấm phân giải online thì dialog chuẩn bị hiện NGAY, chưa cần
    // chờ snapshot; mặt/hiệu ứng thật sẽ điền vào khi máy chủ xác nhận.
    if (action.type === 'skill' && action.skill === 'hon-mang') {
      showChaosPendingOnline();
    }
    renderOnlineBar();
  }

  /** Hàng đợi trình diễn snapshot theo thứ tự (mỗi snapshot chờ animation trước xong). */
  function handleOnlineState(msg: StateMessage): void {
    netChain = netChain
      .then(() => applyRemoteSnapshot(msg))
      .catch(() => undefined);
  }

  async function applyRemoteSnapshot(msg: StateMessage): Promise<void> {
    presence = msg.presence;
    disconnectedSince = msg.disconnectedSince;
    onlineNames = msg.names;
    onlineResult = msg.result;
    rematchOfferState = msg.rematchOffer;

    // Snapshot đầu tiên sau (re)kết nối: đồng bộ toàn bộ, không trình diễn —
    // ván đang dở hiện lại đúng như máy chủ đang giữ.
    if (netNeedsSync) {
      netNeedsSync = false;
      netSeq = msg.seq;
      netActionSeq = msg.actionSeq;
      state = msg.state;
      // Reconnect vào ván Thần Thoại đã qua điểm chuyển: không phát lại banner.
      seenEscalated = state.escalated ?? false;
      setOnlineStatus(
        `Phòng ${roomCode} · chế độ ${MODE_LABEL[state.mode]} — bạn cầm ${mySide === 'o' ? 'Đỏ' : 'Xanh (đi trước)'}.`,
      );
      animating = false;
      resetInteraction();
      syncBoard();
      renderHud();
      renderLog();
      renderBanner();
      netPending = false;
      renderOnlineBar();
      return;
    }

    const prevSeq = netSeq;
    netSeq = Math.max(netSeq, msg.seq);

    // Rematch reset: ván mới tinh từ máy chủ — dọn nhật ký/lịch sử như ván mới.
    if (msg.reset && msg.seq !== prevSeq) {
      netActionSeq = msg.actionSeq;
      state = msg.state;
      seenEscalated = false;
      history = [];
      logs = [];
      logMarks = [];
      moveNo = 0;
      moveMarks = [];
      animating = false;
      endSoundKey = null;
      endOnlineSoundKey = null;
      resetInteraction();
      syncBoard();
      renderHud();
      renderLog();
      renderBanner();
      showToast('Ván mới bắt đầu — đánh lại từ đầu!');
      netPending = false;
      renderOnlineBar();
      return;
    }

    // Có hành động mới → trình diễn qua ĐÚNG đường do* của offline với
    // presetNext = state máy chủ (đã gồm cả chuỗi pass tự động của server).
    if (msg.lastAction && msg.lastMover && msg.actionSeq > netActionSeq) {
      netActionSeq = msg.actionSeq;
      const action = msg.lastAction;
      const next = msg.state;
      if (action.type === 'convert') {
        state = next;
        logs.push(`— ${SIDE_LABEL[msg.lastMover]} đổi 2⚡ → +1🔮`);
        renderLog();
        syncBoard();
        renderHud();
      } else if (action.type === 'move') {
        await doMove(action.from, action.to, false, action, next);
      } else if (action.type === 'transform') {
        await doTransform(action.from, action.to, action.form, false, next);
      } else if (action.type === 'summon') {
        await doSummon(action, false, next);
      } else if (action.type === 'skill') {
        await doSkill(action, false, next);
      } else if (action.type === 'burrow') {
        await doBurrow(action, false, next);
      } else if (action.type === 'sacrifice') {
        await doSacrifice(action.at, false, next);
      } else if (action.type === 'riddle') {
        await doRiddle(action, false, next);
      } else if (action.type === 'pass') {
        const before = state;
        state = next;
        logLine(`${SIDE_LABEL[msg.lastMover]} không có nước đi khả dụng — bỏ qua lượt`);
        syncBoard();
        noteActionEvents(before, next);
        renderHud();
      }
      // Các lượt bị máy chủ tự pass ngay sau hành động — ghi nhật ký như offline.
      for (const s of msg.passes) {
        logLine(`${SIDE_LABEL[s]} không có nước đi khả dụng — bỏ qua lượt`);
      }
      if (msg.passes.length > 0) {
        showToast(
          `${SIDE_LABEL[msg.passes[0]!]} không có nước đi khả dụng — bỏ qua lượt`,
        );
      }
    } else if (msg.actionSeq > netActionSeq && msg.lastMover) {
      // v0.12.0: hành động của chủ sương bị server che (lastAction null) —
      // đồng bộ state đã lọc + nhật ký chung chung, không lộ nước đi.
      netActionSeq = msg.actionSeq;
      const before = state;
      state = msg.state;
      logLine(`${SIDE_LABEL[msg.lastMover]} hành động trong sương mù`);
      syncBoard();
      noteActionEvents(before, msg.state);
      renderHud();
    } else if (msg.seq !== prevSeq) {
      // Thay đổi không kèm hành động (đầu hàng, nhận thắng, mời đánh lại…):
      // nhận state máy chủ nguyên vẹn.
      state = msg.state;
      syncBoard();
      renderHud();
    }
    netPending = false;
    renderBanner();
    renderOnlineBar();
  }

  /** Thanh trạng thái phòng online: mã phòng, ghế, hiện diện đối thủ, các nút phòng. */
  function renderOnlineBar(): void {
    const bar = $('onlineBar');
    if (!bar) return;
    if (!online || !mySide) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const foe = mySide === 'm' ? 'o' : 'm';
    const over = !!onlineResult || !!state.winner;
    const roomEl = $('obRoom');
    if (roomEl) {
      roomEl.textContent = `Phòng ${roomCode} · ${MODE_LABEL[state.mode]}`;
    }
    const meEl = $('obMe');
    if (meEl) {
      meEl.textContent =
        `Bạn: ${SIDE_LABEL[mySide]}` +
        (onlineNames[mySide] ? ` (${onlineNames[mySide]})` : '');
    }
    const oppEl = $('obOpp');
    if (oppEl) {
      oppEl.textContent =
        `${presence[foe] ? '●' : '○'} Đối thủ ${SIDE_LABEL[foe]}` +
        (onlineNames[foe] ? ` (${onlineNames[foe]})` : '') +
        (presence[foe] ? ' — đang kết nối' : ' — mất kết nối');
      oppEl.classList.toggle('on', presence[foe]);
    }
    const statusEl = $('obStatus');
    if (statusEl) {
      let text = !onlineConnected
        ? 'Mất kết nối — đang thử nối lại…'
        : over
          ? 'Ván đã kết thúc'
          : netPending
            ? 'Đang chờ máy chủ xác nhận…'
            : state.turn === mySide
              ? 'Tới lượt bạn'
              : 'Đang chờ đối thủ đi…';
      const since = disconnectedSince[foe];
      if (!presence[foe] && since) {
        const secs = Math.max(0, Math.floor((Date.now() - since) / 1000));
        text += ` · Đối thủ mất kết nối ${secs}s`;
      }
      statusEl.textContent = text;
    }
    const resignBtn = $('resignBtn') as HTMLButtonElement | null;
    if (resignBtn) resignBtn.hidden = over;
    const claimBtn = $('claimWinBtn') as HTMLButtonElement | null;
    if (claimBtn) {
      const since = disconnectedSince[foe];
      claimBtn.hidden = !(
        !over &&
        !presence[foe] &&
        since !== null &&
        Date.now() - since > 60_000
      );
    }
    const rematchBtn = $('rematchBtn') as HTMLButtonElement | null;
    if (rematchBtn) {
      rematchBtn.hidden = !over;
      if (over) {
        if (rematchOfferState[mySide]) {
          rematchBtn.textContent = 'Đã mời đánh lại — chờ đối thủ…';
          rematchBtn.disabled = true;
        } else if (rematchOfferState[foe]) {
          rematchBtn.textContent = 'Chấp nhận đánh lại';
          rematchBtn.disabled = false;
        } else {
          rematchBtn.textContent = 'Đánh lại';
          rematchBtn.disabled = false;
        }
      }
    }
  }

  /** Vào một phòng online (sau khi WebSocket nhận ghế): reset UI như ván mới, chờ snapshot đầu. */
  function enterOnlineRoom(code: string, side: Side): void {
    opponent = 'online';
    mySide = side;
    // v0.4.2: bàn cờ luôn ở phía góc nhìn của NGƯỜI CHƠI — ghế Đỏ lật 180°
    // để quân mình nằm phía dưới (ghế Xanh giữ nguyên). Phải đặt TRƯỚC
    // syncBoard() ở dưới để quân dựng đúng hướng ngay từ snapshot đầu.
    view.setViewSide(side);
    roomCode = code;
    onlineEntered = true;
    botGen += 1;
    botClient.cancelAll();
    botThinking = false;
    fx.skip();
    state = createInitialState('beastmorph'); // tạm — snapshot đầu ghi đè ngay
    history = [];
    logs = [];
    logMarks = [];
    moveNo = 0;
    moveMarks = [];
    animating = false;
    endSoundKey = null;
    endOnlineSoundKey = null;
    onlineResult = null;
    rematchOfferState = { m: false, o: false };
    presence = { m: false, o: false };
    disconnectedSince = { m: null, o: null };
    netSeq = -1;
    netActionSeq = -1;
    netPending = false;
    netNeedsSync = true;
    resetInteraction();
    syncBoard();
    renderHud();
    renderLog();
    renderBanner();
    renderOnlineBar();
    if (onlineUiTimer) clearInterval(onlineUiTimer);
    // Đếm giây mất kết nối của đối thủ + cập nhật nút Nhận thắng mỗi giây.
    onlineUiTimer = setInterval(() => renderOnlineBar(), 1000);
  }

  /** Rời phòng: đóng kết nối, dọn trạng thái online (không tự mở ván mới). */
  function leaveOnlineRoom(): void {
    online?.close();
    online = null;
    mySide = null;
    // v0.4.2: rời phòng online → góc nhìn trở về mặc định (Xanh ở dưới) cho
    // các chế độ offline.
    view.setViewSide('m');
    roomCode = '';
    onlineEntered = false;
    onlineResult = null;
    netPending = false;
    if (onlineUiTimer) {
      clearInterval(onlineUiTimer);
      onlineUiTimer = null;
    }
    renderOnlineBar();
  }

  function setOnlineStatus(text: string): void {
    const el = $('ngOnlineStatus');
    if (el) el.textContent = text;
  }

  /** Mở kết nối tới một phòng (tạo mới hoặc vào bằng mã) và nối các sự kiện vào UI. */
  function connectOnline(code: string, token: string, name: string): void {
    online?.close();
    const client = new OnlineClient(code, token, name, {
      onJoined: (color) => {
        netNeedsSync = true;
        if (!onlineEntered) {
          enterOnlineRoom(code, sideOfColor(color));
          setOnlineStatus(
            `Đã vào phòng ${code} — bạn cầm ${color === 'green' ? 'Xanh (đi trước)' : 'Đỏ'}.`,
          );
        }
        renderOnlineBar();
      },
      onState: (msg) => {
        handleOnlineState(msg);
        // Đóng màn hình mở đầu khi phòng đủ 2 người, hoặc ván đã dở dang
        // (reconnect vào ván đang chơi), hoặc ván đã có kết quả.
        if (dlg && !dlg.hidden) {
          if ((msg.presence.m && msg.presence.o) || msg.state.ply > 0 || msg.result) {
            closeDialog();
          } else {
            setOnlineStatus('Đang chờ đối thủ vào phòng…');
          }
        }
      },
      onError: (message) => {
        // Lỗi từ máy chủ (nước lậu/sai lượt/phòng đầy…) — mở khóa chờ + báo lý do.
        netPending = false;
        if (chaosPendingOnline) cancelChaosStage();
        showToast(message);
        setOnlineStatus(message);
        renderOnlineBar();
      },
      onConnection: (connected) => {
        onlineConnected = connected;
        renderOnlineBar();
      },
    });
    online = client;
    client.connect();
  }

  // ——— Màn hình mở đầu / hộp thoại Ván mới (cùng phần tử #ngdlg) ———
  const openDialog = (): void => {
    if (dlg) dlg.hidden = false;
  };
  const closeDialog = (): void => {
    if (dlg) dlg.hidden = true;
  };
  $('newGameBtn')?.addEventListener('click', openDialog);
  $('bannerNew')?.addEventListener('click', openDialog);
  $('ngCancel')?.addEventListener('click', closeDialog);
  // Nút sách: ở thanh trên + trong màn hình mở đầu (class .open-book)
  $('bookBtn')?.addEventListener('click', () => openBook());
  document
    .querySelectorAll('.open-book')
    .forEach((el) => el.addEventListener('click', () => openBook()));
  // Chọn "Người vs Máy" thì hiện thêm fieldset mức máy (Dễ/Vừa/Khó);
  // chọn "Chơi online" (v0.4) thì hiện khối tạo/vào phòng và ẩn nút Bắt đầu.
  const levelFs = $('ngLevelFs');
  const onlineFs = $('ngOnlineFs');
  const ngStartBtn = $('ngStart') as HTMLButtonElement | null;
  const refreshOppFields = (): void => {
    const cur = document.querySelector(
      'input[name="ng-opp"]:checked',
    ) as HTMLInputElement | null;
    if (levelFs) levelFs.hidden = cur?.value !== 'bot';
    if (onlineFs) onlineFs.hidden = cur?.value !== 'online';
    if (ngStartBtn) ngStartBtn.hidden = cur?.value === 'online';
  };
  document.querySelectorAll('input[name="ng-opp"]').forEach((el) => {
    el.addEventListener('change', refreshOppFields);
  });
  refreshOppFields();
  // v0.11.0: khôi phục mức máy đã chọn lần trước (Dễ/Vừa/Khó/Cao thủ).
  const savedLevel = document.querySelector(
    `input[name="ng-level"][value="${loadLevelPref()}"]`,
  ) as HTMLInputElement | null;
  if (savedLevel) savedLevel.checked = true;

  // ——— Chơi online (v0.4): tạo phòng / vào phòng từ màn hình mở đầu ———
  const ngName = $('ngName') as HTMLInputElement | null;
  if (ngName && !ngName.value) ngName.value = loadPlayerName();
  const readOnlineName = (): string => {
    const name = (ngName?.value ?? '').trim() || 'Người chơi';
    savePlayerName(name);
    return name;
  };
  // v0.10.7: chủ phòng chọn chế độ online (Cổ điển/Beastmorph/Thần Thoại)
  // bằng cùng nhóm radio chế độ; khách thấy chế độ ở thanh phòng + trạng thái.
  const MODE_LABEL: Record<GameMode, string> = {
    classic: 'Cổ điển',
    beastmorph: 'Beastmorph',
    'than-thoai': 'Thần Thoại',
  };
  const readOnlineMode = (): GameMode => {
    const checked = document.querySelector(
      'input[name="ng-mode"]:checked',
    ) as HTMLInputElement | null;
    return checked?.value === 'classic'
      ? 'classic'
      : checked?.value === 'than-thoai'
        ? 'than-thoai'
        : 'beastmorph';
  };
  $('ngCreateRoom')?.addEventListener('click', () => {
    void (async () => {
      const name = readOnlineName();
      setOnlineStatus('Đang tạo phòng…');
      try {
        const { code, token } = await createRoomOnline(readOnlineMode());
        saveSeatToken(code, token);
        const wait = $('ngWait');
        if (wait) wait.hidden = false;
        const codeEl = $('ngWaitCode');
        if (codeEl) codeEl.textContent = code;
        setOnlineStatus('Đang chờ đối thủ vào phòng…');
        audio.startBackground();
        connectOnline(code, token, name);
      } catch (e) {
        setOnlineStatus(
          e instanceof Error ? e.message : 'Không tạo được phòng — thử lại.',
        );
      }
    })();
  });
  $('ngJoinRoom')?.addEventListener('click', () => {
    const codeInput = $('ngRoomCode') as HTMLInputElement | null;
    const code = (codeInput?.value ?? '').trim().toUpperCase();
    if (code.length !== 6) {
      setOnlineStatus('Mã phòng gồm 6 ký tự — kiểm tra lại mã bạn được chia sẻ.');
      return;
    }
    const name = readOnlineName();
    setOnlineStatus(`Đang vào phòng ${code}…`);
    audio.startBackground();
    connectOnline(code, loadSeatToken(code), name);
  });
  $('ngCopyLink')?.addEventListener('click', () => {
    const link = `${window.location.origin}${window.location.pathname}?room=${roomCode || ($('ngWaitCode')?.textContent ?? '')}`;
    void navigator.clipboard?.writeText(link).then(
      () => showToast('Đã sao chép link mời — gửi cho đối thủ để họ vào phòng.'),
      () => showToast(`Link mời: ${link}`),
    );
  });
  $('ngCancelWait')?.addEventListener('click', () => {
    leaveOnlineRoom();
    const wait = $('ngWait');
    if (wait) wait.hidden = true;
    setOnlineStatus('');
  });

  // ——— Thanh phòng online: đầu hàng / nhận thắng / đánh lại / rời phòng ———
  $('resignBtn')?.addEventListener('click', () => {
    if (!online || onlineResult || state.winner) return;
    online.resign();
    showToast('Bạn đã đầu hàng ván này.');
  });
  $('claimWinBtn')?.addEventListener('click', () => {
    if (!online) return;
    online.claimTimeout();
  });
  $('rematchBtn')?.addEventListener('click', () => {
    if (!online) return;
    online.rematch();
    renderOnlineBar();
  });
  $('leaveRoomBtn')?.addEventListener('click', () => {
    leaveOnlineRoom();
    start(state.mode);
    openDialog();
  });
  $('ngStart')?.addEventListener('click', () => {
    closeDialog();
    audio.startBackground();
    const checked = document.querySelector(
      'input[name="ng-mode"]:checked',
    ) as HTMLInputElement | null;
    // v0.7.0: radio 'than-thoai' mở chế độ Thần Thoại; v0.10.7 online đọc
    // cùng nhóm radio qua readOnlineMode (chủ phòng chọn chế độ phòng).
    const mode: GameMode =
      checked?.value === 'than-thoai'
        ? 'than-thoai'
        : checked?.value === 'beastmorph'
          ? 'beastmorph'
          : 'classic';
    const oppChecked = document.querySelector(
      'input[name="ng-opp"]:checked',
    ) as HTMLInputElement | null;
    if (oppChecked?.value === 'bot') {
      const lvlChecked = document.querySelector(
        'input[name="ng-level"]:checked',
      ) as HTMLInputElement | null;
      const lvl = lvlChecked?.value ?? 'vua';
      const level: BotLevelKey =
        lvl === 'de' || lvl === 'kho' || lvl === 'cao-thu' ? lvl : 'vua';
      saveLevelPref(level);
      start(mode, 'bot', level);
    } else {
      start(mode);
    }
  });
  $('undoBtn')?.addEventListener('click', undo);
  tfBtn?.addEventListener('click', () => {
    if (tfForm !== null || (tfmenu && !tfmenu.hidden)) {
      cancelTransformMode();
      renderSkillbar();
      return;
    }
    openTfMenu();
  });
  // v0.10.0: nút ⓘ ngoài bàn — mở/đóng drawer của quân đang chọn hoặc
  // quân vừa click gần nhất, ở mọi khổ màn.
  infoBtn?.addEventListener('click', () => {
    const target = infoTarget();
    if (!target) return;
    if (view.drawer.isOpen && view.drawer.currentSlug === target.slug) {
      view.drawer.close();
    } else {
      view.drawer.open(target.slug, target.side);
    }
    refreshInfoBtn();
  });
  document.addEventListener('bm-drawer-change', () => refreshInfoBtn());
  // Xoay máy / đổi kích thước qua ngưỡng 820px → tính lại nút Thông tin ngay
  try {
    window
      .matchMedia('(max-width: 820px)')
      .addEventListener('change', () => refreshInfoBtn());
  } catch {
    /* môi trường không hỗ trợ matchMedia.addEventListener — bỏ qua */
  }
  convertBtn?.addEventListener('click', doConvert);
  $('skipBtn')?.addEventListener('click', () => fx.skip());
  const slowBtn = $('slowBtn') as HTMLButtonElement | null;
  slowBtn?.addEventListener('click', () => {
    const on = slowBtn.getAttribute('aria-pressed') !== 'true';
    slowBtn.setAttribute('aria-pressed', String(on));
    fx.setSlowMo(on);
  });

  // Âm thanh: điều khiển MỌI âm thanh của game (tiếng gầm + tiếng tổng hợp của
  // summonfx + tiếng tùy chỉnh assets/audio). Lựa chọn lưu localStorage (GĐ5).
  // Nút có nhãn chữ riêng (.snd-label) để icon Lucide không bị xóa khi đổi chữ;
  // DOM test không có nhãn con thì quay lại gán textContent như cũ.
  const setSndLabel = (on: boolean): void => {
    if (!sndBtn) return;
    const label = sndBtn.querySelector('.snd-label');
    if (label) label.textContent = 'Âm thanh: ' + (on ? 'bật' : 'tắt');
    else sndBtn.textContent = 'Âm thanh: ' + (on ? 'bật' : 'tắt');
  };
  if (sndBtn) {
    const saved = loadSoundPref();
    sndBtn.setAttribute('aria-pressed', String(saved));
    setSndLabel(saved);
  }
  sndBtn?.addEventListener('click', () => {
    const on = sndBtn.getAttribute('aria-pressed') !== 'true';
    sndBtn.setAttribute('aria-pressed', String(on));
    setSndLabel(on);
    saveSoundPref(on);
    audio.setEnabled(on);
  });
  // Nhạc nền: trình duyệt chỉ cho phát sau tương tác đầu tiên của người chơi
  window.addEventListener('pointerdown', () => audio.startBackground());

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

  // v0.4: link mời online ?room=CODE — chọn sẵn chế độ Chơi online và điền
  // sẵn mã phòng để người được mời chỉ cần bấm "Vào phòng".
  try {
    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (roomParam) {
      const codeInput = $('ngRoomCode') as HTMLInputElement | null;
      if (codeInput) codeInput.value = roomParam.toUpperCase().slice(0, 6);
      const radio = document.querySelector(
        'input[name="ng-opp"][value="online"]',
      ) as HTMLInputElement | null;
      if (radio && !radio.checked) {
        radio.checked = true;
        radio.dispatchEvent(new Event('change'));
      }
    }
  } catch {
    /* tham số hỏng — bỏ qua */
  }

  return {
    newGame: () => start(state.mode),
    startVsBot: (mode, level) => start(mode, 'bot', level),
    undo,
    getState: () => state,
    loadState,
  };
}
