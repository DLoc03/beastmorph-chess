// ============================================================
// v0.12.0 — 6 thần thú mới: Kỳ Lân / Nhân Sư / Thần Đèn Djinn /
// Thần Sương / Nguyệt Lão / Pesta (Nguyen chốt thông số 2026-12-16).
// Gồm luật bảo hộ trước/sau cho bệnh + chỉ đỏ, quân nhiễm cấp 0,
// sương không rò online, bot trả lời câu đố theo mức.
// ============================================================
import { describe, expect, it } from 'vitest';
import {
  RIDDLES,
  applyAction,
  createInitialState,
  djinnReviveCell,
  effectiveRank,
  filterStateForViewer,
  isFogged,
  isPlagueInfected,
  legalActions,
  legendDef,
  type Action,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';
import { chooseBotTurn } from '../src/bot/search';
import { RoomCore } from '../src/online/room-core';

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
function L(slug: string, side: Side, c: number, r: number, lifetimeLeft = 6): PieceState {
  return P(slug, side, c, r, {
    kind: 'legend',
    lifetimeLeft,
    summonedPly: -99,
    skillsUsed: {},
  });
}
function S(pieces: PieceState[], extra: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState('beastmorph', 12345),
    pieces,
    turn: 'm',
    spirit: { m: 30, o: 30 },
    energy: { m: 6, o: 6 },
    ...extra,
  };
}
const find = (s: GameState, slug: string, side: Side) =>
  s.pieces.find((p) => p.slug === slug && p.side === side);
const summon = (s: GameState, species: string, pred: (a: Action) => boolean = () => true) =>
  legalActions(s).find(
    (a) => a.type === 'summon' && a.species === species && pred(a),
  )!;
const skill = (s: GameState, name: string, pred: (a: Action) => boolean = () => true) =>
  legalActions(s).find(
    (a) => a.type === 'skill' && a.skill === name && pred(a),
  )!;

describe('v0.12.0 — roster 6 thần thú mới', () => {
  it('giá/tồn tại đúng thông số Nguyen chốt', () => {
    expect(legendDef('ky-lan')).toMatchObject({ cost: 11 });
    expect(legendDef('nhan-su')).toMatchObject({ cost: 21, lifetime: 6 });
    expect(legendDef('djinn')).toMatchObject({ cost: 21 });
    expect(legendDef('than-suong')).toMatchObject({ cost: 20, lifetime: 4 });
    expect(legendDef('nguyet-lao')).toMatchObject({ cost: 15, lifetime: 6 });
    expect(legendDef('pesta')).toMatchObject({ cost: 18, lifetime: 6 });
  });

  it('kho câu đố ~90 câu nhập tay phân tầng 20/40/40, id không trùng', () => {
    expect(RIDDLES.length).toBeGreaterThanOrEqual(85);
    expect(new Set(RIDDLES.map((r) => r.id)).size).toBe(RIDDLES.length);
    const byTier = (t: string) => RIDDLES.filter((r) => r.tier === t).length;
    expect(byTier('de')).toBeGreaterThanOrEqual(15);
    expect(byTier('vua')).toBeGreaterThanOrEqual(30);
    expect(byTier('kho')).toBeGreaterThanOrEqual(30);
    for (const r of RIDDLES) expect(r.answers.length).toBeGreaterThan(0);
  });
});

