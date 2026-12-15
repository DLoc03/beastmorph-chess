// v0.10.2 — Thông báo hậu quả Đế Giang phải rõ cho CẢ HAI người chơi:
// mặt ngửa/úp + tên hiệu ứng + hậu quả cụ thể (quân/phe/số liệu/ô đáp),
// highlight ô bị ảnh hưởng, nhật ký cùng nội dung, online không mất sự kiện
// khi server tự xâu chuỗi pass.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyAction,
  chaosRandomStep,
  createInitialState,
  legalActions,
  type ChaosEffect,
  type ChaosEvent,
  type ChaosFace,
  type GameState,
  type PieceState,
  type Side,
  type SkillAction,
} from '../src/engine';
import { RoomCore } from '../src/online/room-core';
import { buildBoard } from '../src/ui/board';
import {
  chaosEventLogText,
  chaosEventNotice,
  chaosEventsNotice,
} from '../src/ui/chaosNotice';
import { createGame } from '../src/ui/game';

beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

let seq = 0;
function P(slug: string, side: Side, c: number, r: number, extra: Partial<PieceState> = {}): PieceState {
  seq += 1;
  return { id: `${side}:${slug}:${seq}`, slug, side, kind: 'normal', c, r, ...extra };
}
function L(slug: string, side: Side, c: number, r: number, lifetimeLeft = 7, extra: Partial<PieceState> = {}): PieceState {
  return P(slug, side, c, r, {
    kind: 'legend',
    lifetimeLeft,
    summonedPly: -99,
    skillsUsed: {},
    ...extra,
  });
}
function bm(pieces: PieceState[], patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState('beastmorph'), pieces, ...patch };
}

const EFFECTS: ChaosEffect[] = [
  'kho-troi',
  'nang-luong-dai-loan',
  'nuot-ke-manh',
  'sinh-tu',
  'nem-ke-manh-nhat',
  'hoi-sinh-dai-loan',
];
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
function resolveFlip(s: GameState): GameState {
  const act = legalActions(s).find(
    (a): a is SkillAction => a.type === 'skill' && a.skill === 'hon-mang',
  );
  expect(act).toBeDefined();
  return applyAction(s, act!);
}
function flipNotice(s: GameState) {
  const ev = s.chaosEvents.find((e) => e.kind === 'flip');
  expect(ev).toBeDefined();
  return { ev: ev!, notice: chaosEventNotice(ev!) };
}

