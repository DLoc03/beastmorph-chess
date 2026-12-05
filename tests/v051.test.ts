// Test v0.5.1 (E3): hình quân ĐÍCH thật trên figure khi biến hình + hiệu ứng
// biến hình ngắn (burst). Hai tầng:
//  1) Ánh xạ form → file hình (pieceInfo.formArtSrc) + board.syncPieces:
//     đang biến hình → figure là hình quân đích; kiệt sức vẫn giữ; Alfil/Kim
//     (chưa có thiết kế riêng) → giữ hình thú; không form → hình thú.
//  2) Luồng game thật (harness như game-transform.test.ts): biến hình Xe/Mã
//     qua UI → figure đổi sang hình đích và GIỮ qua lượt đối thủ (còn kiệt
//     sức) → chủ quân đi xong lượt kiệt sức → figure trở lại hình thú.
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
import { formArtSrc } from '../src/ui/pieceInfo';

beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

const tick = () => new Promise((r) => setTimeout(r, 30));
const $ = (id: string) => document.getElementById(id);

// ————————————————— Tầng 1: ánh xạ + board —————————————————

describe('formArtSrc — ánh xạ hình biến hình → hình quân đích', () => {
  it('đủ 11 hình có thiết kế đã duyệt', () => {
    expect(formArtSrc('xe')).toBe('assets/forms/xe.webp');
    expect(formArtSrc('tuong_CONFIRM')).toBe('assets/forms/tuong-vua.webp');
    expect(formArtSrc('ma-co-vua')).toBe('assets/forms/ma.webp');
    expect(formArtSrc('vua')).toBe('assets/forms/vua.webp');
    expect(formArtSrc('tot-vua')).toBe('assets/forms/tot-vua.webp');
    expect(formArtSrc('phao')).toBe('assets/forms/phao.webp');
    expect(formArtSrc('tuong-tuong')).toBe('assets/forms/tuong-tuong.webp');
    expect(formArtSrc('si')).toBe('assets/forms/si.webp');
    expect(formArtSrc('tot')).toBe('assets/forms/tot-tuong.webp');
    expect(formArtSrc('dam')).toBe('assets/forms/dam.webp');
    expect(formArtSrc('huong-xa')).toBe('assets/forms/huong-xa.webp');
  });

  it('Alfil + Kim legacy: chưa có thiết kế riêng → null (giữ hiển thị cũ)', () => {
    expect(formArtSrc('alfil')).toBeNull();
    expect(formArtSrc('kim')).toBeNull();
    expect(formArtSrc('khong-ton-tai')).toBeNull();
  });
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

function figSrc(view: BoardView, r: number, c: number): string {
  const img = view.cells[r]![c]!.querySelector('.tok .fig img');
  if (!img) throw new Error(`Không có figure ở (${c},${r})`);
  return img.getAttribute('src') ?? '';
}

describe('board.syncPieces — figure theo trạng thái biến hình', () => {
  it('đang biến hình (form=xe): figure là hình Xe, token mang class in-form', () => {
    const { view } = buildFreshBoard();
    view.syncPieces([{ slug: 'ho', side: 'm', c: 4, r: 5, form: 'xe' }]);
    expect(figSrc(view, 5, 4)).toBe('assets/forms/xe.webp');
    const tok = view.cells[5]![4]!.querySelector('.tok')!;
    expect(tok.classList.contains('in-form')).toBe(true);
    expect(
      view.cells[5]![4]!.querySelector('.tok .fig img')!.classList.contains('form-art'),
    ).toBe(true);
  });

  it('KIỆT SỨC vẫn giữ hình quân đích + huy hiệu z như cũ', () => {
    const { view } = buildFreshBoard();
    view.syncPieces([
      { slug: 'ho', side: 'm', c: 4, r: 5, form: 'ma-co-vua', exhausted: true },
    ]);
    expect(figSrc(view, 5, 4)).toBe('assets/forms/ma.webp');
    const tok = view.cells[5]![4]!.querySelector('.tok')!;
    expect(tok.classList.contains('exhausted')).toBe(true);
    expect(tok.querySelector('.exh')?.textContent).toBe('z');
  });

  it('hết kiệt sức (không còn form ở lần sync kế): figure trở lại hình thú', () => {
    const { view } = buildFreshBoard();
    view.syncPieces([{ slug: 'ho', side: 'm', c: 4, r: 5, form: 'xe' }]);
    expect(figSrc(view, 5, 4)).toBe('assets/forms/xe.webp');
    view.syncPieces([{ slug: 'ho', side: 'm', c: 4, r: 5 }]);
    expect(figSrc(view, 5, 4)).toContain('assets/animals/ho_');
  });

  it('Alfil: giữ nguyên hình thú + không gắn class in-form', () => {
    const { view } = buildFreshBoard();
    view.syncPieces([{ slug: 'ho', side: 'm', c: 4, r: 5, form: 'alfil' }]);
    expect(figSrc(view, 5, 4)).toContain('assets/animals/ho_');
    expect(view.cells[5]![4]!.querySelector('.tok')!.classList.contains('in-form')).toBe(false);
  });

  it('phe Đỏ mang hình: vẫn hình quân đích, fig giữ class phe o (glow/token phân phe)', () => {
    const { view } = buildFreshBoard();
    view.syncPieces([{ slug: 'bao', side: 'o', c: 4, r: 5, form: 'phao' }]);
    expect(figSrc(view, 5, 4)).toBe('assets/forms/phao.webp');
    const fig = view.cells[5]![4]!.querySelector('.tok .fig')!;
    expect(fig.classList.contains('o')).toBe(true);
  });

  it('flashTransform: hiệu ứng burst biến hình xuất hiện tại ô đích', () => {
    const { view } = buildFreshBoard();
    view.syncPieces([{ slug: 'ho', side: 'm', c: 4, r: 5, form: 'xe' }]);
    view.flashTransform(4, 5, 'xe');
    const burst = view.cells[5]![4]!.querySelector('.tf-burst');
    expect(burst).not.toBeNull();
    expect(burst!.querySelectorAll('.ring')).toHaveLength(2);
    expect(burst!.querySelector('.flash')).not.toBeNull();
    // Huy hiệu thoáng qua của cơ chế cũ vẫn chạy cùng
    expect(view.cells[5]![4]!.querySelector('.tok .tf-badge')).not.toBeNull();
  });
});

// ————————————————— Tầng 2: luồng game thật —————————————————

function buildFreshGame(): { view: BoardView; game: GameController } {
  document.body.innerHTML =
    '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span></div>' +
    '<div id="energyPanel" hidden>' +
    '<div class="erow o"><span class="elab">⚡ Đỏ</span><div class="ebar" id="ebarO"></div><span class="enum" id="enumO">0/9</span></div>' +
    '<div class="erow m"><span class="elab">⚡ Xanh</span><div class="ebar" id="ebarM"></div><span class="enum" id="enumM">0/9</span></div>' +
    '</div>' +
    '<div id="logpanel"><button id="logToggle" aria-expanded="true">Nhật ký nước đi</button><ol id="movelog"></ol></div>' +
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>' +
    '<div id="banner" hidden><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
    '<div id="ngdlg" hidden>' +
    '<label><input type="radio" name="ng-mode" value="classic" checked> Cổ điển</label>' +
    '<label><input type="radio" name="ng-mode" value="beastmorph"> Beastmorph</label>' +
    '<button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>' +
    '<div id="tfmenu" hidden></div>' +
    '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
    '<button id="tfBtn" disabled>Biến hình</button>' +
    '<button id="sndBtn" aria-pressed="true">Âm thanh: bật</button></div>';
  const board = document.getElementById('board')!;
  const view = buildBoard(board);
  const game = createGame(view);
  return { view, game };
}

function tokAt(view: BoardView, row: number, col: number): HTMLElement {
  const tok = view.cells[row]![col]!.querySelector('.tok');
  if (!tok) throw new Error(`Không có quân ở hàng ${row}, cột ${col}`);
  return tok as HTMLElement;
}

type P = [slug: string, side: Side, c: number, r: number];

/** Hổ Xanh (4,8) + Chó Xanh (0,8) + Mèo Đỏ (0,2); ⚡ Xanh tùy biến theo tham số. */
function craftedState(energy: number): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = (
    [
      ['ho', 'm', 4, 8],
      ['cho', 'm', 0, 8],
      ['meo', 'o', 0, 2],
    ] as P[]
  ).map(([slug, side, c, r], i) => ({
    id: `${side}:${slug}:${i}`,
    slug,
    side,
    kind: 'normal' as const,
    c,
    r,
  }));
  return { ...base, pieces, energy: { m: energy, o: 0 } };
}

function pickForm(view: BoardView, namePart: string): void {
  ($('tfBtn') as HTMLButtonElement).click();
  const opt = [...document.querySelectorAll('#tfmenu button.tf-opt')].find((b) =>
    b.textContent?.includes(namePart),
  ) as HTMLButtonElement;
  expect(opt, `không thấy lựa chọn hình "${namePart}"`).toBeTruthy();
  expect(opt.disabled).toBe(false);
  opt.click();
}

describe('luồng game — figure quân đích suốt vòng kiệt sức (v0.5.1)', () => {
  it('Hổ biến hình XE: figure thành Xe, giữ qua lượt Đỏ, hết kiệt sức thì về hình Hổ', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(craftedState(12));
    tokAt(view, 8, 4).click(); // chọn Hổ (4,8)
    pickForm(view, 'Xe');
    (view.cells[5]![4] as HTMLElement).click(); // Xe trượt lên (4,5)
    await tick();
    const st = game.getState();
    const ho = st.pieces.find((p) => p.slug === 'ho')!;
    expect(ho).toMatchObject({ c: 4, r: 5 });
    expect(st.exhausted).toContain(ho.id);
    // Ngay sau biến hình: figure là hình Xe + có burst tại ô
    expect(figSrc(view, 5, 4)).toBe('assets/forms/xe.webp');
    expect(view.cells[5]![4]!.querySelector('.tf-burst')).not.toBeNull();

    // Đỏ đi 1 nước (Mèo (0,2) → (0,3)) — Hổ vẫn kiệt sức, vẫn hình Xe
    tokAt(view, 2, 0).click();
    (view.cells[3]![0] as HTMLElement).click();
    await tick();
    expect(game.getState().exhausted).toContain(ho.id);
    expect(figSrc(view, 5, 4)).toBe('assets/forms/xe.webp');
    expect(tokAt(view, 5, 4).classList.contains('exhausted')).toBe(true);

    // Xanh đi quân KHÁC (Chó (0,8) → (1,8)) — Hổ hết kiệt sức, về hình thú
    tokAt(view, 8, 0).click();
    (view.cells[8]![1] as HTMLElement).click();
    await tick();
    expect(game.getState().exhausted).not.toContain(ho.id);
    expect(figSrc(view, 5, 4)).toContain('assets/animals/ho_');
    expect(tokAt(view, 5, 4).classList.contains('in-form')).toBe(false);
  });

  it('Hổ biến hình MÃ: figure thành hình Mã ngay sau nước biến hình', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(craftedState(10));
    tokAt(view, 8, 4).click();
    pickForm(view, 'Mã (cờ vua)');
    (view.cells[6]![5] as HTMLElement).click(); // Mã nhảy tới (5,6)
    await tick();
    expect(game.getState().pieces.find((p) => p.slug === 'ho')).toMatchObject({ c: 5, r: 6 });
    expect(figSrc(view, 6, 5)).toBe('assets/forms/ma.webp');
  });
});
