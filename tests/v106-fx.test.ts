// ============================================================
// v0.10.6 (luồng A) — hiệu ứng hình ảnh thần thú đã duyệt trên demo:
//  1. Phượng: quầng lửa + 3 khiên lông vũ xoay quỹ đạo ellipse.
//  2. Rừng Ngưu Lộc: mọc từng ô từ tâm cụm; đồng minh buff '+1' xanh.
//  3. Lửa Rồng mẫu B: canvas phủ bàn, bùng theo hàng, nạn nhân tan hạt;
//     ô cháy kéo dài lửa âm ỉ trên canvas, bỏ emoji 🔥, giữ số lượt.
//  4. Rùa: vòm mai đá phủ 3×3 + khiên đá tĩnh + vòng đất đá.
// Test ở tầng board (cấu trúc DOM) + tầng game (forestBuff 3 nguồn,
// bẫy địch thắng rừng, vòm Rùa từ state). Chuyển động thật kiểm bằng
// trình duyệt; jsdom không có canvas 2d nên chỉ khẳng định canvas tồn
// tại và không ném lỗi.
// ============================================================
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createInitialState,
  legendDef,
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

function buildFreshBoard(): { board: HTMLElement; view: BoardView } {
  document.body.innerHTML =
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>';
  const board = document.getElementById('board')!;
  return { board, view: buildBoard(board) };
}

function tokAt(view: BoardView, r: number, c: number): HTMLElement {
  const tok = view.cells[r]![c]!.querySelector(':scope > .tok');
  if (!tok) throw new Error(`Không có token ở (${c},${r})`);
  return tok as HTMLElement;
}

describe('v0.10.6 — token: Phượng / Rừng / Rùa phân biệt rõ', () => {
  it('guarded: quầng lửa + vòng lửa + đúng 3 khiên lông vũ, pha --ph theo tọa độ', () => {
    const { view } = buildFreshBoard();
    view.syncPieces([
      { slug: 'ho', side: 'm', c: 4, r: 8, guarded: true },
      { slug: 'cho', side: 'm', c: 2, r: 8 },
    ]);
    const tok = tokAt(view, 8, 4);
    expect(tok.classList.contains('guarded')).toBe(true);
    const grd = tok.querySelector('.grd')!;
    expect(grd.querySelector('.grd-aura')).not.toBeNull();
    expect(grd.querySelector('.grd-ring')).not.toBeNull();
    const shields = grd.querySelectorAll('.grd-shield');
    expect(shields).toHaveLength(3);
    expect(shields[0]!.querySelector('svg')).not.toBeNull();
    // Pha xác định: dựng lại token cùng ô → cùng --ph (không nhảy loạn).
    const ph1 = (grd as HTMLElement).style.getPropertyValue('--ph');
    view.syncPieces([{ slug: 'ho', side: 'm', c: 4, r: 8, guarded: true }]);
    const ph2 = (
      tokAt(view, 8, 4).querySelector('.grd') as HTMLElement
    ).style.getPropertyValue('--ph');
    expect(ph1).not.toBe('');
    expect(ph2).toBe(ph1);
    // Quân không bảo hộ không có khiên xoay.
    view.syncPieces([{ slug: 'cho', side: 'm', c: 2, r: 8 }]);
    expect(tokAt(view, 8, 2).querySelector('.grd')).toBeNull();
  });

  it('forestBuff: huy hiệu +1 + quầng xanh, không icon thú; auraProtected: khiên đá tĩnh + vòng đất', () => {
    const { view } = buildFreshBoard();
    view.syncPieces([
      { slug: 'soi', side: 'm', c: 3, r: 7, forestBuff: true },
      { slug: 'cho', side: 'm', c: 5, r: 7, auraProtected: true },
    ]);
    const buffTok = tokAt(view, 7, 3);
    expect(buffTok.classList.contains('forest-buff')).toBe(true);
    expect(buffTok.querySelector('.forestbadge')?.textContent).toBe('+1');
    expect(buffTok.querySelector('.forestglow')).not.toBeNull();
    expect(buffTok.querySelector('.grd')).toBeNull();
    expect(buffTok.querySelector('.stoneshield')).toBeNull();
    const auraTok = tokAt(view, 7, 5);
    expect(auraTok.querySelector('.auraring')).not.toBeNull();
    expect(auraTok.querySelector('.stoneshield svg')).not.toBeNull();
    expect(auraTok.querySelector('.forestbadge')).toBeNull();
  });
});

