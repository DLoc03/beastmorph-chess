// ============================================================
// v0.10.5 — UX kích hoạt thần thú:
// - Đế Giang 3 giai đoạn Chuẩn bị → Thực hiện → Hậu quả.
// - Chỉ dẫn từng bước cho kỹ năng nhiều bước.
// - Mọi khả năng thần thú + sự kiện bị động lớn sinh LegendEvent rõ ràng.
// - Hồ Ly cắt đuôi/chết thật phân biệt rõ.
// - Ngưu Lộc tạo rừng ở bất kỳ đâu trên bàn (giữ giá 16🔮 để đo).
// - Cẩm nang tab đầu Tổng quan cơ chế, bí mật Đế Giang giữ nguyên.
// ============================================================
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyAction,
  chaosRandomStep,
  createInitialState,
  legalActions,
  type Action,
  type ChaosEffect,
  type ChaosEvent,
  type ChaosFace,
  type GameState,
  type LegendEvent,
  type PieceState,
  type Side,
  type SkillAction,
  type SummonAction,
} from '../src/engine';
import { createBook } from '../src/ui/book';
import { buildBoard } from '../src/ui/board';
import { chaosPreparationNotice } from '../src/ui/chaosNotice';
import { createGame } from '../src/ui/game';
import { RoomCore } from '../src/online/room-core';

beforeAll(() => {
  window.eval(readFileSync(resolve(process.cwd(), 'public/reference/spectral-piece.js'), 'utf8'));
});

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
  lifetimeLeft = 5,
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
function eventOf(s: GameState, kind: string): LegendEvent {
  const ev = (s.legendEvents ?? []).find((e) => e.kind === kind);
  expect(ev, `thiếu LegendEvent ${kind}`).toBeDefined();
  return ev!;
}
function skill(s: GameState, name: string, pred: (a: SkillAction) => boolean = () => true): SkillAction {
  const act = legalActions(s).find(
    (a): a is SkillAction => a.type === 'skill' && a.skill === name && pred(a),
  );
  expect(act, `thiếu kỹ năng ${name}`).toBeDefined();
  return act!;
}
function summon(s: GameState, species: string, pred: (a: SummonAction) => boolean = () => true): SummonAction {
  const act = legalActions(s).find(
    (a): a is SummonAction => a.type === 'summon' && a.species === species && pred(a),
  );
  expect(act, `thiếu triệu hồi ${species}`).toBeDefined();
  return act!;
}

describe('v0.10.5 — Đế Giang giai đoạn 1 công bố mặt + hiệu ứng', () => {
  const effects: ChaosEffect[] = [
    'kho-troi',
    'nang-luong-dai-loan',
    'nuot-ke-manh',
    'sinh-tu',
    'nem-ke-manh-nhat',
    'hoi-sinh-dai-loan',
  ];
  it('đủ 6 hiệu ứng × 2 mặt đều có nội dung chuẩn bị rõ ràng, không hình đồng xu', () => {
    for (const face of ['heads', 'tails'] as ChaosFace[]) {
      for (const effect of effects) {
        const ev: ChaosEvent = {
          id: '1:0', ply: 1, kind: 'flip', side: 'm', legendId: 'dg',
          legendAt: { c: 4, r: 7 }, face, effect, fizzled: false, detail: {},
        };
        const prep = chaosPreparationNotice(ev)!;
        expect(prep.faceLabel).toBe(face === 'heads' ? 'MẶT NGỬA' : 'MẶT ÚP');
        expect(prep.title).toContain(prep.faceLabel);
        expect(prep.line.length).toBeGreaterThan(20);
        expect(prep.detail.length).toBeGreaterThan(20);
        expect(`${prep.title} ${prep.line} ${prep.detail}`).not.toMatch(/đồng xu|🪙/i);
      }
    }
  });
});

