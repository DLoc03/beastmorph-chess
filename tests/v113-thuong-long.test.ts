// ============================================================
// v0.11.3 — THƯƠNG LONG hướng 1+3 (Nguyen chốt 2026-12-16):
// thủy triều dâng ĐOẠN BỜ 3 Ô + KÉO MỒI xuống nước + bơi xuyên
// lãnh hải. Giá 16🔮, sống 8 giữ nguyên; Ma Mút khắc như cũ.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  floodSegmentCells,
  isWaterCell,
  legalActions,
  movesForPiece,
  terrainAt,
  type Action,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

let seq = 0;
function P(slug: string, side: Side, c: number, r: number, extra: Partial<PieceState> = {}): PieceState {
  seq += 1;
  return { id: `${side}:${slug}:${seq}`, slug, side, kind: 'normal', c, r, ...extra };
}
function L(slug: string, side: Side, c: number, r: number, lifetimeLeft = 8): PieceState {
  return P(slug, side, c, r, { kind: 'legend', lifetimeLeft, summonedPly: -99, skillsUsed: {} });
}
function bm(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState('beastmorph'), pieces, ...patch };
}
const find = (s: GameState, slug: string, side?: Side) =>
  s.pieces.find((p) => p.slug === slug && (!side || p.side === side));
const SPARE = () => [P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)];
function skill(s: GameState, name: string, pred: (a: Action) => boolean = () => true): Action {
  const a = legalActions(s).find((x) => x.type === 'skill' && x.skill === name && pred(x));
  if (!a) throw new Error(`Không có kỹ năng ${name}`);
  return a;
}

describe('v0.11.3 — Thương Long thủy triều + kéo mồi + lãnh hải', () => {
  it('đoạn bờ 3 ô: ô bẫy trong đoạn giữ nguyên, hai ô còn lại ngập; quân hai phe trên đoạn chết đuối', () => {
    // Vệt nước tới (3,1): đoạn ngang tâm (4,1) là bẫy — tâm không hợp lệ;
    // đoạn dọc tâm (3,0)? Dùng đoạn ngang tâm (5,1): ô (4,1) bẫy giữ nguyên,
    // (5,1)(6,1) ngập. Tâm (5,1) kề vùng nước qua (4,2)? dựng floods (5,2).
    const tl = L('thuong-long', 'm', 1, 5);
    expect(terrainAt(4, 1, 'beastmorph')).toBe('bay');
    const s = bm(
      [...SPARE(), tl, P('ho', 'o', 5, 1), P('meo', 'm', 6, 1), P('chuot', 'o', 4, 1)],
      { floods: [{ legendId: tl.id, cells: ['5,2'] }] },
    );
    const cells = floodSegmentCells(s, tl, { c: 5, r: 1 }, 'ngang').map((p) => `${p.c},${p.r}`);
    expect(cells.sort()).toEqual(['5,1', '6,1']); // bẫy (4,1) không ngập
    const s2 = applyAction(s, skill(s, 'dang-nuoc', (a) => a.type === 'skill' && a.target?.c === 5 && a.target?.r === 1 && a.dir === 'ngang'));
    expect(isWaterCell(s2, 5, 1)).toBe(true);
    expect(isWaterCell(s2, 6, 1)).toBe(true);
    expect(isWaterCell(s2, 4, 1)).toBe(false); // bẫy bất khả xâm phạm
    expect(find(s2, 'ho', 'o')).toBeUndefined(); // địch trên đoạn chết đuối
    expect(find(s2, 'meo', 'm')).toBeUndefined(); // quân nhà cũng chết (hai lưỡi)
    expect(find(s2, 'chuot', 'o')).toBeDefined(); // trên bẫy an toàn
    const ev = s2.legendEvents!.find((e) => e.kind === 'mosasaur-flood');
    expect(ev!.title).toContain('DÂNG THỦY TRIỀU');
  });

  it('kéo mồi: quân địch thường kề vùng nước bị kéo chết; thần thú/bảo vệ tuyệt đối/quân nhà không kéo được', () => {
    const s = bm([
      ...SPARE(),
      L('thuong-long', 'm', 1, 5),
      P('ho', 'o', 0, 4), // kề sông L → kéo được
      P('bao', 'o', 3, 4), // kề sông L (2,4) → kéo được
      P('meo', 'm', 0, 6), // quân nhà kề sông — không kéo
      L('t-rex', 'o', 3, 6), // thần thú kề sông — không kéo
    ]);
    const drags = legalActions(s).filter((a) => a.type === 'skill' && a.skill === 'keo-moi');
    const targets = drags.map((a) => (a.type === 'skill' ? `${a.target!.c},${a.target!.r}` : ''));
    expect(targets.sort()).toEqual(['0,4', '3,4']);
    const s2 = applyAction(s, skill(s, 'keo-moi', (a) => a.type === 'skill' && a.target?.c === 0 && a.target?.r === 4));
    expect(find(s2, 'ho', 'o')).toBeUndefined();
    expect(s2.lostPieces.o).toContain('ho');
    expect(find(s2, 'thuong-long')).toBeDefined();
    const ev = s2.legendEvents!.find((e) => e.kind === 'mosasaur-drag');
    expect(ev).toBeDefined();
    expect(ev!.lines.join(' ')).toContain('Hổ Đỏ');
    // Bảo vệ tuyệt đối: Hổ trong hào quang Rùa Đỏ → không có nước kéo nó
    const s3 = bm([
      ...SPARE(),
      L('thuong-long', 'm', 1, 5),
      L('rua-co-dai', 'o', 0, 3),
      P('ho', 'o', 0, 4),
    ]);
    expect(
      legalActions(s3).some(
        (a) => a.type === 'skill' && a.skill === 'keo-moi' && a.target?.c === 0 && a.target?.r === 4,
      ),
    ).toBe(false);
  });

  it('bơi xuyên lãnh hải: nước nối hai nhánh thì sang nhánh kia một lượt, đớp bờ từ ô cuối', () => {
    const tl = L('thuong-long', 'm', 1, 5);
    // Vệt nước nối sông L tới sông R qua hàng 5: (3,5)(4,5)(5,5)
    const s = bm([...SPARE(), tl, P('meo', 'o', 8, 4)], {
      floods: [{ legendId: tl.id, cells: ['3,5', '4,5', '5,5'] }],
    });
    const targets = movesForPiece(s, find(s, 'thuong-long')!).map((p) => `${p.c},${p.r}`);
    expect(targets).toContain('6,5'); // sông R
    expect(targets).toContain('7,4');
    expect(targets).toContain('8,4'); // đớp Mèo trên bờ từ ô nước (7,4)/(7,5)
    const bite = legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 1 && a.from.r === 5 && a.to.c === 8 && a.to.r === 4,
    )!;
    const s2 = applyAction(s, bite);
    expect(find(s2, 'meo', 'o')).toBeUndefined();
    // Không bơi xuyên qua quân: quân nhà chặn vệt nước (4,5) thì không sang được R
    const s3 = bm([...SPARE(), tl, P('chuot', 'm', 4, 5)], {
      floods: [{ legendId: tl.id, cells: ['3,5', '4,5', '5,5'] }],
    });
    const t3 = movesForPiece(s3, find(s3, 'thuong-long')!).map((p) => `${p.c},${p.r}`);
    expect(t3).not.toContain('6,5');
    expect(t3).toContain('3,5');
  });

  it('bot chọn kéo mồi quân giá trị cao kề vùng nước', async () => {
    const { chooseBotTurn } = await import('../src/bot/search');
    const s = bm(
      [P('voi', 'm', 0, 4), P('meo', 'm', 0, 10), P('chuot', 'o', 8, 0), L('thuong-long', 'o', 1, 5)],
      { turn: 'o' },
    );
    const plan = chooseBotTurn(s, 'kho', { depth: 2, maxThinkMs: 5000, randomness: 0 });
    expect(plan).not.toBeNull();
    const after = applyAction(s, plan!.action);
    expect(find(after, 'voi', 'm')).toBeUndefined();
  });
});

