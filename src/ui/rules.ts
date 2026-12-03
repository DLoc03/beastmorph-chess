// Nạp config/rules.json — mọi con số cân bằng của game đọc từ đây, không code cứng.
// File này chỉ là lớp truy cập dữ liệu cho UI; engine (GĐ1+) sẽ dùng chung nguồn này.

import rawRules from '../../config/rules.json';

export type Side = 'm' | 'o';
export type RowOwner = 'o' | 'n' | 'm';
export type RiverBranch = 'L' | 'R';

export interface PieceDef {
  name: string;
  rank: number;
  jumpRiver?: boolean;
  swim?: boolean;
  capturesElephant?: boolean;
}

export interface LegendDef {
  name: string;
  element: string;
  power: number;
  cost: number;
  lifetime: number;
  maxCaptures: number;
}

export interface TransformTierDef {
  name: string;
  cost: number;
}

export interface RulesConfig {
  version: string;
  board: {
    cols: number;
    rows: number;
    map: string[];
    legend: Record<string, string>;
    owner_by_row: { o: number[]; neutral: number[]; m: number[] };
    river_branches: Record<RiverBranch, { cols: number[]; rows: number[] }>;
  };
  pieces: Record<string, PieceDef>;
  legends: Record<string, LegendDef>;
  energy: {
    max: number;
  };
  spirit: {
    max: number;
    gain: {
      convertEnergyToSpirit: { energy: number; spirit: number };
    };
  };
  transform: {
    tiers: Record<string, TransformTierDef>;
    ignoresRank: boolean;
    canCaptureLegends: boolean;
    canEnterEnemyDen: boolean;
    exhaustedOwnTurnsAfter: number;
  };
  elements: {
    cycle: string[];
    names: Record<string, string>;
  };
  startPosition_CONFIRM: Record<Side, Record<string, string>>;
  firstPlayer: Side;
}

export const rules = rawRules as unknown as RulesConfig;

/** Bản đồ bàn cờ: mảng 11 chuỗi, mỗi chuỗi 9 ký tự địa hình (theo board.legend). */
export const BOARD_MAP: string[] = rules.board.map;

/** Ký tự bản đồ theo loại địa hình, vd charOfTerrain('nui') === 'N'. */
export function charOfTerrain(terrain: string): string {
  for (const [ch, name] of Object.entries(rules.board.legend)) {
    if (name === terrain) return ch;
  }
  throw new Error(`Không có địa hình "${terrain}" trong rules.json`);
}

/** Phe sở hữu của từng hàng: 'o' = nửa Đỏ, 'n' = hàng giữa trung tính, 'm' = nửa Xanh. */
export function rowOwner(row: number): RowOwner {
  if (rules.board.owner_by_row.o.includes(row)) return 'o';
  if (rules.board.owner_by_row.neutral.includes(row)) return 'n';
  return 'm';
}

/** Nhánh sông chứa cột cho trước ('L' trái / 'R' phải), null nếu cột không thuộc sông. */
export function riverBranchOfCol(col: number): RiverBranch | null {
  for (const branch of ['L', 'R'] as RiverBranch[]) {
    if (rules.board.river_branches[branch].cols.includes(col)) return branch;
  }
  return null;
}

/** Tên hiển thị của một hệ nguyên tố (lua/bang/nuoc/dat) theo rules.json. */
export function elementName(key: string): string {
  return rules.elements.names[key] ?? key;
}

/** Hệ mà hệ cho trước KHẮC (hệ kế tiếp trong vòng elements.cycle). */
export function elementBeats(key: string): string {
  const cycle = rules.elements.cycle;
  const i = cycle.indexOf(key);
  return cycle[(i + 1) % cycle.length]!;
}

/** Hệ KHẮC hệ cho trước (hệ đứng trước trong vòng elements.cycle). */
export function elementBeatenBy(key: string): string {
  const cycle = rules.elements.cycle;
  const i = cycle.indexOf(key);
  return cycle[(i - 1 + cycle.length) % cycle.length]!;
}

/** Tên hiển thị của một loài (quân thường hoặc bá chủ) theo rules.json. */
export function pieceName(slug: string): string {
  return rules.pieces[slug]?.name ?? rules.legends[slug]?.name ?? slug;
}

/** Danh sách quân khai cuộc: [{slug, side, col, row}] từ startPosition_CONFIRM. */
export function startPieces(): { slug: string; side: Side; col: number; row: number }[] {
  const out: { slug: string; side: Side; col: number; row: number }[] = [];
  for (const side of ['o', 'm'] as Side[]) {
    for (const [key, slug] of Object.entries(rules.startPosition_CONFIRM[side])) {
      const [col, row] = key.split(',').map(Number) as [number, number];
      out.push({ slug, side, col, row });
    }
  }
  return out;
}
