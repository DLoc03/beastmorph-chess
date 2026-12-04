// ============================================================
// v0.2.1 — TEST TỔNG LỰC mục 2: "quân thường có ăn được thần thú không?"
// Người chơi báo thấy Voi (thường) ăn Ma Mút (thần thú). Test này rà MỌI
// đường sinh nước ăn của engine: với mỗi loài quân thường × mỗi thần thú ×
// nhiều thế cờ (đất trống, thần thú đứng trên BẪY ĐỊCH — nơi cấp hiệu lực bị
// tính 0, thần thú kề sông, Thương Long giữa sông), khẳng định:
//   - canCapture(thường, thần thú) luôn false;
//   - movesForPiece / transformMovesForPiece (cả 7 hình) không chứa ô thần thú;
//   - legalActions (⚡ đầy 9) không có move/transform nào đáp xuống ô thần thú,
//     và Đam không nhảy QUA đầu thần thú;
//   - applyAction với nước ăn bịa đặt vào ô thần thú luôn ném lỗi.
// Kèm kiểm chứng dương (positive control): cùng hình học đó, quân thường VẪN
// ăn được quân THƯỜNG đứng trên bẫy địch (cấp 0) — để chắc test không "xanh
// giả" vì mọi nước ăn đều bị chặn. Cuối file: kiểm tra tầng UI (bấm chọn +
// bấm ô đích + ô đích sáng) không có đường vòng qua legalActions.
// ============================================================
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyAction,
  canCapture,
  createInitialState,
  legalActions,
  legendDef,
  movesForPiece,
  pieceAt,
  transformMovesForPiece,
  trapOwnerAt,
  TRANSFORM_TIERS,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';
import { buildBoard, type BoardView } from '../src/ui/board';
import { createGame, type GameController } from '../src/ui/game';

const NORMALS = ['voi', 'su-tu', 'ho', 'bao', 'cho', 'soi', 'meo', 'chuot'];
const LEGENDS = [
  'rong',
  'phuong-hoang',
  't-rex',
  'ma-mut-bang',
  'thuong-long',
  'rua-co-dai',
];
const FORMS = Object.keys(TRANSFORM_TIERS);

/** Quân dự phòng của phe Đỏ để ván không bị coi là kết thúc (hết quân thường). */
const SPARE_O = { c: 8, r: 0 };

function mkState(
  attackerSlug: string,
  ac: number,
  ar: number,
  legendSlug: string,
  lc: number,
  lr: number,
): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = [
    {
      id: 'm:atk',
      slug: attackerSlug,
      side: 'm',
      kind: 'normal',
      c: ac,
      r: ar,
    },
    {
      id: `o:legend:${legendSlug}`,
      slug: legendSlug,
      side: 'o',
      kind: 'legend',
      c: lc,
      r: lr,
      lifetimeLeft: legendDef(legendSlug)!.lifetime,
      capturesUsed: 0,
      skillsUsed: {},
      summonedPly: -1,
    },
    {
      id: 'o:spare',
      slug: 'meo',
      side: 'o',
      kind: 'normal',
      c: SPARE_O.c,
      r: SPARE_O.r,
    },
  ];
  return { ...base, turn: 'm', pieces, energy: { m: 9, o: 0 } };
}

