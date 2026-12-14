// Test drawer thông tin quân (bổ sung sau GĐ0 theo yêu cầu chủ dự án):
// nội dung drawer đúng theo loài/phe/loại quân. v0.10.1: bấm quân KHÔNG
// tự mở drawer nữa (Nguyen báo drawer tự bung gây bất tiện) — drawer chỉ
// mở qua nút ⓘ ngoài bàn / nhấn giữ mobile; test nội dung mở trực tiếp
// bằng view.drawer.open().
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBoard, buildPiece, type BoardView } from '../src/ui/board';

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

function chipTexts(drawerEl: HTMLElement): string[] {
  return [...drawerEl.querySelectorAll('.sec-captures .chip')].map((c) => c.textContent ?? '');
}

function tokAt(view: BoardView, row: number, col: number): HTMLElement {
  const tok = view.cells[row]![col]!.querySelector('.tok');
  if (!tok) throw new Error(`Không có quân ở hàng ${row}, cột ${col}`);
  return tok as HTMLElement;
}

describe('drawer thông tin quân thường', () => {
  it('Hổ phe Xanh: mở drawer, cấp 6, ăn được Báo/Chó/Sói/Mèo/Chuột — không có Voi/Sư tử', () => {
    const { view } = buildFreshBoard();
    tokAt(view, 10, 1).click(); // Hổ phe Xanh theo startPosition_CONFIRM
    // v0.10.1: bấm quân chỉ chọn, drawer KHÔNG tự mở
    expect(view.drawer.isOpen).toBe(false);
    view.drawer.open('ho', 'm');
    const drawer = view.drawer.element;
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('ho');
    expect(drawer.querySelector('h2')?.textContent).toBe('Hổ');
    expect(drawer.querySelector('.meta')?.textContent).toContain('Cấp 6');
    expect(drawer.querySelector('.meta')?.textContent).toContain('Phe Xanh');
    const img = drawer.querySelector('.drawer-art') as HTMLImageElement;
    expect(img.getAttribute('src')).toContain('ho_back_m.png');
    const chips = chipTexts(drawer);
    for (const name of ['Báo', 'Chó', 'Sói', 'Mèo', 'Chuột']) {
      expect(chips.some((t) => t.startsWith(name))).toBe(true);
    }
    expect(chips.some((t) => t.startsWith('Voi'))).toBe(false);
    expect(chips.some((t) => t.startsWith('Sư tử'))).toBe(false);
    // Có mục mô tả và biến hình đủ 12 hình dạng (v0.5: bỏ Kim; thêm Sĩ/Alfil/Vua/Tượng tướng/Hương Xa)
    expect(drawer.textContent).toContain('Mô tả');
    expect(drawer.textContent).toContain('Biến hình');
    for (const f of ['Tốt vua (cờ vua)', 'Tốt (cờ tướng)', 'Sĩ (cờ tướng)', 'Alfil (Voi cổ)', 'Đam (cờ đam)', 'Vua (cờ vua)', 'Tượng (cờ tướng)', 'Mã cờ vua', 'Hương Xa (Shogi)', 'Tượng cờ vua', 'Xe', 'Pháo cờ tướng']) {
      expect(drawer.textContent).toContain(f);
    }
    expect(drawer.textContent).not.toContain('Mã cờ tướng');
    expect(drawer.textContent).not.toContain('Kim Tướng');
  });

  it('Chuột: danh sách ăn được có Voi (luật đặc biệt) và ghi chú nước/bờ', () => {
    const { view } = buildFreshBoard();
    tokAt(view, 8, 7).click(); // Chuột phe Xanh
    expect(view.drawer.isOpen).toBe(false); // v0.10.1: không tự mở
    view.drawer.open('chuot', 'm');
    const drawer = view.drawer.element;
    const chips = chipTexts(drawer);
    expect(chips.some((t) => t.startsWith('Voi'))).toBe(true);
    expect(chips.some((t) => t.startsWith('Chuột'))).toBe(true);
    expect(drawer.textContent).toContain('Chuột ăn được Voi');
    expect(drawer.textContent).toContain('dưới nước');
  });

  it('Voi: danh sách ăn được KHÔNG có Chuột', () => {
    const { view } = buildFreshBoard();
    tokAt(view, 8, 1).click(); // Voi phe Xanh
    expect(view.drawer.isOpen).toBe(false); // v0.10.1: không tự mở
    view.drawer.open('voi', 'm');
    const drawer = view.drawer.element;
    const chips = chipTexts(drawer);
    expect(chips.some((t) => t.startsWith('Chuột'))).toBe(false);
    expect(chips.some((t) => t.startsWith('Sư tử'))).toBe(true);
    expect(drawer.textContent).toContain('Voi không ăn được Chuột');
  });

  it('Sư tử phe Đỏ: drawer viền đỏ (side-o), ảnh front, ghi Phe Đỏ', () => {
    const { view } = buildFreshBoard();
    tokAt(view, 0, 1).click(); // Sư tử phe Đỏ
    expect(view.drawer.isOpen).toBe(false); // v0.10.1: không tự mở
    view.drawer.open('su-tu', 'o');
    const drawer = view.drawer.element;
    expect(drawer.classList.contains('side-o')).toBe(true);
    expect(drawer.querySelector('.meta')?.textContent).toContain('Phe Đỏ');
    const img = drawer.querySelector('.drawer-art') as HTMLImageElement;
    expect(img.getAttribute('src')).toContain('su-tu_front_o.png');
  });

  it('v0.10.1: bấm quân (kể cả đổi quân, bấm lại, bấm ô trống) không bao giờ tự mở drawer; nút × đóng drawer đã mở', () => {
    const { view } = buildFreshBoard();
    const ho = tokAt(view, 10, 1);
    ho.click();
    expect(view.drawer.isOpen).toBe(false);
    ho.click();
    expect(view.drawer.isOpen).toBe(false);
    // Đổi sang Báo phe Xanh (hàng 8, cột 5) — vẫn không tự mở
    ho.click();
    tokAt(view, 8, 5).click();
    expect(view.drawer.isOpen).toBe(false);
    // Bấm vào ô trống (hàng 0, cột 0) — vẫn đóng
    (view.cells[0]![0] as HTMLElement).click();
    expect(view.drawer.isOpen).toBe(false);
    // Drawer mở bằng đường chủ động (nút ⓘ/nhấn giữ gọi open) thì nút × đóng được
    view.drawer.open('ho', 'm');
    expect(view.drawer.isOpen).toBe(true);
    expect(view.drawer.currentSlug).toBe('ho');
    (view.drawer.element.querySelector('.drawer-close') as HTMLButtonElement).click();
    expect(view.drawer.isOpen).toBe(false);
  });
});

