// ============================================================
// v0.5.0 — Test UI:
//  A2: nhãn nhánh sông theo GÓC NHÌN người bấm (ghế Đỏ lật); nhãn hướng phun
//      lửa đã bỏ ở v0.6 cùng chế độ Đường thẳng.
//  B1 (UI): v0.5 nút Phun lửa ghi "còn 2 lần" + nút hướng "(5 ô)" — v0.6.1:
//      "còn 1 lần" + 3 nút lựa chọn (Đốt xung quanh / Đường thẳng DỌC /
//      Đường thẳng NGANG).
//  E1: badge đếm ngược thần thú có class warn (≤2) / crit (≤1).
//  E2: thần thú rời bàn để lại bóng ma .legend-vanish rồi tự mất.
//  Cẩm nang: dải chuỗi cấp độ ở tab Quân thường + CSS khóa vùng cuộn (.book-body).
// ============================================================
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createInitialState,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';
import { buildBoard, type BoardView } from '../src/ui/board';
import { createGame, type GameController } from '../src/ui/game';
import { createBook } from '../src/ui/book';

beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

function buildFreshGame(): { view: BoardView; game: GameController } {
  document.body.innerHTML =
    '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span></div>' +
    '<div id="energyPanel" hidden>' +
    '<div class="erow o"><span class="elab">⚡ Đỏ</span><div class="ebar" id="ebarO"></div><span class="enum" id="enumO">0/9</span></div>' +
    '<div class="erow m"><span class="elab">⚡ Xanh</span><div class="ebar" id="ebarM"></div><span class="enum" id="enumM">0/9</span></div>' +
    '</div>' +
    '<div id="legendPanel" hidden><div class="lgt" id="legendTitle"></div><div id="legendSlots"></div></div>' +
    '<div id="legendTracker" hidden><div id="legendTrackerList"></div></div>' +
    '<div id="tfHints" hidden><div class="tfh-title">GỢI Ý BIẾN HÌNH — LƯỢT <span id="tfHintSide"></span></div><div id="tfHintList"></div></div>' +
    '<div id="logpanel"><button id="logToggle" aria-expanded="true">Nhật ký nước đi</button><ol id="movelog"></ol></div>' +
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>' +
    '<div id="tfmenu" hidden></div><div id="skillbar" hidden></div>' +
    '<div id="banner" hidden><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
    '<div id="ngdlg" hidden><button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>' +
    '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
    '<button id="tfBtn">Biến hình</button><button id="convertBtn">⚡2 → 🔮1</button>' +
    '<button id="sndBtn" aria-pressed="true">Âm thanh: bật</button></div>';
  const board = document.getElementById('board')!;
  const view = buildBoard(board);
  const game = createGame(view);
  return { view, game };
}

const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const $ = (id: string) => document.getElementById(id);

function tokAt(view: BoardView, row: number, col: number): HTMLElement {
  const tok = view.cells[row]![col]!.querySelector('.tok');
  if (!tok) throw new Error(`Không có quân ở hàng ${row}, cột ${col}`);
  return tok as HTMLElement;
}

type P = [slug: string, side: Side, c: number, r: number];
type LP = [slug: string, side: Side, c: number, r: number, lifetimeLeft?: number];

function bmState(normals: P[], legends: LP[], turn: Side = 'm'): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = [
    ...normals.map(([slug, side, c, r], i) => ({
      id: `${side}:${slug}:${i}`,
      slug,
      side,
      kind: 'normal' as const,
      c,
      r,
    })),
    ...legends.map(([slug, side, c, r, life], i) => ({
      id: `${side}:legend:${slug}:${i}`,
      slug,
      side,
      kind: 'legend' as const,
      c,
      r,
      lifetimeLeft: life ?? 5,
    })),
  ];
  return { ...base, turn, pieces };
}

const SPARE: P[] = [
  ['voi', 'm', 0, 10],
  ['voi', 'o', 8, 0],
];