describe('v0.10.6 — mặt đất: rừng mọc, vòm Rùa, lửa canvas', () => {
  const forest3x3 = (cc: number, cr: number, side: Side) =>
    [-1, 0, 1].flatMap((dc) =>
      [-1, 0, 1].map((dr) => ({ c: cc + dc, r: cr + dr, side })),
    );

  it('rừng mới mọc từng ô từ tâm (delay tăng theo khoảng cách); sync đầu/reset không mọc', () => {
    const { view } = buildFreshBoard();
    // Sync đầu tiên có rừng sẵn (nạp state/reconnect) → không mọc.
    view.syncFieldEffects({
      burning: [],
      flooded: [],
      createdForest: forest3x3(4, 5, 'm'),
    });
    expect(view.element.querySelectorAll('.forestov.grow')).toHaveLength(0);
    // Rừng biến mất rồi xuất hiện cụm mới → mọc, tâm delay nhỏ nhất.
    view.syncFieldEffects({ burning: [], flooded: [], createdForest: [] });
    view.syncFieldEffects({
      burning: [],
      flooded: [],
      createdForest: forest3x3(4, 5, 'm'),
    });
    const grown = view.element.querySelectorAll('.forestov.grow');
    expect(grown).toHaveLength(9);
    const delayOf = (r: number, c: number): number =>
      parseFloat(
        (
          view.cells[r]![c]!.querySelector('.forestov') as HTMLElement
        ).style.getPropertyValue('--gd'),
      );
    expect(delayOf(5, 4)).toBeLessThan(delayOf(4, 3));
    expect(delayOf(4, 3)).toBeGreaterThan(0);
    // Reset (ván mới/reconnect) → sync ngay với state thật có rừng sẵn
    // thì không phát lại mọc (đúng trình tự resetInteraction→syncBoard).
    view.resetFieldEffectTracking();
    view.syncFieldEffects({
      burning: [],
      flooded: [],
      createdForest: forest3x3(4, 5, 'm'),
    });
    expect(view.element.querySelectorAll('.forestov.grow')).toHaveLength(0);
  });

  it('vòm mai đá phủ quanh Rùa (3 lớp), auraov nhẹ vẫn giữ bên dưới', () => {
    const { view } = buildFreshBoard();
    view.syncFieldEffects({
      burning: [],
      flooded: [],
      aura: forest3x3(4, 9, 'm'),
      turtles: [{ c: 4, r: 9, side: 'm' }],
    });
    const dome = view.cells[9]![4]!.querySelector('.turtledome.m');
    expect(dome).not.toBeNull();
    expect(dome!.querySelector('.dome-fill')).not.toBeNull();
    expect(dome!.querySelector('.dome-wall')).not.toBeNull();
    expect(dome!.querySelector('.dome-rim')).not.toBeNull();
    expect(view.element.querySelectorAll('.auraov.m')).toHaveLength(9);
  });

  it('ô cháy: không emoji, giữ số lượt, canvas lửa phủ bàn; playDragonFire không ném lỗi', () => {
    const { view } = buildFreshBoard();
    view.syncFieldEffects({
      burning: [
        { c: 3, r: 5, turnsLeft: 2 },
        { c: 4, r: 5, turnsLeft: 1 },
      ],
      flooded: [],
    });
    expect(view.element.querySelector('.fireov .flame')).toBeNull();
    expect(view.element.textContent).not.toContain('🔥');
    expect(
      view.cells[5]![3]!.querySelector('.fireturns')?.textContent,
    ).toBe('2');
    expect(
      view.cells[5]![4]!.querySelector('.fireov')?.classList.contains('weak'),
    ).toBe(true);
    expect(view.element.querySelector('canvas.firefx')).not.toBeNull();
    expect(() =>
      view.playDragonFire(
        [
          { c: 3, r: 5 },
          { c: 4, r: 4 },
          { c: 5, r: 5 },
        ],
        { c: 4, r: 5 },
        [{ c: 3, r: 5, side: 'o' }],
      ),
    ).not.toThrow();
    // Dải dọc dài (33 ô) cũng an toàn.
    const strip = [-1, 0, 1].flatMap((dc) =>
      Array.from({ length: 11 }, (_, r) => ({ c: 4 + dc, r })).filter(
        (p) => !(p.c === 4 && p.r === 5),
      ),
    );
    expect(() =>
      view.playDragonFire(strip, { c: 4, r: 5 }, []),
    ).not.toThrow();
  });
});

// ===== Tầng game: forestBuff tính từ state thật =====

