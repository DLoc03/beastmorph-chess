// ============================================================
// v0.10.7 — hoạt ảnh THỰC THI khả năng Đế Giang (mẫu demo Nguyen duyệt
// 'khá tốt') + Thần Thoại chơi online 2 người.
//  1. chaosExecutionPlan suy thuần từ ChaosEvent cho đủ 6 hiệu ứng × 2 mặt.
//  2. Board: canvas hỗn mang tạo được, vòng cảnh báo Đế Giang (yên/alert),
//     token charged/drained/swell, nuốt chửng + ném không ném lỗi (jsdom
//     không có canvas 2d — chỉ khẳng định cấu trúc + không crash; chuyển
//     động thật kiểm bằng trình duyệt).
//  3. Online Thần Thoại: RoomCore mode than-thoai, rematch giữ mode,
//     worker whitelist + cẩm nang/radio cập nhật.
// ============================================================
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ChaosEvent } from '../src/engine';
import { buildBoard, type BoardView } from '../src/ui/board';
import { chaosExecutionPlan } from '../src/ui/chaosNotice';
import { RoomCore } from '../src/online/room-core';

beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
});

function flipEvent(
  effect: string,
  face: 'heads' | 'tails',
  detail: Record<string, unknown> = {},
): ChaosEvent {
  return {
    id: `ev-${effect}-${face}`,
    ply: 10,
    kind: 'flip',
    side: 'm',
    legendId: 'de-giang-m',
    legendAt: { c: 4, r: 5 },
    face,
    effect: effect as never,
    fizzled: false,
    detail,
  } as ChaosEvent;
}

