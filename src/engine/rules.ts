// Lớp truy cập config/rules.json cho engine — mọi con số/địa hình đọc từ đây, không code cứng.
// Engine thuần TypeScript, không DOM (GDD §10).

import rawRules from '../../config/rules.json';

export type Side = 'm' | 'o';
export type RiverBranch = 'L' | 'R';

export interface PieceDef {
  name: string;
  rank: number;
  jumpRiver?: boolean;
  swim?: boolean;
  capturesElephant?: boolean;
}

interface EngineConfig {
  board: {
    cols: number;
    rows: number;
    map: string[];
    legend: Record<string, string>;
    owner_by_row: { o: number[]; neutral: number[]; m: number[] };
    river_branches: Record<RiverBranch, { cols: number[]; rows: number[] }>;
  };
  pieces: Record<string, PieceDef>;
  startPosition_CONFIRM: Record<Side, Record<string, string>>;
  firstPlayer: Side;
  winConditions: {
    turnLimit_CONFIRM: { turnsPerSide: number };
  };
}

const cfg = rawRules as unknown as EngineConfig;

export const COLS = cfg.board.cols;
export const ROWS = cfg.board.rows;
export const BOARD_MAP: string[] = cfg.board.map;
export const FIRST_PLAYER: Side = cfg.firstPlayer;

/** Giới hạn lượt mỗi bên trước khi tính điểm (GDD §8 [MẶC ĐỊNH], đọc từ winConditions). */
export const TURN_LIMIT_PER_SIDE = cfg.winConditions.turnLimit_CONFIRM.turnsPerSide;

/**
 * Cặp loài của luật đặc biệt GDD §3.3: Chuột ăn được Voi, Voi không ăn được Chuột.
 * Slug Chuột suy từ cờ `capturesElephant` trong rules.json; Voi là loài còn lại của cặp luật.
 */
export const RAT_SLUG =
  Object.keys(cfg.pieces).find((s) => cfg.pieces[s]!.capturesElephant) ?? 'chuot';
export const ELEPHANT_SLUG = 'voi';

export function inBounds(c: number, r: number): boolean {
  return c >= 0 && c < COLS && r >= 0 && r < ROWS;
}

/** Tên địa hình tại ô (c, r) theo board.legend trong rules.json, vd 'song', 'nui', 'hang'. */
export function terrainAt(c: number, r: number): string {
  const ch = BOARD_MAP[r]?.[c];
  return ch ? (cfg.board.legend[ch] ?? 'dat_trong') : 'dat_trong';
}

/** Phe sở hữu nửa bàn chứa hàng r ('o' = hàng 0–4, 'm' = hàng 6–10), null ở hàng giữa. */
function rowSide(r: number): Side | null {
  if (cfg.board.owner_by_row.o.includes(r)) return 'o';
  if (cfg.board.owner_by_row.m.includes(r)) return 'm';
  return null;
}

/** Nếu ô (c, r) là hang: phe chủ hang; ngược lại null. */
export function denOwnerAt(c: number, r: number): Side | null {
  return terrainAt(c, r) === 'hang' ? rowSide(r) : null;
}

/** Nếu ô (c, r) là bẫy: phe chủ bẫy; ngược lại null. */
export function trapOwnerAt(c: number, r: number): Side | null {
  return terrainAt(c, r) === 'bay' ? rowSide(r) : null;
}

/** Nhánh sông chứa ô (c, r), null nếu ô không phải sông. */
export function riverBranchAt(c: number, r: number): RiverBranch | null {
  if (terrainAt(c, r) !== 'song') return null;
  for (const b of ['L', 'R'] as RiverBranch[]) {
    const d = cfg.board.river_branches[b];
    if (d.cols.includes(c) && d.rows.includes(r)) return b;
  }
  return null;
}

export function pieceDef(slug: string): PieceDef | undefined {
  return cfg.pieces[slug];
}

export function startPosition(): Record<Side, Record<string, string>> {
  return cfg.startPosition_CONFIRM;
}
