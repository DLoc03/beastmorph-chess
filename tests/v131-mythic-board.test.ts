// v0.13.1 — vá lưới hiển thị Thần Thoại: CSS grid phải khớp 13 cột của
// config (trước đây khóa 11 cột khiến ô xuống hàng, đội hình rải rác).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  boardProfile,
  createInitialState,
  legalActions,
  movesForPiece,
  terrainAt,
  transformMovesForPiece,
  type PieceState,
} from '../src/engine';

describe('v0.13.1 — bàn Thần Thoại 13×13 đối xứng + lưới hiển thị khớp', () => {
  it('CSS #board.mythic dùng đúng số cột của config', () => {
    const css = readFileSync('src/ui/board.css', 'utf8');
    const prof = boardProfile('than-thoai');
    expect(css).toContain(`grid-template-columns:repeat(${prof.cols},var(--cell))`);
  });

  it('đội hình 12 quân/phe đối xứng quay 180°, không chồng ô, không đứng sông/bẫy/hang', () => {
    const s = createInitialState('than-thoai');
    const seen = new Set<string>();
    for (const p of s.pieces) {
      const key = `${p.c},${p.r}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(['song', 'bay', 'hang']).not.toContain(terrainAt(p.c, p.r, 'than-thoai'));
    }
    const red = s.pieces.filter((p) => p.side === 'o');
    const green = s.pieces.filter((p) => p.side === 'm');
    expect(red).toHaveLength(12);
    expect(green).toHaveLength(12);
    for (const p of red) {
      const mirror = green.find((q) => q.c === 12 - p.c && q.r === 12 - p.r);
      expect(mirror?.slug).toBe(p.slug);
    }
  });

  it('địa hình đối xứng quay 180° toàn bàn', () => {
    for (let r = 0; r < 13; r++) {
      for (let c = 0; c < 13; c++) {
        expect(terrainAt(12 - c, 12 - r, 'than-thoai')).toBe(terrainAt(c, r, 'than-thoai'));
      }
    }
  });

  it('mọi quân phe đi trước có nước đi đầu hợp lệ', () => {
    const s = createInitialState('than-thoai');
    for (const p of s.pieces.filter((q) => q.side === s.turn)) {
      expect(movesForPiece(s, p).length).toBeGreaterThan(0);
    }
    expect(legalActions(s).length).toBeGreaterThan(0);
  });
});

describe('v0.13.1 — đường di chuyển trên bàn 13 cột', () => {
  let seq = 0;
  const P = (slug: string, side: 'm' | 'o', c: number, r: number, extra: Partial<PieceState> = {}): PieceState => ({
    id: `${side}:${slug}:${++seq}`, slug, side, kind: 'normal', c, r, ...extra,
  });
  const state = (pieces: PieceState[]) => ({ ...createInitialState('than-thoai'), pieces });
  const has = (cells: { c: number; r: number }[], c: number, r: number) =>
    cells.some((p) => p.c === c && p.r === r);

  it('quân thường 1 ô 4 hướng ở cột phải bàn rộng; Chuột xuống sông nhánh phải', () => {
    const dog = P('cho', 'm', 12, 8);
    const s = state([dog]);
    const mv = movesForPiece(s, dog);
    expect(has(mv, 12, 7)).toBe(true);
    expect(has(mv, 12, 9)).toBe(true);
    expect(has(mv, 11, 8)).toBe(true);
    expect(mv.every((t) => t.c >= 0 && t.c < 13)).toBe(true);
    const rat = P('chuot', 'm', 9, 6);
    expect(has(movesForPiece(state([rat]), rat), 10, 6)).toBe(true); // sông cột 10-11
    const cat = P('meo', 'm', 9, 6);
    expect(has(movesForPiece(state([cat]), cat), 10, 6)).toBe(false);
  });

  it('Sư tử/Hổ nhảy ngang nhánh sông phải (cột 10-11) và dọc; Chuột chặn', () => {
    const lion = P('su-tu', 'm', 9, 5);
    expect(has(movesForPiece(state([lion]), lion), 12, 5)).toBe(true);
    const tiger = P('ho', 'o', 12, 6);
    expect(has(movesForPiece(state([tiger]), tiger), 9, 6)).toBe(true);
    const lion2 = P('su-tu', 'm', 11, 4);
    expect(has(movesForPiece(state([lion2]), lion2), 11, 8)).toBe(true);
    const blocked = state([P('su-tu', 'm', 9, 5), P('chuot', 'o', 10, 5)]);
    expect(has(movesForPiece(blocked, blocked.pieces[0]!), 12, 5)).toBe(false);
  });

  it('biến hình Xe trượt hết bề ngang 13 cột; Mã leap đúng ô', () => {
    const dog = P('cho', 'm', 0, 9);
    const xe = transformMovesForPiece(state([dog]), dog, 'xe');
    expect(has(xe, 12, 9)).toBe(true);
    expect(has(xe, 0, 0)).toBe(true);
    const ma = transformMovesForPiece(state([dog]), dog, 'ma-co-vua');
    expect(has(ma, 1, 11)).toBe(true);
    expect(has(ma, 2, 10)).toBe(true);
  });

  it('thần thoại di chuyển trong biên 13 cột', () => {
    const fox = P('ho-ly', 'm', 11, 9, { kind: 'legend', lifetimeLeft: 5, summonedPly: -99, skillsUsed: {} });
    const mv = movesForPiece(state([fox]), fox);
    expect(mv.length).toBeGreaterThan(0);
    expect(mv.every((t) => t.c >= 0 && t.c < 13 && t.r >= 0 && t.r < 13)).toBe(true);
    expect(has(mv, 12, 9)).toBe(true);
  });
});
