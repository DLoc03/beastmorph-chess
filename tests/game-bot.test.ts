// Test GĐ4 — chế độ Người vs Máy ở tầng UI: hộp thoại Ván mới (chọn đối thủ +
// mức máy), người cầm Xanh đi trước, máy (Đỏ) tự đáp qua BotClient (jsdom không
// có Web Worker nên đi đường fallback luồng chính — cùng hàm chooseBotTurn),
// hoàn tác lùi 1 CẶP nước.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBoard, type BoardView } from '../src/ui/board';
import { createGame, type GameController } from '../src/ui/game';

beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

function buildFreshGame(withDialog = false): { view: BoardView; game: GameController } {
  document.body.innerHTML =
    '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span></div>' +
    '<div id="logpanel"><button id="logToggle" aria-expanded="true">Nhật ký nước đi</button><ol id="movelog"></ol></div>' +
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>' +
    '<div id="banner" hidden><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
    (withDialog
      ? '<div id="ngdlg" hidden>' +
        '<label><input type="radio" name="ng-opp" value="human" checked> 2 người</label>' +
        '<label><input type="radio" name="ng-opp" value="bot"> Người vs Máy</label>' +
        '<fieldset id="ngLevelFs" hidden>' +
        '<label><input type="radio" name="ng-level" value="de"> Dễ</label>' +
        '<label><input type="radio" name="ng-level" value="vua" checked> Vừa</label>' +
        '<label><input type="radio" name="ng-level" value="kho"> Khó</label>' +
        '</fieldset>' +
        '<label><input type="radio" name="ng-mode" value="classic" checked> Cổ điển</label>' +
        '<label><input type="radio" name="ng-mode" value="beastmorph"> Beastmorph</label>' +
        '<button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>'
      : '<div id="ngdlg" hidden><button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>') +
    '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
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

/** Chờ điều kiện đúng (bot trả nước là bất đồng bộ: animation + Worker/fallback). */
async function waitFor(cond: () => boolean, timeoutMs = 8000): Promise<void> {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > timeoutMs) throw new Error('Chờ quá lâu — điều kiện không đạt');
    await new Promise((r) => setTimeout(r, 25));
  }
}

const logCount = (): number => document.querySelectorAll('#movelog li').length;

describe('chế độ Người vs Máy (GĐ4)', () => {
  it('người đi 1 nước → máy (Đỏ) tự đáp 1 nước, lượt quay về Xanh', async () => {
    const { view, game } = buildFreshGame();
    game.startVsBot('classic', 'kho');
    expect(document.getElementById('turnText')?.textContent).toBe('Lượt của Xanh');
    tokAt(view, 10, 1).click(); // chọn Hổ Xanh
    (view.cells[9]![1] as HTMLElement).click(); // Hổ lên (1,9)
    await waitFor(() => logCount() === 2);
    const st = game.getState();
    expect(st.turn).toBe('m');
    expect(st.ply).toBe(2);
    const items = document.querySelectorAll('#movelog li');
    expect(items[1]?.textContent).toContain('Đỏ');
    expect(document.getElementById('turnText')?.textContent).toBe('Lượt của Xanh');
  });

  it('hoàn tác ở chế độ vs Máy lùi 1 CẶP nước (về thế khai cuộc)', async () => {
    const { view, game } = buildFreshGame();
    game.startVsBot('classic', 'kho');
    tokAt(view, 10, 1).click();
    (view.cells[9]![1] as HTMLElement).click();
    await waitFor(() => logCount() === 2);
    (document.getElementById('undoBtn') as HTMLButtonElement).click();
    const st = game.getState();
    expect(st.ply).toBe(0);
    expect(st.turn).toBe('m');
    expect(logCount()).toBe(0);
    expect(document.getElementById('turnText')?.textContent).toBe('Lượt của Xanh');
  });

  it('hộp thoại Ván mới: chọn Người vs Máy hiện mức máy, Bắt đầu vào ván vs Máy', async () => {
    const { view, game } = buildFreshGame(true);
    (document.getElementById('newGameBtn') as HTMLButtonElement).click();
    expect((document.getElementById('ngdlg') as HTMLElement).hidden).toBe(false);
    const botRadio = document.querySelector(
      'input[name="ng-opp"][value="bot"]',
    ) as HTMLInputElement;
    botRadio.click();
    expect((document.getElementById('ngLevelFs') as HTMLElement).hidden).toBe(false);
    (document.querySelector('input[name="ng-level"][value="kho"]') as HTMLInputElement).click();
    (document.getElementById('ngStart') as HTMLButtonElement).click();
    expect((document.getElementById('ngdlg') as HTMLElement).hidden).toBe(true);
    // Ván vs Máy: người đi rồi máy phải tự đáp
    tokAt(view, 10, 1).click();
    (view.cells[9]![1] as HTMLElement).click();
    await waitFor(() => logCount() === 2);
    expect(game.getState().turn).toBe('m');
  });
});