describe('Kỳ Lân — giải hiệu ứng rồi tan biến', () => {
  it('dập ô cháy, giải sương/băng, gỡ chỉ đỏ/bệnh/rừng/hang/nước dâng của địch', () => {
    const fog = L('than-suong', 'o', 4, 2, 4);
    const mammoth = L('ma-mut-bang', 'o', 0, 3, 6);
    mammoth.freezeRadius = 2;
    const ally = P('voi', 'm', 0, 8);
    const enemy = P('voi', 'o', 8, 2);
    const host = P('ho', 'm', 8, 8);
    const s = S([ally, enemy, host, fog, mammoth, P('chuot', 'o', 7, 0)], {
      burning: [{ c: 4, r: 8, owner: 'o', turnsLeft: 2 }],
      fateLinks: [
        { id: 'x', legendId: 'nl-o', side: 'o', allyId: enemy.id, enemyId: ally.id },
      ],
      plagues: [
        {
          id: 'pl',
          legendId: 'pesta-o',
          side: 'o',
          hostId: host.id,
          radius: 1,
          turnsLeft: 2,
          seededPly: -1,
        },
      ],
      legendForests: [{ legendId: 'ng-o', side: 'o', cells: ['0,7', '1,7'] }],
      burrows: [{ legendId: 'dl-o', side: 'o', a: { c: 0, r: 7 }, b: { c: 8, r: 3 } }],
      floods: [{ legendId: fog.id, cells: ['3,8'] }],
    });
    expect(isFogged(s, 'm')).toBe(true);
    const next = applyAction(s, summon(s, 'ky-lan'));
    expect(find(next, 'ky-lan', 'm')).toBeUndefined();
    expect(next.burning).toEqual([]);
    expect(next.fateLinks).toEqual([]);
    expect(next.plagues).toEqual([]);
    expect(next.legendForests).toEqual([]);
    expect(next.burrows).toEqual([]);
    expect(next.floods).toEqual([]);
    expect(isFogged(next, 'm')).toBe(false);
    expect(next.dispels?.some((d) => d.kind === 'freeze' && d.side === 'm')).toBe(true);
    expect(next.spirit.m).toBe(30 - 11);
    expect(next.legendEvents?.some((e) => e.kind === 'ky-lan-dispel')).toBe(true);
  });
});

describe('Nhân Sư — ra câu đố', () => {
  const base = () =>
    S([
      L('nhan-su', 'm', 4, 8),
      P('voi', 'm', 0, 10),
      P('chuot', 'o', 7, 2),
      P('meo', 'o', 1, 2),
    ]);

  it('đi 1 ô 8 hướng; ra câu đố khóa lượt đối thủ vào trả lời', () => {
    const s = base();
    const moves = legalActions(s).filter(
      (a) => a.type === 'move' && a.from.c === 4 && a.from.r === 8,
    );
    expect(moves.length).toBeGreaterThanOrEqual(5);
    const posed = applyAction(s, skill(s, 'ra-cau-do'));
    expect(posed.pendingRiddle?.phase).toBe('answer');
    expect(posed.turn).toBe('o');
    expect(legalActions(posed).every((a) => a.type === 'riddle')).toBe(true);
  });

  it('đáp đúng: Nhân Sư tan biến, người đáp đi lượt thường', () => {
    const posed = applyAction(base(), skill(base(), 'ra-cau-do'));
    const correct = posed.pendingRiddle!.answers![0]!;
    const next = applyAction(posed, { type: 'riddle', answer: correct });
    expect(find(next, 'nhan-su', 'm')).toBeUndefined();
    expect(next.pendingRiddle).toBeNull();
    expect(next.turn).toBe('o');
  });

  it('đáp sai/hết giờ: tự chọn quân bị ăn, Nhân Sư ở lại đố tiếp, câu không lặp', () => {
    let s = applyAction(base(), skill(base(), 'ra-cau-do'));
    const firstRiddle = s.pendingRiddle!.riddleId;
    s = applyAction(s, { type: 'riddle', answer: '' });
    expect(s.pendingRiddle?.phase).toBe('sacrifice');
    const cat = find(s, 'meo', 'o')!;
    s = applyAction(s, { type: 'riddle', sacrificeAt: { c: cat.c, r: cat.r } });
    expect(find(s, 'meo', 'o')).toBeUndefined();
    expect(find(s, 'nhan-su', 'm')).toBeDefined();
    // Đỏ đi một nước, Xanh đố tiếp — câu khác câu trước.
    const reply = legalActions(s).find((a) => a.type === 'move')!;
    s = applyAction(s, reply);
    s = applyAction(s, skill(s, 'ra-cau-do'));
    expect(s.pendingRiddle!.riddleId).not.toBe(firstRiddle);
  });

  it('bot đáp đúng theo xác suất mức (rng tiêm) và hy sinh quân yếu nhất', () => {
    const posed = applyAction(base(), skill(base(), 'ra-cau-do'));
    const correct = posed.pendingRiddle!.answers![0]!;
    const planRight = chooseBotTurn(posed, 'cao-thu', { rng: () => 0.1 });
    expect(planRight?.action).toEqual({ type: 'riddle', answer: correct });
    const planWrong = chooseBotTurn(posed, 'de', { rng: () => 0.99 });
    expect(planWrong?.action.type).toBe('riddle');
    if (planWrong?.action.type === 'riddle') {
      expect(planWrong.action.answer).not.toBe(correct);
    }
    const wrong = applyAction(posed, { type: 'riddle', answer: '' });
    const planSac = chooseBotTurn(wrong, 'kho', { rng: () => 0.5 });
    // Chuột cấp 1 yếu hơn Mèo cấp 2.
    expect(planSac?.action).toEqual({
      type: 'riddle',
      sacrificeAt: { c: 7, r: 2 },
    });
  });
});