describe('v0.11.3 — Rồng miễn nhiễm ô cháy (Nguyen chốt)', () => {
  it('Rồng đáp ô cháy sống, ăn quân trên ô cháy; quân khác vào ô cháy vẫn bị thiêu', () => {
    const s = bm(
      [...SPARE(), L('rong', 'm', 4, 7), P('ho', 'o', 4, 5), P('meo', 'o', 0, 4)],
      { burning: [{ c: 4, r: 5, owner: 'o', turnsLeft: 2 }, { c: 4, r: 6, owner: 'o', turnsLeft: 2 }] },
    );
    // Rồng bay đáp ô cháy trống (4,6) — sống
    const s2 = applyAction(s, { type: 'move', from: { c: 4, r: 7 }, to: { c: 4, r: 6 } });
    expect(find(s2, 'rong', 'm')).toBeDefined();
    expect(find(s2, 'rong', 'm')!.r).toBe(6);
    // Rồng ăn Hổ đứng trên ô cháy (4,5) — ăn được và sống trên ô cháy
    const s3 = applyAction(s, { type: 'move', from: { c: 4, r: 7 }, to: { c: 4, r: 5 } });
    expect(find(s3, 'ho', 'o')).toBeUndefined();
    expect(find(s3, 'rong', 'm')).toBeDefined();
    // Quân thường bước vào ô cháy vẫn bị thiêu như cũ
    const s4 = bm([...SPARE(), P('chuot', 'm', 4, 7)], {
      burning: [{ c: 4, r: 6, owner: 'o', turnsLeft: 2 }],
    });
    const s5 = applyAction(s4, { type: 'move', from: { c: 4, r: 7 }, to: { c: 4, r: 6 } });
    expect(find(s5, 'chuot', 'm')).toBeUndefined();
  });

  it('bot biết Rồng vào ô cháy ăn quân là nước hợp lệ', async () => {
    const { chooseBotTurn } = await import('../src/bot/search');
    const s = bm(
      [P('voi', 'm', 4, 5), P('meo', 'm', 0, 10), P('chuot', 'o', 8, 0), L('rong', 'o', 4, 7)],
      { turn: 'o', burning: [{ c: 4, r: 5, owner: 'm', turnsLeft: 2 }] },
    );
    const plan = chooseBotTurn(s, 'kho', { depth: 2, maxThinkMs: 5000, randomness: 0 });
    expect(plan).not.toBeNull();
    const after = applyAction(s, plan!.action);
    expect(find(after, 'voi', 'm')).toBeUndefined();
    expect(find(after, 'rong', 'o')).toBeDefined();
  });
});