describe('v0.10.2 — nội dung thông báo từng hiệu ứng', () => {
  it('Kho trời ghi phe nhận, số thực nhận và trước → sau; đầy trần nói rõ tan vào hư vô', () => {
    const gain = flipNotice(resolveFlip(flipState('heads', 'kho-troi', [], {
      spirit: { m: 8, o: 0 },
    })));
    expect(gain.notice.title).toBe('ĐẾ GIANG — MẶT NGỬA · KHO TRỜI');
    expect(gain.notice.lines).toEqual(['Phe Xanh nhận +12🔮 (8 → 20🔮).']);
    expect(gain.notice.resources).toEqual([{ side: 'm', kind: 'spirit' }]);
    expect(chaosEventLogText(gain.ev)).toContain(gain.notice.lines[0]);

    const capped = flipNotice(resolveFlip(flipState('tails', 'kho-troi', [], {
      spirit: { m: 0, o: 25 },
    })));
    expect(capped.notice.lines[0]).toContain('Phe Đỏ nhận +5🔮 thay vì +12🔮');
    expect(capped.notice.lines[0]).toContain('25 → 30🔮');

    const full = flipNotice(resolveFlip(flipState('heads', 'kho-troi', [], {
      spirit: { m: 30, o: 0 },
    })));
    expect(full.notice.title).toContain('TAN VÀO HƯ VÔ');
    expect(full.notice.lines[0]).toContain('đã đầy trần (30🔮)');
  });

  it('Năng lượng đại loạn ghi rõ toàn quân phe nào đầy/về 0 kèm số trước → sau', () => {
    const full = flipNotice(resolveFlip(flipState('heads', 'nang-luong-dai-loan', [], {
      energy: { m: 3, o: 5 },
    })));
    expect(full.notice.lines).toEqual([
      'Toàn quân phe Xanh được nạp đầy năng lượng: thanh ⚡ tăng 3 → 12⚡.',
    ]);
    const empty = flipNotice(resolveFlip(flipState('tails', 'nang-luong-dai-loan', [], {
      energy: { m: 12, o: 5 },
    })));
    expect(empty.notice.title).toContain('MẶT ÚP');
    expect(empty.notice.lines).toEqual([
      'Toàn quân phe Xanh mất sạch năng lượng: thanh ⚡ giảm 12 → 0⚡.',
    ]);
    const fizzle = flipNotice(resolveFlip(flipState('heads', 'nang-luong-dai-loan', [], {
      energy: { m: 12, o: 5 },
    })));
    expect(fizzle.notice.lines[0]).toContain('vốn đã đầy 12⚡');
    expect(fizzle.notice.title).toContain('TAN VÀO HƯ VÔ');
  });

  it('Nuốt kẻ mạnh liệt kê quân bị diệt và quân được bảo vệ sống sót theo tên + phe', () => {
    const after = resolveFlip(flipState('heads', 'nuot-ke-manh', [
      P('bao', 'o', 8, 2),
      P('ho', 'o', 8, 3),
      P('voi', 'o', 2, 1),
      L('rua-co-dai', 'o', 2, 2, 8),
    ]));
    const { ev, notice } = flipNotice(after);
    expect(ev.kind === 'flip' && ev.detail.protectedPieces?.map((p) => p.slug)).toEqual(['voi']);
    expect(notice.lines).toContain('Báo và Hổ của phe Đỏ bị Đế Giang nuốt chửng và rời bàn.');
    expect(notice.lines).toContain('Voi của phe Đỏ được bảo vệ tuyệt đối nên sống sót.');
    expect(notice.highlights).toEqual(expect.arrayContaining([
      expect.objectContaining({ c: 8, r: 2, kind: 'harm' }),
      expect.objectContaining({ c: 8, r: 3, kind: 'harm' }),
      expect.objectContaining({ c: 2, r: 1, kind: 'protected' }),
      expect.objectContaining({ c: 4, r: 7, kind: 'source' }),
    ]));

    const none = flipNotice(resolveFlip(flipState('heads', 'nuot-ke-manh')));
    expect(none.notice.lines[0]).toContain('không còn quân thường cấp 5 trở lên');
    expect(none.notice.title).toContain('TAN VÀO HƯ VÔ');
  });

  it('Sinh tử ghi +lượt còn lại, tan biến, hoặc bảo vệ tuyệt đối chặn', () => {
    const plus = flipNotice(resolveFlip(flipState('heads', 'sinh-tu')));
    expect(plus.notice.lines).toEqual(['Đế Giang được +3 lượt tồn tại (7 → còn 10 lượt).']);
    expect(plus.notice.highlights).toContainEqual(
      expect.objectContaining({ c: 4, r: 7, kind: 'benefit' }),
    );

    const vanish = flipNotice(resolveFlip(flipState('tails', 'sinh-tu')));
    expect(vanish.notice.lines).toEqual(['Đế Giang tan biến vào hỗn mang và rời bàn ngay lập tức.']);
    expect(vanish.notice.highlights).toContainEqual(
      expect.objectContaining({ c: 4, r: 7, kind: 'harm' }),
    );

    const phoenix = L('phuong-hoang', 'm', 0, 9, 5);
    const guardedState = bm(
      [L('de-giang', 'm', 4, 7, 7, { guardedById: phoenix.id }), phoenix, P('meo', 'm', 0, 10), P('meo', 'o', 0, 0)],
      { rngState: seedFor('tails', 'sinh-tu') },
    );
    const guarded = flipNotice(resolveFlip(guardedState));
    expect(guarded.notice.lines[0]).toContain('được bảo vệ tuyệt đối nên không tan biến');
    expect(guarded.notice.lines[0]).toContain('còn 7 lượt tồn tại');
    expect(guarded.notice.title).not.toContain('TAN VÀO HƯ VÔ');
  });

  it('Ném kẻ mạnh nhất nêu quân, phe, ô xuất phát, loại ô đáp và sống/chết', () => {
    const ev: ChaosEvent = {
      id: '1:0', ply: 1, kind: 'flip', side: 'm', legendId: 'dg', legendAt: { c: 4, r: 7 },
      face: 'heads', effect: 'nem-ke-manh-nhat', fizzled: false,
      detail: {
        targetSide: 'o',
        thrown: {
          id: 'o:voi', slug: 'voi', side: 'o', c: 2, r: 5,
          from: { c: 0, r: 0 }, to: { c: 2, r: 5 }, died: true,
          cause: 'drown', landing: 'river',
        },
      },
    };
    const notice = chaosEventNotice(ev);
    expect(notice.lines).toEqual([
      'Voi của phe Đỏ bị ném từ (0,0) tới ô sông (2,5) và chết đuối.',
    ]);
    expect(notice.highlights).toEqual(expect.arrayContaining([
      expect.objectContaining({ c: 0, r: 0, kind: 'neutral' }),
      expect.objectContaining({ c: 2, r: 5, kind: 'harm' }),
    ]));

    const alive: ChaosEvent = {
      ...ev,
      detail: {
        targetSide: 'o',
        thrown: {
          id: 'o:voi', slug: 'voi', side: 'o', c: 3, r: 6,
          from: { c: 0, r: 0 }, to: { c: 3, r: 6 }, died: false,
          landing: 'forest',
        },
      },
    };
    expect(chaosEventNotice(alive).lines[0]).toContain('tới ô rừng (3,6) và vẫn sống');

    const phoenix = L('phuong-hoang', 'o', 0, 1, 5);
    const none = flipNotice(resolveFlip(bm(
      [
        L('de-giang', 'm', 4, 7),
        P('meo', 'm', 0, 10),
        phoenix,
        P('voi', 'o', 0, 0, { guardedById: phoenix.id }),
      ],
      { rngState: seedFor('heads', 'nem-ke-manh-nhat') },
    )));
    expect(none.notice.lines[0]).toContain('không có quân thường nào có thể bị ném');
  });

  it('Hồi sinh đại loạn nêu quân, phe, ô hồi sinh và lý do hồi sinh một phần', () => {
    const full = flipNotice(resolveFlip(flipState('tails', 'hoi-sinh-dai-loan', [], {
      lostPieces: { m: [], o: ['soi', 'su-tu', 'bao'] },
    })));
    expect(full.notice.lines[0]).toContain('Sư tử và Báo của phe Đỏ hồi sinh cạnh hang nhà');
    expect(full.notice.highlights.filter((h) => h.kind === 'benefit')).toHaveLength(2);

    const partial = flipNotice(resolveFlip(flipState('heads', 'hoi-sinh-dai-loan', [], {
      lostPieces: { m: ['ho'], o: [] },
    })));
    expect(partial.notice.lines).toContain(
      'Chỉ hồi sinh được 1/2 quân vì phe Xanh chỉ có 1 quân thường đã mất.',
    );

    const none = flipNotice(resolveFlip(flipState('heads', 'hoi-sinh-dai-loan')));
    expect(none.notice.lines[0]).toContain('chưa mất quân thường nào để hồi sinh');
    expect(none.notice.title).toContain('TAN VÀO HƯ VÔ');
  });

  it('Nuốt chửng bị động nêu nạn nhân, phe, lý do đứng kề và highlight cả nguồn lẫn nạn nhân', () => {
    const s = bm([
      L('de-giang', 'm', 4, 7),
      P('ho', 'o', 4, 9),
      P('voi', 'm', 0, 10),
      P('voi', 'o', 0, 0),
    ], { turn: 'o' });
    const after = applyAction(s, { type: 'move', from: { c: 4, r: 9 }, to: { c: 4, r: 8 } });
    const ev = after.chaosEvents.find((e) => e.kind === 'swallow')!;
    const notice = chaosEventNotice(ev);
    expect(notice.title).toBe('ĐẾ GIANG NUỐT CHỬNG QUÂN KỀ BÊN');
    expect(notice.lines).toEqual([
      'Hổ của phe Đỏ đứng tiếp giáp Đế Giang tại (4,8) nên bị nuốt chửng ngay lập tức.',
    ]);
    expect(notice.highlights).toEqual(expect.arrayContaining([
      expect.objectContaining({ c: 4, r: 7, kind: 'source' }),
      expect.objectContaining({ c: 4, r: 8, kind: 'harm' }),
    ]));
    expect(chaosEventLogText(ev)).toContain(notice.lines[0]);
  });

  it('gộp phân giải + nuốt chửng kèm theo vào một thẻ, không mất dòng nào', () => {
    const flip: ChaosEvent = {
      id: '1:0', ply: 1, kind: 'flip', side: 'm', legendId: 'dg', legendAt: { c: 4, r: 7 },
      face: 'tails', effect: 'kho-troi', fizzled: false,
      detail: { targetSide: 'o', requestedAmount: 12, amount: 12, resourceBefore: 0, resourceAfter: 12 },
    };
    const swallow: ChaosEvent = {
      id: '1:1', ply: 1, kind: 'swallow', side: 'm', legendId: 'dg', legendAt: { c: 4, r: 7 },
      victimId: 'o:ho', victimSlug: 'ho', victimSide: 'o', victimKind: 'normal', at: { c: 4, r: 8 },
    };
    const notice = chaosEventsNotice([flip, swallow])!;
    expect(notice.title).toContain('MẶT ÚP · KHO TRỜI');
    expect(notice.lines).toHaveLength(2);
    expect(notice.lines[1]).toContain('Hổ của phe Đỏ');
  });
});