describe('Thần Đèn Djinn — 3 điều ước', () => {
  it('ước tài nguyên: đầy ⚡, +8🔮, Djinn tan biến', () => {
    const s = S([P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)], {
      energy: { m: 3, o: 0 },
      spirit: { m: 21, o: 0 },
    });
    const next = applyAction(
      s,
      summon(s, 'djinn', (a) => a.type === 'summon' && a.wish === 'tai-nguyen'),
    );
    expect(next.energy.m).toBe(12);
    expect(next.spirit.m).toBe(21 - 21 + 8);
    expect(find(next, 'djinn', 'm')).toBeUndefined();
  });

  it('ước hồi sinh: không bảo hộ, đặt gần hang nhà, không chọn vị trí', () => {
    const s = S([P('chuot', 'm', 0, 10), P('voi', 'o', 8, 0)], {
      lostPieces: { m: ['ho'], o: [] },
    });
    const cell = djinnReviveCell(s, 'm')!;
    const next = applyAction(
      s,
      summon(
        s,
        'djinn',
        (a) => a.type === 'summon' && a.wish === 'hoi-sinh' && a.wishSpecies === 'ho',
      ),
    );
    const tiger = find(next, 'ho', 'm')!;
    expect({ c: tiger.c, r: tiger.r }).toEqual(cell);
    expect(tiger.guardedById).toBeUndefined();
    expect(next.lostPieces.m).toEqual([]);
  });

  it('ước tráo vị trí: tráo 2 quân; quân bảo vệ tuyệt đối/trong hang không tráo được', () => {
    const turtle = L('rua-co-dai', 'o', 8, 1, 6);
    const guarded = P('voi', 'o', 8, 2); // trong hào quang Rùa Đỏ
    const a = P('ho', 'm', 0, 8);
    const b = P('bao', 'o', 8, 4);
    const s = S([a, b, guarded, turtle, P('chuot', 'm', 0, 10)]);
    const swaps = legalActions(s).filter(
      (x) => x.type === 'summon' && x.wish === 'trao-vi-tri',
    );
    expect(
      swaps.some(
        (x) =>
          x.type === 'summon' &&
          ((x.wishTarget?.c === 8 && x.wishTarget?.r === 2) ||
            (x.wishPassenger?.c === 8 && x.wishPassenger?.r === 2)),
      ),
    ).toBe(false);
    const act = swaps.find(
      (x) =>
        x.type === 'summon' &&
        ((x.wishTarget?.c === 0 && x.wishTarget?.r === 8 &&
          x.wishPassenger?.c === 8 && x.wishPassenger?.r === 4) ||
          (x.wishTarget?.c === 8 && x.wishTarget?.r === 4 &&
            x.wishPassenger?.c === 0 && x.wishPassenger?.r === 8)),
    )!;
    const next = applyAction(s, act);
    expect(find(next, 'ho', 'm')).toMatchObject({ c: 8, r: 4 });
    expect(find(next, 'bao', 'o')).toMatchObject({ c: 0, r: 8 });
  });
});

