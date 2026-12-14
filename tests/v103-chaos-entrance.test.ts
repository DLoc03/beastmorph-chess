// v0.10.3 — Màn chào sân GIÁNG LÂM HỖN MANG bản dựng lại (Nguyen duyệt
// trên demo): trong jsdom không có canvas/WAAPI nên hiệu ứng phải đặt quân
// ngay và kết thúc sạch, không treo, không để lại lớp phủ hỗn mang nào.
// Cảnh đầy đủ được kiểm chứng bằng trình duyệt thật (scripts/shot-v103.ts).
import { beforeEach, describe, expect, it } from 'vitest';
import { createSummonFx } from '../src/ui/summonfx';

function setupDom(): { board: HTMLElement; cells: HTMLDivElement[][] } {
  document.body.innerHTML =
    '<div id="stage"><div id="persp"><div id="tilt" class="board-tilt">' +
    '<div id="board"></div></div></div></div>' +
    '<canvas id="fx"></canvas><div id="flash"></div>' +
    '<div id="sbanner"><div class="k">TRIỆU HỒI THẦN THÚ</div>' +
    '<div class="n" id="sbName"></div><div class="d" id="sbInfo"></div></div>';
  const board = document.getElementById('board')!;
  const cells: HTMLDivElement[][] = [];
  for (let r = 0; r < 11; r++) {
    const row: HTMLDivElement[] = [];
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      board.appendChild(cell);
      row.push(cell);
    }
    cells.push(row);
  }
  return { board, cells };
}

beforeEach(() => {
  document.body.className = '';
});

describe('v0.10.3 — chào sân Đế Giang không treo trong môi trường thiếu FX', () => {
  it('triệu hồi Đế Giang: đặt quân ngay, kết thúc sạch, không lớp phủ sót', async () => {
    const { board, cells } = setupDom();
    const fx = createSummonFx({ board, cells, soundOn: () => false });
    let placed = 0;
    await fx.summon('de-giang', 'm', { c: 1, r: 9 }, () => {
      placed++;
      const tok = document.createElement('div');
      tok.className = 'tok legend';
      cells[9]![1]!.appendChild(tok);
      return tok;
    });
    expect(placed).toBe(1);
    expect(fx.isRunning()).toBe(false);
    expect(
      document.querySelectorAll(
        '.chaos-veil,.chaos-mist,.chaos-noise,.chaos-glitch,.chaos-skip,.chaos-orifice',
      ),
    ).toHaveLength(0);
    expect(document.body.classList.contains('chaos-on')).toBe(false);
  });

  it('skip() khi không có cảnh nào chạy là no-op an toàn', () => {
    const { board, cells } = setupDom();
    const fx = createSummonFx({ board, cells, soundOn: () => false });
    expect(() => fx.skip()).not.toThrow();
    expect(fx.isRunning()).toBe(false);
  });
});
