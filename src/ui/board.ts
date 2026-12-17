// ============================================================
// Bàn cờ hologram — port nguyên văn logic dựng bàn từ reference/index.html.
// Khác biệt có chủ đích so với reference (theo nhiệm vụ GĐ0):
//  - Bản đồ, thế khai cuộc, tên loài đọc từ config/rules.json (không code cứng).
//  - Quân xếp theo startPosition_CONFIRM (thế khai cuộc), không dùng thế giữa ván
//    PCS của reference (bản đó chỉ để duyệt giao diện).
//  - Trạng thái đóng băng sông là state thật, đổi qua setRiverFrozen()
//    (reference dùng hằng FROZEN cố định). Ban đầu giữ như reference:
//    nhánh trái đóng băng, nhánh phải là nước.
//  - Module triệu hồi/âm thanh KHÔNG port ở GĐ0 (thuộc GĐ3).
//  - Bỏ ART.S / ART['*'] (suối) vì GDD §2 đã bỏ suối khỏi bàn, "không được tạo lại".
// GĐ1: bàn chỉ còn là lớp hiển thị — game.ts (src/ui/game.ts) gắn BoardGameHooks để
// đi quân thật theo engine (src/engine): syncPieces() vẽ quân từ state, animateMove()
// trượt quân + tan hạt khi ăn, trạng thái sông đồng bộ từ state.frozen của engine.
// ============================================================

import {
  boardProfileFor,
  charOfTerrain,
  pieceName,
  riverBranchOfColIn,
  rowOwnerOf,
  startPiecesFor,
  type BoardConfig,
  type RiverBranch,
  type RowOwner,
  type Side,
  type UiMode,
} from './rules';
import { createPieceDrawer, type PieceDrawer } from './drawer';
import {
  TRANSFORM_GLYPHS,
  TRANSFORM_SHORT_NAMES,
  formArtSrc,
} from './pieceInfo';
import type { ChaosFxPlan } from './chaosNotice';

/** Huy hiệu hình biến hình trên token: ký hiệu + nhãn ngắn của hình đích. */
export function formBadge(form: string): { glyph: string; label: string } {
  return {
    glyph: TRANSFORM_GLYPHS[form] ?? '?',
    label: (TRANSFORM_SHORT_NAMES[form] ?? form).split(' (')[0]!,
  };
}

const CH = {
  song: charOfTerrain('song'),
  nui: charOfTerrain('nui'),
  rung: charOfTerrain('rung'),
  hang: charOfTerrain('hang'),
  teDan: charOfTerrain('te_dan'),
  bay: charOfTerrain('bay'),
};

const LBL: Record<string, string> = {
  [CH.bay]: 'BẪY',
  [CH.hang]: 'HANG',
  [CH.teDan]: 'TẾ ĐÀN',
  [CH.nui]: 'NÚI',
  [CH.rung]: 'RỪNG',
};

// Lớp khối: n lớp từ z0→z1 (đơn vị ô), cỡ w0→w1, độ sáng a0→a1; tròn hoặc vuông
const stack = (
  n: number,
  z0: number,
  z1: number,
  w0: number,
  w1: number,
  a0: number,
  a1: number,
  o: { dash?: boolean; round?: boolean; x?: number; y?: number } = {},
): string =>
  Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0;
    const v = (p: number, q: number) => (p + (q - p) * t).toFixed(3);
    return `<div class="tl${o.dash ? ' dash' : ''}" style="--z:${v(z0, z1)};--w:${v(w0, w1)};--s:1;--a:${v(a0, a1)};--r:${o.round ? '50%' : '3px'};--x:${o.x || 0};--y:${o.y || 0}"></div>`;
  }).join('');

// Địa hình: ảnh hologram dựng đứng (billboard) theo màu nửa bàn; ô có thể có quân thì lùi ra sau ô
const TER: Record<string, [string, number, number]> = {
  N: ['nui', 1.4, 0.18],
  R: ['rung', 1.2, 0.5],
  H: ['hang', 1.1, 0.46],
  T: ['te-dan', 1.05, 0.46],
  B: ['bay', 0.85, 0.5],
  S: ['suoi', 1.0, 0.34],
};
const terImg = (k: string, side: RowOwner): string => {
  const t = TER[k]!;
  return `<img class="ter" alt="" src="assets/terrain/${t[0]}_${side}.png" style="--tw:${t[1]};--ab:${t[2]}">`;
};

// Trạng thái đóng băng từng nhánh sông (L = sông trái, R = sông phải).
// Ban đầu giống reference: trái đóng băng, phải là nước.
const riverFrozen: Record<RiverBranch, boolean> = { L: true, R: false };

function riverArt(boardCfg: BoardConfig, side: RowOwner, r: number, c: number): string {
  const branch = riverBranchOfColIn(boardCfg, c)!;
  const def = boardCfg.river_branches[branch];
  const dx = c - def.cols[0]!;
  const dy = r - def.rows[0]!;
  if (riverFrozen[branch]) {
    const src = `assets/terrain/song-bang_${side}.png`; // sông đóng băng (kỹ năng Ma mút băng)
    return (
      stack(4, 0, -0.22, 0.98, 0.98, 0.3, 0.1) +
      `<div class="ice" style="--dx:${dx};--dy:${dy};--wd:${(-(dx + dy) * 0.6).toFixed(2)}s"><div class="wl" style="background-image:url(${src})"></div></div><div class="frost"></div>`
    );
  }
  const src = `assets/terrain/song_${side}.png`;
  return (
    stack(4, 0, -0.22, 0.98, 0.98, 0.3, 0.1) +
    `<div class="water" style="--dx:${dx};--dy:${dy};--wd:${(-(dx + dy) * 0.45).toFixed(2)}s"><div class="wl" style="background-image:url(${src})"></div><div class="wl b" style="background-image:url(${src})"></div></div>`
  );
}

/** Nhãn rộng "SÔNG" / "SÔNG BĂNG" ở giữa mỗi nhánh, '' nếu ô này không mang nhãn. */
function riverLabel(boardCfg: BoardConfig, r: number, c: number): string {
  const branch = riverBranchOfColIn(boardCfg, c);
  if (!branch) return '';
  const def = boardCfg.river_branches[branch];
  const midRow = def.rows[Math.floor(def.rows.length / 2)]!;
  if (r !== midRow || c !== def.cols[0]) return '';
  return riverFrozen[branch] ? 'SÔNG BĂNG' : 'SÔNG';
}

/** Vẽ (lại) phần địa hình + nhãn của một ô sông; giữ nguyên quân .tok nếu có. */
function renderRiverCell(boardCfg: BoardConfig, cell: HTMLElement, r: number, c: number): void {
  for (const child of [...cell.children]) {
    if (!child.classList.contains('tok')) child.remove();
  }
  const html = riverArt(boardCfg, rowOwnerOf(boardCfg, r), r, c);
  const tok = cell.querySelector(':scope > .tok');
  if (tok) tok.insertAdjacentHTML('beforebegin', html);
  else cell.insertAdjacentHTML('beforeend', html);
  const lt = riverLabel(boardCfg, r, c);
  if (lt) {
    const l = document.createElement('span');
    l.className = 'lbl wide';
    l.textContent = lt;
    if (tok) cell.insertBefore(l, tok);
    else cell.appendChild(l);
  }
}


// Cỡ ảnh bá chủ (theo bảng LEG trong reference / UI_SPEC §2 — hằng giao diện, không nằm trong rules.json)
const LEGEND_SIZES: Record<string, number> = {
  rong: 3.4,
  'phuong-hoang': 2.4,
  't-rex': 2.3,
  'rua-co-dai': 2.0,
  'thuong-long': 2.2,
  'ma-mut-bang': 2.2,
  // v0.8.0: dáng cao hẹp (front/back khác bề rộng) — hệ số lớn hơn mặt
  // bằng để quân trên bàn không trông nhỏ hơn hẳn các thần thoại khác.
  'nguu-loc': 2.7,
  'chim-lac-viet': 2.6,
  // v0.9.0: Hồ Ly chín đuôi xòe rộng, Địa Long cuộn tròn thấp rộng —
  // hệ số cân theo ảnh bàn thật (hình trọn vẹn, khoảng thở đáy ~20px).
  'ho-ly': 2.6,
  'dia-long': 2.5,
  // v0.10.0: Đế Giang — thân không mặt cỡ lớn hơn thần thoại thường.
  'de-giang': 3.0,
  // v0.12.0: 6 thần thoại mới — cỡ cân theo dáng ảnh (trọn hình, thở ~20px).
  'ky-lan': 2.5,
  'nhan-su': 2.5,
  djinn: 2.7,
  'than-suong': 2.7,
  'nguyet-lao': 2.4,
  pesta: 2.6,
  'tho-dia': 2.5, // v0.13.0 Thổ Địa dáng người cao hẹp
};

/** Cỡ riêng theo mặt ảnh khi hình front/back chênh nhau rõ (Đế Giang front nhỏ hơn back). */
const LEGEND_VIEW_SIZES: Record<string, { front: number; back: number }> = {
  'de-giang': { front: 3.45, back: 3.0 },
};

function legendPiece(slug: string, side: Side): HTMLDivElement {
  const tok = document.createElement('div');
  tok.className = 'tok legend';
  tok.dataset.side = side;
  tok.dataset.piece = slug;
  const b = document.createElement('b');
  tok.appendChild(b);
  const fig = document.createElement('div');
  fig.className = 'fig ' + side;
  fig.style.setProperty(
    '--s',
    String(
      LEGEND_VIEW_SIZES[slug]?.[side === 'o' ? 'front' : 'back'] ??
        LEGEND_SIZES[slug],
    ),
  );
  const bob = document.createElement('div');
  bob.className = 'bob';
  const img = document.createElement('img');
  img.src = `assets/legends/${slug}_${side === 'o' ? 'front' : 'back'}_${side}.png?v=5`;
  img.alt = pieceName(slug);
  img.draggable = false;
  bob.appendChild(img);
  fig.appendChild(bob);
  tok.appendChild(fig);
  return tok;
}

/** Dựng một quân hoàn chỉnh (token khối 3D + linh thú) như hàm buildPiece của reference. */
export function buildPiece(slug: string, side: Side): HTMLDivElement {
  const tok =
    slug in LEGEND_SIZES ? legendPiece(slug, side) : createPiece(slug, side);
  const name = pieceName(slug);
  tok.querySelector('b')!.textContent = name; // mặt quân hiện tên loài, không hiện cấp
  tok.setAttribute('role', 'button');
  tok.setAttribute('tabindex', '0');
  tok.setAttribute('aria-label', name);
  const N = 10;
  let body = '<div class="foot"></div>';
  for (let i = 1; i <= N; i++) {
    const f = i / N;
    const sc = f < 0.62 ? 1 : 1 + ((f - 0.62) / 0.38) * 0.2;
    const a = f < 0.15 || f > 0.85 ? 0.9 : 0.32;
    body += `<div class="ly" style="--z:${(-f).toFixed(2)};--sc:${sc.toFixed(3)};--a:${a}"></div>`;
  }
  body += '<div class="ly" style="--z:-.06;--sc:1.05;--a:.95"></div>';
  tok.insertAdjacentHTML('afterbegin', body);
  return tok;
}

export interface BoardView {
  element: HTMLElement;
  cells: HTMLDivElement[][];
  /** Drawer thông tin quân ở cạnh phải (mở khi chọn một quân). */
  drawer: PieceDrawer;
  /** Đổi texture một nhánh sông giữa nước (song_*) và băng (song-bang_*), vẽ lại ngay. */
  setRiverFrozen: (branch: RiverBranch, frozen: boolean) => void;
  isRiverFrozen: (branch: RiverBranch) => boolean;
  /**
   * Vẽ lại toàn bộ quân trên bàn từ dữ liệu engine (xóa token cũ, dựng token mới).
   * Quân có `exhausted: true` được gắn huy hiệu "z" (kiệt sức — GĐ2);
   * `frozen: true` → huy hiệu ❄ (đóng băng quân), `rooted: true` → huy hiệu ⛓ (trói) — GĐ3.
   */
  syncPieces: (
    pieces: readonly {
      slug: string;
      side: Side;
      c: number;
      r: number;
      exhausted?: boolean;
      frozen?: boolean;
      /** v0.11.1: quân thường trong vùng băng Ma Mút — huy hiệu -1 cấp. */
      freezeMinus?: boolean;
      rooted?: boolean;
      /**
       * Hình biến hình quân đang mang. v0.5.1 (E3): figure hiện ĐÚNG hình
       * quân đích (nếu hình đó có thiết kế riêng) — game.ts chỉ truyền khi
       * quân còn trong thời gian biến hình/kiệt sức.
       */
      form?: string;
      /**
       * v0.2: quân đang có BẢO HỘ PHƯỢNG. v0.10.6: quầng lửa vàng/cam +
       * 3 khiên lông vũ xoay quỹ đạo ellipse quanh token (ra sau nhỏ/mờ,
       * ra trước lớn/rõ) thay khiên tĩnh cũ.
       */
      guarded?: boolean;
      /**
       * v0.3: quân đang trong HÀO QUANG RÙA phe mình. v0.10.6: khiên đá
       * TĨNH + vòng sáng tông đất đá bám đất (phân biệt với khiên xoay
       * của Phượng và huy hiệu +1 xanh của rừng).
       */
      auraProtected?: boolean;
      /**
       * v0.10.6: quân thường đang nhận +1 cấp từ rừng (rừng tạo của phe
       * mình / kề Ngưu Lộc đồng minh / rừng tự nhiên; bẫy địch thắng rừng
       * thì game.ts không truyền) — huy hiệu '+1' xanh phát sáng + quầng
       * xanh quanh token, KHÔNG icon thú.
       */
      forestBuff?: boolean;
      /** v0.9.0: số đuôi thế mạng còn lại của Hồ Ly (huy hiệu vàng trên token). */
      tailsLeft?: number;
      /** v0.12.0: quân đang bị buộc chỉ đỏ Nguyệt Lão. */
      fateLinked?: boolean;
      /** v0.12.0: vật chủ bệnh Pesta — số lượt chủ bệnh còn lại. */
      plagueHostTurns?: number;
      /** v0.12.0: quân đang nhiễm bệnh Pesta — cấp hiệu dụng 0. */
      plagueInfected?: boolean;
    }[],
  ) => void;
  /**
   * GĐ3: đồng bộ hiệu ứng mặt đất từ engine — ô đang cháy (phủ cam–đỏ + số lượt còn)
   * và ô nước dâng (texture nước). Gọi sau syncPieces/setRiverFrozen.
   * v0.3: thêm `aura` — các ô thuộc hào quang bảo vệ của Rùa (quầng sáng theo phe).
   */
  syncFieldEffects: (effects: {
    burning: readonly { c: number; r: number; turnsLeft: number }[];
    flooded: readonly { c: number; r: number }[];
    aura?: readonly { c: number; r: number; side: Side }[];
    /** v0.8.0: ô RỪNG TẠO của Ngưu Lộc (lớp hiệu ứng, nhuộm theo phe chủ rừng). */
    createdForest?: readonly { c: number; r: number; side: Side }[];
    /**
     * v0.9.0: cặp MIỆNG HANG của Địa Long — miệng A (vòng đặc) và miệng B
     * (vòng đứt) cùng màu phe chủ hang để nhận ra cặp của nhau.
     */
    burrows?: readonly {
      side: Side;
      a: { c: number; r: number };
      b: { c: number; r: number };
    }[];
    /** v0.10.9: ô miệng vào đang có quân ĐỨNG CHỜ chui hang (nhãn CHỜ). */
    burrowWaiting?: readonly { c: number; r: number; side: Side }[];
    /**
     * v0.10.6: vị trí các RÙA CỔ ĐẠI đang trên bàn — board vẽ VÒM MAI ĐÁ
     * hologram phủ vùng 3×3 quanh mỗi Rùa (viền arc + vòng thành đất đá)
     * đè lên lớp auraov nhẹ bên dưới.
     */
    turtles?: readonly { c: number; r: number; side: Side }[];
    /**
     * v0.10.7: vị trí các ĐẾ GIANG đang trên bàn — board vẽ VÒNG CẢNH BÁO
     * mờ phủ vùng 3×3 quanh nó (ô kề = vùng nuốt chửng). `alert` khi có
     * quân địch trong bán kính 2 ô: vòng chuyển đỏ, nhịp nhanh hơn.
     */
    chaosGuards?: readonly {
      c: number;
      r: number;
      side: Side;
      alert: boolean;
    }[];
    /** v0.11.1: vùng băng Ma Mút — thành bão cột băng quanh biên vùng. */
    freezeZones?: readonly { c: number; r: number; side: Side; radius: number }[];
    /** v0.12.0: vùng nhiễm Pesta quanh vật chủ + đếm ngược. */
    plagueZones?: readonly { c: number; r: number; side: Side; radius: number; turnsLeft: number }[];
    /** v0.12.0: đường chỉ đỏ nối hai quân bị buộc (chỉ khi cả hai đầu nhìn thấy được). */
    fateLinks?: readonly { side: Side; a: { c: number; r: number }; b: { c: number; r: number } }[];
    /** v0.13.0: hang hiện tại mỗi phe (Thổ Địa dời hang) + ô hang gốc đã bỏ. */
    dens?: readonly { c: number; r: number; side: Side; moved: boolean }[];
    oldDens?: readonly { c: number; r: number }[];
  }) => void;
  /**
   * v0.10.7: hoạt ảnh THỰC THI khả năng Đế Giang trên canvas hỗn mang
   * (khói đen/tím sâu/đỏ máu/glitch/bảy điểm sáng; mặt ngửa vàng ấm,
   * mặt úp đỏ lạnh; không hình đồng xu). phase 'charge' = tụ hỗn mang
   * quanh Đế Giang; 'impact' = hiệu ứng bùng theo từng khả năng;
   * 'arrive' = quân hồi sinh trồi lên từ vũng khói sau khi đồng bộ.
   */
  playChaosExecution: (
    plan: ChaosFxPlan,
    phase: 'charge' | 'impact' | 'arrive',
  ) => void;
  /** v0.10.7: bị động nuốt chửng kề bên — vòi khói kéo nạn nhân vào Đế Giang. */
  playChaosSwallow: (
    at: { c: number; r: number },
    legendAt?: { c: number; r: number },
  ) => void;
  /**
   * v0.10.6: phun lửa Rồng mẫu B trên canvas phủ bàn — cụm nhiều lưỡi
   * lửa nhỏ quanh lõi + than hồng chân ô, bùng THEO HÀNG quét vùng
   * (dải dọc: lan xa dần từ hàng Rồng; dải ngang: từ cột Rồng; xung
   * quanh: 3 hàng trên→giữa→dưới theo góc nhìn), nạn nhân tan thành
   * hạt sáng khi hàng lửa tới, vết sáng mờ sau khi lửa tàn. Ô cháy kéo
   * dài cũng vẽ lửa nhỏ âm ỉ trên cùng canvas (syncFieldEffects nuôi
   * danh sách). Reduced-motion: một khung tĩnh, không lan.
   */
  playDragonFire: (
    cells: readonly { c: number; r: number }[],
    source: { c: number; r: number },
    victims: readonly { c: number; r: number; side: Side }[],
  ) => void;
  /**
   * v0.10.6: quên dấu vết hiệu ứng mặt đất (rừng đã thấy + đợt phun lửa
   * đang chạy) — gọi khi ván mới / nạp state / reconnect / hoàn tác để
   * lần sync kế không phát lại mọc rừng hay lửa.
   */
  resetFieldEffectTracking: () => void;
  /**
   * v0.9.0: hiệu ứng ĐUÔI THẾ MẠNG của Hồ Ly — vòng sáng bung ra tại ô nó
   * vừa thoát tới (~0,85s, tôn trọng prefers-reduced-motion).
   */
  flashTailEscape: (c: number, r: number) => void;
  /**
   * v0.10.2: tô sáng các ô bị Đế Giang tác động trong lúc thẻ thông báo còn
   * hiện (nguồn / bị hại / được lợi / được bảo vệ / ô xuất phát bị ném).
   */
  showChaosHighlights: (
    cells: readonly {
      c: number;
      r: number;
      kind: 'source' | 'harm' | 'benefit' | 'protected' | 'neutral';
      label: string;
    }[],
  ) => void;
  /** v0.10.2: xóa highlight hậu quả Đế Giang khi đóng/hết hạn thông báo. */
  clearChaosHighlights: () => void;
  /**
   * v0.10.5: đánh dấu quân/ô sắp chịu tác động trong giai đoạn THỰC HIỆN
   * của Đế Giang (trước khi state mới được đồng bộ lên bàn).
   */
  markChaosExecution: (
    cells: readonly {
      c: number;
      r: number;
      kind: 'source' | 'harm' | 'benefit' | 'protected' | 'neutral';
      label: string;
    }[],
  ) => void;
  /** v0.10.5: khoảnh khắc va chạm — quân bị hại tan biến, vòng xung kích bung ra. */
  impactChaosExecution: (
    cells: readonly {
      c: number;
      r: number;
      kind: 'source' | 'harm' | 'benefit' | 'protected' | 'neutral';
      label: string;
    }[],
  ) => void;
  /**
   * v0.10.5: quân bị ném bay từ ô xuất phát tới ô đáp (ghost cố định theo
   * viewport). v0.10.7: kèm VÒI KHÓI từ Đế Giang quấn quân quăng đi và
   * hiệu ứng đáp đúng nguyên nhân (sông/cháy/kề Đế Giang/sống).
   */
  animateChaosThrow: (
    from: { c: number; r: number },
    to: { c: number; r: number },
    died: boolean,
    opts?: {
      source?: { c: number; r: number };
      face?: 'heads' | 'tails';
      cause?: 'swallow' | 'drown' | 'burn';
    },
  ) => Promise<void>;
  /** v0.10.5: quân hồi sinh/quân đáp sống sót hiện lên sau khi đồng bộ state mới. */
  flashChaosArrivals: (cells: readonly { c: number; r: number }[]) => void;
  /**
   * v0.10.5: dọn class/ghost trình diễn thực hiện (highlight hậu quả vẫn
   * giữ). v0.10.7: keepFx=true khi đồng bộ state giữa giai đoạn 2 để
   * canvas hỗn mang chạy nốt đuôi hiệu ứng + quân hồi sinh trồi lên.
   */
  clearChaosExecution: (keepFx?: boolean) => void;
  /**
   * v0.8.0: xem trước khu rừng 3×3 sẽ tạo khi rê chuột/focus lên một ô tâm
   * rừng ứng viên lúc triệu hồi Ngưu Lộc (class 'forestprev' — xanh lá).
   * Thuần trình diễn như previewFireCells.
   */
  previewForestCells: (cells: readonly { c: number; r: number }[]) => void;
  /** v0.8.0: xóa xem trước rừng tạo. */
  clearForestPreview: () => void;
  /** GĐ3: tô sáng một tập ô tùy ý (chọn ô xuất hiện / ô đích kỹ năng). gold = viền vàng kim. */
  highlightCells: (cells: readonly { c: number; r: number }[], gold?: boolean) => void;
  /** GĐ3: xóa mọi tô sáng ô do highlightCells tạo. */
  clearHighlights: () => void;
  /**
   * v0.6.2: tô sáng XEM TRƯỚC vùng lửa của Rồng (class 'fireprev' — đỏ/cam
   * lửa, khác hẳn highlight nước đi) đồng thời gắn class 'fpv' lên #board để
   * CSS làm mờ hẳn highlight nước đi bay trong lúc xem trước. Thuần trình
   * diễn: không sinh action, không đụng luật/engine.
   */
  previewFireCells: (cells: readonly { c: number; r: number }[]) => void;
  /** v0.6.2: xóa xem trước vùng lửa + khôi phục highlight nước đi. */
  clearFirePreview: () => void;
  /**
   * GĐ2: khi đang chọn một quân, hiện ô đích BIẾN HÌNH (vàng kim) cho hình `form`
   * thay cho ô đi thường; truyền null để quay lại ô đi thường. Không có lựa chọn thì bỏ qua.
   */
  showTransformTargets: (form: string | null) => void;
  /**
   * GĐ2 + v0.2.1: chớp vàng kim quanh quân ở (c, r) + HUY HIỆU ký hiệu và NHÃN
   * của hình `form` hiện THOÁNG QUA (~1,2s) trên token rồi tự gỡ — token
   * không mang huy hiệu bền sau nước biến hình.
   */
  flashTransform: (c: number, r: number, form: string) => void;
  /**
   * Hiệu ứng đi quân trên DOM hiện tại (chưa sync): quân bị ăn (nếu có) tan thành hạt
   * theo màu phe, quân đi trượt sang ô đích trong ~220ms (UI_SPEC §6).
   */
  animateMove: (from: { c: number; r: number }, to: { c: number; r: number }) => Promise<void>;
  /**
   * v0.4.2: đổi PHÍA GÓC NHÌN của bàn — 'm': Xanh ở phía dưới (mặc định,
   * mọi chế độ offline); 'o': lật 180° để Đỏ ở phía dưới (chỉ dùng cho
   * ghế Đỏ ở chế độ online). Đảo thứ tự hiển thị các ô + đổi hướng quay
   * mặt của hình thú; tọa độ thật và màu sắc không đổi.
   */
  setViewSide: (side: Side) => void;
  /** Phía góc nhìn hiện tại của bàn. */
  getViewSide: () => Side;
  /** Gắn (hoặc gỡ, truyền null) hooks điều khiển ván đấu của game.ts (GĐ1). */
  setGameHooks: (hooks: BoardGameHooks | null) => void;
  /**
   * v0.7.0: đổi HỒ SƠ BÀN theo chế độ luật — dựng lại toàn bộ lưới ô theo
   * bản đồ của chế độ (Beastmorph/Cổ điển: 9×11; Thần Thoại: 13×13) và gắn
   * class 'mythic' lên #board để CSS đổi số cột/cỡ ô. Cùng chế độ thì bỏ qua.
   */
  setBoardMode: (mode: UiMode) => void;
  /** Chế độ bàn hiện tại của view. */
  getBoardMode: () => UiMode;
  /** Bỏ chọn quân + xóa tô sáng ô đích. */
  clearSelection: () => void;
}