describe('v0.10.5 — Hồ Ly cắt đuôi / chết thật', () => {
  it('cắt đuôi nêu quân tấn công, phe, ô thoát, đuôi còn lại + highlight', () => {
    const s = bm(
      [L('ho-ly', 'o', 4, 5), P('cho', 'm', 4, 6), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { turn: 'm' },
    );
    const after = applyAction(s, { type: 'move', from: { c: 4, r: 6 }, to: { c: 4, r: 5 } });
    const ev = eventOf(after, 'tail-escape');
    expect(ev.title).toContain('HỒ LY ĐỎ CẮT ĐUÔI THẾ MẠNG — THOÁT CHẾT');
    expect(ev.lines.join(' ')).toContain('Chó Xanh');
    expect(ev.lines.join(' ')).toContain('còn 2 đuôi');
    expect(ev.logText).toContain('Chó Xanh');
    expect(ev.highlights).toEqual(expect.arrayContaining([
      expect.objectContaining({ c: 4, r: 6, kind: 'source' }),
      expect.objectContaining({ kind: 'benefit' }),
    ]));
    expect(after.pieces.find((p) => p.slug === 'ho-ly')?.tailsLeft).toBe(2);
  });

  it('hết đuôi thì thông báo chết thật, không nói chạy trốn', () => {
    const s = bm(
      [L('ho-ly', 'o', 4, 5, 6, { tailsLeft: 0 }), P('cho', 'm', 4, 6), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { turn: 'm' },
    );
    const after = applyAction(s, { type: 'move', from: { c: 4, r: 6 }, to: { c: 4, r: 5 } });
    const ev = eventOf(after, 'tail-death');
    expect(ev.title).toContain('ĐÃ CHẾT — KHÔNG THOÁT ĐƯỢC');
    expect(ev.lines.join(' ')).toContain('hết đuôi');
    expect(after.pieces.some((p) => p.slug === 'ho-ly')).toBe(false);
  });

  it('còn đuôi nhưng không ô trống kề cũng chết thật và nêu lý do', () => {
    const blockers = [
      P('meo', 'o', 3, 4), P('meo', 'o', 4, 4), P('meo', 'o', 5, 4),
      P('meo', 'o', 3, 5), P('meo', 'o', 5, 5),
      P('meo', 'o', 3, 6), P('meo', 'o', 5, 6),
    ];
    const s = bm(
      [L('ho-ly', 'o', 4, 5), P('cho', 'm', 4, 6), ...blockers, P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { turn: 'm' },
    );
    const after = applyAction(s, { type: 'move', from: { c: 4, r: 6 }, to: { c: 4, r: 5 } });
    const ev = eventOf(after, 'tail-death');
    expect(ev.lines.join(' ')).toContain('không có ô thoát kề');
    expect(ev.lines.join(' ')).toContain('còn 3 đuôi nhưng không có ô thoát kề');
  });
});

describe('v0.10.5 — thông báo khả năng chủ động của thần thú', () => {
  it('Rùa đẩy, Ngưu Lộc tạo rừng xa, Phượng hồi sinh đều có sự kiện', () => {
    const turtleState = bm(
      [P('ho', 'o', 2, 8), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { spirit: { m: 30, o: 0 } },
    );
    const turtle = applyAction(
      turtleState,
      summon(turtleState, 'rua-co-dai', (a) => a.at.c === 1 && a.at.r === 9),
    );
    expect(eventOf(turtle, 'turtle-push').lines.join(' ')).toContain('Hổ Đỏ');

    const deerState = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      spirit: { m: 18, o: 0 },
    });
    const deer = applyAction(
      deerState,
      summon(
        deerState,
        'nguu-loc',
        (a) => a.at.c === 1 && a.at.r === 9 && a.forestCenter?.c === 8 && a.forestCenter?.r === 0,
      ),
    );
    expect(deer.spirit.m).toBe(0); // giá 18🔮 từ v0.11.1
    const forest = eventOf(deer, 'forest-create');
    expect(forest.title).toContain('TẠO RỪNG');
    expect(forest.lines.join(' ')).toContain('tâm (8,0)');
    expect(forest.highlights.length).toBeGreaterThan(1);

    const phoenixState = bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      spirit: { m: 30, o: 0 },
      lostPieces: { m: ['ho'], o: [] },
    });
    const phoenix = applyAction(
      phoenixState,
      summon(phoenixState, 'phuong-hoang', (a) => Boolean(a.revive)),
    );
    const revive = eventOf(phoenix, 'phoenix-revive');
    expect(revive.lines.join(' ')).toContain('Hổ Xanh');
    expect(revive.lines.join(' ')).toContain('bảo vệ tuyệt đối');
  });

  it('Ma Mút đóng băng, Thương Long dâng nước/đớp bờ, Rồng phun lửa', () => {
    // v0.11.1: Ma Mút đóng băng khi XUẤT HIỆN (Kỷ Băng Hà), không còn kỹ năng
    const mammothState = bm(
      [P('chuot', 'o', 1, 5), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { spirit: { m: 15, o: 0 } },
    );
    const mammoth = applyAction(mammothState, summon(mammothState, 'ma-mut-bang'));
    const freeze = eventOf(mammoth, 'mammoth-freeze');
    expect(freeze.title).toContain('KỶ BĂNG HÀ');
    expect(freeze.lines.join(' ')).toContain('cả hai nhánh sông');

    const mosaState = bm([
      L('thuong-long', 'm', 1, 5), P('meo', 'o', 0, 4), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0),
    ]);
    const flood = applyAction(mosaState, skill(mosaState, 'dang-nuoc'));
    expect(eventOf(flood, 'mosasaur-flood').lines.join(' ')).toContain('dâng thủy triều');

    const biteState = bm([
      L('thuong-long', 'm', 1, 5), P('meo', 'o', 0, 4), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0),
    ]);
    const biteMove = legalActions(biteState).find(
      (a): a is Extract<Action, { type: 'move' }> =>
        a.type === 'move' && a.from.c === 1 && a.from.r === 5 && a.to.c === 0 && a.to.r === 4,
    )!;
    const bite = applyAction(biteState, biteMove);
    expect(eventOf(bite, 'mosasaur-bank-bite').lines.join(' ')).toContain('Mèo Đỏ');

    const dragonState = bm([
      L('rong', 'm', 4, 7), P('ho', 'o', 4, 6), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0),
    ]);
    const dragon = applyAction(
      dragonState,
      skill(dragonState, 'phun-lua', (a) => a.mode === 'vung-quanh'),
    );
    expect(eventOf(dragon, 'dragon-fire').lines.join(' ')).toContain('Hổ Đỏ');
  });

  it('T-Rex ăn chuỗi, Chim Lạc dịch chuyển, Hồ Ly hoán đổi, Địa Long đào hang', () => {
    const trexState = bm([
      L('t-rex', 'm', 4, 8), P('meo', 'o', 4, 7), P('cho', 'o', 4, 6),
      P('voi', 'm', 0, 10), P('voi', 'o', 0, 0),
    ]);
    const chain = legalActions(trexState).find(
      (a): a is Extract<Action, { type: 'move' }> =>
        a.type === 'move' && a.from.c === 4 && a.from.r === 8 && (a.path?.length ?? 0) > 1,
    )!;
    const trex = applyAction(trexState, chain);
    expect(eventOf(trex, 'trex-chain').title).toContain('ĂN CHUỖI');

    const birdState = bm([
      L('chim-lac-viet', 'm', 4, 8), P('ho', 'm', 3, 8), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0),
    ]);
    const bird = applyAction(
      birdState,
      skill(birdState, 'dich-chuyen', (a) => a.passenger?.c === 3 && a.target?.c === 4 && a.target?.r === 2),
    );
    const teleport = eventOf(bird, 'lac-viet-teleport');
    expect(teleport.lines.join(' ')).toContain('Hổ Xanh');
    expect(teleport.lines.join(' ')).toContain('biến mất');

    // v0.11.0: hoán đổi chỉ đồng minh — Voi Xanh ở (8,0).
    const foxState = bm([
      L('ho-ly', 'm', 4, 8), P('voi', 'm', 8, 0), P('meo', 'm', 0, 10), P('meo', 'o', 0, 0),
    ]);
    const fox = applyAction(
      foxState,
      skill(foxState, 'hoan-doi', (a) => a.target?.c === 8 && a.target?.r === 0),
    );
    expect(eventOf(fox, 'ho-ly-swap').lines.join(' ')).toContain('Voi Xanh');

    const wormState = bm([
      L('dia-long', 'm', 4, 8), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0),
    ]);
    const worm = applyAction(
      wormState,
      skill(wormState, 'dao-hang', (a) => a.target?.c === 4 && a.target?.r === 3),
    );
    expect(eventOf(worm, 'dia-long-dig').lines.join(' ')).toContain('miệng đích (4,3)');
  });
});

