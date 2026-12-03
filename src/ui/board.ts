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
// ============================================================

import {
  BOARD_MAP,
  charOfTerrain,
  pieceName,
  riverBranchOfCol,
  rowOwner,
  rules,
  startPieces,
  type RiverBranch,
  type RowOwner,
  type Side,
} from './rules';
import { createPieceDrawer, type PieceDrawer } from './drawer';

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

function riverArt(side: RowOwner, r: number, c: number): string {
  const branch = riverBranchOfCol(c)!;
  const def = rules.board.river_branches[branch];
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
function riverLabel(r: number, c: number): string {
  const branch = riverBranchOfCol(c);
  if (!branch) return '';
  const def = rules.board.river_branches[branch];
  const midRow = def.rows[Math.floor(def.rows.length / 2)]!;
  if (r !== midRow || c !== def.cols[0]) return '';
  return riverFrozen[branch] ? 'SÔNG BĂNG' : 'SÔNG';
}

/** Vẽ (lại) phần địa hình + nhãn của một ô sông; giữ nguyên quân .tok nếu có. */
function renderRiverCell(cell: HTMLElement, r: number, c: number): void {
  for (const child of [...cell.children]) {
    if (!child.classList.contains('tok')) child.remove();
  }
  const html = riverArt(rowOwner(r), r, c);
  const tok = cell.querySelector(':scope > .tok');
  if (tok) tok.insertAdjacentHTML('beforebegin', html);
  else cell.insertAdjacentHTML('beforeend', html);
  const lt = riverLabel(r, c);
  if (lt) {
    const l = document.createElement('span');
    l.className = 'lbl wide';
    l.textContent = lt;
    if (tok) cell.insertBefore(l, tok);
    else cell.appendChild(l);
  }
}

const ART: Record<string, (side: RowOwner, r: number, c: number) => string> = {
  [CH.song]: (side, r, c) => riverArt(side, r, c),
  [CH.nui]: (s) => terImg('N', s),
  [CH.rung]: (s) => terImg('R', s),
  [CH.hang]: (s) => terImg('H', s) + '<div class="beam"></div>',
  [CH.teDan]: (s) => terImg('T', s),
  [CH.bay]: (s) => stack(3, 0, -0.2, 0.78, 0.55, 0.45, 0.2, { dash: true }) + terImg('B', s),
};

// Cỡ ảnh bá chủ (theo bảng LEG trong reference / UI_SPEC §2 — hằng giao diện, không nằm trong rules.json)
const LEGEND_SIZES: Record<string, number> = {
  rong: 3.4,
  'phuong-hoang': 2.4,
  't-rex': 2.3,
  'rua-co-dai': 2.0,
  'thuong-long': 2.2,
  'ma-mut-bang': 2.2,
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
  fig.style.setProperty('--s', String(LEGEND_SIZES[slug]));
  const bob = document.createElement('div');
  bob.className = 'bob';
  const img = document.createElement('img');
  img.src = `assets/legends/${slug}_${side === 'o' ? 'front' : 'back'}_${side}.png?v=4`;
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
}

let activeView: BoardView | null = null;

/**
 * Đổi trạng thái đóng băng của một nhánh sông trên bàn đang hiển thị.
 * Để sẵn cho engine nối vào từ GĐ3 (Ma mút đóng băng / lửa phá băng).
 */
export function setRiverFrozen(branch: RiverBranch, frozen: boolean): void {
  activeView?.setRiverFrozen(branch, frozen);
}

/** Dựng toàn bộ bàn cờ tĩnh vào phần tử #board có sẵn trong index.html. */
export function buildBoard(board: HTMLElement): BoardView {
  const ROWS = rules.board.rows;
  const COLS = rules.board.cols;
  const cells: HTMLDivElement[][] = [];

  for (let r = 0; r < ROWS; r++) {
    cells[r] = [];
    for (let c = 0; c < COLS; c++) {
      const k = BOARD_MAP[r]![c]!;
      const owner = rowOwner(r);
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
        renderRiverCell(el, r, c);
      } else {
        if (ART[k]) el.insertAdjacentHTML('beforeend', ART[k](owner, r, c));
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

  // Quân xếp theo thế khai cuộc startPosition_CONFIRM trong rules.json
  for (const p of startPieces()) {
    const cell = cells[p.row]![p.col]!;
    cell.classList.add('occ');
    cell.appendChild(buildPiece(p.slug, p.side));
  }

  const mid = document.createElement('div');
  mid.className = 'mid';
  mid.style.top = '50%';
  board.appendChild(mid);

  // Drawer thông tin quân: gắn vào body, trượt mở từ cạnh phải khi chọn quân.
  const drawer = createPieceDrawer();
  document.body.appendChild(drawer.element);

  // Chọn quân: sáng các ô kề có thể đi (bỏ qua núi và ô có quân cùng phe), chỉ để xem hiệu ứng
  let sel: HTMLElement | null = null;
  function clearSel(): void {
    if (sel) sel.classList.remove('sel');
    sel = null;
    board.querySelectorAll('.cell.move').forEach((x) => x.classList.remove('move'));
  }
  function pick(tok: HTMLElement): void {
    const el = tok.closest('.cell') as HTMLElement;
    const r = +el.dataset.r!;
    const c = +el.dataset.c!;
    const side = tok.dataset.side;
    const same = sel === tok;
    clearSel();
    if (same) {
      drawer.close();
      return;
    }
    sel = tok;
    tok.classList.add('sel');
    if (tok.dataset.piece && (side === 'm' || side === 'o')) {
      drawer.open(tok.dataset.piece, side);
    }
    for (const [dr, dc] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const R = r + dr;
      const C = c + dc;
      if (R < 0 || R >= ROWS || C < 0 || C >= COLS || BOARD_MAP[R]![C] === CH.nui) continue;
      const t = cells[R]![C]!.querySelector('.tok') as HTMLElement | null;
      if (t && t.dataset.side === side) continue;
      cells[R]![C]!.classList.add('move');
    }
  }
  board.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('.tok') as HTMLElement | null;
    if (t) pick(t);
    else {
      clearSel();
      drawer.close();
    }
  });
  // Bấm nút × trong drawer: đóng drawer và bỏ chọn quân cho nhất quán
  drawer.element.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.drawer-close')) clearSel();
  });
  board.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if ((e.key === 'Enter' || e.key === ' ') && target.classList.contains('tok')) {
      e.preventDefault();
      pick(target);
    }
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
      f.classList.toggle('peek', r > r0 && r <= r0 + 2 && Math.abs(c - c0) <= 1);
    });
  });
  board.addEventListener('pointerleave', () =>
    board.querySelectorAll('.fig.peek,.ter.peek').forEach((f) => f.classList.remove('peek')),
  );

  const view: BoardView = {
    element: board,
    cells,
    drawer,
    setRiverFrozen(branch, frozen) {
      if (riverFrozen[branch] === frozen) return;
      riverFrozen[branch] = frozen;
      const def = rules.board.river_branches[branch];
      for (const r of def.rows) {
        for (const c of def.cols) {
          renderRiverCell(cells[r]![c]!, r, c);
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
