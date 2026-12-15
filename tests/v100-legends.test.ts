// ============================================================
// v0.10.0 — ĐỢT THẦN THÚ CUỐI: ĐẾ GIANG (HỖN ĐỘN)
// (hồ sơ Nguyen KHÓA 2026-12-09 + đổi tên 2026-12-14)
// - 30🔮/7 lượt, tầng cổ thần: Thần Thoại khóa trước điểm chuyển,
//   Beastmorph không khóa, Cổ điển không có.
// - Lăn 1 ô 8 hướng; đầu lượt chủ tự phân giải 50/50 ngửa/úp rồi
//   rút 1/6 hiệu ứng gương, tiêu hết lượt; lăn thay thì mất lần đó.
// - Bị động nuốt chửng quân tiếp giáp ngay lập tức; bảo vệ tuyệt
//   đối là ngoại lệ duy nhất và thắng mọi hiệu ứng hủy diệt.
// - Cẩm nang/drawer giữ bí mật: tên + "?" + một dòng mời gọi.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  chaosRandomStep,
  createInitialState,
  legalActions,
  movesForPiece,
  spawnCells,
  type ChaosEffect,
  type ChaosFace,
  type GameState,
  type PieceState,
  type Side,
  type SkillAction,
  type SummonAction,
} from '../src/engine';
import { chooseBotTurn } from '../src/bot';
import { createBook } from '../src/ui/book';
import { createPieceDrawer } from '../src/ui/drawer';

let seq = 0;
function P(
  slug: string,
  side: Side,
  c: number,
  r: number,
  extra: Partial<PieceState> = {},
): PieceState {
  seq += 1;
  return { id: `${side}:${slug}:${seq}`, slug, side, kind: 'normal', c, r, ...extra };
}
function L(
  slug: string,
  side: Side,
  c: number,
  r: number,
  lifetimeLeft = 7,
  extra: Partial<PieceState> = {},
): PieceState {
  return P(slug, side, c, r, {
    kind: 'legend',
    lifetimeLeft,
    summonedPly: -99,
    skillsUsed: {},
    ...(slug === 'ho-ly' ? { tailsLeft: 3 } : {}),
    ...extra,
  });
}
function bm(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState('beastmorph'), pieces, ...patch };
}
function mythic(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState('than-thoai'), pieces, ...patch };
}
const summonsOf = (s: GameState, species: string): SummonAction[] =>
  legalActions(s).filter(
    (a): a is SummonAction => a.type === 'summon' && a.species === species,
  );
const findPiece = (s: GameState, slug: string, side?: Side) =>
  s.pieces.find((p) => p.slug === slug && (!side || p.side === side));

const EFFECTS: ChaosEffect[] = [
  'kho-troi',
  'nang-luong-dai-loan',
  'nuot-ke-manh',
  'sinh-tu',
  'nem-ke-manh-nhat',
  'hoi-sinh-dai-loan',
];
/** Tìm hạt giống cho đúng mặt + hiệu ứng ở hai lần rút đầu tiên. */
function seedFor(face: ChaosFace, effect: ChaosEffect): number {
  const idx = EFFECTS.indexOf(effect);
  for (let seed = 1; seed < 200000; seed++) {
    const a = chaosRandomStep(seed);
    if ((a.value < 0.5 ? 'heads' : 'tails') !== face) continue;
    const b = chaosRandomStep(a.state);
    if (Math.floor(b.value * EFFECTS.length) === idx) return seed;
  }
  throw new Error(`Không tìm thấy hạt giống ${face}/${effect}`);
}
/** State lượt Xanh có Đế Giang ở (4,7), ép kết quả phân giải bằng hạt giống. */
function flipState(
  face: ChaosFace,
  effect: ChaosEffect,
  pieces: PieceState[] = [],
  patch: Partial<GameState> = {},
): GameState {
  return bm([L('de-giang', 'm', 4, 7), P('meo', 'm', 0, 10), P('meo', 'o', 0, 0), ...pieces], {
    rngState: seedFor(face, effect),
    ...patch,
  });
}
function resolve(s: GameState): GameState {
  const act = legalActions(s).find(
    (a): a is SkillAction => a.type === 'skill' && a.skill === 'hon-mang',
  );
  expect(act).toBeDefined();
  return applyAction(s, act!);
}
const flipEvent = (s: GameState) => s.chaosEvents.find((e) => e.kind === 'flip');