describe('A2 — nhãn nhánh/hướng theo góc nhìn (v0.5)', () => {
  it('Ma Mút đóng băng: ghế Xanh thấy L=Trái/R=Phải; ghế Đỏ thấy NGƯỢC lại (hành động vẫn tuyệt đối)', async () => {
    // Góc nhìn Xanh (mặc định)
    const g1 = buildFreshGame();
    g1.game.loadState(bmState(SPARE, [['ma-mut-bang', 'o', 4, 2]], 'o'));
    await tick();
    tokAt(g1.view, 2, 4).click();
    const bar1 = $('skillbar')!;
    const lBtn1 = bar1.querySelector('button[data-branch="L"]') as HTMLButtonElement;
    const rBtn1 = bar1.querySelector('button[data-branch="R"]') as HTMLButtonElement;
    expect(lBtn1.textContent).toContain('Trái');
    expect(rBtn1.textContent).toContain('Phải');

    // Góc nhìn Đỏ (bàn lật 180°): cùng nút dataset.branch="L" nhưng nhãn là "Phải"
    const g2 = buildFreshGame();
    g2.view.setViewSide('o');
    g2.game.loadState(bmState(SPARE, [['ma-mut-bang', 'o', 4, 2]], 'o'));
    await tick();
    tokAt(g2.view, 2, 4).click();
    const bar2 = $('skillbar')!;
    const lBtn2 = bar2.querySelector('button[data-branch="L"]') as HTMLButtonElement;
    const rBtn2 = bar2.querySelector('button[data-branch="R"]') as HTMLButtonElement;
    expect(lBtn2.textContent).toContain('Phải');
    expect(rBtn2.textContent).toContain('Trái');
  });

  it('Rồng phun lửa (v0.6.1): nút ghi còn 1 lần; lựa chọn có đủ 3 lựa chọn + ghi rõ khóa chéo — ở góc nhìn Đỏ', async () => {
    const g = buildFreshGame();
    g.view.setViewSide('o');
    g.game.loadState(bmState(SPARE, [['rong', 'o', 4, 5]], 'o'));
    await tick();
    tokAt(g.view, 5, 4).click();
    const bar = $('skillbar')!;
    const main = bar.querySelector('button[data-skill="phun-lua"]') as HTMLButtonElement;
    expect(main.textContent).toContain('còn 1 lần'); // uses = 1 (khóa chéo)
    main.click();
    await tick();
    // Ba lựa chọn, nhãn hướng theo TỌA ĐỘ TUYỆT ĐỐI (dọc/ngang của bàn) —
    // KHÔNG lật theo góc nhìn: ghế Đỏ vẫn thấy đúng DỌC/NGANG như ghế Xanh
    expect(bar.querySelector('button[data-fire-mode="vung-quanh"]')).not.toBeNull();
    const doc = bar.querySelector(
      'button[data-fire-mode="duong-thang"][data-fire-dir="doc"]',
    ) as HTMLButtonElement;
    const ngang = bar.querySelector(
      'button[data-fire-mode="duong-thang"][data-fire-dir="ngang"]',
    ) as HTMLButtonElement;
    expect(doc).not.toBeNull();
    expect(ngang).not.toBeNull();
    expect(doc.textContent).toContain('DỌC');
    expect(ngang.textContent).toContain('NGANG');
    expect(bar.textContent).toContain('khóa các lựa chọn còn lại');
    // Không còn nút thập tự của v0.6.0
    expect(bar.querySelectorAll('button[data-fire-mode="thap-tu"]')).toHaveLength(0);
  });

  it('Rồng phun lửa (v0.6.1) ở góc nhìn Xanh: cùng 3 lựa chọn', async () => {
    const g = buildFreshGame();
    g.game.loadState(bmState(SPARE, [['rong', 'm', 4, 5]], 'm'));
    await tick();
    tokAt(g.view, 5, 4).click();
    const bar = $('skillbar')!;
    (bar.querySelector('button[data-skill="phun-lua"]') as HTMLButtonElement).click();
    await tick();
    expect(bar.querySelector('button[data-fire-mode="vung-quanh"]')).not.toBeNull();
    expect(
      bar.querySelector('button[data-fire-mode="duong-thang"][data-fire-dir="doc"]'),
    ).not.toBeNull();
    expect(
      bar.querySelector('button[data-fire-mode="duong-thang"][data-fire-dir="ngang"]'),
    ).not.toBeNull();
  });

  it('v0.6.2: XEM TRƯỚC dải lửa ở góc nhìn Đỏ — vẫn tính theo TỌA ĐỘ THẬT (dải dọc của Rồng Đỏ (4,5) là cột 3–5 × 11 hàng)', async () => {
    const g = buildFreshGame();
    g.view.setViewSide('o');
    g.game.loadState(bmState(SPARE, [['rong', 'o', 4, 5]], 'o'));
    await tick();
    tokAt(g.view, 5, 4).click();
    const bar = $('skillbar')!;
    (bar.querySelector('button[data-skill="phun-lua"]') as HTMLButtonElement).click();
    await tick();
    const doc = bar.querySelector(
      'button[data-fire-mode="duong-thang"][data-fire-dir="doc"]',
    ) as HTMLButtonElement;
    expect(doc).not.toBeNull();
    const keys = new Set<string>();
    const collect = (): void => {
      keys.clear();
      g.view.cells.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (cell.classList.contains('fireprev')) keys.add(`${c},${r}`);
        }),
      );
    };
    doc.dispatchEvent(new window.MouseEvent('mouseenter'));
    collect();
    expect(keys.size).toBe(32); // 3 cột × 11 hàng − ô Rồng, theo tọa độ thật
    expect(keys.has('4,0')).toBe(true);
    expect(keys.has('3,10')).toBe(true);
    expect(keys.has('0,5')).toBe(false); // chỉ thuộc dải ngang → không đánh dấu
    expect(keys.has('4,5')).toBe(false); // ô của Rồng
    expect(g.view.element.classList.contains('fpv')).toBe(true);
    doc.dispatchEvent(new window.MouseEvent('mouseleave'));
    collect();
    expect(keys.size).toBe(0);
    expect(g.view.element.classList.contains('fpv')).toBe(false);
  });
});