describe('v0.11.3 — sửa lỗi đào miệng hang lên ô quân đang đứng (Nguyen báo)', () => {
  it('đào miệng vào trùng ô Chuột đồng minh: Chuột vào chờ, lượt sau chui sang miệng đích', () => {
    // Thần Thoại như ảnh chụp: Địa Long Xanh, Chuột Xanh gần hang nhà.
    const base = createInitialState('than-thoai');
    const s: GameState = {
      ...base,
      pieces: [
        P('voi', 'm', 0, 12), P('voi', 'o', 10, 0),
        L('dia-long', 'm', 9, 11, 7),
        P('chuot', 'm', 4, 11),
        P('meo', 'o', 10, 2),
      ],
      turn: 'm',
    };
    const dig = legalActions(s).find(
      (a) => a.type === 'skill' && a.skill === 'dao-hang' &&
        a.entry?.c === 4 && a.entry?.r === 11 && a.target?.c === 4 && a.target?.r === 2,
    )!;
    let cur = applyAction(s, dig);
    const chuot = find(cur, 'chuot', 'm')!;
    expect(cur.burrowWaiting!.some((w) => w.pieceId === chuot.id)).toBe(true);
    // Đỏ đi một nước, tới lượt Xanh: Chuột có hành động chui sang (4,2)
    cur = applyAction(cur, { type: 'move', from: { c: 10, r: 2 }, to: { c: 10, r: 3 } });
    const transit = legalActions(cur).find(
      (a) => a.type === 'burrow' && a.from.c === 4 && a.from.r === 11 && a.to.c === 4 && a.to.r === 2,
    );
    expect(transit).toBeDefined();
    cur = applyAction(cur, transit!);
    expect(find(cur, 'chuot', 'm')).toMatchObject({ c: 4, r: 2 });
  });

  it('đào miệng lên quân ĐỊCH đang đứng: địch cũng vào chờ và chui được (hai lưỡi)', () => {
    const s = bm([
      ...SPARE(),
      L('dia-long', 'm', 8, 8, 7),
      P('chuot', 'o', 4, 3),
      P('meo', 'm', 0, 9),
    ]);
    const dig = legalActions(s).find(
      (a) => a.type === 'skill' && a.skill === 'dao-hang' &&
        a.entry?.c === 4 && a.entry?.r === 3 && a.target?.c === 4 && a.target?.r === 8,
    )!;
    let cur = applyAction(s, dig);
    const chuot = find(cur, 'chuot', 'o')!;
    expect(cur.burrowWaiting!.some((w) => w.pieceId === chuot.id)).toBe(true);
    // Tới lượt Đỏ ngay: chui sang (4,8) được
    const transit = legalActions(cur).find(
      (a) => a.type === 'burrow' && a.from.c === 4 && a.from.r === 3 && a.to.c === 4 && a.to.r === 8,
    );
    expect(transit).toBeDefined();
    cur = applyAction(cur, transit!);
    expect(find(cur, 'chuot', 'o')).toMatchObject({ c: 4, r: 8 });
  });
});

describe('v0.11.3 — Thương Long di chuyển không giới hạn trong vùng nước', () => {
  it('đi xa thẳng + chéo + quanh khúc nước dâng trong một lượt', () => {
    const tl = L('thuong-long', 'm', 1, 4);
    // Vệt nước hình chữ L: sông L + dâng (0,3)(0,2)(0,1) rồi rẽ (1,1)(2,1)(3,1)
    const s = bm([...SPARE(), tl], {
      floods: [{ legendId: tl.id, cells: ['0,3', '0,2', '0,1', '1,1', '2,1', '3,1'] }],
    });
    const t = movesForPiece(s, find(s, 'thuong-long')!).map((p) => `${p.c},${p.r}`);
    expect(t).toContain('1,6'); // thẳng dọc trong sông, xa 2 ô
    expect(t).toContain('2,6'); // chéo xa
    expect(t).toContain('0,1'); // quanh khúc nước dâng
    expect(t).toContain('3,1'); // cuối vệt nước rẽ ngang
    // Đi thật tới cuối vệt trong một lượt
    const s2 = applyAction(s, { type: 'move', from: { c: 1, r: 4 }, to: { c: 3, r: 1 } });
    expect(find(s2, 'thuong-long')).toMatchObject({ c: 3, r: 1 });
  });
});