function buildFreshGame(): { view: BoardView; game: GameController } {
  document.body.innerHTML =
    '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span></div>' +
    '<div id="energyPanel" hidden>' +
    '<div class="erow o"><span class="elab">⚡ Đỏ</span><div class="ebar" id="ebarO"></div><span class="enum" id="enumO">0/12</span></div>' +
    '<div class="erow o"><span class="elab">🔮 Đỏ</span><div class="sbar"><i id="sfillO"></i></div><span class="enum" id="snumO"></span></div>' +
    '<div class="erow m"><span class="elab">⚡ Xanh</span><div class="ebar" id="ebarM"></div><span class="enum" id="enumM">0/12</span></div>' +
    '<div class="erow m"><span class="elab">🔮 Xanh</span><div class="sbar"><i id="sfillM"></i></div><span class="enum" id="snumM"></span></div>' +
    '</div>' +
    '<div id="legendPanel" hidden><div class="lgt" id="legendTitle"></div><div id="legendSlots"></div></div>' +
    '<div id="tfHints" hidden><div class="tfh-title">GỢI Ý BIẾN HÌNH — LƯỢT <span id="tfHintSide"></span></div><div id="tfHintList"></div></div>' +
    '<div id="legendTracker" hidden><div class="lgt-title">THẦN THÚ TRÊN BÀN</div><div id="legendTrackerList"></div></div>' +
    '<div id="toast" hidden><span id="toastText"></span></div>' +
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
    '<button id="infoBtn">Thông tin</button>' +
    '<button id="sndBtn" aria-pressed="true">Âm thanh: bật</button></div>';
  const board = document.getElementById('board')!;
  const view = buildBoard(board);
  const game = createGame(view);
  return { view, game };
}

type P = [slug: string, side: Side, c: number, r: number];
function gstate(
  normals: P[],
  legends: P[],
  extra?: Partial<GameState>,
): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = [
    ...normals.map(([slug, side, c, r], i) => ({
      id: `${side}:${slug}:${i}`,
      slug,
      side,
      kind: 'normal' as const,
      c,
      r,
    })),
    ...legends.map(([slug, side, c, r]) => ({
      id: `${side}:legend:${slug}`,
      slug,
      side,
      kind: 'legend' as const,
      c,
      r,
      lifetimeLeft: legendDef(slug)!.lifetime,
      capturesUsed: 0,
      skillsUsed: {},
      summonedPly: -1,
    })),
  ];
  return { ...base, turn: 'm', pieces, spirit: { m: 0, o: 0 }, ...extra };
}

describe('v0.10.6 — game tính forestBuff + vòm Rùa từ state', () => {
  it('+1 cho đồng minh trong rừng tạo / kề Ngưu Lộc; địch trong rừng và quân trên bẫy địch thì không', () => {
    const { view, game } = buildFreshGame();
    // Rừng tạo Xanh phủ (2..4, 6..8); Ngưu Lộc Xanh ở (6,8).
    const cells = [2, 3, 4].flatMap((c) => [6, 7, 8].map((r) => `${c},${r}`));
    game.loadState(
      gstate(
        [
          ['soi', 'm', 3, 7], // trong rừng tạo phe mình → +1
          ['ho', 'o', 2, 6], // địch đứng trong rừng Xanh → không
          ['cho', 'm', 6, 7], // kề Ngưu Lộc đồng minh → +1
          ['bao', 'o', 4, 9], // trên bẫy Xanh (bẫy địch) → không, dù kề…
          ['meo', 'm', 0, 10], // ngoài mọi nguồn → không
        ],
        [
          ['nguu-loc', 'm', 6, 8],
          ['rua-co-dai', 'o', 4, 1],
        ],
        {
          legendForests: [
            { legendId: 'm:legend:nguu-loc', side: 'm', cells },
            // Rừng Đỏ phủ ô bẫy (4,9): bẫy địch thắng rừng → vẫn không +1.
            { legendId: 'o:legend:nguu-loc', side: 'o', cells: ['4,9', '3,9', '5,9'] },
          ],
        },
      ),
    );
    expect(tokAt(view, 7, 3).querySelector('.forestbadge')).not.toBeNull();
    expect(tokAt(view, 6, 2).querySelector('.forestbadge')).not.toBeNull(); // v0.13.0: rừng Đỏ toàn bàn → Hổ Đỏ +1
    expect(tokAt(view, 7, 6).querySelector('.forestbadge')).not.toBeNull();
    expect(tokAt(view, 9, 4).querySelector('.forestbadge')).toBeNull();
    expect(tokAt(view, 10, 0).querySelector('.forestbadge')).not.toBeNull(); // v0.13.0: rừng Xanh toàn bàn
    // Thần thú không nhận huy hiệu +1.
    expect(tokAt(view, 8, 6).querySelector('.forestbadge')).toBeNull();
    // Vòm mai đá quanh Rùa Đỏ (4,1) + rừng tạo hiện lớp forestov.
    expect(view.cells[1]![4]!.querySelector('.turtledome.o')).not.toBeNull();
    expect(view.element.querySelectorAll('.forestov.m')).toHaveLength(9);
    // Nạp state (loadState) không phát mọc rừng.
    expect(view.element.querySelectorAll('.forestov.grow')).toHaveLength(0);
  });
});