describe('Thần Sương — sương mù không rò', () => {
  const fogState = () =>
    S(
      [
        L('than-suong', 'm', 4, 8, 4),
        P('voi', 'm', 0, 10),
        P('voi', 'o', 8, 0),
        P('chuot', 'o', 7, 2),
      ],
      { turn: 'o' },
    );

  it('người bị sương chỉ thấy quân mình; chủ sương thấy toàn bàn', () => {
    const s = fogState();
    const filtered = filterStateForViewer(s, 'o');
    expect(filtered.pieces.every((p) => p.side === 'o')).toBe(true);
    expect(filterStateForViewer(s, 'm').pieces).toHaveLength(4);
    expect(isFogged(s, 'o')).toBe(true);
    expect(isFogged(s, 'm')).toBe(false);
  });

  it('online: snapshot ghế bị sương không chứa quân/nước đi của chủ sương', () => {
    const room = RoomCore.create('beastmorph', () => 'tok');
    const data = room.serialize();
    data.state = {
      ...fogState(),
      legendEvents: [
        {
          id: 'e1',
          ply: 1,
          kind: 'fog-start',
          side: 'm',
          legendSlug: 'than-suong',
          title: 'THẦN SƯƠNG XANH GIÁNG SƯƠNG MÙ',
          lines: ['Thần Sương xuất hiện tại (4,8)'],
          logText: 'Thần Sương xuất hiện tại (4,8)',
          highlights: [{ c: 4, r: 8, kind: 'source', label: 'x' }],
        },
      ],
    };
    data.lastAction = { type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 } };
    data.lastMover = 'm';
    const restored = RoomCore.restore(data, () => 'tok2');
    const snap = restored.snapshotFor('o');
    const json = JSON.stringify(snap);
    expect(snap.lastAction).toBeNull();
    expect(snap.state.pieces.every((p) => p.side === 'o')).toBe(true);
    expect(json).not.toContain('than-suong');
    expect(json).not.toContain('(4,8)');
    // Ghế chủ sương vẫn thấy toàn bàn.
    expect(restored.snapshotFor('m').state.pieces).toHaveLength(4);
  });

  it('đáp án câu đố không gửi cho người trả lời online', () => {
    const s = S([L('nhan-su', 'm', 4, 8), P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)]);
    const posed = applyAction(s, skill(s, 'ra-cau-do'));
    expect(filterStateForViewer(posed, 'o').pendingRiddle?.correctIndex).toBe(-1);
  });
});

