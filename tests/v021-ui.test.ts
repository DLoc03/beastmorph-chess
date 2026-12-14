// ============================================================
// v0.2.1 — Test UI cho mục 4 (huy hiệu biến hình chỉ THOÁNG QUA) và
// mục 5 (dải GỢI Ý BIẾN HÌNH: liệt kê + bấm để chọn quân & mở menu).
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

function bmState(normals: P[], energyM = 0): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = normals.map(([slug, side, c, r], i) => ({
    id: `${side}:${slug}:${i}`,
    slug,
    side,
    kind: 'normal' as const,
    c,
    r,
  }));
  return { ...base, pieces, energy: { m: energyM, o: 0 } };
}

describe('mục 4 — huy hiệu biến hình chỉ thoáng qua (v0.2.1)', () => {
  it('sau nước biến hình: huy hiệu + nhãn hiện trong chớp rồi BIẾN MẤT; drawer không còn dòng "Đang mang hình"', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState(
        [
          ['ho', 'm', 4, 8],
          ['cho', 'm', 0, 8],
          ['meo', 'o', 0, 2],
        ],
        10, // v0.5: Mã giá ⚡10 (v0.3 là ⚡8)
      ),
    );
    await tick();
    tokAt(view, 8, 4).click(); // chọn Hổ (4,8)
    ($('tfBtn') as HTMLButtonElement).click();
    const opt = [...document.querySelectorAll('#tfmenu button.tf-opt')].find((b) =>
      b.textContent?.includes('Mã (cờ vua)'),
    ) as HTMLButtonElement;
    opt.click();
    (view.cells[6]![5] as HTMLElement).click(); // Hổ biến hình Mã tới (5,6)
    await tick(80);
    const tok = tokAt(view, 6, 5);
    // Trong khoảnh khắc chớp: huy hiệu + nhãn hình ĐANG hiện trên token
    expect(tok.querySelector('.tf-badge')?.textContent).toBe('♞');
    expect(tok.querySelector('.tf-formlabel')?.textContent).toBe('Mã cờ vua');
    expect(tok.classList.contains('tf-flash')).toBe(true);
    // Sau ~1,2s: token trở lại nguyên dạng — không huy hiệu, không nhãn, không chớp
    await tick(1500);
    const tok2 = tokAt(view, 6, 5);
    expect(tok2.querySelector('.tf-badge')).toBeNull();
    expect(tok2.querySelector('.tf-formlabel')).toBeNull();
    expect(tok2.classList.contains('tf-flash')).toBe(false);
    // Trạng thái kiệt sức vẫn còn như cũ
    expect(tok2.classList.contains('exhausted')).toBe(true);
    // Drawer của quân: KHÔNG còn dòng "Đang mang hình…"
    tok2.click(); // không phải lượt của Hổ → v0.10.1: drawer không tự mở
    expect(view.drawer.isOpen).toBe(false);
    view.drawer.open('ho', 'm');
    expect(view.drawer.element.textContent).not.toContain('Đang mang hình');
    // Nhưng nhật ký vẫn ghi nước biến hình như cũ
    expect($('movelog')!.textContent).toContain('biến hình Mã');
  });
});

// v0.3 (mục G VIẾT LẠI): dải gợi ý KHÔNG còn liệt kê quân → hình như v0.2.1;
// nay chỉ liệt kê TÊN CÁC HÌNH dùng được ngay (giá ≤ ⚡ hiện tại VÀ có quân
// biến được thành hình đó), xếp theo giá tăng dần. Test dưới đây thay cho 2
// test mục 5 của v0.2.1.
describe('mục 5 — dải gợi ý biến hình (v0.2.1 → viết lại ở v0.3 theo spec G mới)', () => {
  it('liệt kê TÊN HÌNH đủ khả năng dùng ngay theo giá tăng dần; bấm hình → chọn quân đầu tiên biến được + mở menu', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState(
        [
          ['meo', 'm', 4, 8],
          ['voi', 'm', 0, 10],
          ['voi', 'o', 8, 0],
          ['meo', 'o', 0, 2],
        ],
        9, // ⚡9 (v0.5): đủ tot-vua/tot/si/alfil (5), dam (6), vua (7), tuong-tuong (8); Mã ⚡10 chưa đủ
      ),
    );
    await tick();
    const strip = $('tfHints')!;
    expect(strip.hidden).toBe(false);
    const items = [...document.querySelectorAll('#tfHintList .tfh-item')];
    expect(items.map((b) => b.textContent)).toEqual([
      'Tốt vua',
      'Tốt tướng',
      'Sĩ',
      'Alfil',
      'Đam',
      'Vua',
      'Tượng tướng',
    ]);
    expect(items.map((b) => (b as HTMLElement).dataset.form)).toEqual([
      'tot-vua',
      'tot',
      'si',
      'alfil',
      'dam',
      'vua',
      'tuong-tuong',
    ]);
    // Bấm hình "Vua" → chọn quân đầu tiên biến được thành Vua (Mèo ở (4,8)) + mở menu
    (items.find((b) => b.textContent === 'Vua') as HTMLButtonElement).click();
    await tick();
    expect(($('tfmenu') as HTMLElement).hidden).toBe(false);
    expect(tokAt(view, 8, 4).classList.contains('sel')).toBe(true);
  });

  it('không hình nào dùng được → dòng mờ "Chưa đủ ⚡ để biến hình"; Cổ điển → ẩn toàn bộ dải', async () => {
    const { game } = buildFreshGame();
    game.loadState(
      bmState(
        [
          ['meo', 'm', 4, 8],
          ['voi', 'o', 8, 0],
        ],
        3, // < ⚡5 (hình rẻ nhất ở v0.3) → không hình nào dùng được
      ),
    );
    await tick();
    expect($('tfHints')!.hidden).toBe(false);
    expect($('tfHintList')!.textContent).toContain('Chưa đủ ⚡ để biến hình');
    // Chế độ Cổ điển: ẩn toàn bộ dải
    const classic = createInitialState('classic');
    game.loadState(classic);
    await tick();
    expect($('tfHints')!.hidden).toBe(true);
  });
});
