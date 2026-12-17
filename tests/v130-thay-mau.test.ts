// ============================================================
// v0.13.0 — Gói thay máu (Nguyen chốt 2026-12-17):
// - Thần Thoại bàn 13×13 (nới cột), giữ 12 quân/phe.
// - Ngưu Lộc rừng TOÀN BÀN 20🔮: +1 toàn quân thường đồng minh,
//   biến hình mất hình + không biến hình mới khi rừng còn.
// - Nhân Sư nhập tay 21🔮, ngân hàng phân tầng; Rồng 28🔮 cháy
//   toàn quy mô; Thần Sương 20🔮; Nguyệt Lão 15🔮; Huyền Vũ giữ.
// - Thổ Địa 21🔮: dời hang nhà một lần rồi tan biến.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  boardProfile,
  createInitialState,
  effectiveRank,
  isCreatedForest,
  legalActions,
  legendDef,
  terrainAt,
  type Action,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';
import { denCellOf } from '../src/engine/state';
import { riddleAnswerMatches } from '../src/engine/riddles';
import { filterStateForViewer } from '../src/engine/fog';

let seq = 0;
function P(slug: string, side: Side, c: number, r: number, extra: Partial<PieceState> = {}): PieceState {
  seq += 1;
  return { id: `${side}:${slug}:${seq}`, slug, side, kind: 'normal', c, r, ...extra };
}
function L(slug: string, side: Side, c: number, r: number, lifetimeLeft = 6): PieceState {
  return P(slug, side, c, r, { kind: 'legend', lifetimeLeft, summonedPly: -99, skillsUsed: {} });
}
function S(pieces: PieceState[], extra: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState('beastmorph', 12345),
    pieces,
    turn: 'm',
    spirit: { m: 30, o: 30 },
    energy: { m: 12, o: 12 },
    ...extra,
  };
}
const find = (s: GameState, slug: string, side?: Side) =>
  s.pieces.find((p) => p.slug === slug && (side === undefined || p.side === side));
const summon = (s: GameState, species: string, pred: (a: Extract<Action, { type: 'summon' }>) => boolean = () => true) =>
  legalActions(s).find(
    (a): a is Extract<Action, { type: 'summon' }> => a.type === 'summon' && a.species === species && pred(a),
  )!;

describe('v0.13.0 — giá chốt', () => {
  it('Ngưu Lộc 20, Nhân Sư 21, Rồng 28, Thần Sương 20, Nguyệt Lão 15, Thổ Địa 21, Huyền Vũ 12', () => {
    expect(legendDef('nguu-loc')!.cost).toBe(20);
    expect(legendDef('nhan-su')!.cost).toBe(21);
    expect(legendDef('rong')!.cost).toBe(28);
    expect(legendDef('than-suong')!.cost).toBe(20);
    expect(legendDef('nguyet-lao')!.cost).toBe(15);
    expect(legendDef('tho-dia')!.cost).toBe(21);
    expect(legendDef('rua-co-dai')!.cost).toBe(12);
  });
});

describe('v0.13.0 — Thần Thoại 13×13', () => {
  it('bàn 13×13, đối xứng quay 180°, 12 quân/phe', () => {
    const prof = boardProfile('than-thoai');
    expect(prof.cols).toBe(13);
    expect(prof.rows).toBe(13);
    for (let r = 0; r < 13; r++)
      for (let c = 0; c < 13; c++)
        expect(terrainAt(c, r, 'than-thoai')).toBe(terrainAt(12 - c, 12 - r, 'than-thoai'));
    const s = createInitialState('than-thoai');
    expect(s.pieces).toHaveLength(24);
    expect(boardProfile('beastmorph').cols).toBe(9);
  });
});

describe('v0.13.0 — Ngưu Lộc rừng toàn bàn', () => {
  it('+1 toàn quân thường đồng minh; biến hình mất hình; không biến hình mới khi rừng còn', () => {
    const ally = P('meo', 'm', 0, 7);
    const foe = P('meo', 'o', 0, 3);
    const s = S([ally, foe, P('voi', 'm', 8, 10), P('voi', 'o', 8, 0)], {
      exhausted: [ally.id, foe.id],
    });
    const after = applyAction(s, summon(s, 'nguu-loc'));
    expect(after.legendForests[0]!.cells.length).toBeGreaterThan(70);
    expect(isCreatedForest(after, 1, 5)).toBe(false); // sông
    expect(isCreatedForest(after, 4, 10)).toBe(false); // hang
    expect(effectiveRank(after, find(after, 'meo', 'm')!)).toBe(3);
    expect(effectiveRank(after, find(after, 'meo', 'o')!)).toBe(2);
    expect(after.exhausted).toEqual([]); // mất biến hình, không kiệt sức thêm
    // Đỏ tới lượt: không hành động biến hình nào dù đầy ⚡.
    expect(legalActions(after).some((a) => a.type === 'transform')).toBe(false);
  });

  it('Kỳ Lân hóa giải rừng; Ma Mút đóng băng mất +1', () => {
    const s = S([P('meo', 'm', 0, 7), P('voi', 'o', 8, 0)]);
    const forest = applyAction(s, summon(s, 'nguu-loc'));
    const dispelled = applyAction(forest, summon(forest, 'ky-lan'));
    expect(dispelled.legendForests).toEqual([]);

    const withMammoth = S(
      [L('nguu-loc', 'm', 1, 9, 7), L('ma-mut-bang', 'o', 7, 1, 6), P('meo', 'm', 0, 7), P('voi', 'o', 8, 0)],
      { summonedSpecies: { m: ['nguu-loc'], o: ['ma-mut-bang'] } },
    );
    const deer = find(withMammoth, 'nguu-loc')!;
    const cells = ['0,7'];
    const frozen: GameState = {
      ...withMammoth,
      legendForests: [{ legendId: deer.id, side: 'm', cells }],
      forestOrigins: { '0,7': 'legend' },
    };
    expect(effectiveRank(frozen, find(frozen, 'meo', 'm')!)).toBe(2);
  });
});