describe('v0.10.2 — thẻ thông báo + highlight trong game', () => {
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
      '<div id="chaosStage" hidden><div id="chaosStageKicker"></div><h2 id="chaosStageTitle"></h2><p id="chaosStageBody"></p><p id="chaosStageDetail"></p><div id="chaosStageSteps"></div><button id="chaosStageNext"></button><button id="chaosStageSkip"></button></div>' +
      '<div id="tfmenu" hidden></div><div id="skillbar" hidden></div><div id="summonbar" hidden></div>' +
      '<button id="newGameBtn"></button><button id="undoBtn"></button><button id="tfBtn"></button>' +
      '<button id="convertBtn"></button><button id="infoBtn"></button><button id="skipBtn"></button>' +
      '<button id="slowBtn" aria-pressed="false"></button><button id="sndBtn" aria-pressed="true"></button>';
    const view = buildBoard(document.getElementById('board')!);
    return { view, game: createGame(view) };
  }

  it('bấm tự phân giải hiện thẻ hậu quả, highlight ô bị diệt, nhật ký cùng nội dung; đóng thẻ xóa highlight', async () => {
    const { view, game } = buildGame();
    game.loadState(flipState('heads', 'nuot-ke-manh', [
      P('bao', 'o', 8, 2),
      P('ho', 'o', 8, 3),
      P('voi', 'o', 2, 1),
      L('rua-co-dai', 'o', 2, 2, 8),
    ]));
    const btn = [...document.querySelectorAll('#skillbar button')].find((b) =>
      b.textContent?.includes('Hỗn Mang tự phân giải'),
    ) as HTMLButtonElement | undefined;
    expect(btn).toBeDefined();
    btn!.click();
    await new Promise((r) => setTimeout(r, 30));
    // v0.10.5: bỏ qua hai giai đoạn trình diễn để tới thẻ hậu quả.
    (document.getElementById('chaosStageSkip') as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 80));

    const notice = document.getElementById('chaosNotice')!;
    expect(notice.hidden).toBe(false);
    expect(document.getElementById('chaosTitle')!.textContent).toContain('MẶT NGỬA · NUỐT KẺ MẠNH');
    expect(document.getElementById('chaosBody')!.textContent).toContain(
      'Báo và Hổ của phe Đỏ bị Đế Giang nuốt chửng',
    );
    expect(document.getElementById('chaosBody')!.textContent).toContain(
      'Voi của phe Đỏ được bảo vệ tuyệt đối nên sống sót',
    );
    expect(view.cells[2]![8]!.classList.contains('chaos-harm')).toBe(true);
    expect(view.cells[1]![2]!.classList.contains('chaos-protected')).toBe(true);
    expect(document.getElementById('movelog')!.textContent).toContain(
      'Báo và Hổ của phe Đỏ bị Đế Giang nuốt chửng',
    );

    (document.getElementById('chaosClose') as HTMLButtonElement).click();
    expect(notice.hidden).toBe(true);
    expect(view.cells[2]![8]!.classList.contains('chaos-hit')).toBe(false);
  });
});

