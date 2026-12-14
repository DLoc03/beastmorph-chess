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
// - v0.2 (đợt 2): luật thần thú/biến hình MỚI của đợt 1 — thanh thần thú ngang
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
  createdForestCells,
  createInitialState,
  deGiangGatePiece,
  forestCenterCells,
  isAbsolutelyProtected,
  isAuraFrozen,
  isFullMode,
  isPhoenixGuarded,
  isProtectedByAura,
  isWaterCell,
  legalActions,
  legendDetailNumber,
  maxLegendsOnBoard,
  pieceAt,
  skillUsesLeft,
  reviveCells,
  type Action,
  type ChaosEvent,
  type GameMode,
  type GameState,
  type MoveAction,
  type PieceState,
  type Pos,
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
import { ancientLegendSlugs, elementName, pieceName, rules } from './rules';
import { createSummonFx } from './summonfx';
import { createCustomAudio } from './audio';
import { createBook, type BookModal } from './book';

const SIDE_LABEL: Record<Side, string> = { m: 'Xanh', o: 'Đỏ' };
const LEVEL_LABEL: Record<BotLevelKey, string> = { de: 'Dễ', vua: 'Vừa', kho: 'Khó' };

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

/** Nhãn kỹ năng thần thú còn lại ở v0.2 (+ Dịch chuyển v0.8.0; Hoán đổi/Đào hang v0.9.0). */
const SKILL_LABELS: Record<string, string> = {
  'phun-lua': 'Phun lửa',
  'dang-nuoc': 'Dâng nước',
  'dong-bang-song': 'Đóng băng sông',
  'dich-chuyen': 'Dịch chuyển đồng minh',
  'hoan-doi': 'Hoán đổi vị trí',
  'dao-hang': 'Đào hang',
  'hon-mang': 'Hỗn Mang tự phân giải',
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
      'ĐIỂM CHUYỂN — Linh khí ×2 · Mở khóa Cổ Thần · 2 thần thú/phe';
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

  // ——— Cẩm nang (v0.2): tạo lười ở lần mở đầu tiên ———
  let book: BookModal | null = null;
  function openBook(): void {
    book ??= createBook();
    book.open('legend');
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
   * v0.8.0: dòng hướng dẫn riêng của bước chọn đích đang mở (chọn tâm rừng
   * Ngưu Lộc / chọn quân + ô đích dịch chuyển Chim Lạc Việt); null = dùng
   * câu mặc định. Dọn cùng targeting ở cancelTargeting/resetInteraction.
   */
  let targetingHint: string | null = null;
  /**
   * v0.8.0: các listener rê chuột xem trước rừng 3×3 đang gắn lên ô tâm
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
   * v0.2.2: mốc thời gian (Date.now) mà các cú click vào thẻ thần thú bị NUỐT —
   * đặt khi NHẤN GIỮ thẻ thần thú trên mobile vừa mở drawer thông tin, để cú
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
          : 'Biến hình: đi 1 nước theo cách của hình đã chọn (⚡ về 0 sau khi dùng)';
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
   * v0.2.2: nhấn giữ (~450ms) trên thẻ thần thú ở mobile → mở drawer thông
   * tin thần thú đó. Tap thường của thẻ KHÔNG mở drawer (tap = bắt đầu luồng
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

  // ——— Thanh thần thú NGANG (v0.2): 6 ô theo phe đang tới lượt ———
  function renderLegendBar(): void {
    if (legendPanel) legendPanel.hidden = !isFullMode(state.mode);
    if (!legendSlots || !isFullMode(state.mode)) return;
    const side = state.turn;
    if (legendTitle) {
      legendTitle.textContent = `THẦN THÚ — LƯỢT ${SIDE_LABEL[side].toUpperCase()}`;
    }
    legendSlots.innerHTML = '';
    // v0.7.0: giới hạn thần thú trên bàn theo thời điểm (Thần Thoại: 1 trước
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
    for (const [slug, def] of Object.entries(rules.legends)) {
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
        st.textContent = 'đang có thần thú';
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
              '(khi thần thú đầu tiên rời bàn).',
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
        st.textContent = 'khả dụng';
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
    const head = document.createElement('span');
    head.className = 'sk-hint';
    head.textContent = 'Phượng hoàng: hồi sinh kèm quân nào?';
    summonbar.appendChild(head);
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
    targetingHint = null;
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
      const hint = document.createElement('span');
      hint.className = 'sk-hint';
      hint.textContent =
        targetingHint ??
        (summonFlow
          ? 'Đang triệu hồi Phượng — bấm ô sáng vàng trên bàn, hoặc bấm Hủy.'
          : 'Đang chọn đích — bấm ô sáng vàng trên bàn, hoặc bấm Hủy.');
      const cancel = document.createElement('button');
      cancel.textContent = 'Hủy';
      cancel.addEventListener('click', () => cancelTargeting());
      skillbar.append(hint, cancel);
      show();
      return;
    }
    const p = selected ? pieceAt(state, selected.c, selected.r) : undefined;
    const gate = deGiangGatePiece(state);
    const humanGateTurn =
      !!gate && !animating && (!online || mySide === state.turn);
    if (humanGateTurn && gate && (!p || p.id !== gate.id)) {
      const hint = document.createElement('span');
      hint.className = 'sk-hint';
      hint.textContent =
        'Lượt này thuộc về Đế Giang — tự phân giải, hoặc chọn Đế Giang rồi bấm ô kề để lăn (lăn thì mất lần phân giải).';
      const b = document.createElement('button');
      b.dataset.skill = 'hon-mang';
      b.textContent = 'Hỗn Mang tự phân giải';
      b.addEventListener('click', () =>
        void doSkill({ type: 'skill', at: { c: gate.c, r: gate.r }, skill: 'hon-mang' }),
      );
      skillbar.append(hint, b);
      show();
      return;
    }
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
      for (const [skill, list] of bySkill) {
        const label = SKILL_LABELS[skill] ?? skill;
        if (skill === 'dong-bang-song') {
          for (const a of list) {
            const b = document.createElement('button');
            b.dataset.skill = skill;
            b.dataset.branch = a.branch ?? '';
            // A2 (v0.5): nhãn nhánh theo GÓC NHÌN người bấm (Đỏ thấy ngược trái/phải)
            b.textContent = `${label} ${branchLabelForView(a.branch)} (1 lần)`;
            b.addEventListener('click', () => void doSkill(a));
            skillbar.appendChild(b);
          }
        } else if (skill === 'phun-lua' && fireChoice && fireChoice.c === p.c && fireChoice.r === p.r) {
          // v0.6.1: đang mở LỰA CHỌN phun lửa — 3 lựa chọn (Đốt xung quanh /
          // Đường thẳng DỌC / Đường thẳng NGANG), dùng lựa chọn nào thì các
          // lựa chọn còn lại bị KHÓA (chỉ 1 lần phun mỗi lần triệu hồi).
          // Thanh kỹ năng tuân quy ước đứng v0.5.2 (chặn chiều cao + cuộn
          // nội bộ ở #skillbar trong board.css).
          const hint = document.createElement('span');
          hint.className = 'sk-hint';
          hint.textContent =
            'Phun lửa — chọn 1 trong 3 lựa chọn (chỉ dùng được 1 lần; chọn lựa chọn này sẽ khóa các lựa chọn còn lại):';
          skillbar.appendChild(hint);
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
          b.textContent = `${label} (không giới hạn số lần)`;
          b.addEventListener('click', () => startSwapTargeting(p));
          skillbar.appendChild(b);
        } else if (skill === 'hon-mang') {
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = label;
          b.addEventListener('click', () => void doSkill(list[0]!));
          skillbar.appendChild(b);
          const hint = document.createElement('span');
          hint.className = 'sk-hint';
          hint.textContent = 'hoặc bấm ô kề để lăn — lăn thì mất lần phân giải lượt này';
          skillbar.appendChild(hint);
        } else if (skill === 'dao-hang') {
          // v0.9.0: Địa Long — bấm nút mở luồng chọn ô miệng hang B
          // (miệng A là ô nó đang đứng; đào mới thì cặp cũ sập).
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (miệng A tại ô đang đứng)`;
          b.addEventListener('click', () => startDigTargeting(p));
          skillbar.appendChild(b);
        } else {
          // dang-nuoc: hành động không cần chọn đích — bấm là dùng
          const b = document.createElement('button');
          b.dataset.skill = skill;
          b.textContent = `${label} (1 lần)`;
          b.addEventListener('click', () => void doSkill(list[0]!));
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
    refreshInfoBtn();
    refreshConvertBtn();
    renderLegendBar();
    renderSkillbar();
    renderTfHints();
    renderLegendTracker();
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
      online && mySide ? mySide : state.turn;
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
   * v0.3 (mục F) — PANEL ĐẾM NGƯỢC THẦN THÚ TRÊN BÀN: liệt kê thần thú đang
   * sống — ảnh thu nhỏ, viền/nền theo màu phe, tên, badge số lượt còn lại
   * (cập nhật qua renderHud sau mỗi nước đi). v0.5 (mục D): ONLINE chỉ hiện
   * thần thú của NGƯỜI XEM; OFFLINE hiện cả hai phe như cũ. Chưa có thần
   * thú nào (hoặc mode Cổ điển) → ẩn hẳn panel cho gọn. Bấm một mục = bấm
   * vào chính thần thú đó trên bàn (chọn quân như thường; xem thông tin
   * qua nút ⓘ — v0.10.1 drawer không tự mở khi bấm quân).
   */
  function renderLegendTracker(): void {
    if (!trackerEl || !trackerList) return;
    // D (v0.5): ONLINE — panel chỉ hiện thần thú CỦA NGƯỜI XEM (mySide);
    // OFFLINE giữ nguyên: hiện cả hai phe như v0.3.
    const legends = state.pieces.filter(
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
        tok?.click(); // = bấm vào thần thú trên bàn (chọn quân)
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

  function syncBoard(): void {
    // v0.7.0 — ĐIỂM CHUYỂN (chỉ Thần Thoại): syncBoard là điểm đồng bộ chung
    // của mọi đường hành động (đi/ăn/biến hình/triệu hồi/kỹ năng/hiến tế…)
    // nên phát hiện cờ lật ở đây đảm bảo không sót đường nào; thông báo đúng
    // MỘT lần mỗi ván (hoàn tác không phát lại, nạp state đặt seenEscalated).
    if (state.mode === 'than-thoai' && state.escalated && !seenEscalated) {
      seenEscalated = true;
      logLine(
        '⚡ ĐIỂM CHUYỂN — Thần thú đầu tiên rời bàn: linh khí thụ động ×2, ' +
          'mở khóa CỔ THẦN, mỗi phe được 2 thần thú trên bàn!',
      );
      renderLog();
      showEscalationBanner();
    }
    view.syncPieces(
      state.pieces.map((p) => {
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
          frozen: (state.frozenTurns[p.id] ?? 0) > 0,
          rooted: state.rooted.includes(p.id),
          guarded: isPhoenixGuarded(state, p),
          auraProtected: isProtectedByAura(state, p),
          form,
          // v0.9.0: huy hiệu đuôi thế mạng trên token Hồ Ly.
          tailsLeft: p.slug === 'ho-ly' ? (p.tailsLeft ?? 3) : undefined,
        };
      }),
    );
    view.setRiverFrozen('L', state.frozen.L);
    view.setRiverFrozen('R', state.frozen.R);
    // v0.3: quầng sáng hào quang Rùa — mọi ô trong vùng 1 ô quanh mỗi Rùa
    // đang trên bàn, nhuộm theo phe của Rùa đó.
    const auraCells: { c: number; r: number; side: Side }[] = [];
    const auraSeen = new Set<string>();
    // v0.8.0: biên bàn theo hồ sơ của chế độ đang chơi (Thần Thoại 11×13) —
    // trước đây còn dùng rules.board 9×11 nên hào quang bị cắt ở Thần Thoại.
    const prof = boardProfile(state.mode);
    for (const t of state.pieces) {
      if (t.kind !== 'legend' || t.slug !== 'rua-co-dai') continue;
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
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
    targetingHint = null;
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
    if (species === 'nguu-loc') {
      // v0.8.0: Ngưu Lộc 2 bước — chọn ô xuất hiện (tế đàn) rồi chọn TÂM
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
        map.set(k, () => pickForestSpawn(a.at));
      }
      targeting = { map };
      targetingHint =
        'Triệu hồi Ngưu Lộc — bấm ô sáng vàng để chọn nơi nó xuất hiện, hoặc bấm Hủy.';
      view.highlightCells(cells, true);
      renderSkillbar();
      return;
    }
    const actions = legalActions(state).filter(
      (a): a is SummonAction => a.type === 'summon' && a.species === species && !a.revive,
    );
    startCellTargeting(actions);
  }

  /**
   * v0.8.0: bước 2 triệu hồi Ngưu Lộc — chọn tâm rừng. Ô sáng vàng là mọi
   * tâm hợp lệ; rê chuột/focus lên một tâm thì xem trước đúng khu rừng 3×3
   * sẽ mọc (ô sông/hang tự loại). Bấm tâm = triệu hồi ngay kèm tâm đó.
   */
  function pickForestSpawn(spawnAt: Pos): void {
    const centers = forestCenterCells(state, spawnAt);
    if (centers.length === 0) {
      cancelTargeting();
      return;
    }
    view.clearHighlights();
    clearForestPreviewListeners();
    const map = new Map<string, Action | (() => void)>();
    for (const center of centers) {
      map.set(posKey(center.c, center.r), {
        type: 'summon',
        species: 'nguu-loc',
        at: spawnAt,
        forestCenter: center,
      } satisfies SummonAction);
      const cellEl = view.cells[center.r]?.[center.c];
      if (cellEl) {
        const enter = (): void => {
          view.previewForestCells(createdForestCells(state, center));
        };
        const leave = (): void => view.clearForestPreview();
        cellEl.addEventListener('mouseenter', enter);
        cellEl.addEventListener('mouseleave', leave);
        forestPreviewCleanups.push(() => {
          cellEl.removeEventListener('mouseenter', enter);
          cellEl.removeEventListener('mouseleave', leave);
        });
      }
    }
    targeting = { map };
    const radius = legendDetailNumber('nguu-loc', 'forest', 'centerRadius') ?? 4;
    targetingHint =
      `Chọn TÂM RỪNG 3×3 trong bán kính ${radius} ô quanh Ngưu Lộc — ` +
      'rê chuột lên ô sáng vàng để xem trước khu rừng, bấm để triệu hồi, hoặc bấm Hủy.';
    view.highlightCells(centers, true);
    renderSkillbar();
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
    targetingHint =
      'Dịch chuyển — bấm ô sáng vàng để chọn quân đồng minh được chở, hoặc bấm Hủy.';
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
    targetingHint =
      `Dịch chuyển ${p ? pieceName(p.slug) : 'quân đồng minh'} — bấm ô sáng vàng để chọn nơi đáp ` +
      '(cùng môi trường, trừ hang/bẫy), hoặc bấm Hủy. Dùng xong Chim Lạc Việt biến mất.';
    view.highlightCells(cells, true);
    renderSkillbar();
  }

  /**
   * v0.9.0: kỹ năng Hoán đổi của Hồ Ly — ô sáng vàng là MỌI quân đổi chỗ
   * được trên toàn bàn (đồng minh, địch, thần thú khác; cùng môi trường,
   * trừ quân trong hang; xuyên cả bảo vệ tuyệt đối). Bấm quân đích = đổi
   * chỗ ngay, tốn lượt của Hồ Ly.
   */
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
    targetingHint =
      'Hoán đổi vị trí — bấm ô sáng vàng để chọn quân đổi chỗ với Hồ Ly ' +
      '(bất kỳ quân nào cùng môi trường, trừ quân trong hang), hoặc bấm Hủy.';
    startCellTargeting(actions);
  }

  /**
   * v0.9.0: kỹ năng Đào hang của Địa Long — ô sáng vàng là mọi ô miệng B
   * hợp lệ trong bán kính cho phép (miệng A là ô Địa Long đang đứng).
   * Bấm ô = đào ngay; cặp hang cũ của nó (nếu có) sập.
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
    const radius = legendDetailNumber('dia-long', 'burrow', 'radius') ?? 5;
    targetingHint =
      `Đào hang — miệng A tại ô Địa Long đang đứng (${legend.c},${legend.r}); ` +
      `bấm ô sáng vàng trong bán kính ${radius} ô để chọn miệng B, hoặc bấm Hủy. ` +
      'Cả hai phe đều chui được; đào cặp mới thì cặp cũ sập.';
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
    targetingHint = null;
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
    view.setBoardMode(mode); // v0.7.0: bàn 11×13 cho Thần Thoại, 9×11 cho hai chế độ còn lại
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
      rngState: s.rngState ?? base.rngState,
      chaosEvents: s.chaosEvents ?? [],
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

  /**
   * v0.9.0: phát hiện ĐUÔI THẾ MẠNG vừa kích hoạt khi so state trước/sau
   * một hành động (Hồ Ly còn sống nhưng số đuôi giảm) → ghi nhật ký, hiện
   * băng rôn giữa bàn và vòng sáng tại ô nó thoát tới. Gọi ở mọi đường
   * thay state bằng hành động thật (đi/biến hình/triệu hồi/kỹ năng/hiến
   * tế/pass tự động — vùng diệt Thương Long cũng có thể kích hoạt đuôi);
   * hoàn tác/nạp state không gọi (không phải hành động mới).
   */
  function noteTailEscapes(before: GameState, after: GameState): void {
    for (const p of before.pieces) {
      if (p.slug !== 'ho-ly' || p.kind !== 'legend') continue;
      const now = after.pieces.find((q) => q.id === p.id);
      if (!now) continue; // Hồ Ly chết thật — nhật ký hành động đã ghi
      const tailsBefore = p.tailsLeft ?? 3;
      const tailsNow = now.tailsLeft ?? 3;
      if (tailsNow >= tailsBefore) continue;
      logs.push(
        `— Hồ Ly Chín Đuôi của ${SIDE_LABEL[p.side]} cắt đuôi thế mạng, ` +
          `thoát sang (${now.c},${now.r}) — còn ${tailsNow} đuôi!`,
      );
      renderLog();
      showTransformBanner(
        `HỒ LY CHÍN ĐUÔI CẮT ĐUÔI THẾ MẠNG — THOÁT CHẾT! Còn ${tailsNow} đuôi.`,
      );
      view.flashTailEscape(now.c, now.r);
    }
  }


  const CHAOS_EFFECT_LABEL: Record<string, string> = {
    'kho-troi': 'Kho trời',
    'nang-luong-dai-loan': 'Năng lượng đại loạn',
    'nuot-ke-manh': 'Nuốt kẻ mạnh',
    'sinh-tu': 'Sinh tử',
    'nem-ke-manh-nhat': 'Ném kẻ mạnh nhất',
    'hoi-sinh-dai-loan': 'Hồi sinh đại loạn',
  };

  function chaosEventText(ev: ChaosEvent): string {
    if (ev.kind === 'swallow') {
      return `${pieceName(ev.victimSlug)} của ${SIDE_LABEL[ev.victimSide]} tại (${ev.at.c},${ev.at.r}) bị Đế Giang nuốt chửng!`;
    }
    const face = ev.face === 'heads' ? 'mặt ngửa' : 'mặt úp';
    const label = CHAOS_EFFECT_LABEL[ev.effect] ?? ev.effect;
    const d = ev.detail;
    let detail = '';
    switch (ev.effect) {
      case 'kho-troi':
        detail = d.targetSide
          ? `${SIDE_LABEL[d.targetSide]} ${d.amount && d.amount > 0 ? `+${d.amount}` : '+0'}🔮 (${d.resourceBefore} → ${d.resourceAfter})`
          : '';
        break;
      case 'nang-luong-dai-loan':
        detail = `thanh ⚡ của ${SIDE_LABEL[ev.side]} ${d.resourceBefore} → ${d.resourceAfter}`;
        break;
      case 'nuot-ke-manh':
        detail =
          d.destroyed && d.destroyed.length > 0
            ? `diệt ${d.destroyed.map((p) => `${pieceName(p.slug)} (${p.c},${p.r})`).join(', ')}`
            : 'không diệt được quân nào';
        if (d.protectedCount) detail += `; ${d.protectedCount} quân được bảo vệ tuyệt đối nên sống sót`;
        break;
      case 'sinh-tu':
        detail = d.vanished
          ? 'Đế Giang tan biến ngay!'
          : ev.fizzled
            ? 'Đế Giang được bảo vệ tuyệt đối nên không tan biến'
            : `Đế Giang +${d.amount ?? 3} lượt tồn tại`;
        break;
      case 'nem-ke-manh-nhat':
        detail = d.thrown
          ? `${pieceName(d.thrown.slug)} của ${SIDE_LABEL[d.thrown.side]} bị ném (${d.thrown.from.c},${d.thrown.from.r}) → (${d.thrown.to.c},${d.thrown.to.r})` +
            (d.thrown.died
              ? d.thrown.cause === 'drown'
                ? ' và chết đuối'
                : d.thrown.cause === 'burn'
                  ? ' và bị thiêu trên ô cháy'
                  : ' rồi bị nuốt chửng'
              : '')
          : 'không có quân nào bị ném';
        break;
      case 'hoi-sinh-dai-loan':
        detail =
          d.revived && d.revived.length > 0
            ? `hồi sinh ${d.revived.map((p) => `${pieceName(p.slug)} của ${SIDE_LABEL[p.side]} tại (${p.c},${p.r})`).join(', ')}`
            : 'không hồi sinh được quân nào';
        break;
    }
    return `Đế Giang của ${SIDE_LABEL[ev.side]}: ${face} — ${label}: ${detail}${ev.fizzled ? ' (hiệu ứng tan vào hư vô)' : ''}`;
  }

  /** Banner + nhật ký cho sự kiện Hỗn Mang mới của một hành động. */
  function noteChaosEvents(before: GameState, after: GameState): void {
    const seen = new Set((before.chaosEvents ?? []).map((e) => e.id));
    const fresh = (after.chaosEvents ?? []).filter((e) => !seen.has(e.id));
    if (fresh.length === 0) return;
    for (const ev of fresh) logs.push(`— ${chaosEventText(ev)}`);
    renderLog();
    const flip = fresh.find((e) => e.kind === 'flip');
    if (flip && flip.kind === 'flip') {
      showTransformBanner(
        `ĐẾ GIANG — ${flip.face === 'heads' ? 'MẶT NGỬA' : 'MẶT ÚP'} · ${(CHAOS_EFFECT_LABEL[flip.effect] ?? flip.effect).toUpperCase()}${flip.fizzled ? ' — TAN VÀO HƯ VÔ' : ''}`,
      );
    } else {
      const sw = fresh[0]!;
      if (sw.kind === 'swallow') {
        showTransformBanner(
          `${pieceName(sw.victimSlug).toUpperCase()} BỊ ĐẾ GIANG NUỐT CHỬNG!`,
        );
      }
    }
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
        ? `Thần thú ${pieceName(moving.slug)}`
        : pieceName(moving.slug);
    // v0.6: Thương Long ĐỚP LÊN BỜ — `to` là ô bờ của nạn nhân, ô nó thực
    // đứng lại là `endAt` (ô nước); nhật ký + hoạt họa đi theo `endAt`.
    const endPos =
      action.type === 'move' && action.endAt ? action.endAt : to;
    // v0.9.0: quân kết thúc nước đi trên miệng hang thì chui ra miệng kia —
    // vị trí cuối thật trong state mới khác ô đích là dấu hiệu đã chui hang.
    const finalPiece = next.pieces.find((p) => p.id === moving.id);
    const tunneledTo =
      finalPiece &&
      (finalPiece.c !== endPos.c || finalPiece.r !== endPos.r) &&
      (before.burrows ?? []).some(
        (b) =>
          (b.a.c === endPos.c && b.a.r === endPos.r) ||
          (b.b.c === endPos.c && b.b.r === endPos.r),
      )
        ? { c: finalPiece.c, r: finalPiece.r }
        : null;
    // v0.9.0: Hồ Ly bị "ăn" nhưng thoát bằng đuôi thì nhật ký không ghi hạ.
    const capturedGone = capturedList.filter(
      (p) => !next.pieces.some((q) => q.id === p.id),
    );
    logLine(
      `${SIDE_LABEL[moving.side]} · ${who} (${from.c},${from.r}) → (${endPos.c},${endPos.r})` +
        (capturedGone.length > 1
          ? ` ăn chuỗi ${capturedGone.map((p) => pieceName(p.slug)).join(', ')}`
          : capturedGone[0]
            ? capturedGone[0].kind === 'legend'
              ? ` hạ thần thú ${pieceName(capturedGone[0].slug)}`
              : ` ăn ${pieceName(capturedGone[0].slug)}`
            : '') +
        (tunneledTo
          ? ` — chui hang ra (${tunneledTo.c},${tunneledTo.r})`
          : ''),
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
      // Chui hang: trượt tiếp từ miệng vào tới miệng ra cho dễ theo dõi.
      if (tunneledTo) await view.animateMove(endPos, tunneledTo);
    }
    syncBoard();
    noteTailEscapes(before, next);
    noteChaosEvents(before, next);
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
    // v0.9.0: biến hình đáp lên miệng hang thì chui ra miệng kia ngay.
    const finalPiece = next.pieces.find((p) => p.id === moving.id);
    const tunneledTo =
      finalPiece &&
      (finalPiece.c !== to.c || finalPiece.r !== to.r) &&
      (before.burrows ?? []).some(
        (b) =>
          (b.a.c === to.c && b.a.r === to.r) ||
          (b.b.c === to.c && b.b.r === to.r),
      )
        ? { c: finalPiece.c, r: finalPiece.r }
        : null;
    logLine(
      `${SIDE_LABEL[moving.side]} · ${pieceName(moving.slug)} ` +
        `biến hình ${formShortName(form)} (${from.c},${from.r}) → (${to.c},${to.r})` +
        (captured ? ` ăn ${pieceName(captured.slug)}` : '') +
        (tunneledTo ? ` — chui hang ra (${tunneledTo.c},${tunneledTo.r})` : ''),
    );
    // v0.2: thông báo biến hình trên màn hình + tiếng transformation.mp3
    showTransformBanner(
      `${pieceName(moving.slug)} của ${SIDE_LABEL[moving.side]} biến hình thành ${formShortName(form).toUpperCase()}!`,
    );
    audio.play('transformation');
    await view.animateMove(from, to);
    if (tunneledTo) await view.animateMove(to, tunneledTo);
    syncBoard();
    noteTailEscapes(before, next);
    noteChaosEvents(before, next);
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
      `${SIDE_LABEL[side]} triệu hồi ${pieceName(action.species)} tại (${action.at.c},${action.at.r})` +
        (action.revive
          ? ` + hồi sinh ${pieceName(action.revive.species)} tại (${action.revive.at.c},${action.revive.at.r})`
          : '') +
        (action.forestCenter
          ? ` + tạo rừng 3×3 tâm (${action.forestCenter.c},${action.forestCenter.r})`
          : ''),
    );
    if (action.species !== 'de-giang') audio.play('summon');
    // Hiệu ứng triệu hồi đầy đủ; quân chỉ xuất hiện trên bàn ở khoảnh khắc giáng xuống
    await fx.summon(action.species, side, action.at, () => {
      syncBoard();
      renderHud();
      return view.cells[action.at.r]?.[action.at.c]?.querySelector('.tok') ?? null;
    });
    syncBoard();
    noteTailEscapes(before, next);
    noteChaosEvents(before, next);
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
      action.skill === 'dong-bang-song' && action.branch
        ? ` nhánh ${branchLabelForView(action.branch)}`
        : action.skill === 'dang-nuoc' && action.branch
          ? ` nhánh ${branchLabelForView(action.branch)}`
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
                  ? ` — miệng A (${action.at.c},${action.at.r}) ↔ miệng B (${action.target.c},${action.target.r})`
                  : '';
    const goneText =
      action.skill !== 'hon-mang' && gone.length > 0
        ? ` — tiêu diệt ${gone.map((p) => pieceName(p.slug)).join(', ')}`
        : '';
    logLine(`${SIDE_LABEL[side]} · ${name} dùng ${label}${detail}${goneText}`);
    if (gone.length > 0 && action.skill !== 'hon-mang') audio.play('capture');
    syncBoard();
    noteTailEscapes(before, next);
    noteChaosEvents(before, next);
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
      `${SIDE_LABEL[piece.side]} hiến tế ${pieceName(piece.slug)} tại tế đàn (+${rank}🔮)`,
    );
    view.clearSelection();
    selected = null;
    syncBoard();
    noteTailEscapes(before, next);
    noteChaosEvents(before, next);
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
      noteTailEscapes(before, state);
      noteChaosEvents(before, state);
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
    if (a.type === 'move') await doMove(a.from, a.to, false, a);
    else if (a.type === 'transform') await doTransform(a.from, a.to, a.form, false);
    else if (a.type === 'summon') await doSummon(a, false);
    else if (a.type === 'skill') await doSkill(a, false);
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
      noteTailEscapes(before, state);
      noteChaosEvents(before, state);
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
    targetingHint = null;
    clearForestPreviewListeners();
    summonFlow = null;
    if (summonbar) summonbar.hidden = true;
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
      return `${name} đang bị đóng băng bởi hào quang băng của Ma Mút — nó chỉ đi được khi không còn đứng kề Ma Mút.`;
    }
    if (p.kind === 'legend' && (p.slug === 'rua-co-dai' || p.slug === 'nguu-loc')) {
      return `${name} không di chuyển được — nó trấn giữ vị trí của mình.`;
    }
    if (p.kind === 'legend' && p.slug === 'thuong-long') {
      return `${name} chỉ trượt chéo trong vùng nước và đớp quân địch trên bờ kề ô nước — hiện không có ô nước/ô bờ nào tới được.`;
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
          (a): a is MoveAction => a.type === 'move' && a.from.c === c && a.from.r === r,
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
      // v0.3 — cảnh báo ô cháy cho ô XUẤT HIỆN của triệu hồi (thần thú đáp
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
      targetingHint = null;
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
        showToast(`${tName} đang được Rùa cổ đại bảo vệ — không ăn được.`);
        return;
      }
      if (target.kind === 'legend' && attacker.kind === 'normal') {
        // v0.9.0: Hồ Ly là ngoại lệ duy nhất — quân cấp ≥4 ăn được nó,
        // cấp 1–3 thì không; quân biến hình không ăn được thần thú nào.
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
          showToast(`Quân thường không ăn được thần thú ${tName}.`);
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
      } else if (action.type === 'sacrifice') {
        await doSacrifice(action.at, false, next);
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
    if (roomEl) roomEl.textContent = `Phòng ${roomCode}`;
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

  // ——— Chơi online (v0.4): tạo phòng / vào phòng từ màn hình mở đầu ———
  const ngName = $('ngName') as HTMLInputElement | null;
  if (ngName && !ngName.value) ngName.value = loadPlayerName();
  const readOnlineName = (): string => {
    const name = (ngName?.value ?? '').trim() || 'Người chơi';
    savePlayerName(name);
    return name;
  };
  const readOnlineMode = (): GameMode => {
    const checked = document.querySelector(
      'input[name="ng-mode"]:checked',
    ) as HTMLInputElement | null;
    return checked?.value === 'classic' ? 'classic' : 'beastmorph';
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
    // v0.7.0: radio 'than-thoai' mở chế độ Thần Thoại (chỉ offline — đường
    // online đọc cùng nhóm radio qua readOnlineMode và luôn ép về Beastmorph).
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
