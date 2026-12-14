// ============================================================
// v0.2.2 — Thao tác chạm trên MOBILE (≤820px):
//  - tap quân = thao tác chơi thuần, drawer (bottom sheet) KHÔNG tự mở;
//  - xem thông tin bằng NHẤN GIỮ ~450ms (hủy khi nhả sớm / di chuyển;
//    click theo sau bị nuốt 1 lần) hoặc nút "Thông tin" khi đang chọn quân;
//  - nhấn giữ thẻ thần thú → drawer thần thú, click theo sau bị nuốt;
//  - v0.10.1: desktop cũng như mobile — click quân không tự mở drawer,
//    xem thông tin bằng nút ⓘ (nhấn giữ chỉ có trên mobile).
// jsdom không có layout thật: nhận diện viewport qua stub matchMedia.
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

/** Ép viewport: mobile = matchMedia('(max-width: 820px)') khớp. */
function stubViewport(mobile: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches: query.includes('max-width: 820px') ? mobile : false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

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
    '<button id="tfBtn">Biến hình</button><button id="infoBtn" hidden>Thông tin</button>' +
    '<button id="convertBtn">⚡2 → 🔮1</button>' +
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

function moveKeys(view: BoardView): string[] {
  return [...view.element.querySelectorAll('.cell.move')].map(
    (el) => `${(el as HTMLElement).dataset.c},${(el as HTMLElement).dataset.r}`,
  );
}

/** Sự kiện pointer tối thiểu cho jsdom (board.ts chỉ đọc clientX/clientY/target). */
function pEvt(
  type: string,
  x = 0,
  y = 0,
): MouseEvent {
  return new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
}

type P = [slug: string, side: Side, c: number, r: number];

function bmState(normals: P[], spiritM = 0): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = normals.map(([slug, side, c, r], i) => ({
    id: `${side}:${slug}:${i}`,
    slug,
    side,
    kind: 'normal' as const,
    c,
    r,
  }));
  return { ...base, pieces, spirit: { m: spiritM, o: 0 } };
}

describe('mobile — tap quân là thao tác chơi, KHÔNG mở drawer', () => {
  it('tap quân mình → quân được chọn + ô đích sáng, drawer đóng; tap ô đích → đi quân thật', async () => {
    stubViewport(true);
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState([
        ['ho', 'm', 1, 10],
        ['voi', 'o', 8, 0],
      ]),
    );
    await tick();
    const tok = tokAt(view, 10, 1);
    tok.click();
    expect(tok.classList.contains('sel')).toBe(true);
    expect(moveKeys(view).sort()).toEqual(['0,10', '1,9', '2,10']);
    expect(view.drawer.isOpen).toBe(false); // bottom sheet KHÔNG che bàn
    // Đi quân tiếp bình thường
    (view.cells[9]![1] as HTMLElement).click();
    await tick();
    expect(game.getState().turn).toBe('o');
    expect(view.drawer.isOpen).toBe(false);
  });

  it('tap quân ĐỊCH (chưa tới lượt) → drawer vẫn đóng, không đổi lựa chọn', async () => {
    stubViewport(true);
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState([
        ['ho', 'm', 1, 10],
        ['voi', 'o', 8, 0],
      ]),
    );
    await tick();
    tokAt(view, 0, 8).click(); // Voi Đỏ
    expect(view.drawer.isOpen).toBe(false);
    expect(moveKeys(view)).toEqual([]);
  });
});

describe('mobile — nhấn giữ mở drawer, click theo sau bị nuốt', () => {
  it('giữ ~450ms trên quân mình → drawer mở đúng quân; nhả tay + click KHÔNG chọn quân', async () => {
    stubViewport(true);
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState([
        ['ho', 'm', 1, 10],
        ['voi', 'o', 8, 0],
      ]),
    );
    await tick();
    const tok = tokAt(view, 10, 1);
    tok.dispatchEvent(pEvt('pointerdown'));
    await tick(540); // quá ngưỡng nhấn giữ
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('ho');
    // Nhả tay: trình duyệt bắn click ngay sau pointerup — phải bị nuốt
    window.dispatchEvent(pEvt('pointerup'));
    tok.click();
    await tick();
    expect(tok.classList.contains('sel')).toBe(false);
    expect(moveKeys(view)).toEqual([]);
    expect(view.drawer.isOpen).toBe(true); // drawer không bị cú click nuốt đóng mất
  });

  it('nhả tay SỚM (< 450ms) → không mở drawer; tap sau đó chọn quân bình thường', async () => {
    stubViewport(true);
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState([
        ['ho', 'm', 1, 10],
        ['voi', 'o', 8, 0],
      ]),
    );
    await tick();
    const tok = tokAt(view, 10, 1);
    tok.dispatchEvent(pEvt('pointerdown'));
    await tick(120);
    window.dispatchEvent(pEvt('pointerup'));
    await tick(520);
    expect(view.drawer.isOpen).toBe(false);
    tok.click();
    expect(tok.classList.contains('sel')).toBe(true);
    expect(view.drawer.isOpen).toBe(false);
  });

  it('đang giữ mà DI CHUYỂN ngón (bắt đầu kéo) → hủy nhấn giữ, drawer không mở', async () => {
    stubViewport(true);
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState([
        ['ho', 'm', 1, 10],
        ['voi', 'o', 8, 0],
      ]),
    );
    await tick();
    const tok = tokAt(view, 10, 1);
    tok.dispatchEvent(pEvt('pointerdown', 100, 100));
    await tick(80);
    window.dispatchEvent(pEvt('pointermove', 140, 100)); // lệch 40px > ngưỡng 10px
    await tick(520);
    expect(view.drawer.isOpen).toBe(false);
    window.dispatchEvent(pEvt('pointerup', 140, 100));
  });
});