describe('v0.10.0 — roster, giá, tầng cổ thần', () => {
  it('Cổ điển không có; Beastmorph không khóa; Thần Thoại khóa trước điểm chuyển, mở sau', () => {
    const classic = createInitialState('classic');
    expect(legalActions(classic).some((a) => a.type === 'summon')).toBe(false);

    const rich = { spirit: { m: 30, o: 30 } };
    const s = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], rich);
    expect(summonsOf(s, 'de-giang').length).toBeGreaterThan(0);

    const t = mythic([P('voi', 'm', 0, 12), P('voi', 'o', 0, 0)], rich);
    expect(t.escalated).toBe(false);
    expect(spawnCells(t, 'm', 'de-giang')).toHaveLength(0);
    expect(spawnCells(t, 'm', 'rong')).toHaveLength(0);
    const after = mythic([P('voi', 'm', 0, 12), P('voi', 'o', 0, 0)], {
      ...rich,
      escalated: true,
    });
    expect(spawnCells(after, 'm', 'de-giang').length).toBeGreaterThan(0);
  });

  it('triệu hồi rút cạn 30🔮 về 0, tồn tại 7, địch +3 phản ứng (+1 thụ động đầu lượt)', () => {
    const s = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      spirit: { m: 30, o: 0 },
    });
    const act = summonsOf(s, 'de-giang').find((a) => a.at.c === 1 && a.at.r === 9)!;
    const after = applyAction(s, act);
    expect(after.spirit.m).toBe(0);
    expect(after.spirit.o).toBe(4); // +3 phản ứng triệu hồi, +1 thụ động
    expect(findPiece(after, 'de-giang')!.lifetimeLeft).toBe(7);
    expect(after.turn).toBe('o');
  });
});

describe('Đế Giang — lăn + cổng lượt tự phân giải', () => {
  it('lăn 1 ô 8 hướng trên đất, không sông/hang; ăn như thần thú thường', () => {
    const dg = L('de-giang', 'm', 3, 4);
    const s = bm([dg, P('voi', 'o', 4, 3), P('voi', 'm', 0, 10), P('meo', 'o', 0, 0)]);
    const moves = movesForPiece(s, dg);
    expect(moves.some((p) => p.c === 4 && p.r === 3)).toBe(true); // ăn Voi chéo
    expect(moves.some((p) => p.c === 2 && p.r === 4)).toBe(false); // sông
    expect(moves.some((p) => p.c === 3 && p.r === 5)).toBe(true);
    expect(moves.every((p) => Math.max(Math.abs(p.c - 3), Math.abs(p.r - 4)) === 1)).toBe(true);
  });

  it('lượt chủ chỉ còn tự phân giải hoặc lăn chính nó; quân khác bị chặn', () => {
    const s = flipState('heads', 'kho-troi');
    const acts = legalActions(s);
    expect(acts.some((a) => a.type === 'skill' && a.skill === 'hon-mang')).toBe(true);
    expect(
      acts.every(
        (a) =>
          (a.type === 'skill' && a.skill === 'hon-mang') ||
          (a.type === 'move' && a.from.c === 4 && a.from.r === 7),
      ),
    ).toBe(true);
    expect(() =>
      applyAction(s, { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } }),
    ).toThrow(/Đế Giang/);
  });

  it('chọn lăn thay phân giải thì mất lần phân giải của lượt đó', () => {
    const s = flipState('heads', 'kho-troi');
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 7 },
      to: { c: 4, r: 8 },
    });
    expect(after.chaosEvents).toHaveLength(0);
    expect(after.turn).toBe('o');
    expect(findPiece(after, 'de-giang')!.lifetimeLeft).toBe(6);
  });

  it('Đế Giang bị đứng im thì không cổng lượt — chủ đi quân thường', () => {
    const dg = L('de-giang', 'm', 4, 7);
    const s = bm([dg, P('ho', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      rooted: [dg.id],
    });
    const acts = legalActions(s);
    expect(acts.some((a) => a.type === 'skill' && a.skill === 'hon-mang')).toBe(false);
    expect(acts.some((a) => a.type === 'move' && a.from.c === 0 && a.from.r === 10)).toBe(true);
  });
});

