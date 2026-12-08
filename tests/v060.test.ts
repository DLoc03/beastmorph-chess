// ============================================================
// v0.6.0 — Thiết kế lại kỹ năng theo chốt Nguyen (2026-12-08):
//  Thương Long: GIỮ vùng diệt + dâng nước; THÊM trượt chéo không giới hạn
//  trong vùng nước + ăn tối đa 1 quân/lượt (đáp ăn trong nước hoặc ĐỚP quân
//  địch trên ô bờ tiếp giáp ô nước đứng cuối — action mang `endAt`).
//  Rồng: lửa dùng chung 1 lần (uses = 1, khóa chéo) — Đốt xung quanh (giữ
//  nguyên, có ô cháy) / đòn diện rộng suốt bàn (không ô cháy). v0.6.1
//  ĐÍNH CHÍNH đòn diện rộng: ĐƯỜNG THẲNG chọn hướng (dọc 11×3 / ngang
//  3×9), không phải thập tự như v0.6.0.
// ============================================================
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  isWaterCell,
  legendDef,
  legalActions,
  movesForPiece,
  pieceAt,
  type GameState,
  type MoveAction,
  type PieceState,
  type Side,
} from '../src/engine';
import { actionEquals } from '../src/online/room-core';
import { chooseBotTurn } from '../src/bot';
import { buildBoard, type BoardView } from '../src/ui/board';
import { createGame, type GameController } from '../src/ui/game';

type P = [slug: string, side: Side, c: number, r: number];
type LP = [
  slug: string,
  side: Side,
  c: number,
  r: number,
  extra?: Partial<PieceState>,
];

/** Dựng state Beastmorph như tests/legends.test.ts (lstate). */
function lstate(
  normals: P[],
  legends: LP[],
  turn: Side = 'm',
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
    ...legends.map(([slug, side, c, r, lex]) => ({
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
      ...lex,
    })),
  ];
  return { ...base, turn, pieces, spirit: { m: 0, o: 0 }, ...extra };
}

const SPARE: P[] = [
  ['voi', 'm', 0, 10],
  ['voi', 'o', 8, 0],
];

function piece(state: GameState, c: number, r: number): PieceState {
  const p = pieceAt(state, c, r);
  if (!p) throw new Error(`Không có quân ở (${c},${r})`);
  return p;
}

function targets(state: GameState, c: number, r: number): string[] {
  return movesForPiece(state, piece(state, c, r)).map((p) => `${p.c},${p.r}`);
}

function movesFrom(state: GameState, c: number, r: number): MoveAction[] {
  return legalActions(state).filter(
    (a): a is MoveAction =>
      a.type === 'move' && a.from.c === c && a.from.r === r,
  );
}

/** Hành động ĐỚP BỜ vào ô (c, r) của Thương Long ở (fc, fr), nếu có. */
function bankAction(
  state: GameState,
  fc: number,
  fr: number,
  c: number,
  r: number,
): MoveAction | undefined {
  return movesFrom(state, fc, fr).find((a) => a.to.c === c && a.to.r === r && a.endAt);
}

// ============================================================
// Thương Long — trượt chéo trong nước
// ============================================================