/** Mọi khẳng định "không ăn được thần thú" cho 1 thế cờ cụ thể. */
function expectCannotCaptureLegend(
  state: GameState,
  atkPos: { c: number; r: number },
  legPos: { c: number; r: number },
): void {
  const atk = pieceAt(state, atkPos.c, atkPos.r)!;
  const leg = pieceAt(state, legPos.c, legPos.r)!;
  // 1) Hàm ăn quân gốc
  expect(canCapture(state, atk, leg)).toBe(false);
  // 2) Nước đi thường (gồm nhảy sông Sư tử/Hổ, Chuột bơi)
  expect(
    movesForPiece(state, atk).some((p) => p.c === legPos.c && p.r === legPos.r),
  ).toBe(false);
  // 3) Cả 7 hình biến hình: ô đích không phải ô thần thú…
  for (const form of FORMS) {
    const targets = transformMovesForPiece(state, atk, form);
    expect(
      targets.some((p) => p.c === legPos.c && p.r === legPos.r),
      `biến hình ${form} không được đáp lên ô thần thú`,
    ).toBe(false);
    // …và riêng Đam: không nhảy QUA ĐẦU thần thú (ô giữa = ô thần thú)
    if (form === 'dam') {
      for (const t of targets) {
        const dc = t.c - atkPos.c;
        const dr = t.r - atkPos.r;
        if (Math.abs(dc) === 2 && Math.abs(dr) === 2) {
          expect(
            atkPos.c + dc / 2 === legPos.c && atkPos.r + dr / 2 === legPos.r,
          ).toBe(false);
        }
      }
    }
  }
  // 4) legalActions tổng: không move/transform nào từ quân này đáp lên ô thần thú
  for (const a of legalActions(state)) {
    if (a.type !== 'move' && a.type !== 'transform') continue;
    if (a.from.c !== atkPos.c || a.from.r !== atkPos.r) continue;
    expect(a.to.c === legPos.c && a.to.r === legPos.r).toBe(false);
  }
  // 5) Bịa nước ăn thẳng vào ô thần thú → engine phải ném lỗi
  expect(() =>
    applyAction(state, {
      type: 'move',
      from: { c: atkPos.c, r: atkPos.r },
      to: { c: legPos.c, r: legPos.r },
    }),
  ).toThrow();
}

/** Các ô đặt quân công trong vùng lân cận (bán kính Chebyshev 2) của 1 ô. */
function around(c: number, r: number): { c: number; r: number }[] {
  const out: { c: number; r: number }[] = [];
  for (let cc = 0; cc < 9; cc++) {
    for (let rr = 0; rr < 11; rr++) {
      if (cc === c && rr === r) continue;
      if (cc === SPARE_O.c && rr === SPARE_O.r) continue;
      if (Math.max(Math.abs(cc - c), Math.abs(rr - r)) <= 2) out.push({ c: cc, r: rr });
    }
  }
  return out;
}

describe('tổng lực: quân thường KHÔNG ăn được thần thú (mọi loài × mọi thần thú)', () => {
  it('thế cờ ĐẤT TRỐNG (4,7): quân công quét TOÀN BÀN (99 ô)', () => {
    for (const legend of LEGENDS) {
      for (const slug of NORMALS) {
        for (let c = 0; c < 9; c++) {
          for (let r = 0; r < 11; r++) {
            if (c === 4 && r === 7) continue;
            if (c === SPARE_O.c && r === SPARE_O.r) continue;
            expectCannotCaptureLegend(mkState(slug, c, r, legend, 4, 7), { c, r }, { c: 4, r: 7 });
          }
        }
      }
    }
  });

  it('thế cờ BẪY ĐỊCH: thần thú ĐỎ đứng trên bẫy của XANH (cấp hiệu lực bị tính 0)', () => {
    // Tìm 1 ô bẫy của phe Xanh (m) trên bản đồ thật
    let trap: { c: number; r: number } | null = null;
    for (let c = 0; c < 9 && !trap; c++) {
      for (let r = 0; r < 11; r++) {
        if (trapOwnerAt(c, r) === 'm') {
          trap = { c, r };
          break;
        }
      }
    }
    expect(trap).not.toBeNull();
    for (const legend of LEGENDS) {
      for (const slug of NORMALS) {
        for (const pos of around(trap!.c, trap!.r)) {
          expectCannotCaptureLegend(
            mkState(slug, pos.c, pos.r, legend, trap!.c, trap!.r),
            pos,
            trap!,
          );
        }
      }
    }
  });

  it('thế cờ KỀ SÔNG (2,3): gồm Chuột dưới nước và Sư tử/Hổ nhảy sông', () => {
    for (const legend of LEGENDS) {
      for (const slug of NORMALS) {
        for (const pos of around(2, 3)) {
          expectCannotCaptureLegend(mkState(slug, pos.c, pos.r, legend, 2, 3), pos, { c: 2, r: 3 });
        }
        // Chuột Xanh bơi trong sông ngay cạnh bờ (2,4) — cũng không ăn lên bờ được thần thú
        expectCannotCaptureLegend(mkState(slug, 2, 4, legend, 2, 3), { c: 2, r: 4 }, { c: 2, r: 3 });
      }
    }
  });

  it('thế cờ THƯƠNG LONG GIỮA SÔNG (1,5): Chuột bơi kề cũng không ăn được', () => {
    for (const slug of NORMALS) {
      for (const pos of around(1, 5)) {
        expectCannotCaptureLegend(
          mkState(slug, pos.c, pos.r, 'thuong-long', 1, 5),
          pos,
          { c: 1, r: 5 },
        );
      }
    }
  });

  it('trường hợp người chơi báo: VOI × MA MÚT trên bẫy địch + kề bên', () => {
    // Ma Mút Đỏ đứng trên bẫy Xanh, Voi Xanh đứng kề mọi hướng
    let trap: { c: number; r: number } | null = null;
    for (let c = 0; c < 9 && !trap; c++) {
      for (let r = 0; r < 11; r++) {
        if (trapOwnerAt(c, r) === 'm') trap = { c, r };
      }
    }
    for (const pos of around(trap!.c, trap!.r)) {
      expectCannotCaptureLegend(
        mkState('voi', pos.c, pos.r, 'ma-mut-bang', trap!.c, trap!.r),
        pos,
        trap!,
      );
    }
  });
});

