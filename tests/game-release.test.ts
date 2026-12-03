// Test hoàn thiện GĐ5 (phát hành v0.1.0):
// - Băng rôn kết thúc ván hiện đúng phe thắng + LÝ DO từ engine (WinnerInfo.reason)
//   và ghi data-winner để CSS nhuộm màu glitch theo phe.
// - Nút Âm thanh lưu lựa chọn vào localStorage và khôi phục khi tạo ván mới
//   (mô phỏng mở lại trang).
// Môi trường jsdom như các test UI khác.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createInitialState, type GameState } from '../src/engine';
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
    '<div id="banner" hidden><div class="bk">KẾT THÚC VÁN</div><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
    '<div id="ngdlg" hidden><button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>' +
    '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
    '<button id="sndBtn" aria-pressed="true">Âm thanh: bật</button></div>';
  const board = document.getElementById('board')!;
  const view = buildBoard(board);
  const game = createGame(view);
  return { view, game };
}

/** Nạp một state đã có kết quả thắng để banner kết thúc ván hiện lên. */
function loadEndedGame(winner: GameState['winner']): GameController {
  const { game } = buildFreshGame();
  const s = createInitialState('classic');
  s.winner = winner;
  game.loadState(s);
  return game;
}

beforeEach(() => {
  localStorage.clear();
});

describe('băng rôn thắng/thua (GĐ5)', () => {
  it('Xanh thắng do vào hang: hiện "XANH THẮNG" + lý do + data-winner="m"', () => {
    loadEndedGame({ winner: 'm', reason: 'den' });
    const banner = document.getElementById('banner')!;
    expect(banner.hidden).toBe(false);
    expect(banner.dataset.winner).toBe('m');
    expect(document.getElementById('bannerTitle')?.textContent).toBe('XANH THẮNG');
    expect(document.getElementById('bannerReason')?.textContent).toContain(
      'vào hang đối phương',
    );
  });

  it('Đỏ thắng do đối phương hết quân: hiện "ĐỎ THẮNG" + lý do + data-winner="o"', () => {
    loadEndedGame({ winner: 'o', reason: 'no-pieces' });
    const banner = document.getElementById('banner')!;
    expect(banner.hidden).toBe(false);
    expect(banner.dataset.winner).toBe('o');
    expect(document.getElementById('bannerTitle')?.textContent).toBe('ĐỎ THẮNG');
    expect(document.getElementById('bannerReason')?.textContent).toContain(
      'hết quân thường',
    );
  });

  it('Hòa do hết giới hạn lượt: hiện "HÒA" + lý do kèm tổng cấp hai phe', () => {
    loadEndedGame({ winner: 'draw', reason: 'turn-limit' });
    const banner = document.getElementById('banner')!;
    expect(banner.hidden).toBe(false);
    expect(banner.dataset.winner).toBe('draw');
    expect(document.getElementById('bannerTitle')?.textContent).toBe('HÒA');
    expect(document.getElementById('bannerReason')?.textContent).toContain('Xanh');
    expect(document.getElementById('bannerReason')?.textContent).toContain('Đỏ');
  });
});

describe('nút Âm thanh lưu localStorage (GĐ5)', () => {
  it('tắt âm thanh → lưu "off"; tạo game mới (mở lại trang) vẫn tắt', () => {
    buildFreshGame();
    const btn = document.getElementById('sndBtn') as HTMLButtonElement;
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    btn.click();
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.textContent).toBe('Âm thanh: tắt');
    expect(localStorage.getItem('beastmorph.sound')).toBe('off');

    // Tạo lại toàn bộ DOM + controller như khi mở lại trang
    buildFreshGame();
    const btn2 = document.getElementById('sndBtn') as HTMLButtonElement;
    expect(btn2.getAttribute('aria-pressed')).toBe('false');
    expect(btn2.textContent).toBe('Âm thanh: tắt');

    btn2.click();
    expect(btn2.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('beastmorph.sound')).toBe('on');
  });
});