describe('Nguyệt Lão — chỉ đỏ', () => {
  const base = () =>
    S([
      L('nguyet-lao', 'm', 4, 8),
      P('chuot', 'm', 3, 8),
      P('voi', 'm', 0, 10),
      P('ho', 'o', 4, 2),
      P('chuot', 'o', 7, 2),
    ]);
  const bind = (s: GameState) =>
    applyAction(
      s,
      skill(
        s,
        'buoc-chi-do',
        (a) =>
          a.type === 'skill' &&
          a.target?.c === 3 &&
          a.passenger?.c === 4 &&
          a.passenger?.r === 2,
      ),
    );

  it('buộc chỉ: thông báo cả hai quân, tối đa 1 cặp, một chết thì còn lại chết theo', () => {
    let s = bind(base());
    expect(s.fateLinks).toHaveLength(1);
    expect(s.legendEvents?.some((e) => e.kind === 'fate-link')).toBe(true);
    // Tới lượt Xanh lại: không buộc thêm cặp thứ hai được.
    s = applyAction(s, legalActions(s).find((a) => a.type === 'move')!);
    expect(
      legalActions(s).some((a) => a.type === 'skill' && a.skill === 'buoc-chi-do'),
    ).toBe(false);
    // Quân nhà bị buộc chết (mô phỏng bằng hiến tế không được — dùng
    // trạng thái trực tiếp: Chuột nhà bị Hổ địch ăn ở lượt Đỏ).
    const linked = bind(base());
    const staged: GameState = {
      ...linked,
      turn: 'o',
      pieces: linked.pieces.map((p) =>
        p.slug === 'ho' && p.side === 'o' ? { ...p, c: 3, r: 7 } : p,
      ),
    };
    const after = applyAction(staged, {
      type: 'move',
      from: { c: 3, r: 7 },
      to: { c: 3, r: 8 },
    });
    // Chuột nhà chết → Hổ địch bị buộc chết theo (chính kẻ vừa ăn).
    expect(find(after, 'chuot', 'm')).toBeUndefined();
    expect(find(after, 'ho', 'o')).toBeUndefined();
    expect(after.fateLinks).toEqual([]);
  });

  it('bảo hộ TRƯỚC miễn gắn dây; bảo hộ SAU không gỡ dây', () => {
    const turtle = L('rua-co-dai', 'o', 4, 1, 6);
    const s = S([
      L('nguyet-lao', 'm', 4, 8),
      P('chuot', 'm', 3, 8),
      P('ho', 'o', 4, 2), // trong hào quang Rùa Đỏ
      turtle,
      P('chuot', 'o', 7, 2),
    ]);
    const binds = legalActions(s).filter(
      (a) => a.type === 'skill' && a.skill === 'buoc-chi-do',
    );
    expect(
      binds.some((a) => a.type === 'skill' && a.passenger?.r === 2 && a.passenger?.c === 4),
    ).toBe(false);
    // Gắn dây trước, rồi Rùa địch xuất hiện bảo hộ quân địch bị buộc:
    // quân nhà chết thì quân địch vẫn chết theo.
    const linked = bind(base());
    const withTurtle: GameState = {
      ...linked,
      turn: 'o',
      pieces: [
        ...linked.pieces.map((p) =>
          p.slug === 'ho' && p.side === 'o' ? { ...p, c: 3, r: 7 } : p,
        ),
        L('rua-co-dai', 'o', 4, 6, 6),
      ],
    };
    const after = applyAction(withTurtle, {
      type: 'move',
      from: { c: 3, r: 7 },
      to: { c: 3, r: 8 },
    });
    expect(find(after, 'ho', 'o')).toBeUndefined();
  });

  it('quân nhà bị buộc lao xuống sông tự sát kéo địch chết; Chuột không tự sát bằng nước', () => {
    const s = S([
      L('nguyet-lao', 'm', 4, 8),
      P('meo', 'm', 3, 7), // kề sông (2,7)? sông hàng 4-6; dùng (3,6) kề (2,6)
      P('ho', 'o', 4, 2),
      P('chuot', 'o', 7, 2),
    ]);
    const staged: GameState = {
      ...s,
      pieces: s.pieces.map((p) =>
        p.slug === 'meo' ? { ...p, c: 3, r: 6 } : p,
      ),
    };
    const linked = applyAction(
      staged,
      skill(
        staged,
        'buoc-chi-do',
        (a) => a.type === 'skill' && a.passenger?.c === 4 && a.passenger?.r === 2,
      ),
    );
    // Sau buộc chỉ tới lượt Đỏ; Đỏ đi một nước rồi Xanh tự sát.
    const afterRed = applyAction(
      linked,
      legalActions(linked).find((a) => a.type === 'move')!,
    );
    const suicide = skill(afterRed, 'lao-xuong-song');
    const after = applyAction(afterRed, suicide);
    expect(find(after, 'meo', 'm')).toBeUndefined();
    expect(find(after, 'ho', 'o')).toBeUndefined();
    // Chuột bị buộc kề nước: không có hành động tự sát.
    const ratState = S([
      L('nguyet-lao', 'm', 4, 8),
      P('chuot', 'm', 3, 6),
      P('ho', 'o', 4, 2),
    ]);
    const ratLinked = applyAction(ratState, skill(ratState, 'buoc-chi-do'));
    const ratAfterRed = applyAction(
      ratLinked,
      legalActions(ratLinked).find((a) => a.type === 'move')!,
    );
    expect(
      legalActions(ratAfterRed).some(
        (a) => a.type === 'skill' && a.skill === 'lao-xuong-song',
      ),
    ).toBe(false);
  });
});