describe('kiểm chứng dương: cùng hình học, ăn quân THƯỜNG vẫn hoạt động', () => {
  function mkNormalTarget(
    atkSlug: string,
    ac: number,
    ar: number,
    defSlug: string,
    dc: number,
    dr: number,
  ): GameState {
    const base = createInitialState('beastmorph');
    const pieces: PieceState[] = [
      { id: 'm:atk', slug: atkSlug, side: 'm', kind: 'normal', c: ac, r: ar },
      { id: 'o:def', slug: defSlug, side: 'o', kind: 'normal', c: dc, r: dr },
      { id: 'o:spare', slug: 'meo', side: 'o', kind: 'normal', c: SPARE_O.c, r: SPARE_O.r },
      { id: 'm:spare', slug: 'meo', side: 'm', kind: 'normal', c: 0, r: 10 },
    ];
    return { ...base, turn: 'm', pieces, energy: { m: 9, o: 0 } };
  }

  it('Voi ĂN ĐƯỢC Báo ĐỎ đứng trên bẫy Xanh (cấp hiệu lực 0) — bẫy vẫn tính với quân thường', () => {
    let trap: { c: number; r: number } | null = null;
    for (let c = 0; c < 9 && !trap; c++) {
      for (let r = 0; r < 11; r++) {
        if (trapOwnerAt(c, r) === 'm') trap = { c, r };
      }
    }
    const t = trap!;
    // Ô kề trực giao đầu tiên của bẫy để đặt Voi
    const adj = [
      { c: t.c + 1, r: t.r },
      { c: t.c - 1, r: t.r },
      { c: t.c, r: t.r + 1 },
      { c: t.c, r: t.r - 1 },
    ].find((p) => p.c >= 0 && p.c < 9 && p.r >= 0 && p.r < 11)!;
    const s = mkNormalTarget('voi', adj.c, adj.r, 'bao', t.c, t.r);
    expect(canCapture(s, pieceAt(s, adj.c, adj.r)!, pieceAt(s, t.c, t.r)!)).toBe(true);
    const s2 = applyAction(s, { type: 'move', from: adj, to: t });
    expect(pieceAt(s2, t.c, t.r)?.slug).toBe('voi');
  });

  it('biến hình Xe của Mèo ĂN ĐƯỢC Voi địch (quân thường) — biến hình vẫn ăn thường', () => {
    const s = mkNormalTarget('meo', 4, 8, 'voi', 4, 5);
    expect(
      transformMovesForPiece(s, pieceAt(s, 4, 8)!, 'xe').some(
        (p) => p.c === 4 && p.r === 5,
      ),
    ).toBe(true);
  });

  it('chiều ngược vẫn nguyên: thần thú ĂN ĐƯỢC quân thường (Ma Mút đáp lên Voi)', () => {
    const s = mkState('voi', 4, 6, 'ma-mut-bang', 4, 7);
    const sO: GameState = { ...s, turn: 'o' };
    const acts = legalActions(sO).filter(
      (a) => a.type === 'move' && a.from.c === 4 && a.from.r === 7 && a.to.c === 4 && a.to.r === 6,
    );
    expect(acts.length).toBeGreaterThan(0);
    const s2 = applyAction(sO, acts[0]!);
    expect(pieceAt(s2, 4, 6)?.slug).toBe('ma-mut-bang');
  });
});