describe('v0.10.5 — sự kiện bị động lớn', () => {
  it('vào hang chờ + chui hang, chết ô cháy, thần thú hết hạn đều có thông báo', () => {
    const burrowState = bm(
      [P('meo', 'm', 4, 8), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { burrows: [{ legendId: 'worm', side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }] },
    );
    // v0.10.9: vào miệng hang đứng chờ trước (burrow-wait), lượt sau
    // của chủ mới chui sang (burrow-transit).
    const waited = applyAction(burrowState, {
      type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 7 },
    });
    expect(eventOf(waited, 'burrow-wait').lines.join(' ')).toContain('(4,2)');
    const burrow = applyAction(
      { ...waited, turn: 'm' },
      { type: 'burrow', from: { c: 4, r: 7 }, to: { c: 4, r: 2 } },
    );
    expect(eventOf(burrow, 'burrow-transit').lines.join(' ')).toContain('(4,2)');

    const burnState = bm(
      [P('meo', 'm', 4, 8), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)],
      { burning: [{ c: 4, r: 7, turnsLeft: 2, owner: 'o' }] },
    );
    const burn = applyAction(burnState, {
      type: 'move', from: { c: 4, r: 8 }, to: { c: 4, r: 7 },
    });
    expect(eventOf(burn, 'burn-death').lines.join(' ')).toContain('Mèo Xanh');

    const expiryState = bm([
      L('t-rex', 'm', 4, 8, 1), P('meo', 'm', 0, 10), P('meo', 'o', 0, 0),
    ]);
    const expiry = applyAction(expiryState, {
      type: 'move', from: { c: 0, r: 10 }, to: { c: 0, r: 9 },
    });
    expect(eventOf(expiry, 'legend-expired').title).toContain('HẾT HẠN');
  });

  it('online giữ LegendEvent qua chuỗi pass tự động cho cả hai ghế', () => {
    let n = 0;
    const room0 = RoomCore.create('beastmorph', () => `tok-${++n}`);
    room0.claimSeat('', 'Khách');
    const data = room0.serialize();
    const redCat = P('meo', 'o', 0, 0);
    data.state = bm(
      [L('rong', 'm', 4, 7), P('ho', 'o', 4, 6), P('meo', 'm', 0, 10), redCat],
      { spirit: { m: 0, o: 0 }, frozenTurns: { [redCat.id]: 1 } },
    );
    const room = RoomCore.restore(data, () => `tok-${++n}`);
    room.submitAction('m', {
      type: 'skill', at: { c: 4, r: 7 }, skill: 'phun-lua', mode: 'vung-quanh',
    });
    const snap = room.snapshotFor('m');
    expect(snap.passes).toEqual(['o']);
    expect((snap.state.legendEvents ?? []).some((e) => e.kind === 'dragon-fire')).toBe(true);
  });
});

