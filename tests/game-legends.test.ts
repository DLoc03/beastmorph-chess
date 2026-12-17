// Test nối UI ↔ engine (GĐ3): thanh bá chủ + trạng thái, luồng triệu hồi qua click
// (chọn ô ở thanh bá chủ → ô xuất hiện sáng → bấm ô để triệu hồi), thanh kỹ năng,
// hiến tế, đổi 2⚡ → 1🔮. Môi trường jsdom: hiệu ứng triệu hồi không có canvas/WAAPI
// nên summonfx đặt quân ngay — luồng logic vẫn đi qua đúng đường FX.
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

type P = [slug: string, side: Side, c: number, r: number];
type LP = [slug: string, side: Side, c: number, r: number];

function bmState(
  normals: P[],
  legends: LP[] = [],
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
  return { ...base, pieces, spirit: { m: 0, o: 0 }, ...extra };
}

function tokAt(view: BoardView, row: number, col: number): HTMLElement {
  const tok = view.cells[row]![col]!.querySelector('.tok');
  if (!tok) throw new Error(`Không có quân ở hàng ${row}, cột ${col}`);
  return tok as HTMLElement;
}

function slot(species: string): HTMLButtonElement {
  const el = document.querySelector(`.lgslot[data-species="${species}"]`);
  if (!el) throw new Error(`Không có ô bá chủ ${species}`);
  return el as HTMLButtonElement;
}

/** v0.6.2: tập khóa "c,r" (tọa độ THẬT) của các ô đang mang class xem trước lửa 'fireprev'. */
function fireprevKeys(view: BoardView): Set<string> {
  const keys = new Set<string>();
  view.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.classList.contains('fireprev')) keys.add(`${c},${r}`);
    }),
  );
  return keys;
}

const SPARE: P[] = [
  ['voi', 'm', 0, 10],
  ['voi', 'o', 8, 0],
  ['meo', 'o', 8, 2],
];

describe('thanh bá chủ (GĐ3)', () => {
  it('đủ linh khí: ô khả dụng; thiếu: hiện số còn thiếu; đã gọi: gạch "đã dùng"', async () => {
    const { game } = buildFreshGame();
    game.loadState(
      bmState(SPARE, [], {
        spirit: { m: 20, o: 0 },
        summonedSpecies: { m: ['rua-co-dai'], o: [] },
      }),
    );
    await tick();
    expect(document.getElementById('legendPanel')!.hidden).toBe(false);
    expect(slot('t-rex').classList.contains('avail')).toBe(true); // giá 20, đủ
    expect(slot('rong').classList.contains('lack')).toBe(true); // giá 25
    expect(slot('rong').textContent).toContain('thiếu 8');
    expect(slot('rua-co-dai').classList.contains('used')).toBe(true);
    expect(slot('rua-co-dai').textContent).toContain('đã dùng');
    expect(document.getElementById('snumM')!.textContent).toBe('20/30');
  });

  it('thần thú đang trên bàn: viền vàng + tồn tại còn (⏳); ô khác bị khóa "đang có thần thú" — v0.2 bỏ "ăn còn"', async () => {
    const { game } = buildFreshGame();
    game.loadState(
      bmState(SPARE, [['t-rex', 'm', 4, 8]], {
        spirit: { m: 30, o: 0 },
        summonedSpecies: { m: ['t-rex'], o: [] },
      }),
    );
    await tick();
    const rex = slot('t-rex');
    expect(rex.classList.contains('onboard')).toBe(true);
    expect(rex.textContent).toContain('⏳ 7'); // T-Rex tồn tại 7 lượt từ v0.11.1
    expect(rex.textContent).not.toContain('ăn còn'); // maxCaptures đã xóa ở v0.2
    expect(slot('rong').textContent).toContain('đang có thần thoại');
    expect(slot('rong').disabled).toBe(true);
  });
});