describe('v0.13.0 — Nhân Sư nhập tay', () => {
  it('so khớp không dấu + cách gọi tương đương', () => {
    expect(riddleAnswerMatches('cai ho', ['cái hố', 'hố'])).toBe(true);
    expect(riddleAnswerMatches('HỐ', ['cái hố'])).toBe(true);
    expect(riddleAnswerMatches('bản đồ', ['cái bản đồ', 'bản đồ'])).toBe(true);
    expect(riddleAnswerMatches('sai bét', ['cái hố'])).toBe(false);
    expect(riddleAnswerMatches('', ['cái hố'])).toBe(false);
  });

  it('đáp nhập tay đúng → tan biến; đáp án không lộ cho người đáp (online filter)', () => {
    const s = S([L('nhan-su', 'm', 4, 8), P('voi', 'm', 0, 10), P('chuot', 'o', 7, 2)]);
    const skill = legalActions(s).find((a) => a.type === 'skill' && a.skill === 'ra-cau-do')!;
    const posed = applyAction(s, skill);
    expect(posed.pendingRiddle?.answers?.length).toBeGreaterThan(0);
    const filtered = filterStateForViewer(posed, 'o');
    expect(filtered.pendingRiddle?.answers).toBeUndefined();
    const answer = posed.pendingRiddle!.answers![0]!;
    const next = applyAction(posed, { type: 'riddle', answer });
    expect(find(next, 'nhan-su', 'm')).toBeUndefined();
  });
});

describe('v0.13.0 — Rồng cháy toàn quy mô', () => {
  it('bao vây cháy cả 3×3 kể cả ô tâm; dải cháy toàn bề ngang', () => {
    const s = S([L('rong', 'm', 4, 5, 5), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)]);
    const surround = applyAction(s, {
      type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua', mode: 'vung-quanh',
    });
    expect(surround.burning).toHaveLength(9);
    expect(surround.burning.some((b) => b.c === 4 && b.r === 5)).toBe(true);
    const band = applyAction(s, {
      type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua', mode: 'duong-thang', dir: 'doc',
    });
    expect(new Set(band.burning.map((b) => b.c))).toEqual(new Set([3, 4, 5]));
  });
});

describe('v0.13.0 — Thổ Địa dời hang', () => {
  const base = () => S([P('voi', 'm', 0, 10), P('chuot', 'm', 2, 7), P('voi', 'o', 8, 0), P('meo', 'o', 4, 3)]);

  it('dời hang xong tan biến, thông báo rõ, hang cũ thành đất, bẫy không theo', () => {
    const s = base();
    const after = applyAction(s, summon(s, 'tho-dia', (a) => a.denTarget?.c === 0 && a.denTarget?.r === 5));
    expect(find(after, 'tho-dia')).toBeUndefined();
    expect(denCellOf(after, 'm')).toEqual({ c: 0, r: 5 });
    expect(after.legendEvents?.some((e) => e.kind === 'tho-dia-move-den')).toBe(true);
    expect(after.spirit.m).toBe(30 - 21);
  });

  it('cấm ô quân địch/rừng/nước; ô quân nhà được (coi như đã về hang)', () => {
    const s = base();
    const targets = legalActions(s)
      .filter((a): a is Extract<Action, { type: 'summon' }> => a.type === 'summon' && a.species === 'tho-dia')
      .map((a) => `${a.denTarget!.c},${a.denTarget!.r}`);
    expect(targets).not.toContain('4,3'); // quân địch Mèo
    expect(targets).not.toContain('1,5'); // sông
    expect(targets).toContain('2,7'); // quân nhà Chuột
    expect(targets).toContain('4,2'); // sân địch được phép
  });

  it('quân địch vào hang ĐÃ DỜI là thắng', () => {
    const s = S([P('voi', 'm', 0, 10), P('chuot', 'o', 0, 4)], { turn: 'o' });
    const moved: GameState = { ...s, dens: { m: { c: 0, r: 5 }, o: { c: 4, r: 0 } } };
    const win = applyAction(moved, { type: 'move', from: { c: 0, r: 4 }, to: { c: 0, r: 5 } });
    expect(win.winner?.winner).toBe('o');
  });
});