describe('v0.10.5 — cẩm nang đại tu', () => {
  it('tab đầu Tổng quan, đủ tab theo loại thông tin, bí mật Đế Giang tuyệt đối', () => {
    const book = createBook();
    book.open();
    const tabs = [...book.element.querySelectorAll('.book-tab')].map((t) => t.textContent?.trim());
    expect(tabs).toEqual([
      'Tổng quan cơ chế',
      'Quân thường & địa hình',
      'Biến hình',
      'Thần thú',
      'Hai thanh ⚡🔮',
      'Chế độ chơi',
    ]);
    const overview = book.element.querySelector('[data-pane="overview"]')!;
    expect(overview.classList.contains('on')).toBe(true);
    expect(overview.textContent).toContain('MỤC TIÊU — THẮNG, THUA, HÒA');
    expect(overview.textContent).toContain('Chuột cấp 1 ăn được Voi cấp 8');
    expect(overview.textContent).toContain('BIẾN HÌNH LÀ GÌ?');
    expect(overview.textContent).toContain('THẦN THÚ LÀ GÌ?');

    const all = book.element.textContent ?? '';
    expect(all).toContain('Bạn có dám triệu hồi một sinh vật mà đến bạn cũng không thể thao túng chứ?');
    expect(all).not.toMatch(/tung xu|mặt ngửa|mặt úp|Kho trời|Nuốt kẻ mạnh|nuốt chửng|đồng xu/i);
    const deerCard = [...book.element.querySelectorAll('.bk-card')].find(
      (c) => c.textContent?.includes('Ngưu Lộc') && c.textContent?.includes('TẠO RỪNG'),
    )!;
    expect(deerCard.textContent).toContain('BẤT KỲ ĐÂU trên bàn');
    expect(deerCard.textContent).toContain('🔮 18'); // v0.11.1
  });
});

