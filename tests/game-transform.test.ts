// Test nối UI ↔ engine (GĐ2): chế độ Beastmorph — thanh năng lượng ⚡, nút Biến hình +
// menu hình dạng, ô đích vàng kim, nước biến hình thật, kiệt sức, hoàn tác khôi phục.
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

const tick = () => new Promise((r) => setTimeout(r, 30));
const $ = (id: string) => document.getElementById(id);

function tokAt(view: BoardView, row: number, col: number): HTMLElement {
  const tok = view.cells[row]![col]!.querySelector('.tok');
  if (!tok) throw new Error(`Không có quân ở hàng ${row}, cột ${col}`);
  return tok as HTMLElement;
}

function cellKeys(view: BoardView, selector: string): string[] {
  return [...view.element.querySelectorAll(selector)].map(
    (el) => `${(el as HTMLElement).dataset.c},${(el as HTMLElement).dataset.r}`,
  );
}

type P = [slug: string, side: Side, c: number, r: number];

/** State Beastmorph dựng sẵn: Hổ Xanh (4,8) với ⚡6, Chó Xanh (0,8), Mèo Đỏ (0,2). */
function craftedState(): GameState {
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
  return { ...base, pieces, energy: { m: 10, o: 0 } }; // v0.5: Mã giá ⚡10 (trước ⚡8)
}

describe('chế độ Beastmorph (GĐ2)', () => {
  it('mặc định Cổ điển: panel năng lượng ẩn; mở Ván mới chọn Beastmorph thì panel hiện, ⚡ = 0/12', () => {
    const { game } = buildFreshGame();
    expect(($('energyPanel') as HTMLElement).hidden).toBe(true);
    ($('newGameBtn') as HTMLButtonElement).click();
    const radio = document.querySelector(
      'input[name="ng-mode"][value="beastmorph"]',
    ) as HTMLInputElement;
    radio.checked = true;
    ($('ngStart') as HTMLButtonElement).click();
    expect(game.getState().mode).toBe('beastmorph');
    expect(($('energyPanel') as HTMLElement).hidden).toBe(false);
    expect($('enumM')?.textContent).toBe('0/12');
    expect($('enumO')?.textContent).toBe('0/12');
    expect(($('ebarM') as HTMLElement).querySelectorAll('i.on')).toHaveLength(0);
    // Chưa chọn quân / chưa đủ ⚡ → nút Biến hình khóa
    expect(($('tfBtn') as HTMLButtonElement).disabled).toBe(true);
  });

  it('luồng biến hình: chọn quân → menu hình (Xe/Pháo khóa ở ⚡10) → ô vàng kim → đi thật, ⚡ về 0, có kiệt sức + nhật ký', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(craftedState());
    expect($('enumM')?.textContent).toBe('10/12');
    expect(($('ebarM') as HTMLElement).querySelectorAll('i.on')).toHaveLength(10);

    tokAt(view, 8, 4).click(); // chọn Hổ Xanh (4,8)
    const tfBtn = $('tfBtn') as HTMLButtonElement;
    expect(tfBtn.disabled).toBe(false);
    tfBtn.click();
    const menu = $('tfmenu') as HTMLElement;
    expect(menu.hidden).toBe(false);
    const opts = [...menu.querySelectorAll('button.tf-opt')];
    expect(opts).toHaveLength(12); // v0.5: 12 hình (bỏ Kim, thêm Sĩ/Alfil/Vua/Tượng tướng/Hương Xa)
    const byText = (t: string) => opts.find((b) => b.textContent?.includes(t))!;
    expect((byText('Mã (cờ vua)') as HTMLButtonElement).disabled).toBe(false);
    expect((byText('Xe') as HTMLButtonElement).disabled).toBe(true); // cần ⚡12 (v0.3)
    expect((byText('Pháo') as HTMLButtonElement).disabled).toBe(true);

    (byText('Mã (cờ vua)') as HTMLButtonElement).click();
    expect(menu.hidden).toBe(true);
    const gold = cellKeys(view, '.cell.move.tf');
    expect(gold).toContain('5,6'); // Hổ nhảy Mã tới (5,6)
    expect(cellKeys(view, '.cell.move:not(.tf)')).toHaveLength(0); // ô thường đã thay bằng ô vàng

    (view.cells[6]![5] as HTMLElement).click(); // bấm ô đích (5,6)
    await tick();
    const st = game.getState();
    expect(st.pieces.find((p) => p.slug === 'ho')).toMatchObject({ c: 5, r: 6 });
    expect(st.energy.m).toBe(0);
    expect($('enumM')?.textContent).toBe('0/12');
    expect(st.exhausted).toContain(st.pieces.find((p) => p.slug === 'ho')!.id);
    // Huy hiệu kiệt sức "z" trên token Hổ ở ô mới
    expect(tokAt(view, 6, 5).classList.contains('exhausted')).toBe(true);
    expect(tokAt(view, 6, 5).querySelector('.exh')?.textContent).toBe('z');
    // Nhật ký ghi nước biến hình
    const items = document.querySelectorAll('#movelog li');
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain('biến hình Mã');
    expect(items[0]?.textContent).toContain('(4,8) → (5,6)');
    expect($('turnText')?.textContent).toBe('Lượt của Đỏ');
  });

  it('hoàn tác sau biến hình khôi phục ⚡, vị trí quân và xóa kiệt sức', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(craftedState());
    tokAt(view, 8, 4).click();
    ($('tfBtn') as HTMLButtonElement).click();
    const opt = [...document.querySelectorAll('#tfmenu button.tf-opt')].find((b) =>
      b.textContent?.includes('Mã (cờ vua)'),
    ) as HTMLButtonElement;
    opt.click();
    (view.cells[6]![5] as HTMLElement).click();
    await tick();
    expect(game.getState().energy.m).toBe(0);
    ($('undoBtn') as HTMLButtonElement).click();
    const st = game.getState();
    expect(st.energy.m).toBe(10);
    expect(st.exhausted).toHaveLength(0);
    expect(st.pieces.find((p) => p.slug === 'ho')).toMatchObject({ c: 4, r: 8 });
    expect(document.querySelectorAll('#movelog li')).toHaveLength(0);
    expect($('enumM')?.textContent).toBe('10/12');
    expect(tokAt(view, 8, 4).classList.contains('exhausted')).toBe(false);
  });

  it('chọn quân kiệt sức: không hiện ô đi và nút Biến hình bị khóa', async () => {
    const { view, game } = buildFreshGame();
    const s = craftedState();
    const hoId = s.pieces.find((p) => p.slug === 'ho')!.id;
    // Giả lập: Hổ vừa biến hình ở lượt trước — giờ là lượt Xanh và Hổ đang kiệt sức, ⚡ đã tích lại 10
    game.loadState({ ...s, exhausted: [hoId] });
    tokAt(view, 8, 4).click();
    expect(cellKeys(view, '.cell.move')).toHaveLength(0);
    expect(($('tfBtn') as HTMLButtonElement).disabled).toBe(true);
    expect(($('tfBtn') as HTMLButtonElement).title).toContain('kiệt sức');
  });
});