describe('v0.6 — Thương Long trượt chéo trong nước', () => {
  it('từ ô giữa nhánh L (1,5): trượt chéo tới (2,4) và (2,6); không vào ô đất', () => {
    const s = lstate(SPARE, [['thuong-long', 'm', 1, 5]], 'm');
    const t = targets(s, 1, 5);
    expect(t.sort()).toEqual(['2,4', '2,6']);
    // Các ô đất quanh đều không phải ô đích (kể cả ô bờ trống)
    for (const cell of ['0,4', '0,5', '0,6', '1,4', '3,5', '3,4', '3,6']) {
      expect(t).not.toContain(cell);
    }
  });

  it('trượt KHÔNG giới hạn ô khi nước nối dài (qua ô nước dâng của chính nó)', () => {
    const s = lstate(SPARE, [['thuong-long', 'm', 1, 5]], 'm', {
      floods: [
        { legendId: 'm:legend:thuong-long', cells: ['0,4', '0,6', '3,4'] },
      ],
    });
    const t = targets(s, 1, 5);
    expect(t).toContain('0,4'); // chéo xuống ô nước dâng
    expect(t).toContain('0,6');
    expect(t).toContain('2,4');
    // (3,4) là nước dâng nhưng KHÔNG nằm trên đường chéo từ (1,5) → không tới
    expect(t).not.toContain('3,4');
  });

  it('bị quân MÌNH trong nước chặn: ô đó và phần tia sau nó đều không tới được', () => {
    const s = lstate(
      [...SPARE, ['chuot', 'm', 2, 4]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    const t = targets(s, 1, 5);
    expect(t).not.toContain('2,4');
    expect(t).toContain('2,6'); // hướng chéo còn lại vẫn mở
  });

  it('địch trong nước ăn được → ô đó là ô đáp ăn và tia dừng tại đó', () => {
    const s = lstate(
      [...SPARE, ['chuot', 'o', 2, 4]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    const act = movesFrom(s, 1, 5).find((a) => a.to.c === 2 && a.to.r === 4);
    expect(act).toBeDefined();
    expect(act!.endAt).toBeUndefined(); // đáp ăn trong nước: đứng tại ô ăn
    const s2 = applyAction(s, act!);
    expect(s2.pieces.some((p) => p.slug === 'chuot' && p.side === 'o')).toBe(false);
    expect(s2.lostPieces.o).toContain('chuot');
    expect(piece(s2, 2, 4).slug).toBe('thuong-long'); // Thương Long đứng tại ô vừa ăn
  });

  it('địch trong nước được BẢO VỆ TUYỆT ĐỐI → chặn cứng, không ăn được', () => {
    const s = lstate(
      [...SPARE, ['chuot', 'o', 2, 4]],
      [
        ['thuong-long', 'm', 1, 5],
        ['phuong-hoang', 'o', 0, 0],
      ],
      'm',
    );
    const chuot = piece(s, 2, 4);
    const guarded: GameState = {
      ...s,
      pieces: s.pieces.map((p) =>
        p.id === chuot.id ? { ...p, guardedById: 'o:legend:phuong-hoang' } : p,
      ),
    };
    expect(targets(guarded, 1, 5)).not.toContain('2,4');
  });

  it('áp dụng nước trượt thường: Thương Long đổi vị trí trong nhánh, vùng diệt vẫn theo nhánh đó', () => {
    const s = lstate(
      [...SPARE, ['chuot', 'o', 1, 3]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    const act = movesFrom(s, 1, 5).find((a) => a.to.c === 2 && a.to.r === 4)!;
    const s2 = applyAction(s, act);
    expect(piece(s2, 2, 4).slug).toBe('thuong-long');
    // Lượt Đỏ: Chuột bước xuống sông nhánh L (1,4) → vùng diệt diệt ngay
    // dù Thương Long đã bơi sang ô (2,4) của cùng nhánh.
    const s3 = applyAction(s2, { type: 'move', from: { c: 1, r: 3 }, to: { c: 1, r: 4 } });
    expect(s3.pieces.some((p) => p.slug === 'chuot' && p.side === 'o')).toBe(false);
    expect(s3.lostPieces.o).toContain('chuot');
  });
});

// ============================================================
// Thương Long — ĐỚP LÊN BỜ (ăn bờ)
// ============================================================

describe('v0.6 — Thương Long đớp lên bờ', () => {
  it('đứng yên tại chỗ cũng đớp được quân địch trên ô bờ kề (8 hướng)', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 0, 5]], // bờ trái, kề chéo/ngang với (1,5)
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    const act = bankAction(s, 1, 5, 0, 5);
    expect(act).toBeDefined();
    expect(act!.endAt).toEqual({ c: 1, r: 5 }); // đứng yên — 0 bước trượt
    const s2 = applyAction(s, act!);
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(false);
    expect(s2.lostPieces.o).toContain('ho');
    expect(piece(s2, 1, 5).slug).toBe('thuong-long'); // vẫn ở dưới nước
  });

  it('trượt tới ô nước cuối rồi đớp: endAt là ô nước cuối, Thương Long không lên bờ', () => {
    const s = lstate(
      [...SPARE, ['bao', 'o', 3, 4]], // bờ kề ô nước (2,4)
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    const act = bankAction(s, 1, 5, 3, 4);
    expect(act).toBeDefined();
    expect(act!.endAt).toEqual({ c: 2, r: 4 });
    const s2 = applyAction(s, act!);
    expect(s2.pieces.some((p) => p.slug === 'bao')).toBe(false);
    expect(piece(s2, 2, 4).slug).toBe('thuong-long');
    expect(pieceAt(s2, 3, 4)).toBeUndefined(); // ô bờ trống — nó không đứng ở đó
  });

  it('chọn ô đứng ÍT BƯỚC TRƯỢT NHẤT; hòa bước thì theo thứ tự đọc (r, c)', () => {
    // Địch ở (0,4): kề cả ô đứng hiện tại (1,5) [0 bước] → endAt = (1,5)
    const s1 = lstate(
      [...SPARE, ['ho', 'o', 0, 4]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    expect(bankAction(s1, 1, 5, 0, 4)!.endAt).toEqual({ c: 1, r: 5 });
    // Địch ở (3,5): kề hai ô đứng (2,4) và (2,6) — cùng 1 bước → lấy (2,4)
    const s2 = lstate(
      [...SPARE, ['ho', 'o', 3, 5]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    expect(bankAction(s2, 1, 5, 3, 5)!.endAt).toEqual({ c: 2, r: 4 });
  });

  it('KHÔNG đớp được: quân không tiếp giáp ô nước đứng được / quân mình / quân được bảo vệ tuyệt đối', () => {
    // Quân địch ở (5,5) — giữa bàn, không kề ô nước nào Thương Long tới được
    const far = lstate(
      [...SPARE, ['ho', 'o', 5, 5]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    expect(bankAction(far, 1, 5, 5, 5)).toBeUndefined();
    expect(targets(far, 1, 5)).not.toContain('5,5');
    // Quân MÌNH trên bờ kề
    const own = lstate(
      [...SPARE, ['ho', 'm', 0, 5]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    expect(bankAction(own, 1, 5, 0, 5)).toBeUndefined();
    // Địch được hào quang Rùa bảo vệ (Rùa địch đứng kề nó trên bờ)
    const guarded = lstate(
      [...SPARE, ['ho', 'o', 0, 5]],
      [
        ['thuong-long', 'm', 1, 5],
        ['rua-co-dai', 'o', 0, 4],
      ],
      'm',
    );
    expect(bankAction(guarded, 1, 5, 0, 5)).toBeUndefined();
    // …nhưng chính con Rùa (không tự bảo vệ mình) thì đớp được
    expect(bankAction(guarded, 1, 5, 0, 4)).toBeDefined();
  });

  it('tối đa 1 quân/lượt: hai quân bờ ăn được là hai hành động RIÊNG; đi một cái là hết lượt', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 0, 5], ['bao', 'o', 3, 4]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    const a1 = bankAction(s, 1, 5, 0, 5);
    const a2 = bankAction(s, 1, 5, 3, 4);
    expect(a1).toBeDefined();
    expect(a2).toBeDefined();
    const s2 = applyAction(s, a1!);
    expect(s2.turn).toBe('o'); // hết lượt
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(false);
    expect(s2.pieces.some((p) => p.slug === 'bao')).toBe(true); // con còn lại nguyên vẹn
  });

  it('hành động đớp bờ qua được kiểm tra online (actionEquals sau vòng JSON)', () => {
    const s = lstate(
      [...SPARE, ['bao', 'o', 3, 4]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    const act = bankAction(s, 1, 5, 3, 4)!;
    const roundTripped = JSON.parse(JSON.stringify(act)) as MoveAction;
    expect(actionEquals(act, roundTripped)).toBe(true);
    // Server đối chiếu với legalActions: hành động trong legalActions khớp tuyệt đối
    const legal = legalActions(s).find(
      (a) => a.type === 'move' && actionEquals(a, roundTripped),
    );
    expect(legal).toBeDefined();
  });

  it('nước đớp bờ bịa (endAt sai) bị engine chặn', () => {
    const s = lstate(
      [...SPARE, ['bao', 'o', 3, 4]],
      [['thuong-long', 'm', 1, 5]],
      'm',
    );
    expect(() =>
      applyAction(s, {
        type: 'move',
        from: { c: 1, r: 5 },
        to: { c: 3, r: 4 },
        endAt: { c: 2, r: 6 }, // ô đứng đúng luật phải là (2,4)
      }),
    ).toThrow();
    // Đớp thẳng không qua nước (không endAt) cũng bị chặn
    expect(() =>
      applyAction(s, { type: 'move', from: { c: 1, r: 5 }, to: { c: 3, r: 4 } }),
    ).toThrow();
  });
});

// ============================================================
// Rồng — khóa chéo (bổ sung cho D1/D1b ở legends.test.ts)
// ============================================================

describe('v0.6.1 — Rồng khóa chéo ba lựa chọn lửa', () => {
  it('dùng ĐƯỜNG THẲNG trước → đốt xung quanh cũng bị khóa (hết sạch hành động phun)', () => {
    const s = lstate(SPARE, [['rong', 'm', 4, 5]], 'm');
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'ngang',
    });
    const rong = piece(s2, 4, 5);
    expect(rong.skillsUsed?.['phun-lua']).toBe(1);
    // Quay lại lượt của Xanh: không còn hành động phun nào
    const back = { ...s2, turn: 'm' as Side };
    expect(
      legalActions(back).some(
        (a) => a.type === 'skill' && a.skill === 'phun-lua',
      ),
    ).toBe(false);
  });

  it('đốt xung quanh giữ nguyên: thiêu 8 ô + ô cháy kéo dài như trước v0.6', () => {
    const s = lstate(
      [...SPARE, ['ho', 'o', 5, 5], ['voi', 'o', 4, 0]],
      [['rong', 'm', 4, 5]],
      'm',
    );
    const s2 = applyAction(s, {
      type: 'skill',
      at: { c: 4, r: 5 },
      skill: 'phun-lua',
      mode: 'vung-quanh',
    });
    expect(s2.pieces.some((p) => p.slug === 'ho')).toBe(false); // kề → thiêu
    expect(pieceAt(s2, 4, 0)).not.toBeUndefined(); // xa → đốt xung quanh không với tới (khác đường thẳng)
    expect(s2.burning).toHaveLength(8);
  });
});

// ============================================================
// Bot — dùng được khả năng mới ở mức hợp lý
// ============================================================

function lcg(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('v0.6 — bot dùng khả năng mới', () => {
  it('bot có Thương Long thì ĐỚP quân địch đứng kề bờ khi ăn được', () => {
    const s = lstate(
      [
        ['voi', 'm', 8, 5], // Voi Xanh đứng bờ phải — kề ô nước (7,4)/(7,6)
        ['meo', 'm', 0, 10],
        ['chuot', 'o', 8, 0],
      ],
      [['thuong-long', 'o', 6, 5]],
      'o',
    );
    const plan = chooseBotTurn(s, 'kho', {
      rng: lcg(3),
      depth: 2,
      maxThinkMs: 5000,
      randomness: 0,
    });
    expect(plan?.action.type).toBe('move');
    if (plan?.action.type === 'move') {
      expect(plan.action.to).toEqual({ c: 8, r: 5 }); // đớp Voi trên bờ
      const after = applyAction(s, plan.action);
      expect(after.pieces.some((p) => p.slug === 'voi' && p.side === 'm')).toBe(false);
      expect(piece(after, 7, 4).slug).toBe('thuong-long'); // đứng ở ô nước (7,4)
    }
  });

  it('bot có Rồng thì chọn ĐƯỜNG THẲNG theo hiệu quả ròng (dải dọc diệt Voi+Sư tử giá trị hơn dải ngang)', () => {
    const s = lstate(
      [
        ['voi', 'm', 3, 0], // dải dọc (cột 3–5)
        ['su-tu', 'm', 5, 2], // dải dọc
        ['bao', 'm', 0, 5], // dải ngang (hàng 4–6)
        ['ho', 'm', 8, 4], // dải ngang
        ['meo', 'm', 2, 9], // ngoài cả hai dải — Xanh vẫn còn quân sau đòn
        ['voi', 'o', 8, 0],
        ['chuot', 'o', 0, 10],
      ],
      [['rong', 'o', 4, 5]],
      'o',
    );
    const plan = chooseBotTurn(s, 'kho', {
      rng: lcg(5),
      depth: 2,
      maxThinkMs: 5000,
      randomness: 0,
    });
    expect(plan?.action).toMatchObject({
      type: 'skill',
      skill: 'phun-lua',
      mode: 'duong-thang',
      dir: 'doc',
    });
  });
});

// ============================================================
// UI — highlight nước đi Thương Long (cả hai góc nhìn ghế)
// ============================================================

beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

function buildFreshGame(): { view: BoardView; game: GameController } {
  document.body.innerHTML =
    '<div id="turnbar"><span id="turnDot"></span><span id="turnText"></span></div>' +
    '<div id="energyPanel" hidden>' +
    '<div class="erow o"><span class="elab">⚡ Đỏ</span><div class="ebar" id="ebarO"></div><span class="enum" id="enumO"></span></div>' +
    '<div class="erow o"><span class="elab">🔮 Đỏ</span><div class="sbar"><i id="sfillO"></i></div><span class="enum" id="snumO"></span></div>' +
    '<div class="erow m"><span class="elab">⚡ Xanh</span><div class="ebar" id="ebarM"></div><span class="enum" id="enumM"></span></div>' +
    '<div class="erow m"><span class="elab">🔮 Xanh</span><div class="sbar"><i id="sfillM"></i></div><span class="enum" id="snumM"></span></div>' +
    '</div>' +
    '<div id="legendPanel" hidden><div class="lgt" id="legendTitle"></div><div id="legendSlots"></div></div>' +
    '<div id="logpanel"><button id="logToggle" aria-expanded="true">Nhật ký nước đi</button><ol id="movelog"></ol></div>' +
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"><span class="corner tl"></span><span class="corner tr"></span>' +
    '<span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div>' +
    '</div></div></div>' +
    '<canvas id="fx"></canvas><div id="flash"></div>' +
    '<div id="sbanner"><div class="k">TRIỆU HỒI BÁ CHỦ</div><div class="n" id="sbName"></div><div class="d" id="sbInfo"></div></div>' +
    '<div id="banner" hidden><div class="bn" id="bannerTitle"></div><div class="bd" id="bannerReason"></div><button id="bannerNew">Ván mới</button></div>' +
    '<div id="ngdlg" hidden><button id="ngStart">Bắt đầu ván mới</button><button id="ngCancel">Hủy</button></div>' +
    '<div id="tfmenu" hidden></div><div id="skillbar" hidden></div>' +
    '<div id="ui"><button id="newGameBtn">Ván mới</button><button id="undoBtn">Hoàn tác</button>' +
    '<button id="tfBtn">Biến hình</button><button id="convertBtn">⚡2 → 🔮1</button>' +
    '<button id="skipBtn">Bỏ qua hiệu ứng</button><button id="slowBtn" aria-pressed="false">Quay chậm</button>' +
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

function cellMarked(view: BoardView, c: number, r: number): boolean {
  return view.cells[r]![c]!.classList.contains('move');
}

describe('v0.6 — UI highlight Thương Long', () => {
  it('góc Xanh: chọn Thương Long → sáng ô trượt chéo trong nước + ô bờ ăn được; bấm ô bờ là đớp thật', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      lstate(
        [...SPARE, ['ho', 'o', 0, 5]],
        [['thuong-long', 'm', 1, 5]],
        'm',
      ),
    );
    await tick();
    tokAt(view, 5, 1).click(); // chọn Thương Long (1,5)
    await tick();
    expect(cellMarked(view, 2, 4)).toBe(true); // ô nước trượt chéo
    expect(cellMarked(view, 2, 6)).toBe(true);
    expect(cellMarked(view, 0, 5)).toBe(true); // ô bờ ăn được (có Hổ Đỏ)
    expect(cellMarked(view, 3, 5)).toBe(false); // ô đất trống — không sáng
    tokAt(view, 5, 0).click(); // bấm vào Hổ trên bờ → đớp
    await tick();
    const s = game.getState();
    expect(s.pieces.some((p) => p.slug === 'ho')).toBe(false);
    expect(piece(s, 1, 5).slug).toBe('thuong-long'); // vẫn ở ô nước cũ
    expect(isWaterCell(s, 1, 5)).toBe(true);
  });

  it('góc Đỏ (bàn lật 180°): highlight + đớp bờ vẫn đúng tọa độ thật', async () => {
    const { view, game } = buildFreshGame();
    view.setViewSide('o');
    game.loadState(
      lstate(
        [
          ['voi', 'm', 8, 5],
          ['meo', 'm', 0, 10],
          ['chuot', 'o', 8, 0],
        ],
        [['thuong-long', 'o', 6, 5]],
        'o',
      ),
    );
    await tick();
    tokAt(view, 5, 6).click(); // chọn Thương Long Đỏ (6,5)
    await tick();
    expect(cellMarked(view, 7, 4)).toBe(true); // ô nước trượt chéo
    expect(cellMarked(view, 7, 6)).toBe(true);
    expect(cellMarked(view, 8, 5)).toBe(true); // ô bờ có Voi Xanh
    tokAt(view, 5, 8).click(); // đớp Voi trên bờ
    await tick();
    const s = game.getState();
    expect(s.pieces.some((p) => p.slug === 'voi' && p.side === 'm')).toBe(false);
    expect(piece(s, 7, 4).slug).toBe('thuong-long'); // đứng ở ô nước (7,4) theo luật tất định
  });
});