describe('v0.10.5 — chỉ dẫn từng bước trong UI', () => {
  function buildGame() {
    document.body.innerHTML =
      '<div id="energyPanel">' +
      '<div class="erow o" data-resource="energy-o"><div class="ebar" id="ebarO"></div><span id="enumO"></span></div>' +
      '<div class="erow o" data-resource="spirit-o"><div class="sbar"><i id="sfillO"></i></div><span id="snumO"></span></div>' +
      '<div class="erow m" data-resource="energy-m"><div class="ebar" id="ebarM"></div><span id="enumM"></span></div>' +
      '<div class="erow m" data-resource="spirit-m"><div class="sbar"><i id="sfillM"></i></div><span id="snumM"></span></div></div>' +
      '<div id="legendPanel" hidden><div id="legendTitle"></div><div id="legendSlots"></div></div>' +
      '<div id="logpanel"><button id="logToggle">Nhật ký</button><ol id="movelog"></ol></div>' +
      '<div id="stage"><div id="persp"><div id="tilt"><div id="board"><span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span><div class="scan"></div></div></div></div></div>' +
      '<canvas id="fx"></canvas><div id="flash"></div>' +
      '<div id="sbanner"><div id="sbName"></div><div id="sbInfo"></div></div>' +
      '<div id="banner" hidden><div id="bannerTitle"></div><div id="bannerReason"></div><button id="bannerNew"></button></div>' +
      '<div id="ngdlg" hidden><button id="ngStart"></button><button id="ngCancel"></button></div>' +
      '<div id="tfbanner" hidden><span id="tfbText"></span></div>' +
      '<section id="chaosNotice" hidden><div id="chaosKicker"></div><h2 id="chaosTitle"></h2><ul id="chaosBody"></ul><button id="chaosClose">×</button></section>' +
      '<div id="chaosStage" hidden><div id="chaosStageKicker"></div><h2 id="chaosStageTitle"></h2><p id="chaosStageBody"></p><p id="chaosStageDetail"></p>' +
      '<div id="chaosStageSteps"></div><button id="chaosStageNext"></button><button id="chaosStageSkip"></button></div>' +
      '<div id="chaosLine" hidden><span id="chaosLineText"></span></div>' +
      '<div id="tfmenu" hidden></div><div id="skillbar" hidden></div><div id="summonbar" hidden></div>' +
      '<button id="newGameBtn"></button><button id="undoBtn"></button><button id="tfBtn"></button>' +
      '<button id="convertBtn"></button><button id="infoBtn"></button><button id="skipBtn"></button>' +
      '<button id="slowBtn" aria-pressed="false"></button><button id="sndBtn" aria-pressed="true"></button>';
    const view = buildBoard(document.getElementById('board')!);
    return { view, game: createGame(view) };
  }
  const tick = () => new Promise((r) => setTimeout(r, 20));


  it('Đế Giang v0.12.2: dòng chữ nhẹ báo kỹ năng → thực hiện → thẻ hậu quả tự đóng', async () => {
    let seed = 1;
    for (;; seed++) {
      const a = chaosRandomStep(seed);
      if (a.value >= 0.5) continue;
      const b = chaosRandomStep(a.state);
      if (Math.floor(b.value * 6) === 0) break; // mặt ngửa + Kho trời
    }
    const { game } = buildGame();
    game.loadState(bm(
      [L('de-giang', 'm', 4, 7), P('meo', 'm', 0, 10), P('meo', 'o', 0, 0)],
      { rngState: seed, spirit: { m: 8, o: 0 } },
    ));
    await tick();
    // Không bắt bấm phân giải: có nút lăn thay thế + thi triển ngay,
    // và hẹn tự thi triển sau cửa sổ chờ.
    const btn = [...document.querySelectorAll('#skillbar button')].find((b) =>
      b.textContent?.includes('Thi triển ngay'),
    ) as HTMLButtonElement;
    expect(btn).toBeDefined();
    expect(
      [...document.querySelectorAll('#skillbar button')].some((b) =>
        b.textContent?.includes('Lăn Đế Giang thay thế'),
      ),
    ).toBe(true);
    btn.click();
    await tick();
    const line = document.getElementById('chaosLine')!;
    expect(line.hidden).toBe(false);
    expect(document.getElementById('chaosLineText')!.textContent).toContain(
      'Đế Giang chuẩn bị thi triển: Kho trời',
    );
    // Bấm dòng chữ = bỏ qua trình diễn, tới thẻ hậu quả.
    line.click();
    await new Promise((r) => setTimeout(r, 120));
    expect(document.getElementById('chaosNotice')!.hidden).toBe(false);
    expect(document.getElementById('chaosBody')!.textContent).toContain('+12🔮');
    expect(document.getElementById('movelog')!.textContent).toContain('+12🔮');
    // Bấm ra ngoài thẻ = đóng (fade out).
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
    expect(document.getElementById('chaosNotice')!.hidden).toBe(true);
  });

  it('Đế Giang v0.12.2: không bấm gì cũng tự thi triển sau cửa sổ chờ', async () => {
    const { game } = buildGame();
    game.loadState(bm(
      [L('de-giang', 'm', 4, 7), P('meo', 'm', 0, 10), P('meo', 'o', 0, 0)],
      { spirit: { m: 8, o: 0 } },
    ));
    await tick();
    // Chờ qua cửa sổ tự phân giải (3s) + trình diễn, không bấm nút nào.
    await new Promise((r) => setTimeout(r, 6500));
    const log = document.getElementById('movelog')!.textContent ?? '';
    const noticeShown = !document.getElementById('chaosNotice')!.hidden;
    expect(log.includes('Đế Giang') || noticeShown).toBe(true);
  }, 15000);

  it('Phượng hồi sinh: bước 1 chọn quân, bước 2 tế đàn, bước 3 nơi đặt quân hồi sinh', async () => {
    const { view, game } = buildGame();
    game.loadState(bm([P('voi', 'm', 0, 10), P('voi', 'o', 0, 0)], {
      spirit: { m: 30, o: 0 },
      lostPieces: { m: ['ho'], o: [] },
    }));
    await tick();
    (document.querySelector('.lgslot[data-species="phuong-hoang"]') as HTMLButtonElement).click();
    await tick();
    expect(document.getElementById('summonbar')!.textContent).toContain('Bước 1/3');
    expect(document.getElementById('summonbar')!.textContent).toContain('Chọn quân thường đã mất để Phượng Hoàng hồi sinh');
    const reviveBtn = [...document.querySelectorAll('#summonbar button')].find((b) =>
      b.textContent?.includes('Hổ'),
    ) as HTMLButtonElement;
    reviveBtn.click();
    await tick();
    expect(document.getElementById('skillbar')!.textContent).toContain('Bước 2/3');
    expect(document.getElementById('skillbar')!.textContent).toContain('Chọn tế đàn');
    view.cells[9]![1]!.click();
    await tick();
    expect(document.getElementById('skillbar')!.textContent).toContain('Bước 3/3');
    expect(document.getElementById('skillbar')!.textContent).toContain('Chọn nơi đặt quân cờ hồi sinh');
  });

  it('Chim Lạc và Hồ Ly có bước đầu + bước chọn đích rõ ràng', async () => {
    const bird = buildGame();
    bird.game.loadState(bm([
      L('chim-lac-viet', 'm', 4, 8), P('ho', 'm', 3, 8), P('voi', 'm', 0, 10), P('voi', 'o', 0, 0),
    ]));
    await tick();
    bird.view.cells[8]![4]!.querySelector<HTMLElement>('.tok')!.click();
    await tick();
    expect(document.getElementById('skillbar')!.textContent).toContain('Bước 1/3');
    const teleportBtn = [...document.querySelectorAll('#skillbar button')].find((b) =>
      b.textContent?.includes('Dịch chuyển'),
    ) as HTMLButtonElement;
    teleportBtn.click();
    await tick();
    expect(document.getElementById('skillbar')!.textContent).toContain('Bước 2/3');
    expect(document.getElementById('skillbar')!.textContent).toContain('Chọn quân đồng minh được Chim Lạc Việt chở');

    const fox = buildGame();
    fox.game.loadState(bm([
      L('ho-ly', 'm', 4, 8), P('voi', 'o', 8, 0), P('meo', 'm', 0, 10), P('meo', 'o', 0, 0),
    ]));
    await tick();
    fox.view.cells[8]![4]!.querySelector<HTMLElement>('.tok')!.click();
    await tick();
    expect(document.getElementById('skillbar')!.textContent).toContain('Bước 1/2');
    const swapBtn = [...document.querySelectorAll('#skillbar button')].find((b) =>
      b.textContent?.includes('Hoán đổi'),
    ) as HTMLButtonElement;
    swapBtn.click();
    await tick();
    expect(document.getElementById('skillbar')!.textContent).toContain('Bước 2/2');
    expect(document.getElementById('skillbar')!.textContent).toContain('Chọn quân ĐỒNG MINH đổi chỗ với Hồ Ly');
  });
});