describe('drawer thông tin thần thú (v0.2)', () => {
  it('Rồng: Hệ Lửa (nhãn), giá 🔮25, tồn tại 5, Phun lửa diệt 8 ô xung quanh — KHÔNG còn Uy lực/khắc chế', () => {
    const { view } = buildFreshBoard();
    const cell = view.cells[5]![4]!; // ô đất trống ở hàng giữa
    cell.classList.add('occ');
    const tok = buildPiece('rong', 'm');
    cell.appendChild(tok);
    tok.click();
    expect(view.drawer.isOpen).toBe(false); // v0.10.1: không tự mở
    view.drawer.open('rong', 'm');
    const drawer = view.drawer.element;
    expect(view.drawer.isOpen).toBe(true);
    expect(drawer.querySelector('h2')?.textContent).toBe('Rồng');
    expect(drawer.querySelector('.meta')?.textContent).toContain('Hệ Lửa');
    const stats = [...drawer.querySelectorAll('.stat b')].map((b) => b.textContent);
    expect(stats.some((t) => t?.includes('25'))).toBe(true); // Giá 🔮 25
    expect(stats).toContain('5'); // Tồn tại 5 lượt (v0.2)
    expect(stats).toContain('Lửa'); // Hệ chỉ còn là nhãn
    expect(drawer.textContent).toContain('Cách đi & kỹ năng');
    expect(drawer.textContent).toContain('Phun lửa');
    expect(drawer.textContent).toContain('8 ô xung quanh');
    // v0.2: bỏ hẳn Uy lực và vòng khắc chế hệ
    expect(drawer.textContent).not.toContain('Uy lực');
    expect(drawer.textContent).not.toContain('Khắc chế');
    const img = drawer.querySelector('.drawer-art') as HTMLImageElement;
    expect(img.getAttribute('src')).toContain('rong_back_m.png');
  });
});