/**
 * Hooks để game.ts điều khiển tương tác đi quân thật (GĐ1).
 * Khi chưa gắn hooks, bàn chạy chế độ xem tĩnh GĐ0 (tô ô kề + drawer).
 */
export interface BoardGameHooks {
  /** Quân này có thuộc phe đang tới lượt (được chọn để đi) không. */
  canSelect: (slug: string, side: Side, c: number, r: number) => boolean;
  /** Các ô đích hợp lệ (từ engine) cho quân ở (c, r). */
  targetsFor: (c: number, r: number) => { c: number; r: number }[];
  /** Người chơi đã bấm vào ô đích hợp lệ. */
  onMove: (from: { c: number; r: number }, to: { c: number; r: number }) => void;
  /** GĐ2: lựa chọn quân thay đổi (chọn quân mới hoặc bỏ chọn) — game.ts dùng để đóng menu Biến hình. */
  onSelectionChange?: (
    sel: { c: number; r: number; slug: string; side: Side } | null,
  ) => void;
  /** GĐ2: các ô đích biến hình hợp lệ (từ engine) cho quân ở (c, r) với hình `form`. */
  transformTargetsFor?: (
    c: number,
    r: number,
    form: string,
  ) => { c: number; r: number }[];
  /** GĐ2: người chơi đã bấm vào ô đích biến hình (vàng kim). */
  onTransform?: (
    from: { c: number; r: number },
    to: { c: number; r: number },
    form: string,
  ) => void;
  /**
   * GĐ3: hook chặn bấm ô ở pha capture — game.ts dùng cho chế độ chọn đích
   * (triệu hồi / kỹ năng cần chọn ô). Trả true = đã xử lý, bàn bỏ qua xử lý thường;
   * trả false = không phải ô đích, bàn xử lý như thường (và game.ts tự hủy chế độ chọn).
   */
  onCellAction?: (c: number, r: number) => boolean;
  /**
   * v0.2 (toast lý do): quân của phe tới lượt được chọn nhưng KHÔNG có nước đi nào
   * (kiệt sức / đóng băng / trói / thần thoại bất động…) — game.ts suy lý do và báo toast.
   */
  onPieceBlocked?: (c: number, r: number, slug: string, side: Side) => void;
  /**
   * v0.2 (toast lý do): đang có quân được chọn mà người chơi bấm vào quân ĐỊCH ở ô
   * KHÔNG ăn được — game.ts kiểm tra các lý do cụ thể (hào quang Huyền Vũ, bảo hộ Phượng,
   * thần thoại miễn nhiễm, sông cản biến hình…) và báo toast nếu có.
   */
  onTargetRejected?: (from: { c: number; r: number }, c: number, r: number) => void;
  /** v0.2: bấm vào quân nhưng không chọn được (chưa tới lượt / máy đang nghĩ…). */
  onPickDenied?: (slug: string, side: Side, c: number, r: number) => void;
  /** v0.2: tương tác đi quân đang bị khóa bởi chế độ chọn đích (triệu hồi nhiều bước) — không bắt đầu kéo quân. */
  interactionLocked?: () => boolean;
}

const posKey = (c: number, r: number): string => `${c},${r}`;

/**
 * v0.4.2 — GÓC NHÌN BÀN CỜ: ánh xạ ô theo THỨ TỰ HIỂN THỊ (hàng dr, cột dc
 * tính từ góc trên–trái của lưới hiển thị) → TỌA ĐỘ THẬT (r, c).
 * Góc nhìn Xanh ('m'): trùng khớp (quân Xanh ở dưới). Góc nhìn Đỏ ('o'):
 * đảo 180° — hàng và cột đều đảo — để quân Đỏ nằm ở phía dưới gần người
 * chơi (ghế Đỏ online). CHỈ đổi thứ tự dựng/hiển thị: mọi ô luôn mang tọa
 * độ thật trong dataset và mảng cells[r][c]; màu sắc bàn/quân giữ nguyên.
 */
export function displayToReal(
  viewSide: Side,
  dr: number,
  dc: number,
  rows: number,
  cols: number,
): { r: number; c: number } {
  return viewSide === 'o'
    ? { r: rows - 1 - dr, c: cols - 1 - dc }
    : { r: dr, c: dc };
}