describe('v0.10.7 — chaosExecutionPlan đủ 6 hiệu ứng × 2 mặt', () => {
  it('kho-troi: phe hưởng lợi + số thực nhận theo mặt', () => {
    const heads = chaosExecutionPlan([
      flipEvent('kho-troi', 'heads', {
        targetSide: 'm',
        amount: 12,
        requestedAmount: 12,
        resourceBefore: 8,
        resourceAfter: 20,
      }),
    ])!;
    expect(heads.targetSide).toBe('m');
    expect(heads.amount).toBe(12);
    const tails = chaosExecutionPlan([
      flipEvent('kho-troi', 'tails', {
        targetSide: 'o',
        amount: 5,
        requestedAmount: 12,
        resourceBefore: 25,
        resourceAfter: 30,
      }),
    ])!;
    expect(tails.targetSide).toBe('o');
    expect(tails.amount).toBe(5);
    expect(tails.requestedAmount).toBe(12);
  });

  it('nang-luong-dai-loan: sóng quét quân phe chủ, ⚡ trước→sau', () => {
    const pieces = [
      { c: 1, r: 8 },
      { c: 4, r: 9 },
    ];
    const heads = chaosExecutionPlan(
      [
        flipEvent('nang-luong-dai-loan', 'heads', {
          targetSide: 'm',
          resourceBefore: 3,
          resourceAfter: 12,
        }),
      ],
      pieces,
    )!;
    expect(heads.sweepPieces).toEqual(pieces);
    expect(heads.resourceAfter).toBe(12);
    const tails = chaosExecutionPlan(
      [
        flipEvent('nang-luong-dai-loan', 'tails', {
          targetSide: 'm',
          resourceBefore: 9,
          resourceAfter: 0,
        }),
      ],
      pieces,
    )!;
    expect(tails.targetSide).toBe('m'); // luôn phe chủ, kể cả mặt úp
    expect(tails.resourceAfter).toBe(0);
  });

  it('nuot-ke-manh: ô bị nuốt + ô bảo vệ tuyệt đối sống sót', () => {
    const plan = chaosExecutionPlan([
      flipEvent('nuot-ke-manh', 'tails', {
        targetSide: 'm',
        destroyed: [
          { slug: 'ho', side: 'm', c: 2, r: 8 },
          { slug: 'bao', side: 'm', c: 6, r: 8 },
        ],
        protectedPieces: [{ slug: 'voi', side: 'm', c: 4, r: 8 }],
      }),
    ])!;
    expect(plan.destroyed).toEqual([
      { c: 2, r: 8 },
      { c: 6, r: 8 },
    ]);
    expect(plan.protectedPieces).toEqual([{ c: 4, r: 8 }]);
  });

  it('sinh-tu: ngửa +lượt, úp tan biến', () => {
    const heads = chaosExecutionPlan([
      flipEvent('sinh-tu', 'heads', { amount: 3, lifetimeBefore: 2, lifetimeAfter: 5 }),
    ])!;
    expect(heads.vanished).toBe(false);
    expect(heads.amount).toBe(3);
    const tails = chaosExecutionPlan([
      flipEvent('sinh-tu', 'tails', { vanished: true }),
    ])!;
    expect(tails.vanished).toBe(true);
  });

  it('nem-ke-manh-nhat: from/to/cause giữ nguyên cho vòi khói + đáp', () => {
    const plan = chaosExecutionPlan([
      flipEvent('nem-ke-manh-nhat', 'heads', {
        targetSide: 'o',
        thrown: {
          slug: 'voi',
          side: 'o',
          c: 2,
          r: 5,
          from: { c: 0, r: 0 },
          to: { c: 2, r: 5 },
          died: true,
          cause: 'drown',
          landing: 'river',
        },
      }),
    ])!;
    expect(plan.thrown).toEqual({
      from: { c: 0, r: 0 },
      to: { c: 2, r: 5 },
      died: true,
      cause: 'drown',
    });
  });

  it('hoi-sinh-dai-loan + nuốt chửng kèm theo; không flip → null', () => {
    const swallow: ChaosEvent = {
      id: 'ev-swallow',
      ply: 10,
      kind: 'swallow',
      side: 'm',
      legendId: 'de-giang-m',
      legendAt: { c: 4, r: 5 },
      victimId: 'ho-o',
      victimSlug: 'ho',
      victimSide: 'o',
      victimKind: 'normal',
      at: { c: 4, r: 4 },
    };
    const plan = chaosExecutionPlan([
      flipEvent('hoi-sinh-dai-loan', 'tails', {
        targetSide: 'o',
        revived: [
          { slug: 'su-tu', side: 'o', c: 3, r: 1 },
          { slug: 'ho', side: 'o', c: 5, r: 1 },
        ],
      }),
      swallow,
    ])!;
    expect(plan.revived).toHaveLength(2);
    expect(plan.swallows).toEqual([{ at: { c: 4, r: 4 }, legendAt: { c: 4, r: 5 } }]);
    expect(chaosExecutionPlan([swallow])).toBeNull();
  });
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

describe('v0.10.7 — board: canvas hỗn mang + vòng cảnh báo', () => {
  it('playChaosExecution tạo canvas .chaosfx; token charged/drained/swell đúng pha', () => {
    const { board, view } = buildFreshBoard();
    view.syncPieces([
      { slug: 'de-giang', side: 'm', c: 4, r: 5 },
      { slug: 'ho', side: 'm', c: 2, r: 8 },
      { slug: 'cho', side: 'm', c: 6, r: 8 },
    ]);
    const energy = chaosExecutionPlan(
      [
        flipEvent('nang-luong-dai-loan', 'tails', {
          targetSide: 'm',
          resourceBefore: 9,
          resourceAfter: 0,
        }),
      ],
      [
        { c: 2, r: 8 },
        { c: 6, r: 8 },
      ],
    )!;
    view.playChaosExecution(energy, 'charge');
    expect(board.querySelector('canvas.chaosfx')).not.toBeNull();
    view.playChaosExecution(energy, 'impact');
    const ho = view.cells[8]![2]!.querySelector(':scope > .tok')!;
    expect(ho.classList.contains('chaos-drained')).toBe(true);
    view.clearChaosExecution();
    expect(ho.classList.contains('chaos-drained')).toBe(false);

    const sinhTu = chaosExecutionPlan([
      flipEvent('sinh-tu', 'heads', { amount: 3 }),
    ])!;
    view.playChaosExecution(sinhTu, 'impact');
    const dg = view.cells[5]![4]!.querySelector(':scope > .tok')!;
    expect(dg.classList.contains('chaos-swell')).toBe(true);
    view.clearChaosExecution();
  });

  it('vòng cảnh báo: yên mờ tím, alert đỏ; sync lại không nhân đôi', () => {
    const { board, view } = buildFreshBoard();
    const base = { burning: [], flooded: [] };
    view.syncFieldEffects({
      ...base,
      chaosGuards: [{ c: 4, r: 5, side: 'm', alert: false }],
    });
    let guard = board.querySelector('.chaosguard')!;
    expect(guard.classList.contains('alert')).toBe(false);
    expect(guard.querySelector('.guard-ring')).not.toBeNull();
    view.syncFieldEffects({
      ...base,
      chaosGuards: [{ c: 4, r: 5, side: 'm', alert: true }],
    });
    expect(board.querySelectorAll('.chaosguard')).toHaveLength(1);
    guard = board.querySelector('.chaosguard')!;
    expect(guard.classList.contains('alert')).toBe(true);
    view.syncFieldEffects(base);
    expect(board.querySelector('.chaosguard')).toBeNull();
  });

  it('nuốt chửng kề bên + ném kèm vòi khói không ném lỗi trong jsdom', async () => {
    const { view } = buildFreshBoard();
    view.syncPieces([
      { slug: 'de-giang', side: 'm', c: 4, r: 5 },
      { slug: 'voi', side: 'o', c: 0, r: 0 },
    ]);
    expect(() => view.playChaosSwallow({ c: 4, r: 4 }, { c: 4, r: 5 })).not.toThrow();
    await expect(
      view.animateChaosThrow({ c: 0, r: 0 }, { c: 2, r: 5 }, true, {
        source: { c: 4, r: 5 },
        face: 'heads',
        cause: 'drown',
      }),
    ).resolves.toBeUndefined();
    view.clearChaosExecution();
  });
});

describe('v0.10.7 — Thần Thoại chơi online', () => {
  it('RoomCore than-thoai: 24 quân, rematch giữ mode', () => {
    let n = 0;
    const room = RoomCore.create('than-thoai', () => `tok-${++n}`);
    room.claimSeat('', 'Khách');
    const snap = room.snapshotFor('m');
    expect(snap.state.mode).toBe('than-thoai');
    expect(snap.state.pieces).toHaveLength(24);
    expect(snap.state.escalated).toBe(false);
    room.resign('o');
    expect(room.rematch('m')).toBe(false);
    expect(room.rematch('o')).toBe(true);
    const after = room.snapshotFor('m');
    expect(after.state.mode).toBe('than-thoai');
    expect(after.state.pieces).toHaveLength(24);
    expect(after.state.ply).toBe(0);
  });

  it('worker whitelist than-thoai; radio bỏ "chỉ offline"; cẩm nang ghi online Thần Thoại', () => {
    const worker = readFileSync(resolve(process.cwd(), 'worker/worker.ts'), 'utf8');
    expect(worker.match(/body\?\.mode === 'than-thoai'/g)).toHaveLength(2);
    const index = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(index).not.toContain('chỉ offline');
    const book = readFileSync(resolve(process.cwd(), 'src/ui/book.ts'), 'utf8');
    expect(book).toContain('Chủ phòng chọn chế độ (Cổ điển, Beastmorph hoặc Thần Thoại)');
    expect(book).toContain('đánh lại giữ nguyên chế độ phòng');
  });
});