describe('luồng triệu hồi qua click (GĐ3)', () => {
  it('bấm ô bá chủ khả dụng → ô xuất hiện sáng vàng → bấm ô → triệu hồi thật + nhật ký', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(bmState(SPARE, [], { spirit: { m: 30, o: 0 } }));
    await tick();
    slot('rong').click();
    const tgt = [...view.element.querySelectorAll('.cell.move.tgt')].map(
      (el) => `${(el as HTMLElement).dataset.c},${(el as HTMLElement).dataset.r}`,
    );
    expect(tgt.sort()).toEqual(['1,9', '7,9']);
    (view.cells[9]![1] as HTMLElement).click(); // tế đàn (1,9)
    await tick();
    const s = game.getState();
    const rong = s.pieces.find((p) => p.slug === 'rong');
    expect(rong).toMatchObject({ kind: 'legend', c: 1, r: 9 });
    expect(s.spirit.m).toBe(30 - 28);
    expect(s.turn).toBe('o');
    expect(tokAt(view, 9, 1).dataset.piece).toBe('rong');
    expect(document.getElementById('movelog')!.textContent).toContain(
      'triệu hồi Rồng tại (1,9)',
    );
  });
});

describe('thanh kỹ năng + hiến tế + đổi (GĐ3)', () => {
  it('chọn thần thú → nút kỹ năng hiện; bấm Phun lửa → CHỌN CHẾ ĐỘ (v0.6: 2 chế độ + ghi rõ khóa chéo) → Đốt xung quanh diệt NGAY quân kề + ô cháy KÉO DÀI (v0.3)', async () => {
    const { view, game } = buildFreshGame();
    // Hổ Đỏ đứng kề Rồng tại (5,5) — trong 8 ô xung quanh Rồng (4,5)
    game.loadState(bmState([...SPARE, ['ho', 'o', 5, 5]], [['rong', 'm', 4, 5]]));
    await tick();
    tokAt(view, 5, 4).click(); // chọn Rồng Xanh ở (4,5)
    const bar = document.getElementById('skillbar')!;
    expect(bar.hidden).toBe(false);
    expect(bar.textContent).toContain('tồn tại còn 5');
    const btn = bar.querySelector('button[data-skill="phun-lua"]') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toContain('còn 1 lần'); // v0.6: uses 2 → 1
    btn.click(); // mới chỉ MỞ lựa chọn chế độ — chưa phun
    await tick();
    expect(game.getState().pieces.some((p) => p.slug === 'ho' && p.side === 'o')).toBe(true);
    expect(bar.textContent).toContain('Chọn 1 trong 3 kiểu phun lửa');
    expect(bar.textContent).toContain('khóa hai kiểu còn lại'); // v0.6.1: thể hiện rõ khóa chéo
    // Có đủ 3 lựa chọn: Đốt xung quanh + Đường thẳng DỌC + Đường thẳng NGANG
    expect(bar.querySelector('button[data-fire-mode="vung-quanh"]')).not.toBeNull();
    expect(
      bar.querySelector('button[data-fire-mode="duong-thang"][data-fire-dir="doc"]'),
    ).not.toBeNull();
    expect(
      bar.querySelector('button[data-fire-mode="duong-thang"][data-fire-dir="ngang"]'),
    ).not.toBeNull();
    expect(bar.querySelectorAll('button[data-fire-mode="thap-tu"]')).toHaveLength(0);
    (bar.querySelector('button[data-fire-mode="vung-quanh"]') as HTMLButtonElement).click();
    await tick();
    const s = game.getState();
    // Phun lửa thiêu diệt ngay lập tức — Hổ kề bên biến mất…
    expect(s.pieces.some((p) => p.slug === 'ho' && p.side === 'o')).toBe(false);
    expect(s.pieces.some((p) => p.slug === 'rong')).toBe(true);
    // …nhưng v0.3 (mục D): các ô đất trúng lửa TIẾP TỤC CHÁY 2 ply và hiện
    // lớp lửa .fireov trên bàn (v0.2 khẳng định burning rỗng + không .fireov).
    expect(s.burning).toHaveLength(9);
    expect(s.burning.every((b) => b.turnsLeft === 2)).toBe(true);
    expect(view.element.querySelector('.fireov')).not.toBeNull();
    // v0.10.6: bỏ emoji 🔥 — lửa âm ỉ vẽ trên canvas .firefx phủ bàn,
    // overlay chỉ còn số lượt cháy (.fireturns).
    expect(view.element.querySelector('.fireov .flame')).toBeNull();
    expect(view.element.querySelector('.fireov .fireturns')?.textContent).toBe('2');
    expect(view.element.querySelector('canvas.firefx')).not.toBeNull();
    expect(s.turn).toBe('o');
    const log = document.getElementById('movelog')!.textContent;
    expect(log).toContain('Phun lửa');
    expect(log).toContain('đốt xung quanh'); // nhật ký ghi rõ chế độ
  });

  it('phun lửa ĐƯỜNG THẲNG DỌC qua UI: chỉ quét dải dọc suốt bàn (không lan sang dải ngang), ô cháy trục trung tâm, nhật ký ghi đường thẳng dọc (v0.6.1)', async () => {
    const { view, game } = buildFreshGame();
    // Rồng Xanh (4,5); Hổ Đỏ (4,2) — xa 3 ô nhưng nằm trong dải dọc (cột 3–5);
    // Chó Xanh (4,8) — quân MÌNH trong dải dọc → cũng bị quét; Sói Đỏ (0,5) —
    // chỉ thuộc dải NGANG (hàng 5) → SỐNG khi bắn dọc (không còn thập tự);
    // Báo Đỏ (2,2) — ngoài cả hai dải → sống.
    game.loadState(
      bmState(
        [
          ...SPARE,
          ['ho', 'o', 4, 2],
          ['bao', 'o', 2, 2],
          ['soi', 'o', 0, 5],
          ['cho', 'm', 4, 8],
        ],
        [['rong', 'm', 4, 5]],
      ),
    );
    await tick();
    tokAt(view, 5, 4).click(); // chọn Rồng (4,5)
    const bar = document.getElementById('skillbar')!;
    (bar.querySelector('button[data-skill="phun-lua"]') as HTMLButtonElement).click();
    await tick();
    const line = bar.querySelector(
      'button[data-fire-mode="duong-thang"][data-fire-dir="doc"]',
    ) as HTMLButtonElement;
    expect(line).not.toBeNull();
    line.click();
    await tick();
    const s = game.getState();
    expect(s.pieces.some((p) => p.slug === 'ho')).toBe(false); // trong dải dọc → bị quét
    expect(s.pieces.some((p) => p.slug === 'cho')).toBe(false); // quân mình trong dải → cũng bị quét
    expect(s.pieces.some((p) => p.slug === 'soi')).toBe(true); // chỉ ở dải ngang → sống
    expect(s.pieces.some((p) => p.slug === 'bao')).toBe(true); // ngoài cả hai dải → sống
    expect(s.burning.length).toBeGreaterThan(0);
    expect(new Set(s.burning.map((b) => b.c))).toEqual(new Set([3, 4, 5])); // v0.13.0 toàn bề ngang
    expect(document.getElementById('movelog')!.textContent).toContain('đường thẳng dọc');
  });

  it('v0.6.2: hover/focus nút chọn lửa → XEM TRƯỚC đúng dải sẽ quét (.fireprev) + gắn cờ mờ highlight bay (.fpv); rời chuột/blur → xóa sạch', async () => {
    const { view, game } = buildFreshGame();
    // Rồng Xanh (4,5); Hổ Đỏ (4,2) nằm trong dải dọc; Sói Đỏ (0,5) chỉ
    // thuộc dải NGANG; Báo Đỏ (2,2) ngoài cả hai dải.
    game.loadState(
      bmState(
        [...SPARE, ['ho', 'o', 4, 2], ['soi', 'o', 0, 5], ['bao', 'o', 2, 2]],
        [['rong', 'm', 4, 5]],
      ),
    );
    await tick();
    tokAt(view, 5, 4).click(); // chọn Rồng (4,5)
    const bar = document.getElementById('skillbar')!;
    (bar.querySelector('button[data-skill="phun-lua"]') as HTMLButtonElement).click();
    await tick();
    const docBtn = bar.querySelector(
      'button[data-fire-mode="duong-thang"][data-fire-dir="doc"]',
    ) as HTMLButtonElement;
    const ngangBtn = bar.querySelector(
      'button[data-fire-mode="duong-thang"][data-fire-dir="ngang"]',
    ) as HTMLButtonElement;
    const quanhBtn = bar.querySelector(
      'button[data-fire-mode="vung-quanh"]',
    ) as HTMLButtonElement;
    expect(docBtn).not.toBeNull();
    expect(fireprevKeys(view).size).toBe(0); // chưa hover → chưa có preview

    // Hover DỌC: dải 3 cột (3–5) × 11 hàng, trừ ô của Rồng = 32 ô
    docBtn.dispatchEvent(new window.MouseEvent('mouseenter'));
    let keys = fireprevKeys(view);
    expect(keys.size).toBe(32);
    expect(keys.has('4,0')).toBe(true); // đầu cột — trong dải dọc
    expect(keys.has('3,10')).toBe(true); // cuối dải dọc
    expect(keys.has('5,2')).toBe(true);
    expect(keys.has('0,5')).toBe(false); // Sói chỉ thuộc dải NGANG → KHÔNG đánh dấu
    expect(keys.has('2,2')).toBe(false); // ngoài cả hai dải
    expect(keys.has('4,5')).toBe(false); // ô của chính Rồng không thuộc vùng lửa
    expect(view.element.classList.contains('fpv')).toBe(true); // cờ làm mờ highlight bay
    // Rời chuột → preview biến mất + khôi phục highlight
    docBtn.dispatchEvent(new window.MouseEvent('mouseleave'));
    expect(fireprevKeys(view).size).toBe(0);
    expect(view.element.classList.contains('fpv')).toBe(false);

    // Hover NGANG: dải 3 hàng (4–6) × 9 cột, trừ ô của Rồng = 26 ô
    ngangBtn.dispatchEvent(new window.MouseEvent('mouseenter'));
    keys = fireprevKeys(view);
    expect(keys.size).toBe(26);
    expect(keys.has('0,5')).toBe(true); // Sói — chỉ thuộc dải ngang → CÓ đánh dấu
    expect(keys.has('8,6')).toBe(true);
    expect(keys.has('4,0')).toBe(false); // chỉ thuộc dải dọc → KHÔNG đánh dấu
    expect(keys.has('4,10')).toBe(false);
    ngangBtn.dispatchEvent(new window.MouseEvent('mouseleave'));
    expect(fireprevKeys(view).size).toBe(0);

    // Hover ĐỐT XUNG QUANH: đúng 8 ô kề quanh Rồng
    quanhBtn.dispatchEvent(new window.MouseEvent('mouseenter'));
    keys = fireprevKeys(view);
    expect(keys.size).toBe(8);
    for (const k of ['3,4', '4,4', '5,4', '3,5', '5,5', '3,6', '4,6', '5,6'])
      expect(keys.has(k)).toBe(true);
    quanhBtn.dispatchEvent(new window.MouseEvent('mouseleave'));
    expect(fireprevKeys(view).size).toBe(0);

    // Focus bằng bàn phím cũng xem trước được; blur thì xóa
    docBtn.focus();
    expect(fireprevKeys(view).size).toBe(32);
    docBtn.blur();
    expect(fireprevKeys(view).size).toBe(0);
    expect(view.element.classList.contains('fpv')).toBe(false);
  });

  it('chọn quân mình trên tế đàn → nút Hiến tế; bấm → mất quân, +🔮 bằng cấp', async () => {
    const { view, game } = buildFreshGame();
    game.loadState(
      bmState(
        [...SPARE, ['cho', 'm', 1, 9]],
        [],
        { spirit: { m: 0, o: 0 } },
      ),
    );
    await tick();
    tokAt(view, 9, 1).click(); // chọn Chó trên tế đàn (1,9)
    const bar = document.getElementById('skillbar')!;
    const btn = bar.querySelector('.sac-btn') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toContain('+4🔮');
    btn.click();
    await tick();
    const s = game.getState();
    expect(s.pieces.some((p) => p.slug === 'cho')).toBe(false);
    expect(s.spirit.m).toBe(4);
    expect(s.turn).toBe('o');
  });

  it('nút đổi ⚡2 → 🔮1: đổi ngay không tốn lượt', async () => {
    const { game } = buildFreshGame();
    game.loadState(
      bmState(SPARE, [], { energy: { m: 5, o: 0 }, spirit: { m: 0, o: 0 } }),
    );
    await tick();
    const btn = document.getElementById('convertBtn') as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    btn.click();
    await tick();
    const s = game.getState();
    expect(s.energy.m).toBe(3);
    expect(s.spirit.m).toBe(1);
    expect(s.turn).toBe('m'); // không đổi lượt
  });
});
