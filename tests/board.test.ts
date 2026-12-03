// Test GĐ0: nạp rules.json, kiểm tra bản đồ + thế khai cuộc, render bàn cờ tĩnh (jsdom).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import rawRules from '../config/rules.json';
import { buildBoard, type BoardView } from '../src/ui/board';

const rules = rawRules as typeof rawRules & {
  board: { cols: number; rows: number; map: string[] };
  pieces: Record<string, unknown>;
  startPosition_CONFIRM: Record<'m' | 'o', Record<string, string>>;
};

// Nạp spectral-piece.js (file spec của chủ dự án) vào window như thẻ <script> trong index.html,
// để có hàm toàn cục createPiece() cho board.ts dùng.
beforeAll(() => {
  const path = resolve(process.cwd(), 'public/reference/spectral-piece.js');
  window.eval(readFileSync(path, 'utf8'));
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

describe('config/rules.json', () => {
  it('nạp được và board.map đúng 11 hàng × 9 cột', () => {
    expect(rules.board.rows).toBe(11);
    expect(rules.board.cols).toBe(9);
    expect(rules.board.map).toHaveLength(11);
    for (const row of rules.board.map) expect(row).toHaveLength(9);
  });

  it('startPosition_CONFIRM đủ 8 quân mỗi phe, mọi slug đều có trong bảng quân', () => {
    for (const side of ['m', 'o'] as const) {
      const pos = rules.startPosition_CONFIRM[side];
      expect(Object.keys(pos)).toHaveLength(8);
      for (const slug of Object.values(pos)) {
        expect(rules.pieces).toHaveProperty(slug);
      }
    }
  });
});

describe('render bàn cờ tĩnh', () => {
  it('đủ 99 ô và 16 quân (8 mỗi phe)', () => {
    const { board } = buildFreshBoard();
    expect(board.querySelectorAll('.cell')).toHaveLength(99);
    expect(board.querySelectorAll('.tok')).toHaveLength(16);
    expect(board.querySelectorAll('.tok[data-side="m"]')).toHaveLength(8);
    expect(board.querySelectorAll('.tok[data-side="o"]')).toHaveLength(8);
  });

  it('mặt token chỉ ghi TÊN LOÀI, không ghi cấp', () => {
    const { view } = buildFreshBoard();
    // Ô (cột 1, hàng 10) là Hổ phe Xanh theo startPosition_CONFIRM
    const tok = view.cells[10]![1]!.querySelector('.tok');
    expect(tok?.getAttribute('data-piece')).toBe('ho');
    expect(tok?.querySelector('b')?.textContent).toBe('Hổ');
    // Ô (cột 7, hàng 2) là Voi phe Đỏ
    const voi = view.cells[2]![7]!.querySelector('.tok');
    expect(voi?.getAttribute('data-piece')).toBe('voi');
    expect(voi?.querySelector('b')?.textContent).toBe('Voi');
  });

  it('sông: ban đầu nhánh trái đóng băng, nhánh phải là nước (như reference)', () => {
    const { view } = buildFreshBoard();
    expect(view.isRiverFrozen('L')).toBe(true);
    expect(view.isRiverFrozen('R')).toBe(false);
    expect(view.cells[5]![1]!.querySelector('.ice')).not.toBeNull();
    expect(view.cells[5]![6]!.querySelector('.water')).not.toBeNull();
    expect(view.cells[5]![1]!.querySelector('.lbl.wide')?.textContent).toBe('SÔNG BĂNG');
    expect(view.cells[5]![6]!.querySelector('.lbl.wide')?.textContent).toBe('SÔNG');
  });

  it('setRiverFrozen đổi texture + nhãn của cả nhánh và đổi ngược lại được', () => {
    const { view } = buildFreshBoard();
    view.setRiverFrozen('L', false);
    expect(view.cells[4]![2]!.querySelector('.water')).not.toBeNull();
    expect(view.cells[4]![2]!.querySelector('.ice')).toBeNull();
    expect(view.cells[5]![1]!.querySelector('.lbl.wide')?.textContent).toBe('SÔNG');
    view.setRiverFrozen('R', true);
    expect(view.cells[6]![7]!.querySelector('.ice')).not.toBeNull();
    expect(view.cells[5]![6]!.querySelector('.lbl.wide')?.textContent).toBe('SÔNG BĂNG');
    // Trả trạng thái về như ban đầu cho các test sau
    view.setRiverFrozen('L', true);
    view.setRiverFrozen('R', false);
  });
});