// ============================================================
// Tầng UI: chọn Voi → ô của Ma Mút KHÔNG sáng; bấm thẳng vào Ma Mút →
// không có nước đi nào xảy ra (không đường vòng qua legalActions).
// ============================================================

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
    '<div id="legendPanel" hidden><div class="lgt" id="legendTitle"></div><div id="legendSlots"></div></div>' +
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

function uiState(legendSlug: string, lifetime: number): GameState {
  const base = createInitialState('beastmorph');
  const pieces: PieceState[] = [
    { id: 'm:voi', slug: 'voi', side: 'm' as Side, kind: 'normal', c: 4, r: 7 },
    {
      id: `o:legend:${legendSlug}`,
      slug: legendSlug,
      side: 'o' as Side,
      kind: 'legend',
      c: 4,
      r: 6,
      lifetimeLeft: lifetime,
      capturesUsed: 0,
      skillsUsed: {},
      summonedPly: -1,
    },
    { id: 'o:meo', slug: 'meo', side: 'o' as Side, kind: 'normal', c: 8, r: 0 },
    { id: 'm:meo', slug: 'meo', side: 'm' as Side, kind: 'normal', c: 0, r: 10 },
  ];
  return { ...base, turn: 'm', pieces, energy: { m: 9, o: 0 } };
}

describe('UI: Voi không ăn được thần thú qua bấm chọn / bấm ô đích', () => {
  it('MA MÚT kề bên: AURA BĂNG làm Voi đứng im hoàn toàn — không ô đích nào, bấm Ma Mút cũng không đi', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(uiState('ma-mut-bang', 6));
    await tick();
    tokAt(view, 7, 4).click(); // chọn Voi Xanh (4,7) — đang kề Ma Mút
    const moveCells = [...view.element.querySelectorAll('.cell.move')].map(
      (el) => `${(el as HTMLElement).dataset.c},${(el as HTMLElement).dataset.r}`,
    );
    // Voi bị aura băng của Ma Mút đóng băng: KHÔNG có ô đích nào (kể cả ô Ma Mút)
    expect(moveCells).toEqual([]);
    tokAt(view, 6, 4).click(); // bấm thẳng vào Ma Mút
    await tick();
    const s = game.getState();
    expect(pieceAt(s, 4, 7)?.slug).toBe('voi'); // Voi vẫn ở nguyên chỗ
    expect(pieceAt(s, 4, 6)?.slug).toBe('ma-mut-bang'); // Ma Mút còn nguyên
    expect(s.turn).toBe('m'); // chưa tốn lượt nào
  });

  it('RỒNG kề bên (không aura): Voi có ô đi khác nhưng ô Rồng không sáng; bấm vào Rồng → state không đổi', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(uiState('rong', 5));
    await tick();
    tokAt(view, 7, 4).click(); // chọn Voi Xanh (4,7)
    const moveCells = [...view.element.querySelectorAll('.cell.move')].map(
      (el) => `${(el as HTMLElement).dataset.c},${(el as HTMLElement).dataset.r}`,
    );
    expect(moveCells.length).toBeGreaterThan(0); // Voi vẫn có nước đi khác
    expect(moveCells).not.toContain('4,6'); // ô Rồng KHÔNG nằm trong ô đích
    tokAt(view, 6, 4).click(); // bấm thẳng vào Rồng (đường bấm ô đích)
    await tick();
    const s = game.getState();
    expect(pieceAt(s, 4, 7)?.slug).toBe('voi');
    expect(pieceAt(s, 4, 6)?.slug).toBe('rong');
    expect(s.turn).toBe('m');
  });
});