describe('mobile — nút "Thông tin" trong thanh tác vụ', () => {
  it('chọn quân → nút hiện; bấm nút → drawer mở đúng quân; đóng drawer xong chơi tiếp không kẹt', async () => {
    stubViewport(true);
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState([
        ['ho', 'm', 1, 10],
        ['voi', 'o', 8, 0],
      ]),
    );
    await tick();
    const infoBtn = $('infoBtn') as HTMLButtonElement;
    expect(infoBtn.hidden).toBe(false); // v0.10.0: nút ⓘ luôn hiện ngoài bàn
    expect(infoBtn.disabled).toBe(true); // chưa có quân đích → mờ
    tokAt(view, 10, 1).click();
    expect(infoBtn.disabled).toBe(false); // đã chọn quân → bấm được
    infoBtn.click();
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('ho');
    // Đóng bằng nút × của drawer → KHÔNG bỏ chọn quân (v0.10.0)
    (view.drawer.element.querySelector('.drawer-close') as HTMLElement).click();
    expect(view.drawer.isOpen).toBe(false);
    expect(tokAt(view, 10, 1).classList.contains('sel')).toBe(true);
    // Chơi tiếp ngay: click ô đích đi quân bình thường
    (view.cells[9]![1] as HTMLElement).click();
    await tick();
    expect(game.getState().turn).toBe('o');
  });
});

describe('mobile — thẻ thần thú: nhấn giữ xem thông tin, tap vẫn là luồng triệu hồi', () => {
  it('nhấn giữ thẻ Rùa khả dụng → drawer thần thú mở; click theo sau bị nuốt (không vào chọn ô triệu hồi)', async () => {
    stubViewport(true);
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState(
        [
          ['ho', 'm', 1, 10],
          ['voi', 'o', 8, 0],
        ],
        30, // 🔮 Xanh đủ triệu hồi Rùa (12)
      ),
    );
    await tick();
    const slot = document.querySelector(
      '#legendSlots .lgslot[data-species="rua-co-dai"]',
    ) as HTMLButtonElement;
    expect(slot).not.toBeNull();
    expect(slot.classList.contains('avail')).toBe(true);
    slot.dispatchEvent(pEvt('pointerdown'));
    await tick(540);
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('rua-co-dai');
    slot.dispatchEvent(pEvt('pointerup'));
    slot.click(); // click theo sau nhấn giữ — phải bị nuốt
    await tick();
    // Không vào chế độ chọn ô triệu hồi: không ô nào bị tô sáng chọn đích
    expect(view.element.querySelectorAll('.cell.tgt')).toHaveLength(0);
    expect(view.drawer.isOpen).toBe(true);
  });
});

describe('desktop — v0.10.1 click quân không tự mở drawer', () => {
  it('click quân mình → chỉ chọn quân, drawer đóng; nút ⓘ mở/đóng drawer quân chọn', async () => {
    stubViewport(false);
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState([
        ['ho', 'm', 1, 10],
        ['voi', 'o', 8, 0],
      ]),
    );
    await tick();
    const tok = tokAt(view, 10, 1);
    tok.click();
    expect(tok.classList.contains('sel')).toBe(true);
    // v0.10.1: drawer KHÔNG tự bung khi click quân trên desktop nữa
    expect(view.drawer.isOpen).toBe(false);
    // Nút ⓘ hiện cả trên desktop, bấm để mở/đóng drawer quân chọn
    const infoBtn = $('infoBtn') as HTMLButtonElement;
    expect(infoBtn.hidden).toBe(false);
    expect(infoBtn.disabled).toBe(false);
    infoBtn.click();
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('ho');
    infoBtn.click();
    expect(view.drawer.isOpen).toBe(false);
    expect(tok.classList.contains('sel')).toBe(true); // đóng không bỏ chọn
    // Nhấn giữ trên desktop KHÔNG đổi hành vi (không có đường long-press)
    view.drawer.close();
    tok.dispatchEvent(pEvt('pointerdown'));
    await tick(540);
    expect(view.drawer.isOpen).toBe(false);
    window.dispatchEvent(pEvt('pointerup'));
  });
});