describe('v0.10.2 — online giữ sự kiện qua chuỗi pass tự động', () => {
  it('snapshot sau phân giải + pass vẫn chứa sự kiện flip cho cả hai client', () => {
    let n = 0;
    const room0 = RoomCore.create('beastmorph', () => `tok-${++n}`);
    room0.claimSeat('', 'Khách');
    const data = room0.serialize();
    // Mèo Đỏ duy nhất bị đóng băng và Đỏ không đủ linh khí triệu hồi: sau phân
    // giải của Xanh, server tự pass lượt Đỏ rồi mới phát snapshot.
    const redCat = P('meo', 'o', 0, 0);
    data.state = bm(
      [L('de-giang', 'm', 4, 7), P('meo', 'm', 0, 10), redCat],
      {
        rngState: seedFor('heads', 'kho-troi'),
        spirit: { m: 8, o: 0 },
        frozenTurns: { [redCat.id]: 1 },
      },
    );
    const room = RoomCore.restore(data, () => `tok-${++n}`);
    room.submitAction('m', { type: 'skill', at: { c: 4, r: 7 }, skill: 'hon-mang' });
    const snap = room.snapshot();
    expect(snap.passes).toEqual(['o']);
    expect(snap.state.turn).toBe('m');
    expect(snap.state.chaosEvents.some((e) => e.kind === 'flip')).toBe(true);
    const notice = chaosEventsNotice(snap.state.chaosEvents)!;
    expect(notice.lines[0]).toContain('Phe Xanh nhận +12🔮 (8 → 20🔮)');
  });
});