function prefersReduced(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * v0.2.2: viewport mobile — CÙNG ngưỡng với CSS (@media(max-width:820px) trong
 * board.css, nơi drawer biến thành bottom sheet). Tap/click quân ở mọi khổ
 * màn đều là thao tác chơi thuần (drawer không tự mở — xem pick(),
 * v0.10.1); xem thông tin bằng nút "Thông tin" của game.ts, riêng mobile
 * thêm nhấn giữ.
 */
export function isMobileViewport(): boolean {
  try {
    return window.matchMedia('(max-width: 820px)').matches;
  } catch {
    return false;
  }
}

/**
 * v0.10.6: pha animation XÁC ĐỊNH theo tọa độ ô (0..1) — token/overlay
 * dựng lại mỗi lần sync nên delay âm theo pha này giữ chuyển động liền
 * mạch, không nhảy loạn sau mỗi nước đi.
 */
function fxPhase(c: number, r: number): number {
  return (((c * 7 + r * 13) % 10) + 10) % 10 / 10;
}

/**
 * v0.10.6: khiên lông vũ của Phượng — mặt khiên là lông vũ vàng/cam
 * (sống lông giữa + các sợi lông chéo), viền vàng kim phát sáng.
 */
const FEATHER_SHIELD_SVG =
  '<svg viewBox="0 0 24 28" aria-hidden="true">' +
  '<path d="M12 1.5 21 4.5v8c0 6.5-3.8 11-9 13.5C6.8 23.5 3 19 3 12.5v-8Z" fill="rgba(90,40,0,.88)" stroke="#ffd76a" stroke-width="1.7" stroke-linejoin="round"/>' +
  '<path d="M12 4.5c2.8 2.6 4 6 3.4 9.6-.5 3.2-1.9 6-3.4 8.4-1.5-2.4-2.9-5.2-3.4-8.4C8 10.5 9.2 7.1 12 4.5Z" fill="#ff9a2e"/>' +
  '<path d="M12 6v15" stroke="#ffe9ad" stroke-width="1.5" stroke-linecap="round"/>' +
  '<path d="M12 9.5 8.6 7.6M12 13l-3.6-1.9M12 16.5l-3.2-1.7M12 9.5l3.4-1.9M12 13l3.6-1.9M12 16.5l3.2-1.7" stroke="#ffd76a" stroke-width="1.3" stroke-linecap="round"/>' +
  '</svg>';

/**
 * v0.10.6: khiên đá của Rùa — phiến đá xám nâu tĩnh, vết nứt + vệt rêu,
 * không xoay (đối lập khiên lông vũ xoay của Phượng).
 */
const STONE_SHIELD_SVG =
  '<svg viewBox="0 0 24 28" aria-hidden="true">' +
  '<path d="M12 1.5 21 4.5v8c0 6.5-3.8 11-9 13.5C6.8 23.5 3 19 3 12.5v-8Z" fill="#6d6257" stroke="#c9a86a" stroke-width="1.7" stroke-linejoin="round"/>' +
  '<path d="M12 4.6 18 6.4v6.1c0 4.7-2.5 8.1-6 10-3.5-1.9-6-5.3-6-10V6.4Z" fill="#8a7c6b"/>' +
  '<path d="M8.5 7.5 11 12l-2 3.4M15.8 8.6 13.6 13l2.2 3.8M9.8 19.6l2.4-2.2" fill="none" stroke="#554a3e" stroke-width="1.3" stroke-linecap="round"/>' +
  '<circle cx="16.4" cy="18.6" r="1.7" fill="#7fae5a" opacity=".85"/>' +
  '<circle cx="7.6" cy="10.2" r="1.2" fill="#7fae5a" opacity=".7"/>' +
  '</svg>';

let activeView: BoardView | null = null;

/**
 * Đổi trạng thái đóng băng của một nhánh sông trên bàn đang hiển thị.
 * Để sẵn cho engine nối vào từ GĐ3 (Ma mút đóng băng / lửa phá băng).
 */
export function setRiverFrozen(branch: RiverBranch, frozen: boolean): void {
  activeView?.setRiverFrozen(branch, frozen);
}

/** Dựng toàn bộ bàn cờ tĩnh vào phần tử #board có sẵn trong index.html. */
export function buildBoard(board: HTMLElement, mode: UiMode = 'beastmorph'): BoardView {
  // v0.7.0: hồ sơ bàn theo chế độ (bản đồ/kích thước/sông/đội hình) — đổi
  // qua setBoardMode khi ván mới thuộc chế độ khác.
  let boardMode: UiMode = mode;
  let profile = boardProfileFor(mode);
  let ROWS = profile.board.rows;
  let COLS = profile.board.cols;
  const cells: HTMLDivElement[][] = [];
  // v0.4.2: phía góc nhìn hiện tại — 'm' mặc định; setViewSide('o') lật 180°.
  let viewSide: Side = 'm';
  board.classList.toggle('mythic', mode === 'than-thoai');

  // Ảnh địa hình theo ký tự bản đồ — sông cần hồ sơ bàn hiện hành (nhánh sông).
  const artFor = (k: string, owner: RowOwner, r: number, c: number): string | null => {
    switch (k) {
      case CH.song:
        return riverArt(profile.board, owner, r, c);
      case CH.nui:
        return terImg('N', owner);
      case CH.rung:
        return terImg('R', owner);
      case CH.hang:
        return terImg('H', owner) + '<div class="beam"></div>';
      case CH.teDan:
        return terImg('T', owner);
      case CH.bay:
        return stack(3, 0, -0.2, 0.78, 0.55, 0.45, 0.2, { dash: true }) + terImg('B', owner);
      default:
        return null;
    }
  };

  /** Dựng (lại) toàn bộ lưới ô theo hồ sơ hiện hành; ô cũ (nếu có) bị gỡ trước. */
  function buildGrid(): void {
    board.querySelectorAll(':scope > .cell').forEach((el) => el.remove());
    // LƯU Ý: chỉ mutate TẠI CHỖ (không gán mảng mới) — view.cells giữ tham
    // chiếu tới chính mảng này từ lúc dựng view.
    cells.length = 0;
    for (let r = 0; r < ROWS; r++) cells[r] = [];
    // Dựng ô theo THỨ TỰ HIỂN THỊ của góc nhìn hiện tại; mỗi ô vẫn mang tọa
    // độ thật (dataset + cells[r][c]) — xem displayToReal.
    for (let dr = 0; dr < ROWS; dr++) {
      for (let dc = 0; dc < COLS; dc++) {
        const { r, c } = displayToReal(viewSide, dr, dc, ROWS, COLS);
        const k = profile.board.map[r]![c]!;
        const owner = rowOwnerOf(profile.board, r);
        const el = document.createElement('div');
        el.className =
          'cell' +
          (owner === 'o' ? ' red' : owner === 'n' ? ' midrow' : '') +
          (r === 0 ? ' top' : '') +
          (c === 0 ? ' c0' : '') +
          (k === CH.song ? ' river' : '');
        el.dataset.r = String(r);
        el.dataset.c = String(c);
        if (k === CH.song) {
          renderRiverCell(profile.board, el, r, c);
        } else {
          const art = artFor(k, owner, r, c);
          if (art) el.insertAdjacentHTML('beforeend', art);
          const lt = LBL[k];
          if (lt) {
            const l = document.createElement('span');
            l.className = 'lbl';
            l.textContent = lt;
            el.appendChild(l);
          }
        }
        board.appendChild(el);
        cells[r]![c] = el;
      }
    }
  }
  buildGrid();

  /**
   * v0.4.2: chỉnh HƯỚNG QUAY MẶT của hình thú theo phía góc nhìn — quân của
   * người xem dùng ảnh BACK (quay mặt về phía đối thủ), quân đối thủ dùng
   * ảnh FRONT. Quy ước gốc của spectral-piece.js giả định người xem là
   * Xanh ('m' → back, 'o' → front); ở góc nhìn Đỏ phải hoán đổi biến thể
   * ảnh cho cả hai phe. Màu phe nằm ở hậu tố file (_m/_o) và class fig —
   * KHÔNG đổi; chỉ đổi đoạn _back_/_front_ trong đường dẫn ảnh.
   */
  function applyArtView(tok: HTMLElement): void {
    const side = tok.dataset.side;
    if (side !== 'm' && side !== 'o') return;
    const img = tok.querySelector('.fig img') as HTMLImageElement | null;
    if (!img) return;
    const want = side === viewSide ? 'back' : 'front';
    const src = img.getAttribute('src') ?? '';
    const next = src.replace(/_(back|front)_/, `_${want}_`);
    if (next !== src) img.setAttribute('src', next);
    const slug = tok.dataset.piece ?? '';
    const fig = tok.querySelector('.fig') as HTMLElement | null;
    const size = LEGEND_VIEW_SIZES[slug]?.[want];
    if (fig && size) fig.style.setProperty('--s', String(size));
  }

  // Vẽ lại toàn bộ quân từ dữ liệu (engine là nguồn sự thật từ GĐ1)
  function syncPiecesInternal(
    pieces: readonly {
      slug: string;
      side: Side;
      c: number;
      r: number;
      exhausted?: boolean;
      frozen?: boolean;
      /** v0.11.1: quân thường trong vùng băng Ma Mút — huy hiệu -1 cấp. */
      freezeMinus?: boolean;
      rooted?: boolean;
      guarded?: boolean;
      auraProtected?: boolean;
      forestBuff?: boolean;
      form?: string;
      tailsLeft?: number;
      fateLinked?: boolean;
      plagueHostTurns?: number;
      plagueInfected?: boolean;
    }[],
  ): void {
    // E2 (v0.5): chụp lại các THẦN THOẠI đang sống trên DOM TRƯỚC khi xóa —
    // sau khi dựng lại, thần thoại nào biến mất (hết hạn / bị tiêu diệt) sẽ để
    // lại một "bóng ma" tan biến ngay tại ô cũ. Class riêng 'legend-vanish',
    // KHÔNG phải '.tok' (không ảnh hưởng chọn quân/đếm token).
    const prevLegends: { key: string; r: number; c: number; src: string; size: number }[] = [];
    if (!prefersReduced()) {
      for (let r = 0; r < cells.length; r++) {
        for (let c = 0; c < cells[r]!.length; c++) {
          const tok = cells[r]![c]!.querySelector(':scope > .tok.legend');
          if (!tok) continue;
          const slug = (tok as HTMLElement).dataset.piece ?? '';
          const side = (tok as HTMLElement).dataset.side ?? '';
          const img = tok.querySelector('.fig img');
          const src = img?.getAttribute('src') ?? '';
          if (slug && src) {
            prevLegends.push({
              key: `${side}:${slug}`,
              r,
              c,
              src,
              size: Number((tok.querySelector('.fig') as HTMLElement | null)?.style.getPropertyValue('--s')) || LEGEND_SIZES[slug] || 2,
            });
          }
        }
      }
    }
    for (const row of cells) {
      for (const cell of row) {
        cell.querySelectorAll(':scope > .tok').forEach((t) => t.remove());
        cell.classList.remove('occ');
      }
    }
    for (const p of pieces) {
      const cell = cells[p.r]![p.c]!;
      cell.classList.add('occ');
      const tok = buildPiece(p.slug, p.side);
      applyArtView(tok);
      if (p.form) {
        // v0.5.1 (E3): quân đang mang hình biến hình → figure hiện ĐÚNG hình
        // quân đích đã duyệt (1 mặt, nền trong suốt) trong suốt thời gian
        // biến hình; game.ts chỉ truyền `form` khi quân còn kiệt sức nên
        // hết kiệt sức là figure tự trở lại hình thú ở lần sync kế. Hình
        // chưa có thiết kế riêng ('alfil', 'kim' legacy) → formArtSrc trả
        // null → giữ nguyên hình thú + chỉ dấu như trước v0.5.1. Phân biệt
        // phe giữ nguyên qua class fig theo phe (glow) + màu token.
        const art = formArtSrc(p.form);
        const img = tok.querySelector('.fig img') as HTMLImageElement | null;
        if (art && img) {
          tok.classList.add('in-form');
          img.classList.add('form-art');
          img.alt = formBadge(p.form).label;
          // Phòng hờ: file hình đích lỗi/404 (vd chưa kịp tải lên repo) →
          // quay về đúng ảnh thú theo góc nhìn hiện tại, không để ô trống.
          const animalSrc = img.getAttribute('src') ?? '';
          img.addEventListener(
            'error',
            () => {
              img.classList.remove('form-art');
              tok.classList.remove('in-form');
              if (img.getAttribute('src') !== animalSrc)
                img.setAttribute('src', animalSrc);
            },
            { once: true },
          );
          img.setAttribute('src', art);
        }
      }
      if (p.forestBuff) {
        // v0.10.6: +1 cấp từ rừng — quầng xanh + vòng sáng xanh bám đất +
        // huy hiệu '+1' TO rõ ở mép phải token (không che tên quân ở tâm,
        // không icon thú). Pha bob/pulse xác định theo tọa độ ô.
        tok.classList.add('forest-buff');
        const glow = document.createElement('span');
        glow.className = 'forestglow';
        glow.setAttribute('aria-hidden', 'true');
        glow.style.setProperty('--ph', String(fxPhase(p.c, p.r)));
        tok.appendChild(glow);
        const badge = document.createElement('span');
        badge.className = 'forestbadge';
        badge.textContent = '+1';
        badge.style.setProperty('--ph', String(fxPhase(p.c, p.r)));
        badge.title =
          'Đang được rừng cộng +1 cấp hiệu dụng (rừng tạo của phe mình, kề Ngưu Lộc đồng minh, hoặc rừng tự nhiên)';
        tok.appendChild(badge);
      }
      if (p.auraProtected) {
        // v0.3: vòng sáng dưới token — quân đang được HÀO QUANG RÙA bảo vệ
        // tuyệt đối. v0.10.6: vòng tông đất đá/vàng trầm + khiên đá TĨNH
        // nhỏ ở góc dưới-phải (không xoay — khác khiên Phượng).
        tok.classList.add('aura-prot');
        const ring = document.createElement('span');
        ring.className = 'auraring';
        ring.title = 'Đang được Huyền Vũ bảo vệ — không thể bị tiêu diệt';
        tok.appendChild(ring);
        const stone = document.createElement('span');
        stone.className = 'stoneshield';
        stone.innerHTML = STONE_SHIELD_SVG;
        stone.title = 'Đang được Huyền Vũ bảo vệ — không thể bị tiêu diệt';
        tok.appendChild(stone);
      }
      if (p.guarded) {
        // v0.2: BẢO HỘ PHƯỢNG (bất khả xâm phạm). v0.10.6: thay khiên tĩnh
        // bằng quầng lửa vàng/cam + vòng lửa + 3 khiên lông vũ xoay quỹ đạo
        // ellipse nghiêng quanh token — CSS keyframes lo scale/opacity/
        // translateZ theo pha (ra sau nhỏ/mờ/bị che, ra trước lớn/rõ);
        // --ph xác định theo tọa độ ô nên token dựng lại mỗi sync không
        // làm pha nhảy loạn. Reduced-motion: khiên + quầng đứng tĩnh (CSS).
        tok.classList.add('guarded');
        const g = document.createElement('span');
        g.className = 'grd';
        g.style.setProperty('--ph', String(fxPhase(p.c, p.r)));
        g.title = 'Đang có bảo hộ Phượng — không thể bị tiêu diệt chừng nào Phượng còn trên bàn';
        const aura = document.createElement('span');
        aura.className = 'grd-aura';
        aura.setAttribute('aria-hidden', 'true');
        g.appendChild(aura);
        const ring = document.createElement('span');
        ring.className = 'grd-ring';
        ring.setAttribute('aria-hidden', 'true');
        g.appendChild(ring);
        for (let i = 0; i < 3; i++) {
          const sh = document.createElement('span');
          sh.className = `grd-shield s${i}`;
          sh.style.setProperty('--i', String(i));
          sh.setAttribute('aria-hidden', 'true');
          sh.innerHTML = FEATHER_SHIELD_SVG;
          g.appendChild(sh);
        }
        tok.appendChild(g);
      }
      if (p.exhausted) {
        // Huy hiệu kiệt sức (GĐ2): chữ "z" vàng kim ở góc token + linh thú mờ đi
        tok.classList.add('exhausted');
        const z = document.createElement('span');
        z.className = 'exh';
        z.textContent = 'z';
        z.title = 'Kiệt sức — không đi được ở lượt này';
        tok.appendChild(z);
      }
      if (p.frozen) {
        // Huy hiệu đóng băng quân (GĐ3): ❄ ở góc trái token
        const z = document.createElement('span');
        z.className = 'frz';
        z.textContent = '❄';
        z.title = 'Đang bị đóng băng — không đi được';
        tok.appendChild(z);
      }
      if (p.freezeMinus) {
        const z = document.createElement('span');
        z.className = 'frzminus';
        z.textContent = '-1';
        z.title = 'Trong vùng băng Ma Mút — giảm 1 cấp hiệu dụng, không đi được';
        tok.appendChild(z);
      }
      if (p.rooted) {
        // Huy hiệu trói (GĐ3): ⛓ ở góc trái token (bá chủ vào bẫy địch)
        const z = document.createElement('span');
        z.className = 'rtd';
        z.textContent = '⛓';
        z.title = 'Đang bị trói — không đi/không dùng kỹ năng ở lượt này';
        tok.appendChild(z);
      }
      if (p.tailsLeft !== undefined) {
        // Huy hiệu ĐUÔI THẾ MẠNG (v0.9.0): viên vàng góc dưới-trái token
        // Hồ Ly — số đuôi còn lại; hết đuôi thì huy hiệu xám rõ là đã cạn.
        const z = document.createElement('span');
        z.className = 'tailbadge' + (p.tailsLeft <= 0 ? ' spent' : '');
        z.textContent = `đuôi ×${p.tailsLeft}`;
        z.title =
          p.tailsLeft > 0
            ? `Đuôi thế mạng còn ${p.tailsLeft} — sắp bị tiêu diệt sẽ tự cắt đuôi thoát sang ô trống kề`
            : 'Đã hết đuôi thế mạng — đòn chí tử tiếp theo sẽ hạ được Hồ Ly';
        tok.appendChild(z);
      }
      if (p.fateLinked) {
        const z = document.createElement('span');
        z.className = 'fatebadge';
        z.textContent = 'chỉ đỏ';
        z.title =
          'Đang bị buộc chỉ đỏ Nguyệt Lão — một trong hai quân bị buộc chết thì quân còn lại chết theo (bảo hộ đến sau không gỡ được dây)';
        tok.appendChild(z);
      }
      if (p.plagueHostTurns !== undefined) {
        const z = document.createElement('span');
        z.className = 'plaguebadge';
        z.textContent = `☠ bệnh ${p.plagueHostTurns} · cấp 0`;
        z.title = `Vật chủ bệnh Pesta — cấp hiệu dụng 0 trong lúc nhiễm, chết sau ${p.plagueHostTurns} lượt của chủ Pesta (bảo hộ đến sau không cứu được)`;
        tok.appendChild(z);
      } else if (p.plagueInfected) {
        const z = document.createElement('span');
        z.className = 'plaguebadge';
        z.textContent = '☠ cấp 0 · bệnh';
        z.title =
          'Đang nhiễm bệnh Pesta — cấp hiệu dụng 0 trong lúc nhiễm; hết bệnh/Pesta rời bàn thì hồi cấp';
        tok.appendChild(z);
      }
      cell.appendChild(tok);
    }
    // E2 (v0.5): thần thoại có ở lần sync trước nhưng KHÔNG còn trong danh sách
    // mới → hiện bóng ma tan biến (~0,6s, CSS .legend-vanish lo chuyển động)
    // tại ô cũ rồi tự gỡ. Thần thoại chỉ DI CHUYỂN vẫn có key trong danh sách
    // mới nên không tạo bóng ma.
    if (prevLegends.length > 0) {
      const alive = new Set(
        pieces
          .filter((p) => p.slug in LEGEND_SIZES)
          .map((p) => `${p.side}:${p.slug}`),
      );
      for (const prev of prevLegends) {
        if (alive.has(prev.key)) continue;
        const cell = cells[prev.r]?.[prev.c];
        if (!cell) continue;
        const ghost = document.createElement('div');
        ghost.className = 'legend-vanish';
        ghost.setAttribute('aria-hidden', 'true');
        const fig = document.createElement('div');
        fig.className = 'fig';
        fig.style.setProperty('--s', String(prev.size));
        const img = document.createElement('img');
        img.src = prev.src;
        img.alt = '';
        img.draggable = false;
        fig.appendChild(img);
        ghost.appendChild(fig);
        cell.appendChild(ghost);
        setTimeout(() => ghost.remove(), 700);
      }
    }
  }

  // v0.3: tập ô đang cháy theo lần syncFieldEffects gần nhất — dùng để gắn
  // cảnh báo 'burnwarn' lên các Ô ĐÍCH đang sáng mà lại là ô cháy.
  let burningKeys = new Set<string>();

  /** Gắn class cho 1 ô đích: 'move' (+ biến thể) và 'burnwarn' nếu ô đang cháy. */
  function markTargetCell(cell: HTMLElement, c: number, r: number): void {
    cell.classList.add('move');
    if (burningKeys.has(posKey(c, r))) cell.classList.add('burnwarn');
  }

  // ===== v0.10.6: hiệu ứng mặt đất mới (rừng mọc / vòm Rùa / lửa Rồng) =====
  // Rừng tạo: nhớ tập ô của lần sync trước để ô MỚI mọc lên từ tâm cụm;
  // null = chưa sync lần nào (hoặc vừa reset ván/nạp state/reconnect) →
  // không phát hiệu ứng mọc. forestGrowAt giữ mốc bắt đầu để overlay dựng
  // lại giữa chừng vẫn tiếp nối đúng pha (delay âm bù phần đã trôi).
  let prevForestKeys: Set<string> | null = null;
  const forestGrowAt = new Map<string, { t0: number; delay: number }>();

  // Lửa Rồng mẫu B + lửa âm ỉ ô cháy: MỘT canvas phủ toàn bàn (trong
  // #board nên theo phối cảnh nghiêng), pointer-events none, một rAF
  // dùng chung — chỉ chạy khi đang phun lửa hoặc còn ô cháy kéo dài.
  interface FireBurstCell {
    c: number;
    r: number;
    delay: number;
    seed: number;
  }
  interface FireVictim {
    c: number;
    r: number;
    side: Side;
    delay: number;
    seed: number;
  }
  let fireCanvas: HTMLCanvasElement | null = null;
  let fireCtx: CanvasRenderingContext2D | null = null;
  let fireRaf = 0;
  let fireLastFrame = 0;
  let burstCells: FireBurstCell[] = [];
  let burstVictims: FireVictim[] = [];
  let burstTongues = 9;
  let burstStart = 0;
  let burstEnd = 0;
  let burningFx: { c: number; r: number; weak: boolean }[] = [];
  let fireStaticTimer: ReturnType<typeof setTimeout> | undefined;

  /** Số giả ngẫu nhiên xác định theo seed — hạt/lưỡi lửa ổn định giữa các khung. */
  function fxRand(seed: number, i: number): number {
    const x = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function ensureFireCanvas(): CanvasRenderingContext2D | null {
    if (!fireCanvas) {
      fireCanvas = document.createElement('canvas');
      fireCanvas.className = 'firefx';
      fireCanvas.setAttribute('aria-hidden', 'true');
      board.appendChild(fireCanvas);
      try {
        fireCtx = fireCanvas.getContext('2d');
      } catch {
        fireCtx = null; // môi trường không có canvas 2d (test) — bỏ qua vẽ
      }
      // Đổi cỡ cửa sổ: vòng rAF tự vẽ lại theo cỡ mới; khung tĩnh
      // reduced-motion thì vẽ lại một lần cho khớp layout.
      window.addEventListener('resize', () => {
        if (prefersReduced() && (burningFx.length > 0 || burstCells.length > 0)) {
          drawFireFrame(
            performance.now(),
            burstCells.length > 0 ? 380 : null,
          );
        }
      });
    }
    return fireCtx;
  }

  /** Cỡ canvas theo layout bàn hiện tại; DPR chặn 1.75 cho nhẹ máy yếu. */
  function sizeFireCanvas(): { w: number; h: number } | null {
    if (!fireCanvas || !fireCtx) return null;
    const w = board.clientWidth;
    const h = board.clientHeight;
    if (w <= 0 || h <= 0) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (fireCanvas.width !== pw || fireCanvas.height !== ph) {
      fireCanvas.width = pw;
      fireCanvas.height = ph;
    }
    fireCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  /** Hình học một ô trong tọa độ layout của #board (offsetLeft/Top). */
  function cellGeom(
    c: number,
    r: number,
  ): { x: number; y: number; w: number; h: number } | null {
    const cell = cells[r]?.[c];
    if (!cell) return null;
    return {
      x: cell.offsetLeft,
      y: cell.offsetTop,
      w: cell.offsetWidth,
      h: cell.offsetHeight,
    };
  }

  /**
   * Một cụm lửa mẫu B tại chân ô: than hồng ellipse + nhiều lưỡi lửa nhỏ
   * hình giọt nước (bezier) quanh lõi, mỗi lưỡi lập lòe lệch pha, 3 lớp
   * màu trắng-vàng → cam → đỏ trong suốt chồng composite 'lighter', hạt
   * sáng bay lên. intensity 0..1 điều khiển độ cao/đậm.
   */
  function drawFlameCluster(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    cellW: number,
    intensity: number,
    t: number,
    seed: number,
    tongues: number,
    heightScale: number,
  ): void {
    if (intensity <= 0.01) return;
    ctx.globalCompositeOperation = 'lighter';
    // Than hồng chân ô: hai ellipse chồng nhau.
    ctx.fillStyle = `rgba(255,84,16,${0.34 * intensity})`;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, cellW * 0.44, cellW * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,176,64,${0.5 * intensity})`;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, cellW * 0.3, cellW * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    const layers: [number, string, number][] = [
      [1, '255,64,0', 0.42],
      [0.68, '255,140,20', 0.52],
      [0.4, '255,222,130', 0.8],
    ];
    for (let i = 0; i < tongues; i++) {
      const f = tongues === 1 ? 0.5 : i / (tongues - 1);
      const off =
        (f - 0.5) * cellW * 0.8 + (fxRand(seed, i) - 0.5) * cellW * 0.09;
      const centerBoost = 1 - Math.abs(f - 0.5) * 1.1;
      const flick =
        0.84 +
        0.24 * Math.sin(t * 0.017 + seed * 3.1 + i * 1.93) +
        0.1 * Math.sin(t * 0.031 + i * 4.7);
      const hgt =
        cellW *
        heightScale *
        (0.5 + 0.62 * centerBoost) *
        (0.78 + 0.44 * fxRand(seed, i + 40)) *
        flick *
        (0.35 + 0.65 * intensity);
      const hw = cellW * (0.1 + 0.055 * fxRand(seed, i + 80));
      const sway = Math.sin(t * 0.011 + seed * 2.3 + i * 2.31) * cellW * 0.055;
      const x = cx + off;
      for (const [ls, rgb, alpha] of layers) {
        const w2 = hw * ls;
        const h2 = hgt * Math.pow(ls, 0.65);
        ctx.fillStyle = `rgba(${rgb},${alpha * intensity})`;
        ctx.beginPath();
        ctx.moveTo(x - w2, baseY);
        ctx.bezierCurveTo(
          x - w2,
          baseY - h2 * 0.45,
          x - w2 * 0.3 + sway * 0.45,
          baseY - h2 * 0.78,
          x + sway,
          baseY - h2,
        );
        ctx.bezierCurveTo(
          x + w2 * 0.3 + sway * 0.45,
          baseY - h2 * 0.78,
          x + w2,
          baseY - h2 * 0.45,
          x + w2,
          baseY,
        );
        ctx.closePath();
        ctx.fill();
      }
    }
    // Hạt sáng bay lên (chỉ cụm đủ chi tiết).
    if (tongues >= 5) {
      for (let i = 0; i < 6; i++) {
        const speed = 0.00045 + fxRand(seed, i + 120) * 0.0004;
        const age = (t * speed + fxRand(seed, i + 160)) % 1;
        const px =
          cx +
          (fxRand(seed, i + 200) - 0.5) * cellW * 0.7 +
          Math.sin(t * 0.01 + i * 2.7) * cellW * 0.04 * age;
        const py = baseY - age * cellW * heightScale * 1.35;
        ctx.fillStyle = `rgba(255,${190 + Math.floor(fxRand(seed, i + 240) * 50)},110,${(1 - age) * 0.85 * intensity})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.2 + fxRand(seed, i + 280) * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Nạn nhân tan thành hạt sáng theo màu phe khi hàng lửa quét tới. */
  function drawVictimDissolve(
    ctx: CanvasRenderingContext2D,
    v: FireVictim,
    age: number,
  ): void {
    if (age < 0 || age > 720) return;
    const g = cellGeom(v.c, v.r);
    if (!g) return;
    const cx = g.x + g.w / 2;
    const baseY = g.y + g.h * 0.78;
    const p = age / 720;
    const rgb = v.side === 'm' ? '140,225,255' : '255,150,130';
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {
      const a = fxRand(v.seed, i) * Math.PI * 2;
      const r0 = fxRand(v.seed, i + 30) * g.w * 0.3;
      const vx = Math.cos(a) * g.w * (0.12 + fxRand(v.seed, i + 60) * 0.3);
      const vy = -(0.5 + fxRand(v.seed, i + 90) * 0.9) * g.w;
      const px = cx + Math.cos(a) * r0 + vx * p;
      const py =
        baseY - fxRand(v.seed, i + 120) * g.h * 0.55 + vy * p + g.w * 0.55 * p * p;
      const alpha = (1 - p) * (0.55 + fxRand(v.seed, i + 150) * 0.45);
      ctx.fillStyle =
        i % 4 === 0
          ? `rgba(255,246,220,${alpha})`
          : `rgba(${rgb},${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, (1 - p * 0.6) * (1.8 + fxRand(v.seed, i + 180) * 2.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * Vẽ một khung lửa. staticAge khác null = khung tĩnh reduced-motion:
   * mọi ô lửa cùng một tuổi (không lan theo hàng).
   */
  function drawFireFrame(now: number, staticAge: number | null = null): void {
    const ctx = ensureFireCanvas();
    if (!ctx) return;
    const size = sizeFireCanvas();
    if (!size) return;
    ctx.clearRect(0, 0, size.w, size.h);
    // Lửa âm ỉ của ô cháy kéo dài (vẽ dưới đợt phun).
    for (const b of burningFx) {
      const g = cellGeom(b.c, b.r);
      if (!g) continue;
      drawFlameCluster(
        ctx,
        g.x + g.w / 2,
        g.y + g.h * 0.84,
        g.w,
        b.weak ? 0.38 : 0.62,
        now,
        b.c * 31 + b.r * 17 + 5,
        5,
        b.weak ? 0.44 : 0.66,
      );
    }
    // Đợt phun: bùng ~700ms rồi tàn thành vết sáng mờ ~600ms.
    for (const cell of burstCells) {
      const age = staticAge ?? now - burstStart - cell.delay;
      if (age < 0 || age > 1350) continue;
      const g = cellGeom(cell.c, cell.r);
      if (!g) continue;
      const cx = g.x + g.w / 2;
      const baseY = g.y + g.h * 0.84;
      const flameEnv =
        age < 100
          ? 1 - Math.pow(1 - age / 100, 2)
          : age < 700
            ? 1
            : Math.max(0, 1 - (age - 700) / 350);
      const glowEnv =
        age < 700 ? 0.85 : Math.max(0, 0.85 * (1 - (age - 700) / 600));
      if (glowEnv > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,110,30,${0.3 * glowEnv})`;
        ctx.beginPath();
        ctx.ellipse(cx, baseY, g.w * 0.5, g.h * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,190,90,${0.32 * glowEnv})`;
        ctx.beginPath();
        ctx.ellipse(cx, baseY, g.w * 0.34, g.h * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      const overshoot = 1 + 0.22 * Math.sin(Math.PI * Math.min(age / 170, 1));
      drawFlameCluster(
        ctx,
        cx,
        baseY,
        g.w,
        flameEnv,
        now,
        cell.seed,
        burstTongues,
        1.08 * overshoot,
      );
    }
    for (const v of burstVictims) {
      drawVictimDissolve(ctx, v, staticAge ?? now - burstStart - v.delay);
    }
  }

  function fireLoop(now: number): void {
    fireRaf = 0;
    if (burstCells.length > 0 && now >= burstEnd) {
      burstCells = [];
      burstVictims = [];
    }
    // Chỉ còn lửa âm ỉ: ~30fps là đủ, đỡ tốn pin.
    if (burstCells.length === 0 && burningFx.length > 0 && now - fireLastFrame < 33) {
      fireRaf = requestAnimationFrame(fireLoop);
      return;
    }
    fireLastFrame = now;
    drawFireFrame(now);
    if (burstCells.length > 0 || burningFx.length > 0) ensureFireLoop();
  }

  function ensureFireLoop(): void {
    if (fireRaf || prefersReduced()) return;
    if (typeof requestAnimationFrame !== 'function') {
      drawFireFrame(performance.now());
      return;
    }
    fireRaf = requestAnimationFrame(fireLoop);
  }

  /** Đồng bộ danh sách ô cháy âm ỉ lên canvas (gọi từ syncFieldEffects). */
  function syncBurningFx(list: { c: number; r: number; weak: boolean }[]): void {
    burningFx = list;
    if (list.length > 0) ensureFireCanvas(); // tạo canvas ngay, không chờ khung rAF đầu
    if (list.length === 0 && burstCells.length === 0) {
      if (fireCanvas && fireCtx) {
        const size = sizeFireCanvas();
        if (size) fireCtx.clearRect(0, 0, size.w, size.h);
      }
      return;
    }
    if (prefersReduced()) {
      drawFireFrame(performance.now(), burstCells.length > 0 ? 380 : null);
    } else {
      ensureFireLoop();
    }
  }

  function playDragonFireImpl(
    cellsIn: readonly { c: number; r: number }[],
    source: { c: number; r: number },
    victims: readonly { c: number; r: number; side: Side }[],
  ): void {
    if (cellsIn.length === 0) return;
    if (!ensureFireCanvas()) return;
    // Thứ tự bùng THEO HÀNG quét vùng: xung quanh (8 ô kề) theo hàng hiển
    // thị trên→giữa→dưới; dải dọc lan xa dần từ hàng Rồng; dải ngang lan
    // xa dần từ cột Rồng. Mỗi hàng/cột cách nhau ~95–110ms.
    const maxDc = Math.max(...cellsIn.map((p) => Math.abs(p.c - source.c)));
    const maxDr = Math.max(...cellsIn.map((p) => Math.abs(p.r - source.r)));
    const surround = maxDc <= 1 && maxDr <= 1;
    const delayOf = (p: { c: number; r: number }): number => {
      if (surround) {
        const dispRow = viewSide === 'o' ? ROWS - 1 - p.r : p.r;
        const dispSrc = viewSide === 'o' ? ROWS - 1 - source.r : source.r;
        return (dispRow - (dispSrc - 1)) * 110;
      }
      return (maxDr >= maxDc
        ? Math.abs(p.r - source.r)
        : Math.abs(p.c - source.c)) * 95;
    };
    burstCells = cellsIn.map((p) => ({
      c: p.c,
      r: p.r,
      delay: delayOf(p),
      seed: p.c * 31 + p.r * 17 + 11,
    }));
    const delayByKey = new Map(burstCells.map((p) => [posKey(p.c, p.r), p.delay]));
    burstVictims = victims.map((v) => ({
      c: v.c,
      r: v.r,
      side: v.side,
      delay: delayByKey.get(posKey(v.c, v.r)) ?? 0,
      seed: v.c * 41 + v.r * 23 + 7,
    }));
    // Giảm chi tiết theo số ô để giữ khung hình mượt trên mobile.
    burstTongues = cellsIn.length <= 12 ? 9 : cellsIn.length <= 20 ? 7 : 5;
    burstStart = performance.now();
    burstEnd =
      burstStart + Math.max(...burstCells.map((p) => p.delay)) + 1400;
    if (prefersReduced()) {
      // Một khung tĩnh đầy lửa, không lan; ~1s sau dọn về lửa âm ỉ (nếu có).
      drawFireFrame(burstStart, 380);
      if (fireStaticTimer) clearTimeout(fireStaticTimer);
      fireStaticTimer = setTimeout(() => {
        burstCells = [];
        burstVictims = [];
        drawFireFrame(performance.now());
      }, 1000);
    } else {
      ensureFireLoop();
    }
  }

  // ===== v0.10.7: canvas HỖN MANG — thực thi khả năng Đế Giang =====
  // Một canvas phủ bàn riêng (trên canvas lửa), một rAF dùng chung, chỉ
  // chạy trong lúc trình diễn. Ngôn ngữ hình ảnh cùng họ Giáng Lâm Hỗn
  // Mang: khói đen, tím sâu, đỏ máu, glitch xé hình, bảy điểm sáng chớp
  // tắt. Mặt ngửa nhuộm vàng ấm, mặt úp đỏ lạnh. Không hình đồng xu.
  interface ChaosFxRun {
    plan: ChaosFxPlan | null;
    phase: 'charge' | 'impact' | 'arrive' | 'swallow' | 'landing';
    start: number;
    dur: number;
    swallowAt?: { c: number; r: number };
    swallowLegend?: { c: number; r: number };
    landing?: {
      at: { c: number; r: number };
      died: boolean;
      cause?: 'swallow' | 'drown' | 'burn';
      face: 'heads' | 'tails';
    };
  }
  let chaosCanvas: HTMLCanvasElement | null = null;
  let chaosCtx: CanvasRenderingContext2D | null = null;
  let chaosRaf = 0;
  let chaosRun: ChaosFxRun | null = null;
  let chaosTentacle: {
    from: { c: number; r: number };
    to: { c: number; r: number };
    source: { c: number; r: number };
    face: 'heads' | 'tails';
    start: number;
    dur: number;
  } | null = null;
  let chaosStaticTimer: ReturnType<typeof setTimeout> | undefined;

  interface ChaosPalette {
    core: string;
    mid: string;
    smoke: string;
    glow: string;
  }
  function chaosPalette(face: 'heads' | 'tails'): ChaosPalette {
    return face === 'heads'
      ? {
          core: '255,222,150',
          mid: '255,150,60',
          smoke: '86,52,110',
          glow: '255,190,90',
        }
      : {
          core: '255,140,140',
          mid: '205,45,65',
          smoke: '52,22,66',
          glow: '255,80,95',
        };
  }

  function ensureChaosCanvas(): CanvasRenderingContext2D | null {
    if (!chaosCanvas) {
      chaosCanvas = document.createElement('canvas');
      chaosCanvas.className = 'chaosfx';
      chaosCanvas.setAttribute('aria-hidden', 'true');
      board.appendChild(chaosCanvas);
      try {
        chaosCtx = chaosCanvas.getContext('2d');
      } catch {
        chaosCtx = null; // môi trường không có canvas 2d (test)
      }
    }
    return chaosCtx;
  }

  function sizeChaosCanvas(): { w: number; h: number } | null {
    if (!chaosCanvas || !chaosCtx) return null;
    const w = board.clientWidth;
    const h = board.clientHeight;
    if (w <= 0 || h <= 0) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (chaosCanvas.width !== pw || chaosCanvas.height !== ph) {
      chaosCanvas.width = pw;
      chaosCanvas.height = ph;
    }
    chaosCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function cellCenter(
    c: number,
    r: number,
  ): { x: number; y: number; baseY: number; w: number; h: number } | null {
    const g = cellGeom(c, r);
    if (!g) return null;
    return {
      x: g.x + g.w / 2,
      y: g.y + g.h * 0.46,
      baseY: g.y + g.h * 0.84,
      w: g.w,
      h: g.h,
    };
  }

  /** Khói đen trào lên từ chân ô: các bóng radial chồng nhau, uốn theo gió loạn. */
  function drawChaosSmoke(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    cellW: number,
    intensity: number,
    t: number,
    seed: number,
    pal: ChaosPalette,
    rise = 1.15,
  ): void {
    if (intensity <= 0.01) return;
    for (let i = 0; i < 9; i++) {
      const speed = 0.00035 + fxRand(seed, i + 10) * 0.0004;
      const age = (t * speed + fxRand(seed, i + 30)) % 1;
      const sway =
        Math.sin(t * 0.006 + seed + i * 2.4) * cellW * 0.16 * age +
        (fxRand(seed, i + 50) - 0.5) * cellW * 0.55;
      const px = cx + sway;
      const py = baseY - age * cellW * rise;
      const rad = cellW * (0.2 + age * 0.34) * (0.7 + fxRand(seed, i + 70) * 0.6);
      const alpha = Math.sin(Math.PI * age) * 0.5 * intensity;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
      grad.addColorStop(0, `rgba(12,6,22,${alpha})`);
      grad.addColorStop(0.55, `rgba(${pal.smoke},${alpha * 0.75})`);
      grad.addColorStop(1, `rgba(${pal.smoke},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lõi sáng hỗn mang ở chân khói.
    ctx.globalCompositeOperation = 'lighter';
    const core = ctx.createRadialGradient(cx, baseY, 0, cx, baseY, cellW * 0.5);
    core.addColorStop(0, `rgba(${pal.mid},${0.4 * intensity})`);
    core.addColorStop(1, `rgba(${pal.mid},0)`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, cellW * 0.5, cellW * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Bảy điểm sáng (bảy khiếu) quanh thân Đế Giang. */
  function drawSevenLights(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    cellW: number,
    t: number,
    pal: ChaosPalette,
    mode: 'flicker' | 'bright' | 'extinguish',
    age: number,
  ): void {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const f = i / 6;
      const ang = Math.PI * (0.12 + f * 0.76);
      const px = cx + Math.cos(ang) * cellW * 0.52;
      const py = cy - Math.sin(ang) * cellW * 0.62 + cellW * 0.08;
      let alpha: number;
      if (mode === 'bright') {
        alpha = 0.75 + 0.25 * Math.sin(t * 0.02 + i * 1.7);
      } else if (mode === 'extinguish') {
        alpha = age < i * 95 ? 0.85 : Math.max(0, 0.85 - (age - i * 95) / 160);
      } else {
        const flick = Math.sin(t * 0.013 + i * 2.63) * Math.sin(t * 0.0047 + i);
        alpha = flick > 0.25 ? 0.85 : 0.14;
      }
      if (alpha <= 0.02) continue;
      const rad = cellW * (mode === 'bright' ? 0.085 : 0.065);
      const grad = ctx.createRadialGradient(px, py, 0, px, py, rad * 2.6);
      grad.addColorStop(0, `rgba(${pal.core},${alpha})`);
      grad.addColorStop(0.4, `rgba(${pal.glow},${alpha * 0.55})`);
      grad.addColorStop(1, `rgba(${pal.glow},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,250,235,${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Glitch xé hình: lát ngang lệch đỏ/tím quanh Đế Giang, chớp theo nhịp loạn. */
  function drawChaosGlitch(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    cellW: number,
    t: number,
    seed: number,
  ): void {
    const slot = Math.floor(t / 110);
    if (fxRand(seed, slot % 997) < 0.45) return;
    for (let i = 0; i < 4; i++) {
      const y = cy - cellW * 0.75 + fxRand(seed + slot, i) * cellW * 1.3;
      const w = cellW * (0.7 + fxRand(seed + slot, i + 20) * 0.9);
      const off = (fxRand(seed + slot, i + 40) - 0.5) * cellW * 0.34;
      const h = 2 + fxRand(seed + slot, i + 60) * 5;
      ctx.fillStyle = `rgba(255,60,90,${0.32})`;
      ctx.fillRect(cx - w / 2 + off, y, w, h);
      ctx.fillStyle = `rgba(150,90,255,${0.3})`;
      ctx.fillRect(cx - w / 2 - off, y + h + 1, w * 0.82, h * 0.7);
    }
  }

  function drawChaosRing(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    cellW: number,
    p: number,
    rgb: string,
    maxScale = 1.7,
  ): void {
    if (p < 0 || p > 1) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${rgb},${(1 - p) * 0.9})`;
    ctx.lineWidth = 2.5 + (1 - p) * 2;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      baseY,
      cellW * (0.3 + p * maxScale * 0.5),
      cellW * (0.12 + p * maxScale * 0.2),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Cột sáng hỗn mang đổ từ trên xuống một ô + hạt rơi. */
  function drawChaosBeam(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    cellW: number,
    intensity: number,
    t: number,
    seed: number,
    pal: ChaosPalette,
  ): void {
    if (intensity <= 0.01) return;
    const topY = baseY - cellW * 3.4;
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(0, topY, 0, baseY);
    grad.addColorStop(0, `rgba(${pal.glow},0)`);
    grad.addColorStop(0.55, `rgba(${pal.mid},${0.34 * intensity})`);
    grad.addColorStop(1, `rgba(${pal.core},${0.62 * intensity})`);
    ctx.fillStyle = grad;
    const halfW = cellW * 0.34;
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.55, topY);
    ctx.lineTo(cx + halfW * 0.55, topY);
    ctx.lineTo(cx + halfW, baseY);
    ctx.lineTo(cx - halfW, baseY);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      const speed = 0.0011 + fxRand(seed, i + 5) * 0.0012;
      const age = (t * speed + fxRand(seed, i + 25)) % 1;
      const px = cx + (fxRand(seed, i + 45) - 0.5) * cellW * 0.55;
      const py = topY + age * (baseY - topY);
      ctx.fillStyle = `rgba(${pal.core},${(1 - age * 0.4) * 0.9 * intensity})`;
      ctx.beginPath();
      ctx.arc(px, py, 1.4 + fxRand(seed, i + 65) * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawChaosFloatText(
    ctx: CanvasRenderingContext2D,
    cx: number,
    y: number,
    cellW: number,
    text: string,
    p: number,
    rgb: string,
  ): void {
    if (p < 0 || p > 1) return;
    const alpha = p < 0.15 ? p / 0.15 : p > 0.75 ? (1 - p) / 0.25 : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.font = `900 ${Math.round(cellW * 0.52)}px Montserrat, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = `rgba(${rgb},0.95)`;
    ctx.shadowBlur = 14;
    ctx.fillStyle = `rgba(255,246,224,${alpha})`;
    ctx.fillText(text, cx, y - p * cellW * 0.85);
    ctx.restore();
  }

  /** Vòi khói từ Đế Giang quấn tới điểm đích (quân bị ném / nạn nhân nuốt). */
  function drawChaosTentacle(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    lift: number,
    cellW: number,
    t: number,
    pal: ChaosPalette,
    alpha = 1,
  ): void {
    const mx = (sx + tx) / 2;
    const my = Math.min(sy, ty) - lift;
    for (const [width, style] of [
      [cellW * 0.38, `rgba(16,8,28,${0.62 * alpha})`],
      [cellW * 0.22, `rgba(${pal.smoke},${0.88 * alpha})`],
      [cellW * 0.1, `rgba(${pal.mid},${0.95 * alpha})`],
    ] as [number, string][]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        mx + Math.sin(t * 0.01) * cellW * 0.12,
        my,
        tx,
        ty,
      );
      ctx.stroke();
    }
    // Khói cuộn quanh đầu vòi.
    drawChaosSmoke(ctx, tx, ty + cellW * 0.3, cellW * 0.8, 0.85 * alpha, t, 77, pal, 0.7);
  }

  function drawChaosFrame(now: number, staticAge: number | null = null): void {
    const ctx = ensureChaosCanvas();
    if (!ctx) return;
    const size = sizeChaosCanvas();
    if (!size) return;
    ctx.clearRect(0, 0, size.w, size.h);
    const run = chaosRun;
    const age = run ? (staticAge ?? now - run.start) : 0;
    const plan = run?.plan ?? null;
    const face = plan?.face ?? run?.landing?.face ?? 'tails';
    const pal = chaosPalette(face);
    const legend = plan?.legendAt ? cellCenter(plan.legendAt.c, plan.legendAt.r) : null;

    // Vòi khói ném quân chạy song song ghost (720ms).
    if (chaosTentacle) {
      const tt = chaosTentacle;
      const p = Math.min(1, Math.max(0, (now - tt.start) / tt.dur));
      const src = cellCenter(tt.source.c, tt.source.r);
      const from = cellCenter(tt.from.c, tt.from.r);
      const to = cellCenter(tt.to.c, tt.to.r);
      if (src && from && to) {
        // Điểm quân đang bay: nội suy cung giống ghost (đỉnh giữa chặng).
        const gx = from.x + (to.x - from.x) * p;
        const gy =
          from.y + (to.y - from.y) * p - Math.sin(Math.PI * p) * from.w * 1.5;
        drawChaosTentacle(
          ctx,
          src.x,
          src.y,
          gx,
          gy,
          from.w * 0.9,
          from.w,
          now,
          chaosPalette(tt.face),
          p > 0.9 ? (1 - p) / 0.1 : 1,
        );
        if (legend) drawSevenLights(ctx, src.x, src.y, src.w, now, pal, 'flicker', age);
      }
    }

    if (!run || age < 0 || age > run.dur) return;
    const p = age / run.dur;
    const env = Math.sin(Math.PI * Math.min(1, p * 1.08));

    if (run.phase === 'swallow' && run.swallowAt) {
      const victim = cellCenter(run.swallowAt.c, run.swallowAt.r);
      const src = run.swallowLegend
        ? cellCenter(run.swallowLegend.c, run.swallowLegend.r)
        : null;
      if (victim) {
        if (src) {
          drawChaosTentacle(
            ctx,
            src.x,
            src.y,
            victim.x,
            victim.y,
            victim.w * 0.55,
            victim.w,
            now,
            pal,
            env,
          );
          drawSevenLights(ctx, src.x, src.y, src.w, now, pal, 'flicker', age);
        }
        drawChaosSmoke(ctx, victim.x, victim.baseY, victim.w, env, now, 31, pal, 1.3);
        drawChaosRing(ctx, victim.x, victim.baseY, victim.w, p, pal.mid);
      }
      return;
    }

    if (run.phase === 'landing' && run.landing) {
      const at = cellCenter(run.landing.at.c, run.landing.at.r);
      if (!at) return;
      drawChaosRing(ctx, at.x, at.baseY, at.w, p, pal.mid, 2);
      if (run.landing.died && run.landing.cause === 'burn') {
        drawFlameCluster(ctx, at.x, at.baseY, at.w, env, now, 53, 7, 1.05);
      } else if (run.landing.died && run.landing.cause === 'drown') {
        // Vòng nước sẫm lan ra + bọt khí chìm.
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const rp = (p + i / 3) % 1;
          ctx.strokeStyle = `rgba(110,190,255,${(1 - rp) * 0.75})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(at.x, at.baseY, at.w * (0.18 + rp * 0.5), at.w * (0.07 + rp * 0.2), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
        drawChaosSmoke(ctx, at.x, at.baseY, at.w, env * 0.6, now, 59, pal, 0.6);
      } else if (run.landing.died) {
        drawChaosSmoke(ctx, at.x, at.baseY, at.w, env, now, 61, pal, 1.25);
      } else {
        drawChaosSmoke(ctx, at.x, at.baseY, at.w, env * 0.55, now, 67, pal, 0.7);
      }
      return;
    }

    if (!plan) return;

    if (run.phase === 'charge') {
      if (legend) {
        drawChaosSmoke(ctx, legend.x, legend.baseY, legend.w, 0.35 + p * 0.75, now, 13, pal, 1.35);
        drawSevenLights(ctx, legend.x, legend.y, legend.w, now, pal, 'flicker', age);
        drawChaosGlitch(ctx, legend.x, legend.y, legend.w, now, 17);
        drawChaosRing(ctx, legend.x, legend.baseY, legend.w, 1 - p, pal.glow, 1.5);
      }
      return;
    }

    if (run.phase === 'arrive') {
      // Quân hồi sinh trồi lên từ vũng khói đen.
      for (const [i, pos] of plan.revived.entries()) {
        const cell = cellCenter(pos.c, pos.r);
        if (!cell) continue;
        const local = Math.max(0, Math.min(1, (age - i * 130) / (run.dur - i * 130)));
        const lenv = Math.sin(Math.PI * Math.min(1, local * 1.05));
        ctx.fillStyle = `rgba(10,5,20,${0.55 * lenv})`;
        ctx.beginPath();
        ctx.ellipse(cell.x, cell.baseY, cell.w * 0.46, cell.w * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();
        drawChaosSmoke(ctx, cell.x, cell.baseY, cell.w, lenv, now, 41 + i * 7, pal, 1.25);
        drawChaosRing(ctx, cell.x, cell.baseY, cell.w, local, pal.glow, 1.4);
      }
      if (legend) drawSevenLights(ctx, legend.x, legend.y, legend.w, now, pal, 'flicker', age);
      return;
    }

    // phase 'impact' — bùng theo từng hiệu ứng.
    if (legend) {
      drawChaosGlitch(ctx, legend.x, legend.y, legend.w, now, 19);
      if (plan.effect !== 'sinh-tu' || plan.fizzled) {
        drawSevenLights(ctx, legend.x, legend.y, legend.w, now, pal, 'flicker', age);
      }
    }
    switch (plan.effect) {
      case 'kho-troi': {
        if (legend) {
          const beamEnv = plan.amount > 0 ? env : env * 0.35;
          drawChaosBeam(ctx, legend.x, legend.baseY, legend.w, beamEnv, now, 23, pal);
          drawChaosRing(ctx, legend.x, legend.baseY, legend.w, p, pal.glow, 2.1);
          drawChaosFloatText(
            ctx,
            legend.x,
            legend.y - legend.w * 0.9,
            legend.w,
            plan.amount > 0 ? `+${plan.amount}🔮` : '🔮 ĐẦY TRẦN',
            p,
            pal.glow,
          );
        }
        break;
      }
      case 'nang-luong-dai-loan': {
        if (legend) {
          // Sóng điện loạn quét toàn bàn từ Đế Giang.
          const maxR = Math.hypot(size.w, size.h);
          const waveR = p * maxR;
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(${pal.mid},${(1 - p) * 0.85})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(legend.x, legend.baseY, waveR, waveR * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(${pal.core},${(1 - p) * 0.5})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(legend.x, legend.baseY, waveR * 0.92, waveR * 0.39, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          drawChaosSmoke(ctx, legend.x, legend.baseY, legend.w, env * 0.8, now, 29, pal, 1.2);
        }
        for (const pos of plan.sweepPieces) {
          const cell = cellCenter(pos.c, pos.r);
          if (!cell || !legend) continue;
          const dist = Math.hypot(cell.x - legend.x, (cell.baseY - legend.baseY) / 0.42);
          const hitAt = (dist / Math.hypot(size.w, size.h)) * run.dur;
          const local = (age - hitAt) / 420;
          if (local < 0 || local > 1) continue;
          const lenv = Math.sin(Math.PI * local);
          if (plan.face === 'heads') {
            ctx.globalCompositeOperation = 'lighter';
            const grad = ctx.createRadialGradient(cell.x, cell.y, 0, cell.x, cell.y, cell.w * 0.62);
            grad.addColorStop(0, `rgba(${pal.core},${0.55 * lenv})`);
            grad.addColorStop(1, `rgba(${pal.mid},0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cell.x, cell.y, cell.w * 0.62, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
          } else {
            drawChaosSmoke(ctx, cell.x, cell.baseY, cell.w * 0.85, lenv * 0.9, now, pos.c * 13 + pos.r * 7, pal, 0.95);
          }
        }
        break;
      }
      case 'nuot-ke-manh': {
        for (const [i, pos] of plan.destroyed.entries()) {
          const cell = cellCenter(pos.c, pos.r);
          if (!cell) continue;
          const local = Math.max(0, Math.min(1, (age - i * 95) / (run.dur - i * 95)));
          const lenv = Math.sin(Math.PI * Math.min(1, local * 1.06));
          drawChaosSmoke(ctx, cell.x, cell.baseY, cell.w, lenv, now, 37 + i * 11, pal, 1.45);
          drawChaosRing(ctx, cell.x, cell.baseY, cell.w, local, pal.mid, 1.5);
        }
        for (const pos of plan.protectedPieces) {
          const cell = cellCenter(pos.c, pos.r);
          if (!cell) continue;
          ctx.globalCompositeOperation = 'lighter';
          const grad = ctx.createRadialGradient(cell.x, cell.y, 0, cell.x, cell.y, cell.w * 0.66);
          grad.addColorStop(0, `rgba(255,226,150,${0.6 * env})`);
          grad.addColorStop(1, 'rgba(255,200,60,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cell.x, cell.y, cell.w * 0.66, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
          drawChaosRing(ctx, cell.x, cell.baseY, cell.w, p, '255,215,106', 1.35);
        }
        if (plan.destroyed.length === 0 && plan.protectedPieces.length === 0 && legend) {
          drawChaosSmoke(ctx, legend.x, legend.baseY, legend.w, env * 0.7, now, 43, pal, 0.9);
        }
        break;
      }
      case 'sinh-tu': {
        if (!legend) break;
        if (plan.vanished) {
          drawSevenLights(ctx, legend.x, legend.y, legend.w, now, pal, 'extinguish', age);
          drawChaosSmoke(ctx, legend.x, legend.baseY, legend.w * 1.25, env, now, 47, pal, 1.6);
          drawChaosRing(ctx, legend.x, legend.baseY, legend.w, p, pal.mid, 2.2);
        } else if (plan.fizzled) {
          drawSevenLights(ctx, legend.x, legend.y, legend.w, now, pal, 'flicker', age);
          drawChaosRing(ctx, legend.x, legend.baseY, legend.w, p, '255,215,106', 1.6);
        } else {
          drawSevenLights(ctx, legend.x, legend.y, legend.w, now, pal, 'bright', age);
          drawChaosBeam(ctx, legend.x, legend.baseY, legend.w, env * 0.8, now, 51, pal);
          drawChaosRing(ctx, legend.x, legend.baseY, legend.w, p, pal.glow, 2);
          drawChaosFloatText(
            ctx,
            legend.x,
            legend.y - legend.w * 0.95,
            legend.w,
            `+${plan.amount || 3} LƯỢT`,
            p,
            pal.glow,
          );
        }
        break;
      }
      case 'hoi-sinh-dai-loan': {
        for (const [i, pos] of plan.revived.entries()) {
          const cell = cellCenter(pos.c, pos.r);
          if (!cell) continue;
          const local = Math.max(0, Math.min(1, (age - i * 130) / (run.dur - i * 130)));
          const lenv = Math.sin(Math.PI * Math.min(1, local * 1.05));
          ctx.fillStyle = `rgba(10,5,20,${0.6 * lenv})`;
          ctx.beginPath();
          ctx.ellipse(cell.x, cell.baseY, cell.w * (0.2 + local * 0.28), cell.w * 0.16, 0, 0, Math.PI * 2);
          ctx.fill();
          drawChaosSmoke(ctx, cell.x, cell.baseY, cell.w, lenv * 0.85, now, 41 + i * 7, pal, 1.1);
        }
        if (plan.revived.length === 0 && legend) {
          drawChaosSmoke(ctx, legend.x, legend.baseY, legend.w, env * 0.7, now, 43, pal, 0.9);
        }
        break;
      }
      default:
        if (legend) {
          drawChaosSmoke(ctx, legend.x, legend.baseY, legend.w, env, now, 43, pal, 1.2);
          drawChaosRing(ctx, legend.x, legend.baseY, legend.w, p, pal.mid, 1.8);
        }
    }
    // Nuốt chửng phát sinh kèm hành động: khói trào tại ô nạn nhân.
    for (const s of plan.swallows) {
      const cell = cellCenter(s.at.c, s.at.r);
      if (cell) drawChaosSmoke(ctx, cell.x, cell.baseY, cell.w, env, now, 71, pal, 1.3);
    }
  }

  function chaosLoop(now: number): void {
    chaosRaf = 0;
    const runActive = chaosRun !== null && now - chaosRun.start <= chaosRun.dur;
    const tentActive =
      chaosTentacle !== null && now - chaosTentacle.start <= chaosTentacle.dur;
    if (!runActive) chaosRun = null;
    if (!tentActive) chaosTentacle = null;
    drawChaosFrame(now);
    if (chaosRun || chaosTentacle) ensureChaosLoop();
  }

  function ensureChaosLoop(): void {
    if (chaosRaf || prefersReduced()) return;
    if (typeof requestAnimationFrame !== 'function') {
      drawChaosFrame(performance.now());
      return;
    }
    chaosRaf = requestAnimationFrame(chaosLoop);
  }

  function startChaosRun(run: ChaosFxRun): void {
    if (!ensureChaosCanvas()) return;
    chaosRun = run;
    if (prefersReduced()) {
      // Khung tĩnh giữa hiệu ứng, không chuyển động; tự dọn sau ~1s.
      drawChaosFrame(run.start, Math.round(run.dur * 0.55));
      if (chaosStaticTimer) clearTimeout(chaosStaticTimer);
      chaosStaticTimer = setTimeout(() => {
        chaosRun = null;
        drawChaosFrame(performance.now());
      }, 1000);
    } else {
      ensureChaosLoop();
    }
  }

  function playChaosExecutionImpl(
    plan: ChaosFxPlan,
    phase: 'charge' | 'impact' | 'arrive',
  ): void {
    // Token phe chủ sáng lên/tối sầm theo sóng năng lượng; Đế Giang phình
    // sáng khi Sinh tử mặt ngửa. Class dọn ở clearChaosExecution.
    if (phase === 'impact' && plan.effect === 'nang-luong-dai-loan') {
      for (const pos of plan.sweepPieces) {
        const tok = cells[pos.r]?.[pos.c]?.querySelector(
          ':scope > .tok',
        ) as HTMLElement | null;
        tok?.classList.add(
          plan.face === 'heads' ? 'chaos-charged' : 'chaos-drained',
        );
      }
    }
    if (
      phase === 'impact' &&
      plan.effect === 'sinh-tu' &&
      !plan.vanished &&
      !plan.fizzled &&
      plan.legendAt
    ) {
      const tok = cells[plan.legendAt.r]?.[plan.legendAt.c]?.querySelector(
        ':scope > .tok',
      ) as HTMLElement | null;
      tok?.classList.add('chaos-swell');
    }
    startChaosRun({
      plan,
      phase,
      start: performance.now(),
      dur: phase === 'charge' ? 620 : phase === 'arrive' ? 900 : 980,
    });
  }

  function playChaosSwallowImpl(
    at: { c: number; r: number },
    legendAt?: { c: number; r: number },
  ): void {
    startChaosRun({
      plan: null,
      phase: 'swallow',
      start: performance.now(),
      dur: 950,
      swallowAt: at,
      swallowLegend: legendAt,
    });
  }

  function playChaosLanding(
    at: { c: number; r: number },
    died: boolean,
    cause: 'swallow' | 'drown' | 'burn' | undefined,
    face: 'heads' | 'tails',
  ): void {
    startChaosRun({
      plan: null,
      phase: 'landing',
      start: performance.now(),
      dur: 900,
      landing: { at, died, cause, face },
    });
  }

  function stopChaosFx(): void {
    chaosRun = null;
    chaosTentacle = null;
    if (chaosStaticTimer) clearTimeout(chaosStaticTimer);
    if (chaosCanvas && chaosCtx) {
      const size = sizeChaosCanvas();
      if (size) chaosCtx.clearRect(0, 0, size.w, size.h);
    }
  }

  function resetFieldEffectTrackingImpl(): void {
    prevForestKeys = null;
    forestGrowAt.clear();
    burstCells = [];
    burstVictims = [];
    if (fireStaticTimer) clearTimeout(fireStaticTimer);
    stopChaosFx();
    if (fireCanvas && fireCtx) {
      const size = sizeFireCanvas();
      if (size) fireCtx.clearRect(0, 0, size.w, size.h);
    }
  }

  // Đồng bộ hiệu ứng mặt đất (GĐ3): ô cháy + ô nước dâng từ state engine;
  // v0.3: ô cháy có biểu tượng lửa + lớp 'weak' khi sắp tắt, thêm quầng sáng Rùa.
  function syncFieldEffectsImpl(effects: {
    burning: readonly { c: number; r: number; turnsLeft: number }[];
    flooded: readonly { c: number; r: number }[];
    aura?: readonly { c: number; r: number; side: Side }[];
    createdForest?: readonly { c: number; r: number; side: Side }[];
    burrows?: readonly {
      side: Side;
      a: { c: number; r: number };
      b: { c: number; r: number };
    }[];
    /** v0.10.9: ô miệng vào đang có quân ĐỨNG CHỜ chui hang (nhãn CHỜ). */
    burrowWaiting?: readonly { c: number; r: number; side: Side }[];
    turtles?: readonly { c: number; r: number; side: Side }[];
    chaosGuards?: readonly {
      c: number;
      r: number;
      side: Side;
      alert: boolean;
    }[];
    /** v0.11.1: vùng băng Ma Mút — thành bão cột băng quanh biên vùng. */
    freezeZones?: readonly { c: number; r: number; side: Side; radius: number }[];
    /** v0.12.0: vùng nhiễm Pesta quanh vật chủ + đếm ngược. */
    plagueZones?: readonly { c: number; r: number; side: Side; radius: number; turnsLeft: number }[];
    /** v0.12.0: đường chỉ đỏ nối hai quân bị buộc (chỉ khi cả hai đầu nhìn thấy được). */
    fateLinks?: readonly { side: Side; a: { c: number; r: number }; b: { c: number; r: number } }[];
    dens?: readonly { c: number; r: number; side: Side; moved: boolean }[];
    oldDens?: readonly { c: number; r: number }[];
  }): void {
    board
      .querySelectorAll('.fireov,.floodov,.auraov,.forestov,.burrowov,.turtledome,.chaosguard,.freezeov,.freezewall,.plagueov,.fateline,.denov,.olddenov')
      .forEach((el) => el.remove());
    // v0.10.6: phát hiện ô RỪNG TẠO mới xuất hiện so với lần sync trước
    // (lần sync đầu / sau reset thì prevForestKeys null → không mọc).
    // Ô mới mọc từng ô từ tâm cụm mới, delay theo khoảng cách Chebyshev.
    const forestNow = performance.now();
    const forestList = effects.createdForest ?? [];
    const forestKeyOf = (f: { c: number; r: number; side: Side }): string =>
      `${f.side}:${f.c},${f.r}`;
    const curForestKeys = new Set(forestList.map(forestKeyOf));
    if (prevForestKeys !== null && !prefersReduced()) {
      const fresh = forestList.filter((f) => !prevForestKeys!.has(forestKeyOf(f)));
      if (fresh.length > 0) {
        const centerC = Math.round(
          fresh.reduce((s, f) => s + f.c, 0) / fresh.length,
        );
        const centerR = Math.round(
          fresh.reduce((s, f) => s + f.r, 0) / fresh.length,
        );
        for (const f of fresh) {
          const dist = Math.max(Math.abs(f.c - centerC), Math.abs(f.r - centerR));
          forestGrowAt.set(forestKeyOf(f), {
            t0: forestNow,
            delay: dist * 115,
          });
        }
      }
    }
    for (const key of [...forestGrowAt.keys()]) {
      if (!curForestKeys.has(key)) forestGrowAt.delete(key);
    }
    prevForestKeys = curForestKeys;
    // v0.9.0: lớp MIỆNG HANG của Địa Long — miệng A vòng đặc nhãn "HANG·A",
    // miệng B vòng đứt nhãn "HANG·B", viền nhuộm theo phe chủ hang để hai
    // miệng cùng cặp nhận ra nhau (cả hai phe đều chui được).
    for (const pair of effects.burrows ?? []) {
      const mouths = [
        { pos: pair.a, label: 'HANG·A', cls: 'mouth-a' },
        { pos: pair.b, label: 'HANG·B', cls: 'mouth-b' },
      ];
      for (const m of mouths) {
        const cell = cells[m.pos.r]?.[m.pos.c];
        if (!cell) continue;
        const ov = document.createElement('div');
        ov.className = `burrowov ${pair.side} ${m.cls}`;
        ov.title =
          'Miệng hang của Địa Long — quân thường/quân biến hình đi vào đây sẽ ĐỨNG CHỜ một lượt (bị ăn được khi chờ), lượt sau của chủ quân mới chọn chui sang miệng kia hoặc đi thường; cả hai phe đều chui được hai chiều, miệng đích bị quân cấp cao hơn/thần thoại/bảo vệ tuyệt đối/quân nhà chặn hoặc bị nước dâng phủ thì không chui qua được';
        const hole = document.createElement('i');
        ov.appendChild(hole);
        const lbl = document.createElement('span');
        lbl.className = 'burrowlbl';
        lbl.textContent = m.label;
        ov.appendChild(lbl);
        cell.appendChild(ov);
      }
    }
    // v0.10.9: nhãn CHỜ trên miệng vào đang có quân đứng chờ chui hang.
    for (const w of effects.burrowWaiting ?? []) {
      const cell = cells[w.r]?.[w.c];
      if (!cell) continue;
      const ov = document.createElement('div');
      ov.className = `burrowov waiting ${w.side}`;
      ov.title =
        'Quân đang chờ tại miệng hang — lượt sau của chủ quân, nó chọn chui sang miệng kia (ăn luôn quân chặn cấp bằng/thấp hơn) hoặc đi bình thường; khi chờ nó bị ăn được như thường';
      const lbl = document.createElement('span');
      lbl.className = 'burrowlbl waitinglbl';
      lbl.textContent = 'CHỜ CHUI';
      ov.appendChild(lbl);
      cell.appendChild(ov);
    }
    burningKeys = new Set(effects.burning.map((b) => posKey(b.c, b.r)));
    // v0.8.0: lớp RỪNG TẠO của Ngưu Lộc — tranh rừng nhuộm theo phe chủ
    // rừng + nhãn RỪNG; khác rừng tự nhiên (địa hình tĩnh, không nhuộm phe).
    // v0.10.6: ô mới mọc lên (class 'grow', delay --gd đã bù phần thời
    // gian trôi qua nếu overlay bị dựng lại giữa lúc mọc).
    for (const f of forestList) {
      const cell = cells[f.r]?.[f.c];
      if (!cell) continue;
      const ov = document.createElement('div');
      ov.className = `forestov ${f.side}${forestList.length > 40 ? ' whole' : ''}`;
      const grow = forestGrowAt.get(forestKeyOf(f));
      if (grow) {
        const elapsed = forestNow - grow.t0;
        if (elapsed < grow.delay + 700) {
          ov.classList.add('grow');
          ov.style.setProperty('--gd', `${Math.round(grow.delay - elapsed)}ms`);
        } else {
          forestGrowAt.delete(forestKeyOf(f));
        }
      }
      ov.title =
        'Rừng Ngưu Lộc phủ toàn bàn — toàn quân thường đồng minh của chủ rừng +1 cấp, không biến hình được khi rừng còn; lửa Rồng đốt ô rừng thành lỗ hổng';
      const i = document.createElement('i');
      i.style.backgroundImage = 'url(assets/terrain/rung_n.png)';
      ov.appendChild(i);
      if (forestList.length <= 40) {
        const lbl = document.createElement('span');
        lbl.className = 'forestlbl';
        lbl.textContent = 'RỪNG';
        ov.appendChild(lbl);
      }
      cell.appendChild(ov);
    }
    // v0.13.0: hang đã dời (Thổ Địa) — vẽ hang mới + che hang gốc thành đất thường.
    for (const od of effects.oldDens ?? []) {
      const cell = cells[od.r]?.[od.c];
      if (!cell) continue;
      const ov = document.createElement('div');
      ov.className = 'olddenov';
      ov.title = 'Hang cũ — Thổ Địa đã dời hang, ô này thành đất thường';
      cell.appendChild(ov);
    }
    for (const dn of effects.dens ?? []) {
      if (!dn.moved) continue;
      const cell = cells[dn.r]?.[dn.c];
      if (!cell) continue;
      const ov = document.createElement('div');
      ov.className = `denov ${dn.side}`;
      ov.title = 'Hang mới do Thổ Địa dời tới — quân thường địch vào đây là thắng';
      ov.innerHTML = `<img class="ter" alt="" src="assets/terrain/hang_${dn.side}.png" style="--tw:1.1;--ab:0.46"><span class="denlbl">HANG</span>`;
      cell.appendChild(ov);
    }
    for (const a of effects.aura ?? []) {
      const cell = cells[a.r]?.[a.c];
      if (!cell) continue;
      const ov = document.createElement('div');
      ov.className = `auraov ${a.side}`;
      ov.title = 'Hào quang Huyền Vũ — quân đồng minh trong vùng được bảo vệ tuyệt đối';
      cell.appendChild(ov);
    }
    // v0.10.6: VÒM MAI ĐÁ của Rùa — phủ 3×3 quanh ô tâm (định vị theo ô
    // Rùa, kích thước 300% ô), quầng đất đá + vòng thành đá đứt đoạn +
    // viền arc, pulse chậm với pha xác định theo tọa độ. Lớp auraov nhẹ
    // bên dưới vẫn giữ để đọc rõ từng ô được bảo vệ.
    for (const t of effects.turtles ?? []) {
      const cell = cells[t.r]?.[t.c];
      if (!cell) continue;
      const dome = document.createElement('div');
      dome.className = `turtledome ${t.side}`;
      dome.style.setProperty('--ph', String(fxPhase(t.c, t.r)));
      dome.title =
        'Vòm mai đá của Huyền Vũ — quân đồng minh trong vùng 5×5 được bảo vệ tuyệt đối';
      for (const cls of ['dome-fill', 'dome-wall', 'dome-rim']) {
        const layer = document.createElement('i');
        layer.className = cls;
        layer.setAttribute('aria-hidden', 'true');
        dome.appendChild(layer);
      }
      cell.appendChild(dome);
    }
    // v0.10.7: VÒNG CẢNH BÁO quanh Đế Giang — phủ 3×3 (vùng nuốt chửng
    // kề bên), mờ tím khi yên, đỏ nhịp nhanh khi quân địch vào bán kính 2.
    for (const g of effects.chaosGuards ?? []) {
      const cell = cells[g.r]?.[g.c];
      if (!cell) continue;
      const ov = document.createElement('div');
      ov.className = `chaosguard ${g.side}${g.alert ? ' alert' : ''}`;
      ov.style.setProperty('--ph', String(fxPhase(g.c, g.r)));
      ov.title =
        'Vùng nuốt chửng của Đế Giang — quân đứng kề nó bị nuốt chửng ngay (trừ quân bảo vệ tuyệt đối)';
      for (const cls of ['guard-fill', 'guard-ring']) {
        const layer = document.createElement('i');
        layer.className = cls;
        layer.setAttribute('aria-hidden', 'true');
        ov.appendChild(layer);
      }
      cell.appendChild(ov);
    }
    // v0.11.1: VÙNG BĂNG Ma Mút — phủ sương băng trong vùng + THÀNH BÃO
    // CỘT BĂNG (mẫu C demo đã duyệt) dựng quanh biên vùng: mỗi ô biên
    // một cột băng nhọn phát sáng, cao thấp xen kẽ theo pha tọa độ.
    for (const z of effects.freezeZones ?? []) {
      for (let dc = -z.radius; dc <= z.radius; dc++) {
        for (let dr = -z.radius; dr <= z.radius; dr++) {
          const c = z.c + dc;
          const r = z.r + dr;
          const cell = cells[r]?.[c];
          if (!cell) continue;
          const ov = document.createElement('div');
          ov.className = `freezeov ${z.side}`;
          ov.title =
            'Vùng băng của Ma Mút Băng — quân trong vùng (cả hai phe, trừ thần thoại bay và Đế Giang) không đi được, quân thường -1 cấp';
          cell.appendChild(ov);
          if (Math.max(Math.abs(dc), Math.abs(dr)) === z.radius) {
            const wall = document.createElement('div');
            wall.className = `freezewall ${z.side}`;
            wall.style.setProperty('--ph', String(fxPhase(c, r)));
            for (const cls of ['ice-col', 'ice-col b', 'ice-mist']) {
              const layer = document.createElement('i');
              layer.className = cls;
              layer.setAttribute('aria-hidden', 'true');
              wall.appendChild(layer);
            }
            cell.appendChild(wall);
          }
        }
      }
    }
    // v0.12.0: VÙNG NHIỄM Pesta — phủ xanh bệnh trong vùng, nhãn đếm
    // ngược trên ô vật chủ; ĐƯỜNG CHỈ ĐỎ nối hai quân bị buộc.
    for (const z of effects.plagueZones ?? []) {
      for (let dc = -z.radius; dc <= z.radius; dc++) {
        for (let dr = -z.radius; dr <= z.radius; dr++) {
          const c = z.c + dc;
          const r = z.r + dr;
          const cell = cells[r]?.[c];
          if (!cell) continue;
          const ov = document.createElement('div');
          ov.className = `plagueov ${z.side}${dc === 0 && dr === 0 ? ' host' : ''}`;
          ov.title =
            'Vùng nhiễm Pesta — quân thường trong vùng chết ngay cả hai phe, trừ vật chủ tới khi đếm về 0 và bảo vệ tuyệt đối có từ trước khi nhiễm; thần thoại miễn độc';
          if (dc === 0 && dr === 0) {
            const lbl = document.createElement('span');
            lbl.className = 'plaguelbl';
            lbl.textContent = `☠ BỆNH ${z.turnsLeft}`;
            ov.appendChild(lbl);
          }
          cell.appendChild(ov);
        }
      }
    }
    for (const link of effects.fateLinks ?? []) {
      const cell = cells[link.a.r]?.[link.a.c];
      if (!cell) continue;
      const line = document.createElement('div');
      line.className = `fateline ${link.side}`;
      line.setAttribute('aria-hidden', 'true');
      const flip = viewSide === 'o' ? -1 : 1;
      const dx = flip * (link.b.c - link.a.c);
      const dy = flip * (link.b.r - link.a.r);
      line.style.width = `${Math.hypot(dx, dy) * 100}%`;
      line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      line.title =
        'Chỉ đỏ Nguyệt Lão — một trong hai quân chết thì quân còn lại chết theo';
      cell.appendChild(line);
    }
    // v0.10.6: ô cháy kéo dài — bỏ emoji 🔥, lửa nhỏ âm ỉ vẽ trên canvas
    // dùng chung (syncBurningFx bên dưới); overlay chỉ còn phủ cam + số
    // lượt còn cháy. weak (sắp tắt) lửa nhỏ/mờ hơn trên canvas.
    for (const b of effects.burning) {
      const cell = cells[b.r]?.[b.c];
      if (!cell) continue;
      const ov = document.createElement('div');
      ov.className = 'fireov' + (b.turnsLeft <= 1 ? ' weak' : '');
      ov.title = 'Ô đang cháy — quân bước vào sẽ bị tiêu diệt ngay';
      const n = document.createElement('span');
      n.className = 'fireturns';
      n.textContent = String(b.turnsLeft);
      n.title = 'Số lượt lửa còn cháy';
      ov.appendChild(n);
      cell.appendChild(ov);
    }
    syncBurningFx(
      effects.burning.map((b) => ({
        c: b.c,
        r: b.r,
        weak: b.turnsLeft <= 1,
      })),
    );
    for (const f of effects.flooded) {
      const cell = cells[f.r]?.[f.c];
      if (!cell) continue;
      const ov = document.createElement('div');
      ov.className = 'floodov';
      const i = document.createElement('i');
      i.style.backgroundImage = `url(assets/terrain/song_${rowOwnerOf(profile.board, f.r)}.png)`;
      ov.appendChild(i);
      cell.appendChild(ov);
    }
  }

  function highlightCellsImpl(list: readonly { c: number; r: number }[], gold = false): void {
    for (const { c, r } of list) {
      const cell = cells[r]?.[c];
      if (!cell) continue;
      markTargetCell(cell, c, r);
      if (gold) cell.classList.add('tgt');
    }
  }

  function clearHighlightsImpl(): void {
    board
      .querySelectorAll('.cell.move.tgt')
      .forEach((x) => x.classList.remove('move', 'tgt', 'burnwarn'));
  }

  // v0.6.2: xem trước vùng lửa — gắn 'fireprev' lên đúng các ô sẽ bị quét
  // (tọa độ THẬT; cơ chế ô tĩnh của bàn tự mang class theo khi lật góc nhìn)
  // + 'fpv' lên gốc bàn để CSS làm mờ highlight nước đi bay (dấu cộng gây
  // nhầm thập tự). Gọi lại thì thay preview cũ bằng preview mới.
  function previewFireCellsImpl(list: readonly { c: number; r: number }[]): void {
    clearFirePreviewImpl();
    for (const { c, r } of list) {
      const cell = cells[r]?.[c];
      if (cell) cell.classList.add('fireprev');
    }
    board.classList.add('fpv');
  }

  function clearFirePreviewImpl(): void {
    board
      .querySelectorAll('.cell.fireprev')
      .forEach((x) => x.classList.remove('fireprev'));
    board.classList.remove('fpv');
  }

  // v0.8.0: xem trước khu rừng 3×3 sẽ tạo (tâm rừng ứng viên lúc triệu hồi
  // Ngưu Lộc) — 'forestprev' xanh lá, khác hẳn 'fireprev' đỏ của vùng lửa.
  function previewForestCellsImpl(list: readonly { c: number; r: number }[]): void {
    clearForestPreviewImpl();
    for (const { c, r } of list) {
      const cell = cells[r]?.[c];
      if (cell) cell.classList.add('forestprev');
    }
  }

  function clearForestPreviewImpl(): void {
    board
      .querySelectorAll('.cell.forestprev')
      .forEach((x) => x.classList.remove('forestprev'));
  }

  // Quân xếp theo thế khai cuộc startPosition_CONFIRM trong rules.json
  syncPiecesInternal(
    startPiecesFor(boardMode).map((p) => ({ slug: p.slug, side: p.side, c: p.col, r: p.row })),
  );

  const mid = document.createElement('div');
  mid.className = 'mid';
  mid.style.top = '50%';
  board.appendChild(mid);

  // Drawer thông tin quân: gắn vào body, trượt mở từ cạnh phải khi chọn quân.
  const drawer = createPieceDrawer();
  document.body.appendChild(drawer.element);

  // ===== Chọn quân / đi quân =====
  // Mặc định (GĐ0): chế độ xem tĩnh — bấm quân thì nâng lên + tô sáng ô kề.
  // Khi game.ts gắn hooks (GĐ1): ô đích lấy từ engine; bấm ô đích (hoặc quân địch trên
  // ô đích) thì đi quân thật qua hooks.onMove.
  // v0.10.1: bấm quân KHÔNG tự mở drawer ở BẤT KỲ khổ màn nào (trước đây
  // desktop tự mở, mobile đã bỏ từ v0.2.2 vì bottom sheet che bàn). Xem
  // thông tin: nút ⓘ "Thông tin" ngoài bàn (game.ts, mọi khổ màn) hoặc
  // NHẤN GIỮ quân trên mobile (~450ms, khối riêng bên dưới).
  let gameHooks: BoardGameHooks | null = null;
  let sel: HTMLElement | null = null;
  let selPos: { c: number; r: number } | null = null;
  let selSide: Side | null = null;
  const targetKeys = new Set<string>();
  // GĐ2: chế độ chọn hình biến hình — hình đang chọn + tập ô đích vàng kim
  let tfForm: string | null = null;
  const tfTargetKeys = new Set<string>();

  function clearSel(): void {
    const hadSelection = selPos !== null;
    if (sel) sel.classList.remove('sel');
    sel = null;
    selPos = null;
    selSide = null;
    targetKeys.clear();
    tfForm = null;
    tfTargetKeys.clear();
    board
      .querySelectorAll('.cell.move')
      .forEach((x) => x.classList.remove('move', 'tf', 'burnwarn'));
    if (hadSelection) gameHooks?.onSelectionChange?.(null);
  }

  /** Xóa mọi tô sáng ô đích (thường + biến hình) mà không đổi lựa chọn quân. */
  function clearTargetMarks(): void {
    targetKeys.clear();
    tfTargetKeys.clear();
    board
      .querySelectorAll('.cell.move')
      .forEach((x) => x.classList.remove('move', 'tf', 'burnwarn'));
  }

  /** Hiện ô đi thường cho quân đang chọn (dùng khi hủy chế độ biến hình). */
  function showNormalTargets(): void {
    if (!gameHooks || !selPos) return;
    clearTargetMarks();
    tfForm = null;
    for (const t of gameHooks.targetsFor(selPos.c, selPos.r)) {
      targetKeys.add(posKey(t.c, t.r));
      markTargetCell(cells[t.r]![t.c]!, t.c, t.r);
    }
  }

  function showTransformTargetsImpl(form: string | null): void {
    if (!gameHooks || !selPos) return;
    if (form === null) {
      showNormalTargets();
      return;
    }
    clearTargetMarks();
    tfForm = form;
    for (const t of gameHooks.transformTargetsFor?.(selPos.c, selPos.r, form) ?? []) {
      tfTargetKeys.add(posKey(t.c, t.r));
      const cell = cells[t.r]![t.c]!;
      markTargetCell(cell, t.c, t.r);
      cell.classList.add('tf');
    }
  }

  function pick(tok: HTMLElement): void {
    const el = tok.closest('.cell') as HTMLElement;
    const r = +el.dataset.r!;
    const c = +el.dataset.c!;
    const side = tok.dataset.side as Side;
    const slug = tok.dataset.piece;

    if (gameHooks) {
      // GĐ2: bấm vào quân địch đang nằm trên ô đích BIẾN HÌNH (vàng kim) → biến hình ăn quân
      if (tfForm && selPos && tfTargetKeys.has(posKey(c, r))) {
        const from = selPos;
        const form = tfForm;
        clearSel();
        drawer.close();
        gameHooks.onTransform?.(from, { c, r }, form);
        return;
      }
      // Bấm vào quân địch đang nằm trên ô đích sáng → thực hiện nước đi (ăn quân)
      if (selPos && targetKeys.has(posKey(c, r))) {
        const from = selPos;
        clearSel();
        drawer.close();
        gameHooks.onMove(from, { c, r });
        return;
      }
      if (slug && gameHooks.canSelect(slug, side, c, r)) {
        if (sel === tok) {
          clearSel();
          drawer.close();
          return;
        }
        clearSel();
        sel = tok;
        selPos = { c, r };
        selSide = side;
        tok.classList.add('sel');
        // v0.10.1: click/chạm quân CHỈ để chọn và đi quân ở mọi khổ màn —
        // drawer KHÔNG tự mở nữa (Nguyen báo drawer tự bung mỗi lần click
        // gây bất tiện). Xem thông tin: nút ⓘ ngoài bàn / nhấn giữ mobile.
        gameHooks.onSelectionChange?.({ c, r, slug, side });
        for (const t of gameHooks.targetsFor(c, r)) {
          targetKeys.add(posKey(t.c, t.r));
          markTargetCell(cells[t.r]![t.c]!, t.c, t.r);
        }
        // v0.2: quân chọn được nhưng không có nước đi nào → báo lý do qua toast
        if (targetKeys.size === 0) gameHooks.onPieceBlocked?.(c, r, slug, side);
        return;
      }
      // v0.2: đang có quân chọn mà bấm vào quân ĐỊCH ở ô không ăn được → toast lý do cụ thể
      if (slug && selPos && selSide && side !== selSide) {
        gameHooks.onTargetRejected?.(selPos, c, r);
      } else if (slug) {
        gameHooks.onPickDenied?.(slug, side, c, r);
      }
      // Quân không thuộc lượt đi (kể cả quân địch): v0.10.1 KHÔNG tự mở
      // drawer nữa — hooks ở trên đã ghi nhận quân vừa bấm để nút ⓘ ngoài
      // bàn mở đúng thông tin của nó khi người chơi muốn xem.
      return;
    }

    // ——— Chế độ xem tĩnh GĐ0 ———
    const same = sel === tok;
    clearSel();
    if (same) {
      drawer.close();
      return;
    }
    sel = tok;
    tok.classList.add('sel');
    // v0.10.1: chế độ tĩnh cũng không tự mở drawer khi bấm quân.
    for (const [dr, dc] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const R = r + dr;
      const C = c + dc;
      if (R < 0 || R >= ROWS || C < 0 || C >= COLS || profile.board.map[R]![C] === CH.nui) continue;
      const t = cells[R]![C]!.querySelector('.tok') as HTMLElement | null;
      if (t && t.dataset.side === side) continue;
      cells[R]![C]!.classList.add('move');
    }
  }
  // v0.2: HIT-TEST THEO TỌA ĐỘ Ô — sửa lỗi "vùng chết" của v0.1 (phải bấm gần
  // viền dưới token mới trúng). Hình thú dựng đứng nhô lên che ô phía trên nên
  // target DOM của cú bấm có thể là hình của quân KHÁC; các hàm này tự quyết
  // ô/quân trúng theo tọa độ thật. Click tổng hợp (jsdom element.click(), tọa
  // độ 0,0) → null → đi đường cũ theo target DOM.
  /** Ô chứa điểm (x,y) theo hình chữ nhật chiếu của từng ô; ô có tâm gần nhất thắng. */
  function cellAtPoint(x: number, y: number): HTMLElement | null {
    if (!x && !y) return null;
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    for (const row of cells) {
      for (const cell of row) {
        const r = cell.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
          const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
          if (d < bestD) {
            bestD = d;
            best = cell;
          }
        }
      }
    }
    return best;
  }

  /** Điểm (x,y) có nằm trong một ô ĐÍCH đang sáng (đi thường / biến hình) không. */
  function pointInTargetCell(x: number, y: number): boolean {
    if (targetKeys.size === 0 && tfTargetKeys.size === 0) return false;
    const cell = cellAtPoint(x, y);
    if (!cell) return false;
    const k = posKey(+cell.dataset.c!, +cell.dataset.r!);
    return targetKeys.has(k) || tfTargetKeys.has(k);
  }

  // Quân trúng theo tọa độ: (1) điểm nằm trong đĩa token → token có tâm gần
  // nhất; (2) điểm nằm trong khung hình thú → quân có đĩa thấp nhất trên màn
  // hình (hình ở phía trước, vẽ đè lên); (3) không trúng quân nào → null.
  function tokenAtPoint(x: number, y: number): HTMLElement | null {
    if (!x && !y) return null;
    const toks = [...board.querySelectorAll<HTMLElement>('.tok')];
    let bestTok: HTMLElement | null = null;
    let bestD = Infinity;
    for (const tok of toks) {
      const r = tok.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (d < bestD) {
          bestD = d;
          bestTok = tok;
        }
      }
    }
    if (bestTok) return bestTok;
    let bestFig: HTMLElement | null = null;
    let bestBottom = -Infinity;
    for (const tok of toks) {
      const fig = tok.querySelector('.fig') as HTMLElement | null;
      if (!fig) continue;
      const r = fig.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        const bottom = tok.getBoundingClientRect().bottom;
        if (bottom > bestBottom) {
          bestBottom = bottom;
          bestFig = tok;
        }
      }
    }
    return bestFig;
  }

  // GĐ3: hook chọn đích (triệu hồi/kỹ năng) chạy ở pha CAPTURE — trước xử lý bấm thường.
  // gameHooks.onCellAction trả true → chặn luôn, bàn không xử lý tiếp cú bấm này.
  board.addEventListener(
    'click',
    (e) => {
      if (suppressClick) return;
      if (!gameHooks?.onCellAction) return;
      const cellEl =
        cellAtPoint(e.clientX, e.clientY) ??
        ((e.target as HTMLElement).closest('.cell') as HTMLElement | null);
      if (!cellEl) return;
      if (gameHooks.onCellAction(+cellEl.dataset.c!, +cellEl.dataset.r!)) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  board.addEventListener('click', (e) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    // Điểm bấm nằm trong ô đích đang sáng → cú bấm thuộc về Ô đó (đi/biến hình),
    // KHÔNG thuộc về quân có hình nhô lên che ô — bỏ qua hit-test quân.
    const t = pointInTargetCell(e.clientX, e.clientY)
      ? null
      : (tokenAtPoint(e.clientX, e.clientY) ??
        ((e.target as HTMLElement).closest('.tok') as HTMLElement | null));
    if (t) {
      pick(t);
      return;
    }
    const cellEl =
      cellAtPoint(e.clientX, e.clientY) ??
      ((e.target as HTMLElement).closest('.cell') as HTMLElement | null);
    // GĐ2: bấm ô đích biến hình (vàng kim, ô trống)
    if (
      gameHooks &&
      tfForm &&
      selPos &&
      cellEl &&
      tfTargetKeys.has(posKey(+cellEl.dataset.c!, +cellEl.dataset.r!))
    ) {
      const from = selPos;
      const form = tfForm;
      const to = { c: +cellEl.dataset.c!, r: +cellEl.dataset.r! };
      clearSel();
      drawer.close();
      gameHooks.onTransform?.(from, to, form);
      return;
    }
    if (
      gameHooks &&
      selPos &&
      cellEl &&
      targetKeys.has(posKey(+cellEl.dataset.c!, +cellEl.dataset.r!))
    ) {
      const from = selPos;
      const to = { c: +cellEl.dataset.c!, r: +cellEl.dataset.r! };
      clearSel();
      drawer.close();
      gameHooks.onMove(from, to);
      return;
    }
    // v0.2: bấm ô không phải ô đích trong lúc đang chọn quân → game suy lý do
    // (ví dụ sông cản khi biến hình) để toast; không có lý do thì im lặng bỏ chọn.
    if (gameHooks && selPos && cellEl) {
      gameHooks.onTargetRejected?.(selPos, +cellEl.dataset.c!, +cellEl.dataset.r!);
    }
    clearSel();
    drawer.close();
  });
  // v0.10.0: nút × chỉ đóng drawer, KHÔNG bỏ chọn quân — đóng thông tin
  // xong người chơi vẫn bấm ô đích đi tiếp được ngay.
  board.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if ((e.key === 'Enter' || e.key === ' ') && target.classList.contains('tok')) {
      e.preventDefault();
      pick(target);
    }
  });

  // ===== Kéo–thả quân (v0.2, Pointer Events — chuột + cảm ứng) =====
  // Bấm thường vẫn đi qua handler click ở trên; chỉ khi kéo quá ngưỡng 9px mới
  // thành kéo: hiện hình quân lơ lửng theo con trỏ, thả vào ô đích sáng để đi.
  // Token thật không hề dời khỏi ô trong lúc kéo — thả sai chỗ là tự "trả về".
  let suppressClick = false;
  let dragCand: {
    tok: HTMLElement;
    c: number;
    r: number;
    x0: number;
    y0: number;
  } | null = null;
  let dragGhost: HTMLElement | null = null;
  let dragOn = false;

  function endDrag(): void {
    dragCand = null;
    dragOn = false;
    dragGhost?.remove();
    dragGhost = null;
    document.body.classList.remove('dragging');
  }

  board.addEventListener('pointerdown', (e) => {
    if (!gameHooks || gameHooks.interactionLocked?.()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const tok =
      tokenAtPoint(e.clientX, e.clientY) ??
      ((e.target as HTMLElement).closest('.tok') as HTMLElement | null);
    if (!tok) return;
    const cellEl = tok.closest('.cell') as HTMLElement | null;
    if (!cellEl) return;
    const slug = tok.dataset.piece;
    const side = tok.dataset.side as Side;
    if (!slug || !gameHooks.canSelect(slug, side, +cellEl.dataset.c!, +cellEl.dataset.r!)) {
      return;
    }
    dragCand = {
      tok,
      c: +cellEl.dataset.c!,
      r: +cellEl.dataset.r!,
      x0: e.clientX,
      y0: e.clientY,
    };
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragCand) return;
    if (!dragOn) {
      if (Math.hypot(e.clientX - dragCand.x0, e.clientY - dragCand.y0) < 9) return;
      // Bắt đầu kéo thật: chọn quân (hiện ô đích) nếu chưa chọn đúng quân này
      if (!selPos || selPos.c !== dragCand.c || selPos.r !== dragCand.r) pick(dragCand.tok);
      dragOn = true;
      document.body.classList.add('dragging');
      const img = dragCand.tok.querySelector('.fig img') as HTMLImageElement | null;
      dragGhost = document.createElement('div');
      dragGhost.className = 'drag-ghost';
      if (img) {
        const cl = document.createElement('img');
        cl.src = img.src;
        cl.alt = '';
        dragGhost.appendChild(cl);
      }
      document.body.appendChild(dragGhost);
    }
    if (dragGhost) {
      dragGhost.style.left = `${e.clientX}px`;
      dragGhost.style.top = `${e.clientY}px`;
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (!dragCand) return;
    const wasDrag = dragOn;
    endDrag();
    if (!wasDrag) return; // bấm thường — handler click xử lý
    suppressClick = true;
    setTimeout(() => {
      suppressClick = false;
    }, 400);
    // Ô thả theo TỌA ĐỘ điểm thả: ô đích đang sáng chứa điểm thả thắng trước;
    // rồi tới quân trúng theo tokenAtPoint (thả lên hình/đĩa của quân đích =
    // thả vào ô của quân đó); cuối cùng là ô dưới điểm thả.
    let cellEl: HTMLElement | null = null;
    if (pointInTargetCell(e.clientX, e.clientY)) {
      cellEl = cellAtPoint(e.clientX, e.clientY);
    }
    if (!cellEl) {
      const dropTok = tokenAtPoint(e.clientX, e.clientY);
      if (dropTok) cellEl = dropTok.closest('.cell') as HTMLElement | null;
    }
    if (!cellEl) {
      try {
        for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
          const found = (el as HTMLElement).closest('.cell') as HTMLElement | null;
          if (found && board.contains(found)) {
            cellEl = found;
            break;
          }
        }
      } catch {
        /* môi trường không hỗ trợ elementsFromPoint — coi như thả ra ngoài */
      }
    }
    if (!cellEl || !selPos) return;
    const c = +cellEl.dataset.c!;
    const r = +cellEl.dataset.r!;
    const from = { ...selPos };
    if (tfForm && tfTargetKeys.has(posKey(c, r))) {
      const form = tfForm;
      clearSel();
      drawer.close();
      gameHooks?.onTransform?.(from, { c, r }, form);
    } else if (targetKeys.has(posKey(c, r))) {
      clearSel();
      drawer.close();
      gameHooks?.onMove(from, { c, r });
    } else {
      const enemyTok = cellEl.querySelector(':scope > .tok') as HTMLElement | null;
      if (enemyTok && selSide && enemyTok.dataset.side !== selSide) {
        gameHooks?.onTargetRejected?.(from, c, r);
      } else if (tfForm) {
        // Thả vào ô trống không hợp lệ khi đang ở chế độ biến hình — để game
        // kiểm tra lý do sông cản (hình khác Pháo) rồi toast nếu đúng.
        gameHooks?.onTargetRejected?.(from, c, r);
      }
    }
  });
  window.addEventListener('pointercancel', () => endDrag());

  // ===== Nhấn giữ xem thông tin (v0.2.2 — CHỈ mobile ≤820px) =====
  // Giữ ngón ~450ms trên MỘT QUÂN BẤT KỲ (quân mình / địch / thần thoại) → mở
  // drawer thông tin của quân đó. Hủy khi: nhả tay sớm, ngón di chuyển quá
  // ngưỡng nhỏ (bắt đầu kéo/lướt), hoặc pointercancel. Khi đã kích hoạt:
  // hủy ứng viên kéo (cử chỉ này là xem thông tin thuần, ngón di chuyển tiếp
  // không biến thành kéo quân) và NUỐT cú click theo sau pointerup đúng 1 lần
  // (suppressClick — cùng cơ chế với kéo–thả) để không chọn/đi quân.
  const LP_MS = 450;
  const LP_MOVE_TOLERANCE = 10;
  let lpTimer: ReturnType<typeof setTimeout> | null = null;
  let lpOrigin: { x: number; y: number } | null = null;

  function cancelLongPress(): void {
    if (lpTimer !== null) clearTimeout(lpTimer);
    lpTimer = null;
    lpOrigin = null;
  }

  board.addEventListener('pointerdown', (e) => {
    if (!isMobileViewport()) return;
    const tok =
      tokenAtPoint(e.clientX, e.clientY) ??
      ((e.target as HTMLElement).closest('.tok') as HTMLElement | null);
    if (!tok) return;
    const slug = tok.dataset.piece;
    const side = tok.dataset.side as Side;
    if (!slug || (side !== 'm' && side !== 'o')) return;
    cancelLongPress();
    lpOrigin = { x: e.clientX, y: e.clientY };
    lpTimer = setTimeout(() => {
      lpTimer = null;
      lpOrigin = null;
      endDrag();
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 600);
      drawer.open(slug, side);
    }, LP_MS);
  });
  window.addEventListener('pointermove', (e) => {
    if (lpTimer === null || !lpOrigin) return;
    if (
      Math.hypot(e.clientX - lpOrigin.x, e.clientY - lpOrigin.y) >
      LP_MOVE_TOLERANCE
    ) {
      cancelLongPress();
    }
  });
  window.addEventListener('pointerup', cancelLongPress);
  window.addEventListener('pointercancel', cancelLongPress);
  // Nhấn giữ trên mobile có thể bật menu ngữ cảnh / bong bóng lưu ảnh (iOS) —
  // chặn riêng trong bàn cờ ở mobile để cử chỉ xem thông tin không bị phá.
  board.addEventListener('contextmenu', (e) => {
    if (isMobileViewport()) e.preventDefault();
  });

  // Rê chuột: mờ linh thú ở 2 hàng phía trước ô đang trỏ
  board.addEventListener('pointerover', (e) => {
    const x = (e.target as HTMLElement).closest('.cell') as HTMLElement | null;
    if (!x) return;
    const r0 = +x.dataset.r!;
    const c0 = +x.dataset.c!;
    board.querySelectorAll('.fig,.ter').forEach((f) => {
      const el = f.closest('.cell') as HTMLElement;
      const r = +el.dataset.r!;
      const c = +el.dataset.c!;
      // "Phía trước" trên MÀN HÌNH: góc nhìn Xanh là hàng lớn hơn (gần
      // người xem ở dưới); góc nhìn Đỏ lật 180° nên là hàng nhỏ hơn.
      const inFront =
        viewSide === 'o' ? r < r0 && r >= r0 - 2 : r > r0 && r <= r0 + 2;
      f.classList.toggle('peek', inFront && Math.abs(c - c0) <= 1);
    });
  });
  board.addEventListener('pointerleave', () =>
    board.querySelectorAll('.fig.peek,.ter.peek').forEach((f) => f.classList.remove('peek')),
  );

  // Hiệu ứng tan hạt khi ăn quân (UI_SPEC §6): hạt bay tỏa ra từ ô đích theo màu phe bị ăn.
  function burstParticles(cell: HTMLElement, side: string | undefined): void {
    const wrap = document.createElement('div');
    wrap.className = 'burst';
    wrap.style.setProperty('--pc', side === 'o' ? '255,42,58' : '59,170,255');
    const parts: HTMLElement[] = [];
    for (let i = 0; i < 16; i++) {
      const s = document.createElement('i');
      wrap.appendChild(s);
      parts.push(s);
    }
    cell.appendChild(wrap);
    if (!prefersReduced() && typeof wrap.animate === 'function') {
      parts.forEach((s, i) => {
        const ang = (i / parts.length) * Math.PI * 2 + Math.random() * 0.6;
        const dist = 20 + Math.random() * 30;
        s.animate(
          [
            { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
            {
              transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(.2)`,
              opacity: 0,
            },
          ],
          { duration: 380 + Math.random() * 180, easing: 'ease-out', fill: 'forwards' },
        );
      });
    }
    setTimeout(() => wrap.remove(), 700);
  }

  // Trượt quân trên DOM: dời token sang ô đích rồi animate ngược về vị trí cũ trong 220ms.
  // Tọa độ tính theo hệ tọa độ cục bộ của bàn nên khớp bất kể góc nghiêng 3D của tổ tiên.
  async function animateMoveImpl(
    from: { c: number; r: number },
    to: { c: number; r: number },
  ): Promise<void> {
    const fromCell = cells[from.r]![from.c]!;
    const toCell = cells[to.r]![to.c]!;
    const tok = fromCell.querySelector(':scope > .tok') as HTMLElement | null;
    if (!tok) return;
    const victim = toCell.querySelector(':scope > .tok') as HTMLElement | null;
    if (victim && victim !== tok) {
      burstParticles(toCell, victim.dataset.side);
      victim.remove();
    }
    tok.classList.remove('sel');
    fromCell.classList.remove('occ');
    toCell.classList.add('occ');
    toCell.appendChild(tok);
    const size = fromCell.offsetWidth || 64;
    // v0.4.2: độ lệch bắt đầu của animation = vị trí MÀN HÌNH cũ − mới. Ở góc
    // nhìn Đỏ (lật 180°) hướng màn hình ngược với hiệu tọa độ thật.
    const dx = (viewSide === 'o' ? to.c - from.c : from.c - to.c) * size;
    const dy = (viewSide === 'o' ? to.r - from.r : from.r - to.r) * size;
    if (!prefersReduced() && typeof tok.animate === 'function' && (dx !== 0 || dy !== 0)) {
      try {
        await tok.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) translateZ(var(--th))` },
            { transform: 'translate(0px, 0px) translateZ(var(--th))' },
          ],
          { duration: 220, easing: 'ease-out' },
        ).finished;
      } catch {
        /* animation bị hủy giữa chừng — bỏ qua, syncPieces sau đó sẽ chốt lại DOM */
      }
    }
  }

  // Chớp vàng kim khi biến hình (UI_SPEC §6 + v0.2.1): vòng sáng vàng quanh
  // token + HUY HIỆU ký hiệu và NHÃN của hình vừa biến thành hiện THOÁNG QUA
  // trên token (~1,2s, cùng lúc với thông báo biến hình của game.ts) rồi tự
  // gỡ — sau đó token trở lại nguyên dạng quân thú, không mang nhãn bền.
  function flashTransformImpl(c: number, r: number, form: string): void {
    const cell = cells[r]![c]!;
    const tok = cell.querySelector(':scope > .tok') as HTMLElement | null;
    if (!tok) return;
    // v0.5.1 (E3): hiệu ứng BIẾN HÌNH ngắn (~0,75s) ngay tại ô — chớp sáng +
    // hai vòng năng lượng hologram bung ra — để ĐỐI THỦ kịp nhận ra có quân
    // vừa biến hình, chạy cùng thông báo biến hình của game.ts. Gắn vào Ô
    // (không gắn vào token) để không bị lần sync kế xóa giữa chừng; tôn
    // trọng prefers-reduced-motion (bỏ qua hẳn, huy hiệu/nhãn vẫn hiện).
    if (!prefersReduced()) {
      const burst = document.createElement('div');
      burst.className = 'tf-burst';
      burst.setAttribute('aria-hidden', 'true');
      burst.innerHTML = '<span class="ring r1"></span><span class="ring r2"></span><span class="flash"></span>';
      cell.appendChild(burst);
      setTimeout(() => burst.remove(), 850);
    }
    const badge = formBadge(form);
    tok.classList.add('tf-flash');
    const b = document.createElement('span');
    b.className = 'tf-badge';
    b.textContent = badge.glyph;
    tok.appendChild(b);
    const lab = document.createElement('span');
    lab.className = 'tf-formlabel';
    lab.textContent = badge.label;
    tok.appendChild(lab);
    setTimeout(() => {
      tok.classList.remove('tf-flash');
      b.remove();
      lab.remove();
    }, 1200);
  }

  // v0.9.0: hiệu ứng ĐUÔI THẾ MẠNG — vòng sáng hồng–trắng bung ra tại ô
  // Hồ Ly vừa thoát tới, để cả hai người chơi nhận ra đòn chí tử vừa bị
  // hóa giải bằng một cái đuôi. Gắn vào Ô (không gắn token) để không bị
  // lần sync kế xóa giữa chừng; reduced-motion thì bỏ qua hẳn (nhật ký +
  // băng rôn của game.ts vẫn báo rõ).
  function flashTailEscapeImpl(c: number, r: number): void {
    if (prefersReduced()) return;
    const cell = cells[r]?.[c];
    if (!cell) return;
    const burst = document.createElement('div');
    burst.className = 'tail-burst';
    burst.setAttribute('aria-hidden', 'true');
    burst.innerHTML =
      '<span class="ring r1"></span><span class="ring r2"></span><span class="flash"></span>';
    cell.appendChild(burst);
    setTimeout(() => burst.remove(), 900);
  }

  function clearChaosHighlightsImpl(): void {
    board.querySelectorAll('.cell.chaos-hit').forEach((cell) => {
      cell.classList.remove(
        'chaos-hit',
        'chaos-source',
        'chaos-harm',
        'chaos-benefit',
        'chaos-protected',
        'chaos-neutral',
      );
      cell.removeAttribute('data-chaos-label');
      cell.removeAttribute('title');
    });
  }

  function showChaosHighlightsImpl(
    list: readonly {
      c: number;
      r: number;
      kind: 'source' | 'harm' | 'benefit' | 'protected' | 'neutral';
      label: string;
    }[],
  ): void {
    clearChaosHighlightsImpl();
    const priority = { neutral: 1, source: 2, benefit: 3, protected: 4, harm: 5 } as const;
    const chosen = new Map<string, (typeof list)[number]>();
    for (const item of list) {
      const key = `${item.c},${item.r}`;
      const old = chosen.get(key);
      if (!old || priority[item.kind] >= priority[old.kind]) chosen.set(key, item);
    }
    for (const item of chosen.values()) {
      const cell = cells[item.r]?.[item.c];
      if (!cell) continue;
      cell.classList.add('chaos-hit', `chaos-${item.kind}`);
      cell.setAttribute('data-chaos-label', item.label);
      cell.setAttribute('title', item.label);
    }
  }

  type ChaosExecCell = {
    c: number;
    r: number;
    kind: 'source' | 'harm' | 'benefit' | 'protected' | 'neutral';
    label: string;
  };

  function clearChaosExecutionImpl(keepFx = false): void {
    if (!keepFx) stopChaosFx();
    board
      .querySelectorAll(
        '.tok.chaos-exec-source,.tok.chaos-exec-target,.tok.chaos-exec-protected,.tok.chaos-exec-dissolve,.tok.chaos-exec-arrive,.tok.chaos-charged,.tok.chaos-drained,.tok.chaos-swell',
      )
      .forEach((tok) =>
        tok.classList.remove(
          'chaos-exec-source',
          'chaos-exec-target',
          'chaos-exec-protected',
          'chaos-exec-dissolve',
          'chaos-exec-arrive',
          'chaos-charged',
          'chaos-drained',
          'chaos-swell',
        ),
      );
    board.querySelectorAll('.chaos-exec-ring').forEach((el) => el.remove());
    document.querySelectorAll('.chaos-thrown-ghost').forEach((el) => el.remove());
  }

  function markChaosExecutionImpl(list: readonly ChaosExecCell[]): void {
    clearChaosExecutionImpl();
    showChaosHighlightsImpl(list);
    for (const item of list) {
      const tok = cells[item.r]?.[item.c]?.querySelector(
        ':scope > .tok',
      ) as HTMLElement | null;
      if (!tok) continue;
      if (item.kind === 'source') tok.classList.add('chaos-exec-source');
      else if (item.kind === 'harm') tok.classList.add('chaos-exec-target');
      else if (item.kind === 'protected') {
        tok.classList.add('chaos-exec-protected');
      }
    }
  }

  function impactChaosExecutionImpl(list: readonly ChaosExecCell[]): void {
    const seen = new Set<string>();
    for (const item of list) {
      const key = `${item.c},${item.r}:${item.kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const cell = cells[item.r]?.[item.c];
      if (!cell) continue;
      if (!prefersReduced()) {
        const ring = document.createElement('span');
        ring.className = `chaos-exec-ring ${item.kind}`;
        ring.setAttribute('aria-hidden', 'true');
        cell.appendChild(ring);
        setTimeout(() => ring.remove(), 900);
      }
      const tok = cell.querySelector(':scope > .tok') as HTMLElement | null;
      if (!tok) continue;
      if (item.kind === 'harm') {
        tok.classList.remove('chaos-exec-target');
        tok.classList.add('chaos-exec-dissolve');
        burstParticles(cell, tok.dataset.side);
      } else if (item.kind === 'protected') {
        tok.classList.add('chaos-exec-protected');
      }
    }
  }

  async function animateChaosThrowImpl(
    from: { c: number; r: number },
    to: { c: number; r: number },
    died: boolean,
    opts?: {
      source?: { c: number; r: number };
      face?: 'heads' | 'tails';
      cause?: 'swallow' | 'drown' | 'burn';
    },
  ): Promise<void> {
    const fromCell = cells[from.r]?.[from.c];
    const toCell = cells[to.r]?.[to.c];
    const tok = fromCell?.querySelector(':scope > .tok') as HTMLElement | null;
    if (!fromCell || !toCell || !tok || prefersReduced()) return;
    const fromRect = fromCell.getBoundingClientRect();
    const toRect = toCell.getBoundingClientRect();
    if (fromRect.width === 0 || toRect.width === 0) return;
    const ghost = document.createElement('div');
    ghost.className = 'chaos-thrown-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    const clone = tok.cloneNode(true) as HTMLElement;
    clone.classList.remove(
      'sel',
      'chaos-exec-source',
      'chaos-exec-target',
      'chaos-exec-protected',
      'chaos-exec-dissolve',
    );
    ghost.appendChild(clone);
    const size = Math.max(fromRect.width, toRect.width) * 1.08;
    ghost.style.width = `${size}px`;
    ghost.style.height = `${size}px`;
    ghost.style.left = `${fromRect.left + fromRect.width / 2}px`;
    ghost.style.top = `${fromRect.top + fromRect.height / 2}px`;
    document.body.appendChild(ghost);
    tok.style.visibility = 'hidden';
    // v0.10.7: vòi khói từ Đế Giang quấn quân trong lúc bay.
    if (opts?.source && ensureChaosCanvas()) {
      chaosTentacle = {
        from,
        to,
        source: opts.source,
        face: opts.face ?? 'tails',
        start: performance.now(),
        dur: 720,
      };
      ensureChaosLoop();
    }
    const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
    const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
    try {
      if (typeof ghost.animate === 'function') {
        await ghost.animate(
          [
            {
              transform: 'translate(-50%,-72%) scale(1) rotate(0deg)',
              opacity: 1,
            },
            {
              transform: `translate(calc(-50% + ${dx * 0.52}px), calc(-72% + ${dy * 0.52 - 86}px)) scale(1.22) rotate(9deg)`,
              opacity: 1,
              offset: 0.52,
            },
            {
              transform: `translate(calc(-50% + ${dx}px), calc(-72% + ${dy}px)) scale(${died ? 0.42 : 1}) rotate(${died ? 18 : 0}deg)`,
              opacity: died ? 0 : 1,
            },
          ],
          { duration: 720, easing: 'cubic-bezier(.22,.75,.28,1)' },
        ).finished;
      }
    } catch {
      /* animation bị hủy khi bỏ qua/đổi ván — ghost được dọn ngay dưới */
    } finally {
      ghost.remove();
      tok.style.visibility = '';
      chaosTentacle = null;
      // v0.10.7: sóng xung kích + hiệu ứng đáp đúng nguyên nhân.
      playChaosLanding(to, died, opts?.cause, opts?.face ?? 'tails');
    }
  }

  function flashChaosArrivalsImpl(
    list: readonly { c: number; r: number }[],
  ): void {
    for (const pos of list) {
      const cell = cells[pos.r]?.[pos.c];
      const tok = cell?.querySelector(':scope > .tok') as HTMLElement | null;
      if (!cell || !tok) continue;
      tok.classList.add('chaos-exec-arrive');
      if (!prefersReduced()) {
        const ring = document.createElement('span');
        ring.className = 'chaos-exec-ring benefit';
        ring.setAttribute('aria-hidden', 'true');
        cell.appendChild(ring);
        setTimeout(() => ring.remove(), 900);
      }
      setTimeout(() => tok.classList.remove('chaos-exec-arrive'), 850);
    }
  }

  const view: BoardView = {
    element: board,
    cells,
    drawer,
    syncPieces: syncPiecesInternal,
    syncFieldEffects: syncFieldEffectsImpl,
    playDragonFire: playDragonFireImpl,
    resetFieldEffectTracking: resetFieldEffectTrackingImpl,
    highlightCells: highlightCellsImpl,
    clearHighlights: clearHighlightsImpl,
    previewFireCells: previewFireCellsImpl,
    clearFirePreview: clearFirePreviewImpl,
    previewForestCells: previewForestCellsImpl,
    clearForestPreview: clearForestPreviewImpl,
    animateMove: animateMoveImpl,
    showTransformTargets: showTransformTargetsImpl,
    flashTransform: flashTransformImpl,
    flashTailEscape: flashTailEscapeImpl,
    showChaosHighlights: showChaosHighlightsImpl,
    clearChaosHighlights: clearChaosHighlightsImpl,
    markChaosExecution: markChaosExecutionImpl,
    impactChaosExecution: impactChaosExecutionImpl,
    playChaosExecution: playChaosExecutionImpl,
    playChaosSwallow: playChaosSwallowImpl,
    animateChaosThrow: animateChaosThrowImpl,
    flashChaosArrivals: flashChaosArrivalsImpl,
    clearChaosExecution: clearChaosExecutionImpl,
    setViewSide(side) {
      if (side === viewSide) return;
      viewSide = side;
      board.classList.toggle('view-o', side === 'o');
      clearSel();
      // Xếp lại thứ tự DOM: các lớp phủ tĩnh (góc bàn + quét sáng) về trước
      // các ô như lúc dựng ban đầu, các ô theo thứ tự hiển thị của góc nhìn
      // mới (appendChild tự dời nút), vạch giữa bàn sau cùng như cũ.
      board
        .querySelectorAll('.corner, .scan')
        .forEach((el) => board.appendChild(el));
      for (let dr = 0; dr < ROWS; dr++) {
        for (let dc = 0; dc < COLS; dc++) {
          const { r, c } = displayToReal(viewSide, dr, dc, ROWS, COLS);
          board.appendChild(cells[r]![c]!);
        }
      }
      board.appendChild(mid);
      // Mọi quân đang trên bàn đổi hướng quay mặt theo góc nhìn mới.
      board
        .querySelectorAll('.tok')
        .forEach((t) => applyArtView(t as HTMLElement));
    },
    getViewSide() {
      return viewSide;
    },
    setGameHooks(hooks) {
      gameHooks = hooks;
      if (!hooks) clearSel();
    },

    // v0.7.0: đổi hồ sơ bàn (Thần Thoại 13×13 ↔ dùng chung 9×11).
    setBoardMode(next) {
      if (next === boardMode) return;
      boardMode = next;
      profile = boardProfileFor(next);
      ROWS = profile.board.rows;
      COLS = profile.board.cols;
      board.classList.toggle('mythic', next === 'than-thoai');
      clearSel();
      resetFieldEffectTrackingImpl(); // đổi hồ sơ bàn = ngữ cảnh ván mới
      buildGrid();
      board.appendChild(mid); // giữ .mid sau cùng như lúc dựng ban đầu (top 50% giữ nguyên)
      // Trạng thái sông đóng băng về mặc định; game.ts đồng bộ lại ngay sau.
      riverFrozen.L = false;
      riverFrozen.R = false;
      syncPiecesInternal(
        startPiecesFor(next).map((p) => ({ slug: p.slug, side: p.side, c: p.col, r: p.row })),
      );
    },

    getBoardMode() {
      return boardMode;
    },
    clearSelection: clearSel,
    setRiverFrozen(branch, frozen) {
      if (riverFrozen[branch] === frozen) return;
      riverFrozen[branch] = frozen;
      const def = profile.board.river_branches[branch];
      for (const r of def.rows) {
        for (const c of def.cols) {
          renderRiverCell(profile.board, cells[r]![c]!, r, c);
        }
      }
    },
    isRiverFrozen(branch) {
      return riverFrozen[branch];
    },
  };
  activeView = view;
  return view;
}

/** Nối 3 nút hiển thị của reference: Linh thú hiện/ẩn, Quét sáng, Phát sáng thú. */
export function wireDisplayButtons(board: HTMLElement): void {
  const tg = (
    id: string,
    cls: string,
    on: string,
    off: string,
    target: HTMLElement,
  ): void => {
    document.getElementById(id)?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const hid = target.classList.toggle(cls);
      btn.setAttribute('aria-pressed', String(!hid));
      btn.textContent = hid ? off : on;
    });
  };
  tg('figBtn', 'nofig', 'Linh thú: hiện', 'Linh thú: ẩn', board);
  const scan = board.querySelector('.scan') as HTMLElement | null;
  document.getElementById('glowBtn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const on = board.classList.toggle('glow');
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = 'Phát sáng thú: ' + (on ? 'bật' : 'tắt');
  });
  document.getElementById('scanBtn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    if (!scan) return;
    const off = scan.style.display !== 'none';
    scan.style.display = off ? 'none' : '';
    btn.setAttribute('aria-pressed', String(!off));
    btn.textContent = 'Quét sáng: ' + (off ? 'tắt' : 'bật');
  });
}
