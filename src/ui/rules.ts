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
  cost: number;
  lifetime: number;
}

export interface TransformTierDef {
  name: string;
  cost: number;
}

export interface BoardConfig {
  cols: number;
  rows: number;
  map: string[];
  owner_by_row: { o: number[]; neutral: number[]; m: number[] };
  river_branches: Record<RiverBranch, { cols: number[]; rows: number[] }>;
}

export interface RulesConfig {
  version: string;
  board: BoardConfig & { legend: Record<string, string> };
  pieces: Record<string, PieceDef>;
  legends: Record<string, LegendDef>;
  energy: {
    max: number;
    gain: { normalMove: number; ownNormalPieceLost: number };
    maxGainPerOwnTurn: number;
  };
  spirit: {
    max: number;
    gain: {
      captureRankAtLeast: number;
      captureBonus: number;
      opponentSummonReaction: number;
      passivePerOwnTurn_CONFIRM: number;
      convertEnergyToSpirit: { energy: number; spirit: number };
    };
  };
  summon: { maxLegendsOnBoardPerSide: number };
  winConditions: {
    passDrawLimit: number;
    turnLimit_CONFIRM: { turnsPerSide: number };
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
  /** v0.7.0: thông số riêng của chế độ Thần Thoại (khối `modes` trong rules.json). */
  modes?: {
    'than-thoai'?: {
      board: BoardConfig;
      startPosition: Record<Side, Record<string, string>>;
      turnLimitPerSide: number;
      summon: {
        maxLegendsOnBoardPerSide: number;
        maxLegendsOnBoardPerSideAfterEscalation: number;
      };
      escalation: { ancientLegends: string[]; spiritPassiveMultiplier: number };
    };
  };
}

/** Khóa chế độ luật dùng ở tầng UI (khớp GameMode của engine). */
export type UiMode = 'classic' | 'beastmorph' | 'than-thoai';

/** Hồ sơ bàn (hình học + đội hình) của một chế độ — Thần Thoại đọc khối modes, còn lại dùng bàn dùng chung. */
export interface UiBoardProfile {
  board: BoardConfig;
  startPosition: Record<Side, Record<string, string>>;
}

export function boardProfileFor(mode: UiMode): UiBoardProfile {
  if (mode === 'than-thoai') {
    const m = rules.modes?.['than-thoai'];
    if (m) return { board: m.board, startPosition: m.startPosition };
  }
  return { board: rules.board, startPosition: rules.startPosition_CONFIRM };
}

/** Danh sách slug CỔ THẦN (Thần Thoại khóa trước điểm chuyển — đọc từ config). */
export function ancientLegendSlugs(): string[] {
  return rules.modes?.['than-thoai']?.escalation.ancientLegends ?? [];
}

/**
 * v0.11.4: loài thần thoại TẠM NGƯNG khỏi roster (legendCommon.disabled) —
 * ẩn khỏi thanh triệu hồi và cẩm nang; engine cũng chặn triệu hồi.
 * Thương Long tạm bỏ chờ thảo luận thiết kế lại.
 */
export function disabledLegendSlugs(): string[] {
  return (
    (rawRules as { legendCommon?: { disabled?: string[] } }).legendCommon
      ?.disabled ?? []
  );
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
  return rowOwnerOf(rules.board, row);
}

/** Như rowOwner nhưng theo một hồ sơ bàn cụ thể (v0.7.0: bàn Thần Thoại 13 hàng). */
export function rowOwnerOf(board: BoardConfig, row: number): RowOwner {
  if (board.owner_by_row.o.includes(row)) return 'o';
  if (board.owner_by_row.neutral.includes(row)) return 'n';
  return 'm';
}

/** Nhánh sông chứa cột cho trước ('L' trái / 'R' phải), null nếu cột không thuộc sông. */
export function riverBranchOfCol(col: number): RiverBranch | null {
  return riverBranchOfColIn(rules.board, col);
}

/** Như riverBranchOfCol nhưng theo một hồ sơ bàn cụ thể (v0.7.0). */
export function riverBranchOfColIn(board: BoardConfig, col: number): RiverBranch | null {
  for (const branch of ['L', 'R'] as RiverBranch[]) {
    if (board.river_branches[branch].cols.includes(col)) return branch;
  }
  return null;
}

/** Tên hiển thị của một hệ nguyên tố (lua/bang/nuoc/dat) theo rules.json. */
export function elementName(key: string): string {
  return rules.elements.names[key] ?? key;
}

/** Tên hiển thị của một loài (quân thường hoặc bá chủ) theo rules.json. */
export function pieceName(slug: string): string {
  return rules.pieces[slug]?.name ?? rules.legends[slug]?.name ?? slug;
}

/** Danh sách quân khai cuộc: [{slug, side, col, row}] từ startPosition_CONFIRM. */
export function startPieces(): { slug: string; side: Side; col: number; row: number }[] {
  return startPiecesFor('beastmorph');
}

/** Quân khai cuộc của một chế độ (v0.7.0: Thần Thoại có 12 quân/phe, có quân trùng loài). */
export function startPiecesFor(
  mode: UiMode,
): { slug: string; side: Side; col: number; row: number }[] {
  const start = boardProfileFor(mode).startPosition;
  const out: { slug: string; side: Side; col: number; row: number }[] = [];
  for (const side of ['o', 'm'] as Side[]) {
    for (const [key, slug] of Object.entries(start[side])) {
      const [col, row] = key.split(',').map(Number) as [number, number];
      out.push({ slug, side, col, row });
    }
  }
  return out;
}
