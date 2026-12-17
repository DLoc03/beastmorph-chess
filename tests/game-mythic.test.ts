// ============================================================
// v0.7.0 — UI chế độ THẦN THOẠI: bàn dựng 13×13 (169 ô), hộp thoại Ván
// mới có radio Thần Thoại và mở được ván than-thoai (24 quân), thanh
// thần thú khóa CỔ THẦN trước điểm chuyển và mở sau điểm chuyển.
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

function buildFreshGame(): { board: HTMLElement; view: BoardView; game: GameController } {
  document.body.innerHTML =
    '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span><span id="modeText"></span></div>' +
    '<div id="energyPanel" hidden>' +
    '<div class="erow o"><span class="elab">⚡ Đỏ</span><div class="ebar" id="ebarO"></div><span class="enum" id="enumO">0/12</span></div>' +
    '<div class="erow m"><span class="elab">⚡ Xanh</span><div class="ebar" id="ebarM"></div><span class="enum" id="enumM">0/12</span></div>' +
    '<div class="srow o"><div class="sbar"><i id="sfillO"></i></div><span class="snum" id="snumO">0/30</span></div>' +
    '<div class="srow m"><div class="sbar"><i id="sfillM"></i></div><span class="snum" id="snumM">0/30</span></div>' +
    '</div>' +
    '<div id="legendPanel" hidden><div id="legendTitle"></div><div id="legendSlots"></div></div>' +
    '<div id="logpanel"><button id="logToggle" aria-expanded="true">Nhật ký nước đi</button><ol id="movelog"></ol></div>' +
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>' +
    '<div id="banner" hidden><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
    '<div id="ngdlg" hidden>' +
    '<label><input type="radio" name="ng-mode" value="classic" checked> Cổ điển</label>' +
    '<label><input type="radio" name="ng-mode" value="beastmorph"> Beastmorph</label>' +
    '<label><input type="radio" name="ng-mode" value="than-thoai"> Thần Thoại</label>' +
    '<button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>' +
    '<div id="tfmenu" hidden></div>' +
    '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
    '<button id="tfBtn" disabled>Biến hình</button>' +
    '<button id="sndBtn" aria-pressed="true">Âm thanh: bật</button></div>';
  const board = document.getElementById('board')!;
  const view = buildBoard(board);
  const game = createGame(view);
  return { board, view, game };
}

const $ = (id: string) => document.getElementById(id);

describe('Thần Thoại — UI (v0.7.0)', () => {
  it('buildBoard dựng 99 ô ở chế độ thường; setBoardMode(than-thoai) dựng lại 169 ô + class mythic', () => {
    const { board, view } = buildFreshGame();
    expect(board.querySelectorAll('.cell')).toHaveLength(99);
    expect(board.classList.contains('mythic')).toBe(false);
    view.setBoardMode('than-thoai');
    expect(view.getBoardMode()).toBe('than-thoai');
    expect(board.querySelectorAll('.cell')).toHaveLength(169);
    expect(board.classList.contains('mythic')).toBe(true);
    expect(view.cells).toHaveLength(13);
    expect(view.cells[0]).toHaveLength(13);
    // 24 token khai cuộc Thần Thoại trên bàn
    expect(board.querySelectorAll('.tok')).toHaveLength(24);
    // Dựng lại về chế độ thường: 99 ô, 16 token
    view.setBoardMode('beastmorph');
    expect(board.querySelectorAll('.cell')).toHaveLength(99);
    expect(board.querySelectorAll('.tok')).toHaveLength(16);
  });

  it('hộp thoại Ván mới: chọn Thần Thoại → ván than-thoai 24 quân, nhãn chế độ đúng', () => {
    const { board, game } = buildFreshGame();
    ($('newGameBtn') as HTMLButtonElement).click();
    const radio = document.querySelector(
      'input[name="ng-mode"][value="than-thoai"]',
    ) as HTMLInputElement;
    expect(radio).not.toBeNull();
    radio.checked = true;
    ($('ngStart') as HTMLButtonElement).click();
    const s = game.getState();
    expect(s.mode).toBe('than-thoai');
    expect(s.pieces).toHaveLength(24);
    expect(board.querySelectorAll('.cell')).toHaveLength(169);
    expect($('modeText')?.textContent).toContain('Thần Thoại');
    expect(($('energyPanel') as HTMLElement).hidden).toBe(false);
  });

  it('thanh thần thú: Rồng bị KHÓA cổ thần trước điểm chuyển; mở khóa sau điểm chuyển', () => {
    const { game } = buildFreshGame();
    const base = createInitialState('than-thoai');
    const pieces: PieceState[] = [
      { id: 'm:cho:1', slug: 'cho', side: 'm' as Side, kind: 'normal', c: 0, r: 9 },
      { id: 'o:cho:1', slug: 'cho', side: 'o' as Side, kind: 'normal', c: 0, r: 2 },
    ];
    const locked: GameState = { ...base, pieces, spirit: { m: 30, o: 30 } };
    game.loadState(locked);
    const dragonSlot = document.querySelector(
      '#legendSlots .lgslot[data-species="rong"]',
    ) as HTMLElement;
    expect(dragonSlot).not.toBeNull();
    expect(dragonSlot.dataset.locked).toBe('ancient');
    expect(dragonSlot.querySelector('.st')?.textContent).toContain('cổ thần');
    // T-Rex (tầng thường) không bị khóa
    const trexSlot = document.querySelector(
      '#legendSlots .lgslot[data-species="t-rex"]',
    ) as HTMLElement;
    expect(trexSlot.dataset.locked).toBeUndefined();
    expect(trexSlot.classList.contains('avail')).toBe(true);

    const unlocked: GameState = { ...locked, escalated: true, escalatedPly: 5 };
    game.loadState(unlocked);
    const dragonSlot2 = document.querySelector(
      '#legendSlots .lgslot[data-species="rong"]',
    ) as HTMLElement;
    expect(dragonSlot2.dataset.locked).toBeUndefined();
    expect(dragonSlot2.classList.contains('avail')).toBe(true);
  });
});