describe('Pesta — gieo bệnh', () => {
  const base = () =>
    S([
      L('pesta', 'm', 4, 8),
      P('voi', 'm', 0, 10),
      P('ho', 'o', 4, 3),
      P('bao', 'o', 5, 3),
      P('chuot', 'o', 7, 2),
    ]);
  const seed = (s: GameState) =>
    applyAction(
      s,
      skill(s, 'gieo-benh', (a) => a.type === 'skill' && a.target?.c === 4 && a.target?.r === 3),
    );

  it('vùng nhiễm lan bán kính +1 mỗi lượt chủ Pesta (trần 1 từ v0.12.3), giết quân thường cả hai phe, vật chủ chết sau 2 lượt', () => {
    let s = seed(base());
    expect(s.plagues?.[0]).toMatchObject({ radius: 0, turnsLeft: 2 });
    // Đỏ đi, Xanh đi (lượt chủ Pesta sau lượt gieo): bán kính 1, Báo kề chết.
    s = applyAction(
      s,
      legalActions(s).find((a) => a.type === 'move' && a.from.c === 7)!,
    );
    const greenMove = legalActions(s).find(
      (a) => a.type === 'move' && a.from.c === 0,
    )!;
    s = applyAction(s, greenMove);
    expect(s.plagues?.[0]).toMatchObject({ radius: 1, turnsLeft: 1 });
    expect(find(s, 'bao', 'o')).toBeUndefined();
    expect(find(s, 'ho', 'o')).toBeDefined();
  });

  it('quân nhiễm cấp hiệu dụng 0; hết bệnh/Pesta rời bàn thì hồi cấp', () => {
    const s = seed(base());
    const host = find(s, 'ho', 'o')!;
    expect(isPlagueInfected(s, host)).toBe(true);
    expect(effectiveRank(s, host)).toBe(0);
    // Pesta rời bàn (hết hạn mô phỏng bằng lifetime 1 rồi qua lượt).
    const expiring: GameState = {
      ...s,
      turn: 'o',
      pieces: s.pieces.map((p) =>
        p.slug === 'pesta' ? { ...p, lifetimeLeft: 1, summonedPly: -99 } : p,
      ),
    };
    let after = applyAction(
      expiring,
      legalActions(expiring).find((a) => a.type === 'move')!,
    );
    after = applyAction(
      after,
      legalActions(after).find((a) => a.type === 'move' && a.from.c === 0)!,
    );
    expect(find(after, 'pesta', 'm')).toBeUndefined();
    expect(after.plagues).toEqual([]);
    const hostAfter = find(after, 'ho', 'o')!;
    expect(isPlagueInfected(after, hostAfter)).toBe(false);
    expect(effectiveRank(after, hostAfter)).toBe(6);
  });

  it('bảo hộ TRƯỚC miễn nhiễm; bảo hộ SAU không cứu vật chủ', () => {
    const turtle = L('rua-co-dai', 'o', 4, 1, 6);
    const s = S([
      L('pesta', 'm', 4, 8),
      P('voi', 'm', 0, 10),
      P('ho', 'o', 4, 2), // trong hào quang Rùa
      turtle,
      P('chuot', 'o', 7, 2),
    ]);
    const seeds = legalActions(s).filter(
      (a) => a.type === 'skill' && a.skill === 'gieo-benh',
    );
    expect(
      seeds.some((a) => a.type === 'skill' && a.target?.c === 4 && a.target?.r === 2),
    ).toBe(false);
    // Gieo trước, Rùa đến sau bảo hộ vật chủ: đếm về 0 vật chủ vẫn chết.
    const seeded = seed(base());
    const staged: GameState = {
      ...seeded,
      plagues: seeded.plagues!.map((pl) => ({ ...pl, turnsLeft: 1, radius: 1 })),
      pieces: [...seeded.pieces, L('rua-co-dai', 'o', 4, 1, 6)],
      turn: 'm',
    };
    const after = applyAction(
      staged,
      legalActions(staged).find((a) => a.type === 'move' && a.from.c === 0)!,
    );
    expect(find(after, 'ho', 'o')).toBeUndefined();
    expect(after.plagues).toEqual([]);
  });
});

describe('Bot dùng được cả 6 loài', () => {
  it('mỗi loài đều có nước triệu hồi/kỹ năng hợp lệ và bot trả nước hợp lệ', () => {
    for (const species of [
      'ky-lan',
      'nhan-su',
      'djinn',
      'than-suong',
      'nguyet-lao',
      'pesta',
    ]) {
      const s = S([P('voi', 'm', 0, 10), P('voi', 'o', 8, 0)], {
        lostPieces: { m: ['ho'], o: [] },
      });
      expect(
        legalActions(s).some((a) => a.type === 'summon' && a.species === species),
      ).toBe(true);
      const plan = chooseBotTurn(s, 'vua', { rng: () => 0.5, maxThinkMs: 300 });
      expect(plan).not.toBeNull();
      expect(
        legalActions(s).some(
          (a) => JSON.stringify(a) === JSON.stringify(plan!.action),
        ) || plan!.action.type === 'pass',
      ).toBe(true);
    }
  });

  it('bot có Nhân Sư/Nguyệt Lão/Pesta trên bàn vẫn ra nước hợp lệ (không treo)', () => {
    const s = S(
      [
        L('nhan-su', 'o', 4, 2),
        P('voi', 'm', 0, 10),
        P('ho', 'm', 4, 7),
        P('chuot', 'o', 7, 2),
      ],
      { turn: 'o' },
    );
    const plan = chooseBotTurn(s, 'kho', { rng: () => 0.5, maxThinkMs: 500 });
    expect(plan).not.toBeNull();
    expect(
      legalActions(s).some(
        (a) => JSON.stringify(a) === JSON.stringify(plan!.action),
      ),
    ).toBe(true);
  });
});