describe('Đế Giang — 12 kết quả tự phân giải', () => {
  it('Kho trời: ngửa mình +12🔮 / úp địch +12🔮; đầy trần thì tan vào hư vô', () => {
    const heads = resolve(flipState('heads', 'kho-troi', [], { spirit: { m: 0, o: 0 } }));
    expect(heads.spirit.m).toBe(12);
    expect(flipEvent(heads)).toMatchObject({ face: 'heads', effect: 'kho-troi', fizzled: false });

    const tails = resolve(flipState('tails', 'kho-troi', [], { spirit: { m: 0, o: 0 } }));
    expect(tails.spirit.m).toBe(0);
    expect(tails.spirit.o).toBe(13); // +12 kho trời, +1 thụ động đầu lượt Đỏ

    const full = resolve(flipState('heads', 'kho-troi', [], { spirit: { m: 30, o: 0 } }));
    expect(full.spirit.m).toBe(30);
    expect(flipEvent(full)).toMatchObject({ fizzled: true });
  });

  it('Năng lượng đại loạn: ngửa thanh ⚡ phe mình đầy 12 / úp về 0', () => {
    const heads = resolve(flipState('heads', 'nang-luong-dai-loan', [], { energy: { m: 3, o: 5 } }));
    expect(heads.energy.m).toBe(12);
    const tails = resolve(flipState('tails', 'nang-luong-dai-loan', [], { energy: { m: 12, o: 5 } }));
    expect(tails.energy.m).toBe(0);
  });

  it('Nuốt kẻ mạnh: ngửa diệt địch cấp ≥5 / úp diệt mình cấp ≥5; bảo vệ tuyệt đối cứu cả hai chiều', () => {
    const foeStrong = [
      P('bao', 'o', 8, 2), // cấp 5 — diệt
      P('cho', 'o', 8, 3), // cấp 4 — sống
      P('voi', 'o', 2, 1), // cấp 8 nhưng kề Rùa địch → bảo vệ tuyệt đối
      L('rua-co-dai', 'o', 2, 2, 8),
    ];
    const heads = resolve(flipState('heads', 'nuot-ke-manh', foeStrong));
    expect(findPiece(heads, 'bao', 'o')).toBeUndefined();
    expect(findPiece(heads, 'cho', 'o')).toBeDefined();
    expect(findPiece(heads, 'voi', 'o')).toBeDefined();
    expect(heads.lostPieces.o).toContain('bao');

    const ownStrong = [
      P('ho', 'm', 8, 9), // cấp 6 — diệt
      P('soi', 'm', 8, 8), // cấp 3 — sống
      P('voi', 'm', 2, 9), // bảo vệ tuyệt đối nhờ Rùa mình
      L('rua-co-dai', 'm', 2, 8, 8),
    ];
    const tails = resolve(flipState('tails', 'nuot-ke-manh', ownStrong));
    expect(findPiece(tails, 'ho', 'm')).toBeUndefined();
    expect(findPiece(tails, 'soi', 'm')).toBeDefined();
    expect(findPiece(tails, 'voi', 'm')).toBeDefined();

    const none = resolve(flipState('heads', 'nuot-ke-manh'));
    expect(flipEvent(none)).toMatchObject({ fizzled: true });
  });

  it('Sinh tử: ngửa +3 lượt tồn tại / úp tan biến ngay; bảo vệ tuyệt đối chặn cả tan biến', () => {
    const heads = resolve(flipState('heads', 'sinh-tu'));
    // 7 + 3 rồi trừ 1 cuối lượt chủ = 9
    expect(findPiece(heads, 'de-giang')!.lifetimeLeft).toBe(9);

    const tails = resolve(flipState('tails', 'sinh-tu'));
    expect(findPiece(tails, 'de-giang')).toBeUndefined();
    expect(flipEvent(tails)).toMatchObject({ face: 'tails', effect: 'sinh-tu', fizzled: false });

    const phoenix = L('phuong-hoang', 'm', 0, 9, 5);
    const dg = L('de-giang', 'm', 4, 7, 7, { guardedById: phoenix.id });
    const guarded = bm([dg, phoenix, P('meo', 'm', 0, 10), P('meo', 'o', 0, 0)], {
      rngState: seedFor('tails', 'sinh-tu'),
    });
    const after = resolve(guarded);
    expect(findPiece(after, 'de-giang')).toBeDefined();
    expect(flipEvent(after)).toMatchObject({ fizzled: true });
  });

  it('Ném kẻ mạnh nhất: ngửa ném địch / úp ném mình; rơi sông chết đuối, Chuột bơi sống', () => {
    // Tìm hạt giống mà lần rút thứ ba đáp đúng một ô sông trống.
    const river = new Set<string>();
    for (const c of [1, 2, 6, 7]) for (const r of [4, 5, 6]) river.add(`${c},${r}`);
    const throwSeed = (face: ChaosFace, occupied: Set<string>, origin: string): number => {
      const cells: string[] = [];
      for (let r = 0; r < 11; r++)
        for (let c = 0; c < 9; c++) {
          const key = `${c},${r}`;
          if (key === origin || occupied.has(key)) continue;
          if ((c === 4 && r === 0) || (c === 4 && r === 10)) continue; // hang
          cells.push(key);
        }
      for (let seed = 1; seed < 400000; seed++) {
        const a = chaosRandomStep(seed);
        if ((a.value < 0.5 ? 'heads' : 'tails') !== face) continue;
        const b = chaosRandomStep(a.state);
        if (Math.floor(b.value * 6) !== EFFECTS.indexOf('nem-ke-manh-nhat')) continue;
        const d = chaosRandomStep(b.state);
        if (river.has(cells[Math.floor(d.value * cells.length)]!)) return seed;
      }
      throw new Error('Không tìm thấy hạt giống ném xuống sông');
    };

    const occupied = new Set(['4,7', '0,10', '0,0']);
    const headsState = bm(
      [L('de-giang', 'm', 4, 7), P('meo', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { rngState: throwSeed('heads', occupied, '0,0') },
    );
    const heads = resolve(headsState);
    expect(findPiece(heads, 'voi', 'o')).toBeUndefined(); // Voi không bơi → đuối
    expect(heads.lostPieces.o).toContain('voi');
    const ev = flipEvent(heads);
    expect(ev?.kind === 'flip' && ev.detail.thrown?.cause).toBe('drown');

    const tailsState = bm(
      [L('de-giang', 'm', 4, 7), P('voi', 'm', 0, 10), P('meo', 'o', 0, 0)],
      { rngState: throwSeed('tails', new Set(['4,7', '0,10', '0,0']), '0,10') },
    );
    const tails = resolve(tailsState);
    expect(findPiece(tails, 'voi', 'm')).toBeUndefined();
    expect(tails.lostPieces.m).toContain('voi');

    // Chuột mạnh nhất phe địch (duy nhất) rơi sông vẫn sống vì biết bơi.
    const ratState = bm(
      [L('de-giang', 'm', 4, 7), P('meo', 'm', 0, 10), P('chuot', 'o', 0, 0)],
      { rngState: throwSeed('heads', occupied, '0,0') },
    );
    const rat = resolve(ratState);
    const ratAfter = findPiece(rat, 'chuot', 'o')!;
    expect(river.has(`${ratAfter.c},${ratAfter.r}`)).toBe(true);
  });

  it('Hồi sinh đại loạn: ngửa 2 quân chết mạnh nhất của mình cạnh hang nhà / úp của địch cạnh hang họ', () => {
    const heads = resolve(
      flipState('heads', 'hoi-sinh-dai-loan', [], {
        lostPieces: { m: ['meo', 'voi', 'ho'], o: [] },
      }),
    );
    const voi = findPiece(heads, 'voi', 'm')!;
    const ho = findPiece(heads, 'ho', 'm')!;
    expect([voi.c, voi.r]).toEqual([4, 9]); // gần hang Xanh (4,10) nhất
    expect([ho.c, ho.r]).toEqual([3, 10]);
    expect(heads.lostPieces.m).toEqual(['meo']);

    const tails = resolve(
      flipState('tails', 'hoi-sinh-dai-loan', [], {
        lostPieces: { m: [], o: ['soi', 'su-tu', 'bao'] },
      }),
    );
    const lion = findPiece(tails, 'su-tu', 'o')!;
    const leopard = findPiece(tails, 'bao', 'o')!;
    expect(Math.max(Math.abs(lion.c - 4), Math.abs(lion.r - 0))).toBeLessThanOrEqual(2);
    expect(Math.max(Math.abs(leopard.c - 4), Math.abs(leopard.r - 0))).toBeLessThanOrEqual(2);
    expect(tails.lostPieces.o).toEqual(['soi']);

    const none = resolve(flipState('heads', 'hoi-sinh-dai-loan'));
    expect(flipEvent(none)).toMatchObject({ fizzled: true });
  });
});

describe('Đế Giang — bị động nuốt chửng', () => {
  it('ngay lúc triệu hồi: quân kề tế đàn bị nuốt, không sinh tài nguyên', () => {
    const s = bm(
      [P('voi', 'm', 0, 10), P('ho', 'o', 2, 9), P('voi', 'o', 0, 0)],
      { spirit: { m: 30, o: 5 }, energy: { m: 2, o: 3 } },
    );
    const act = summonsOf(s, 'de-giang').find((a) => a.at.c === 1 && a.at.r === 9)!;
    const after = applyAction(s, act);
    expect(findPiece(after, 'ho', 'o')).toBeUndefined();
    expect(after.lostPieces.o).toContain('ho');
    expect(after.energy).toEqual({ m: 2, o: 3 }); // nuốt không sinh ⚡
    expect(after.chaosEvents.some((e) => e.kind === 'swallow')).toBe(true);
  });

  it('Đế Giang lăn tới kề: nuốt cả đồng minh lẫn địch tiếp giáp', () => {
    const s = bm(
      [
        L('de-giang', 'm', 4, 7),
        P('meo', 'm', 3, 9),
        P('ho', 'o', 5, 9),
        P('voi', 'm', 0, 10),
        P('voi', 'o', 0, 0),
      ],
      { spirit: { m: 5, o: 5 }, energy: { m: 2, o: 3 } },
    );
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 7 },
      to: { c: 4, r: 8 },
    });
    expect(findPiece(after, 'meo', 'm')).toBeUndefined();
    expect(findPiece(after, 'ho', 'o')).toBeUndefined();
    expect(after.energy).toEqual({ m: 2, o: 3 });
    expect(after.spirit.m).toBe(5); // nuốt không sinh 🔮 (Đỏ +1 thụ động)
    expect(after.spirit.o).toBe(6);
  });

  it('quân địch kết thúc nước đi ở ô kề (kể cả sau khi ăn quân) bị nuốt ngay', () => {
    const s = bm(
      [L('de-giang', 'm', 4, 7), P('ho', 'o', 4, 9), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { turn: 'o' },
    );
    const after = applyAction(s, {
      type: 'move',
      from: { c: 4, r: 9 },
      to: { c: 4, r: 8 },
    });
    expect(findPiece(after, 'ho', 'o')).toBeUndefined();

    const s2 = bm(
      [
        L('de-giang', 'm', 4, 7),
        P('ho', 'o', 3, 9),
        P('meo', 'm', 3, 8),
        P('voi', 'm', 0, 10),
        P('voi', 'o', 0, 0),
      ],
      { turn: 'o' },
    );
    const after2 = applyAction(s2, {
      type: 'move',
      from: { c: 3, r: 9 },
      to: { c: 3, r: 8 },
    });
    expect(findPiece(after2, 'meo', 'm')).toBeUndefined(); // bị ăn thường
    expect(findPiece(after2, 'ho', 'o')).toBeUndefined(); // rồi bị nuốt
  });

  it('biến hình đáp ô kề, dịch chuyển tới ô kề, chui hang ra ô kề đều bị nuốt', () => {
    const s = bm(
      [L('de-giang', 'm', 4, 7), P('ho', 'o', 4, 9), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { turn: 'o', energy: { m: 0, o: 12 } },
    );
    const after = applyAction(s, {
      type: 'transform',
      from: { c: 4, r: 9 },
      to: { c: 4, r: 8 },
      form: 'vua',
    });
    expect(findPiece(after, 'ho', 'o')).toBeUndefined();

    const bird = L('chim-lac-viet', 'o', 8, 1, 4);
    const passenger = P('voi', 'o', 8, 2);
    const s2 = bm(
      [L('de-giang', 'm', 4, 7), bird, passenger, P('voi', 'm', 0, 10), P('meo', 'o', 0, 0)],
      { turn: 'o' },
    );
    const tele = legalActions(s2).find(
      (a): a is SkillAction =>
        a.type === 'skill' &&
        a.skill === 'dich-chuyen' &&
        a.passenger?.c === 8 &&
        a.passenger?.r === 2 &&
        a.target?.c === 3 &&
        a.target?.r === 8,
    )!;
    const after2 = applyAction(s2, tele);
    expect(findPiece(after2, 'voi', 'o')).toBeUndefined();

    const worm = L('dia-long', 'o', 0, 2, 8);
    const s3 = bm(
      [L('de-giang', 'm', 4, 7), worm, P('meo', 'o', 4, 1), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      {
        turn: 'o',
        burrows: [{ legendId: worm.id, side: 'o', a: { c: 4, r: 2 }, b: { c: 4, r: 8 } }],
      },
    );
    // v0.10.9: vào miệng hang đứng chờ trước, lượt Đỏ sau mới chui sang.
    const waited3 = applyAction(s3, {
      type: 'move',
      from: { c: 4, r: 1 },
      to: { c: 4, r: 2 },
    });
    expect(findPiece(waited3, 'meo', 'o')).toBeDefined();
    const after3 = applyAction(
      { ...waited3, turn: 'o' },
      { type: 'burrow', from: { c: 4, r: 2 }, to: { c: 4, r: 8 } },
    );
    expect(findPiece(after3, 'meo', 'o')).toBeUndefined(); // chui ra (4,8) kề Đế Giang
  });

  it('bảo vệ tuyệt đối sống sót kề Đế Giang; mất bảo vệ (Rùa hết hạn) thì bị nuốt ngay', () => {
    const s = bm(
      [
        L('de-giang', 'm', 4, 7),
        P('voi', 'o', 3, 7),
        L('rua-co-dai', 'o', 2, 7, 8),
        P('voi', 'm', 0, 10),
        P('meo', 'o', 0, 0),
      ],
      { turn: 'o' },
    );
    const after = applyAction(s, {
      type: 'move',
      from: { c: 0, r: 0 },
      to: { c: 0, r: 1 },
    });
    expect(findPiece(after, 'voi', 'o')).toBeDefined();

    const s2 = bm(
      [
        L('de-giang', 'm', 4, 7),
        P('voi', 'o', 3, 7),
        L('rua-co-dai', 'o', 2, 7, 1), // hết hạn cuối lượt Đỏ này
        P('voi', 'm', 0, 10),
        P('meo', 'o', 0, 0),
      ],
      { turn: 'o' },
    );
    const after2 = applyAction(s2, {
      type: 'move',
      from: { c: 0, r: 0 },
      to: { c: 0, r: 1 },
    });
    expect(findPiece(after2, 'rua-co-dai', 'o')).toBeUndefined();
    expect(findPiece(after2, 'voi', 'o')).toBeUndefined();
  });

  it('Hồ Ly kề Đế Giang cắt đuôi thoát ra ngoài vùng kề', () => {
    const s = bm(
      [L('de-giang', 'm', 4, 7), L('ho-ly', 'o', 3, 7, 6), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { turn: 'o' },
    );
    const after = applyAction(s, {
      type: 'move',
      from: { c: 0, r: 0 },
      to: { c: 0, r: 1 },
    });
    const fox = findPiece(after, 'ho-ly', 'o')!;
    expect(fox).toBeDefined();
    expect(Math.max(Math.abs(fox.c - 4), Math.abs(fox.r - 7))).toBeGreaterThan(1);
    expect(fox.tailsLeft).toBe(2);
  });

  it('hai Đế Giang kề nhau: không bảo vệ thì cùng tan; được bảo vệ thì sống', () => {
    const s = bm(
      [
        L('de-giang', 'm', 4, 7),
        L('de-giang', 'o', 5, 7),
        P('voi', 'm', 0, 10),
        P('voi', 'o', 0, 0),
      ],
      { turn: 'o', rngState: seedFor('heads', 'kho-troi') },
    );
    const after = resolve(s);
    expect(after.pieces.some((p) => p.slug === 'de-giang')).toBe(false);

    const phoenix = L('phuong-hoang', 'm', 0, 9, 5);
    const s2 = bm(
      [
        L('de-giang', 'm', 4, 7, 7, { guardedById: phoenix.id }),
        phoenix,
        L('de-giang', 'o', 5, 7),
        P('voi', 'm', 0, 10),
        P('voi', 'o', 0, 0),
      ],
      { turn: 'o', rngState: seedFor('heads', 'kho-troi') },
    );
    const after2 = resolve(s2);
    expect(findPiece(after2, 'de-giang', 'm')).toBeDefined();
    expect(findPiece(after2, 'de-giang', 'o')).toBeUndefined();
  });
});

describe('v0.10.0 — bot + snapshot cũ', () => {
  it('bot luôn chọn tự phân giải, không lăn, không crash', () => {
    const s = flipState('tails', 'sinh-tu');
    const plan = chooseBotTurn(s, 'kho', { maxThinkMs: 400, randomness: 0 });
    expect(plan?.action).toMatchObject({ type: 'skill', skill: 'hon-mang' });
    const easy = chooseBotTurn(s, 'de', { rng: () => 0 });
    expect(easy?.action).toMatchObject({ type: 'skill', skill: 'hon-mang' });
  });

  it('snapshot cũ thiếu rngState/chaosEvents vẫn áp dụng hành động được', () => {
    const base = bm([P('ho', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const legacy = { ...base } as Partial<GameState>;
    delete legacy.rngState;
    delete legacy.chaosEvents;
    const after = applyAction(legacy as GameState, {
      type: 'move',
      from: { c: 0, r: 10 },
      to: { c: 0, r: 9 },
    });
    expect(after.turn).toBe('o');
    expect(Array.isArray(after.chaosEvents)).toBe(true);
  });
});

describe('v0.10.0 — bí mật cẩm nang/drawer + hai thanh năng lượng', () => {
  it('cẩm nang: Đế Giang chỉ tên + "?" + câu mời gọi; tab Thần Thoại hiện tên mới; tab hai thanh đủ số', () => {
    document.body.innerHTML = '';
    const book = createBook();
    document.body.appendChild(book.element);
    book.open('legend');
    const card = book.element.querySelector('[data-legend="de-giang"]')!;
    expect(card).not.toBeNull();
    expect(card.textContent).toContain('ĐẾ GIANG (HỖN ĐỘN)');
    expect(card.textContent).toContain('?');
    expect(card.textContent).toContain(
      'Bạn có dám triệu hồi một sinh vật mà đến bạn cũng không thể thao túng chứ?',
    );
    for (const leak of ['Kho trời', 'Sinh tử', 'nuốt chửng', 'tung xu', 'đồng xu', '30', '7 lượt']) {
      expect(card.textContent).not.toContain(leak);
    }

    const mythicPane = book.element.querySelector('.book-pane[data-pane="than-thoai"]')!;
    expect(mythicPane.textContent).toContain('Đế Giang (Hỗn Độn)');
    expect(mythicPane.textContent).not.toContain('hon-don');

    const res = book.element.querySelector('.book-pane[data-pane="resources"]')!;
    expect(res).not.toBeNull();
    for (const needle of [
      'TRẦN 12⚡',
      'Biến hình',
      'kiệt sức',
      'TRẦN 30🔮',
      'triệu hồi',
      'Hiến tế',
      'Đổi 2⚡ → 1🔮',
      'ĐIỂM CHUYỂN',
      'nhân ×2',
    ]) {
      expect(res.textContent).toContain(needle);
    }
    expect(res.textContent).not.toContain('Kho trời');
  });

  it('drawer Đế Giang giữ bí mật và bật/tắt class chừa chỗ cạnh bàn', () => {
    document.body.innerHTML = '';
    const drawer = createPieceDrawer();
    document.body.appendChild(drawer.element);
    drawer.open('de-giang', 'm');
    expect(drawer.isOpen).toBe(true);
    expect(document.body.classList.contains('drawer-open')).toBe(true);
    expect(drawer.element.textContent).toContain('ĐẾ GIANG (HỖN ĐỘN)');
    expect(drawer.element.textContent).toContain('?');
    expect(drawer.element.textContent).toContain(
      'Bạn có dám triệu hồi một sinh vật mà đến bạn cũng không thể thao túng chứ?',
    );
    for (const leak of ['Kho trời', 'Sinh tử', 'nuốt chửng', 'tung xu', 'đồng xu']) {
      expect(drawer.element.textContent).not.toContain(leak);
    }
    drawer.close();
    expect(document.body.classList.contains('drawer-open')).toBe(false);
  });
});