describe('E1 — ping đếm ngược thần thú (v0.5)', () => {
  it('badge: còn 2 lượt → warn; còn 1 lượt → crit; còn nhiều → không class', async () => {
    const { game } = buildFreshGame();
    game.loadState(
      bmState(
        SPARE,
        [
          ['rua-co-dai', 'm', 1, 9, 2],
          ['rong', 'm', 4, 5, 1],
          ['phuong-hoang', 'o', 7, 1, 5],
        ],
        'm',
      ),
    );
    await tick();
    const badgeOf = (species: string) =>
      document.querySelector(`.lgtrk-item[data-species="${species}"] .badge`)!;
    expect(badgeOf('rua-co-dai').className).toContain('warn');
    expect(badgeOf('rua-co-dai').className).not.toContain('crit');
    expect(badgeOf('rong').className).toContain('crit');
    expect(badgeOf('phuong-hoang').className).not.toContain('warn');
    expect(badgeOf('phuong-hoang').className).not.toContain('crit');
  });
});

describe('E2 — hiệu ứng tan biến thần thú (v0.5)', () => {
  it('thần thú rời bàn → bóng ma .legend-vanish xuất hiện ở ô cũ rồi tự gỡ', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(bmState(SPARE, [['rong', 'm', 4, 5]], 'm'));
    await tick();
    expect(view.cells[5]![4]!.querySelector('.legend-vanish')).toBeNull();
    // Rồng biến mất (hết hạn / bị tiêu diệt — state mới không còn Rồng)
    game.loadState(bmState(SPARE, [], 'o'));
    await tick();
    const ghost = view.cells[5]![4]!.querySelector('.legend-vanish');
    expect(ghost).not.toBeNull();
    expect(ghost!.querySelector('img')?.getAttribute('src')).toContain('rong');
    await tick(800); // quá thời lượng hiệu ứng 0,65s + dư
    expect(view.cells[5]![4]!.querySelector('.legend-vanish')).toBeNull();
  });
});

describe('Cẩm nang v0.5 — chuỗi cấp độ + vùng cuộn', () => {
  it('tab Quân thường có dải chuỗi cấp độ đúng thứ tự 8 → 1, đặt trên lưới thẻ quân', () => {
    document.body.innerHTML = '';
    const book = createBook();
    book.open('normal');
    const pane = book.element.querySelector('.book-pane[data-pane="normal"]')!;
    const chain = pane.querySelector('.bk-rankchain');
    expect(chain).not.toBeNull();
    // Chuỗi nằm TRƯỚC lưới thẻ quân trong pane
    const grid = pane.querySelector('.bk-grid')!;
    expect(
      chain!.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const items = [...chain!.querySelectorAll('.bk-rc-item')];
    expect(items.map((el) => el.textContent?.replace(/\d+$/, '').trim())).toEqual([
      'Voi',
      'Sư tử',
      'Hổ',
      'Báo',
      'Chó',
      'Sói',
      'Mèo',
      'Chuột',
    ]);
    expect(items.map((el) => el.querySelector('.bk-rc-rank')?.textContent)).toEqual([
      '8',
      '7',
      '6',
      '5',
      '4',
      '3',
      '2',
      '1',
    ]);
    expect(chain!.querySelectorAll('.bk-rc-sep')).toHaveLength(7);
  });

  it('CSS khóa vùng cuộn: .book-body co được (flex:1 + min-height:0), pane .on lấp đầy và tự cuộn', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/ui/board.css'), 'utf8');
    const bodyRule = /\.book-body\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(bodyRule).toContain('flex:1');
    expect(bodyRule).toContain('min-height:0');
    const paneRule = /\.book-pane\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(paneRule).toContain('overflow-y:auto');
    const paneOnRule = /\.book-pane\.on\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(paneOnRule).toContain('min-height:0');
    // Keyframes E1/E2 tồn tại
    expect(css).toContain('@keyframes lgtrk-pulse');
    expect(css).toContain('@keyframes legendvanish');
  });
});
