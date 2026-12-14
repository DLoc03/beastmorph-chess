// Test nối UI ↔ engine (GĐ1): chọn quân theo lượt, ô đi được từ engine, đi quân thật,
// chỉ báo lượt, nhật ký, hoàn tác, ván mới. Môi trường jsdom như test bàn cờ.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBoard, type BoardView } from '../src/ui/board';
import { createGame, type GameController } from '../src/ui/game';

beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

function buildFreshGame(): { view: BoardView; game: GameController } {
  document.body.innerHTML =
    '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span></div>' +
    '<div id="logpanel"><button id="logToggle" aria-expanded="true">Nhật ký nước đi</button><ol id="movelog"></ol></div>' +
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>' +
    '<div id="banner" hidden><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
    '<div id="ngdlg" hidden><button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>' +
    '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
    '<button id="infoBtn" disabled>Thông tin</button>' +
    '<button id="sndBtn" aria-pressed="true">Âm thanh: bật</button></div>';
  const board = document.getElementById('board')!;
  const view = buildBoard(board);
  const game = createGame(view);
  return { view, game };
}

const tick = () => new Promise((r) => setTimeout(r, 30));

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

describe('ván đấu 2 người cùng máy (GĐ1)', () => {
  it('chọn quân của phe tới lượt → ô đi được đúng engine; chỉ báo lượt là Xanh', () => {
    const { view } = buildFreshGame();
    expect(document.getElementById('turnText')?.textContent).toBe('Lượt của Xanh');
    tokAt(view, 10, 1).click(); // Hổ phe Xanh
    expect(moveKeys(view).sort()).toEqual(['0,10', '1,9', '2,10']);
    // v0.10.1: chọn quân KHÔNG tự mở drawer; bấm nút ⓘ mới mở đúng quân
    expect(view.drawer.isOpen).toBe(false);
    (document.getElementById('infoBtn') as HTMLButtonElement).click();
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('ho');
  });

  it('bấm ô đích → quân đi thật, đổi lượt, nhật ký có dòng', async () => {
    const { view, game } = buildFreshGame();
    tokAt(view, 10, 1).click();
    (view.cells[9]![1] as HTMLElement).click(); // Hổ lên (1,9)
    await tick();
    const st = game.getState();
    expect(st.turn).toBe('o');
    expect(st.pieces.find((p) => p.slug === 'ho' && p.side === 'm')).toMatchObject({
      c: 1,
      r: 9,
    });
    expect(document.getElementById('turnText')?.textContent).toBe('Lượt của Đỏ');
    const items = document.querySelectorAll('#movelog li');
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain('Hổ');
    expect(items[0]?.textContent).toContain('(1,10) → (1,9)');
    expect(tokAt(view, 9, 1).dataset.piece).toBe('ho');
  });

  it('bấm quân KHÔNG thuộc lượt đi → không hiện ô đi, drawer không tự mở; nút ⓘ mở đúng quân đó', async () => {
    const { view } = buildFreshGame();
    tokAt(view, 10, 1).click();
    (view.cells[9]![1] as HTMLElement).click();
    await tick();
    // Giờ là lượt Đỏ; bấm Báo phe Xanh (8,5)
    tokAt(view, 8, 5).click();
    expect(moveKeys(view)).toHaveLength(0);
    // v0.10.1: drawer không tự bung khi bấm quân địch/không thuộc lượt
    expect(view.drawer.isOpen).toBe(false);
    (document.getElementById('infoBtn') as HTMLButtonElement).click();
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('bao');
  });

  it('hoàn tác lùi đúng 1 nước; ván mới qua hộp thoại reset toàn bộ', async () => {
    const { view, game } = buildFreshGame();
    tokAt(view, 10, 1).click();
    (view.cells[9]![1] as HTMLElement).click();
    await tick();
    (document.getElementById('undoBtn') as HTMLButtonElement).click();
    const st = game.getState();
    expect(st.turn).toBe('m');
    expect(st.pieces.find((p) => p.slug === 'ho' && p.side === 'm')).toMatchObject({
      c: 1,
      r: 10,
    });
    expect(document.querySelectorAll('#movelog li')).toHaveLength(0);
    // Đi lại rồi mở Ván mới → bắt đầu lại từ đầu
    tokAt(view, 10, 1).click();
    (view.cells[9]![1] as HTMLElement).click();
    await tick();
    (document.getElementById('newGameBtn') as HTMLButtonElement).click();
    expect((document.getElementById('ngdlg') as HTMLElement).hidden).toBe(false);
    (document.getElementById('ngStart') as HTMLButtonElement).click();
    expect((document.getElementById('ngdlg') as HTMLElement).hidden).toBe(true);
    expect(game.getState().ply).toBe(0);
    expect(game.getState().pieces).toHaveLength(16);
    expect(document.querySelectorAll('#movelog li')).toHaveLength(0);
  });
});
