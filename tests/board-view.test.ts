// Test v0.4.2: GÓC NHÌN BÀN CỜ — ghế Đỏ online phải thấy quân mình ở phía
// dưới (lật 180° bằng thứ tự hiển thị), ghế Xanh giữ nguyên. Tọa độ thật
// (dataset + cells[r][c]) và màu sắc không đổi; hình thú đổi hướng quay
// mặt (quân người xem = BACK, quân đối thủ = FRONT).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBoard, displayToReal, type BoardView } from '../src/ui/board';

// Nạp spectral-piece.js như index.html để có createPiece() toàn cục.
beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

function buildFreshBoard(): { board: HTMLElement; view: BoardView } {
  document.body.innerHTML =
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>';
  const board = document.getElementById('board')!;
  return { board, view: buildBoard(board) };
}

/** Các ô theo THỨ TỰ DOM (= thứ tự hiển thị trên lưới). */
function domCells(board: HTMLElement): HTMLElement[] {
  return [...board.querySelectorAll<HTMLElement>('.cell')];
}

function domIndexOf(board: HTMLElement, r: number, c: number): number {
  return domCells(board).findIndex(
    (el) => el.dataset.r === String(r) && el.dataset.c === String(c),
  );
}

function figSrc(tok: Element | null | undefined): string {
  return tok?.querySelector('.fig img')?.getAttribute('src') ?? '';
}

describe('displayToReal — ánh xạ thứ tự hiển thị → tọa độ thật', () => {
  it('góc nhìn Xanh: trùng khớp toàn bộ 99 ô', () => {
    for (let dr = 0; dr < 11; dr++) {
      for (let dc = 0; dc < 9; dc++) {
        expect(displayToReal('m', dr, dc, 11, 9)).toEqual({ r: dr, c: dc });
      }
    }
  });

  it('góc nhìn Đỏ: đảo 180° — hai góc hoán đổi, tâm bàn giữ nguyên, song ánh toàn phần', () => {
    expect(displayToReal('o', 0, 0, 11, 9)).toEqual({ r: 10, c: 8 });
    expect(displayToReal('o', 10, 8, 11, 9)).toEqual({ r: 0, c: 0 });
    expect(displayToReal('o', 5, 4, 11, 9)).toEqual({ r: 5, c: 4 });
    const seen = new Set<string>();
    for (let dr = 0; dr < 11; dr++) {
      for (let dc = 0; dc < 9; dc++) {
        const { r, c } = displayToReal('o', dr, dc, 11, 9);
        seen.add(`${r},${c}`);
      }
    }
    expect(seen.size).toBe(99);
  });
});

describe('setViewSide — lật góc nhìn bàn cờ', () => {
  it('mặc định: góc nhìn Xanh, ô (0,0) đầu lưới và ô (10,8) cuối lưới', () => {
    const { board, view } = buildFreshBoard();
    expect(view.getViewSide()).toBe('m');
    expect(board.classList.contains('view-o')).toBe(false);
    const cells = domCells(board);
    expect(cells).toHaveLength(99);
    expect([cells[0]!.dataset.r, cells[0]!.dataset.c]).toEqual(['0', '0']);
    expect([cells[98]!.dataset.r, cells[98]!.dataset.c]).toEqual(['10', '8']);
  });

  it('ghế Đỏ: thứ tự hiển thị đảo 180°, cells[][] vẫn đánh số theo tọa độ thật', () => {
    const { board, view } = buildFreshBoard();
    view.setViewSide('o');
    expect(view.getViewSide()).toBe('o');
    expect(board.classList.contains('view-o')).toBe(true);
    const cells = domCells(board);
    expect([cells[0]!.dataset.r, cells[0]!.dataset.c]).toEqual(['10', '8']);
    expect([cells[98]!.dataset.r, cells[98]!.dataset.c]).toEqual(['0', '0']);
    // Mảng cells luôn theo tọa độ thật bất kể góc nhìn
    expect(view.cells[2]![7]!.dataset.r).toBe('2');
    expect(view.cells[2]![7]!.dataset.c).toBe('7');
    expect(view.cells[2]![7]!.querySelector('.tok')?.getAttribute('data-piece')).toBe('voi');
  });

  it('ghế Đỏ: MỌI quân Đỏ khai cuộc nằm ở nửa dưới hiển thị, mọi quân Xanh ở nửa trên', () => {
    const { board, view } = buildFreshBoard();
    view.setViewSide('o');
    const cells = domCells(board);
    const idxOfTok = (side: string): number[] =>
      cells
        .map((el, i) => (el.querySelector(`.tok[data-side="${side}"]`) ? i : -1))
        .filter((i) => i >= 0);
    const redIdx = idxOfTok('o');
    const greenIdx = idxOfTok('m');
    expect(redIdx).toHaveLength(8);
    expect(greenIdx).toHaveLength(8);
    // Hàng hiển thị: Đỏ ở các hàng 6–10 (dưới), Xanh ở 0–4 (trên)
    for (const i of redIdx) expect(Math.floor(i / 9)).toBeGreaterThanOrEqual(6);
    for (const i of greenIdx) expect(Math.floor(i / 9)).toBeLessThanOrEqual(4);
    expect(Math.min(...redIdx)).toBeGreaterThan(Math.max(...greenIdx));
  });

  it('quay mặt: góc Xanh Đỏ=front/Xanh=back; góc Đỏ hoán đổi; về lại Xanh thì khôi phục', () => {
    const { view } = buildFreshBoard();
    const redVoi = () => view.cells[2]![7]!.querySelector('.tok');
    const greenHo = () => view.cells[10]![1]!.querySelector('.tok');
    expect(figSrc(redVoi())).toContain('_front_o.png');
    expect(figSrc(greenHo())).toContain('_back_m.png');
    view.setViewSide('o');
    expect(figSrc(redVoi())).toContain('_back_o.png');
    expect(figSrc(greenHo())).toContain('_front_m.png');
    view.setViewSide('m');
    expect(figSrc(redVoi())).toContain('_front_o.png');
    expect(figSrc(greenHo())).toContain('_back_m.png');
  });

  it('syncPieces ở góc nhìn Đỏ dựng đúng hướng ngay (kể cả thần thú)', () => {
    const { view } = buildFreshBoard();
    view.setViewSide('o');
    view.syncPieces([
      { slug: 'rong', side: 'o', c: 4, r: 5 },
      { slug: 'ho', side: 'm', c: 4, r: 4 },
    ]);
    expect(figSrc(view.cells[5]![4]!.querySelector('.tok'))).toContain('rong_back_o');
    expect(figSrc(view.cells[4]![4]!.querySelector('.tok'))).toContain('ho_front_m');
  });

  it('setViewSide cùng phía là no-op; dataset tọa độ thật không đổi sau nhiều lần lật', () => {
    const { board, view } = buildFreshBoard();
    view.setViewSide('m');
    expect(domIndexOf(board, 0, 0)).toBe(0);
    view.setViewSide('o');
    view.setViewSide('o');
    expect(domIndexOf(board, 10, 8)).toBe(0);
    expect(domIndexOf(board, 0, 0)).toBe(98);
    view.setViewSide('m');
    expect(domIndexOf(board, 0, 0)).toBe(0);
    expect(board.querySelectorAll('.cell')).toHaveLength(99);
    expect(board.querySelectorAll('.tok')).toHaveLength(16);
  });
});
