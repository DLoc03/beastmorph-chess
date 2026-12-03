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

export interface TransformTierDef {
  name: string;
  cost: number;
}

export interface LegendDef {
  name: string;
  element: string;
  power: number;
  cost: number;
  lifetime: number;
  maxCaptures: number;
}

/** Chi tiết kỹ năng của 1 bá chủ trong legendDetails_CONFIRM (dạng thô, đọc theo khóa). */
export type LegendDetails = Record<string, unknown>;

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
  energy: {
    max: number;
    gain: {
      normalMove: number;
      captureFormula: string;
      ownNormalPieceLost: number;
    };
    maxGainPerOwnTurn: number;
    transformMoveGivesEnergy: boolean;
  };
  transform: {
    tiers: Record<string, TransformTierDef>;
    ignoresRank: boolean;
    canCaptureLegends: boolean;
    canEnterEnemyDen: boolean;
    slidersCrossRiverOrMountain: boolean;
    exhaustedOwnTurnsAfter: number;
  };
  spirit: {
    max: number;
    gain: {
      captureRankAtLeast: number;
      captureBonus: number;
      opponentSummonReaction: number;
      convertEnergyToSpirit: { energy: number; spirit: number };
      passivePerOwnTurn_CONFIRM: number;
    };
  };
  summon: {
    oncePerSpeciesPerPlayer: boolean;
    maxLegendsOnBoardPerSide: number;
  };
  elements: {
    cycle: string[];
    names: Record<string, string>;
  };
  legends: Record<string, LegendDef>;
  legendCommon: {
    captureCostsLifetime: number;
    enemyTrapRootsTurns: number;
    flyers: string[];
    lifetimeStartsNextOwnTurn: boolean;
    duelCountsAsCapture_CONFIRM: boolean;
    lowerPowerAttackerDies_CONFIRM: boolean;
  };
  legendDetails_CONFIRM: Record<string, LegendDetails>;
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

// ——— Năng lượng ⚡ + Biến hình (GDD §4, số đọc từ mục energy/transform trong rules.json) ———

/** Trần thanh năng lượng (energy.max = 9). */
export const ENERGY_MAX = cfg.energy.max;
/** Năng lượng cộng khi đi thường 1 nước không ăn quân (energy.gain.normalMove = 1). */
export const ENERGY_GAIN_MOVE = cfg.energy.gain.normalMove;
/** Năng lượng cộng cho phe bị mất 1 quân thường (energy.gain.ownNormalPieceLost = 1). */
export const ENERGY_GAIN_ON_LOSS = cfg.energy.gain.ownNormalPieceLost;
/** Trần tổng năng lượng cộng thêm trong một lượt của mình (energy.maxGainPerOwnTurn = 3). */
export const ENERGY_MAX_GAIN_PER_TURN = cfg.energy.maxGainPerOwnTurn;
/** Nước biến hình có cộng năng lượng không (energy.transformMoveGivesEnergy = false). */
export const TRANSFORM_GIVES_ENERGY = cfg.energy.transformMoveGivesEnergy;

/** Năng lượng cộng khi ăn một quân cấp `rank`: theo captureFormula = ceil(rank / 2). */
export function captureEnergyGain(rank: number): number {
  return Math.ceil(rank / 2);
}

/** Bảng hình dạng biến hình theo khóa của rules.json (transform.tiers). */
export const TRANSFORM_TIERS: Record<string, TransformTierDef> = cfg.transform.tiers;

export function transformTier(form: string): TransformTierDef | undefined {
  return cfg.transform.tiers[form];
}

/** Biến hình có được ăn bá chủ không (transform.canCaptureLegends = false). */
export const TRANSFORM_CAN_CAPTURE_LEGENDS = cfg.transform.canCaptureLegends;
/** Biến hình có được vào hang đối phương không (transform.canEnterEnemyDen = false). */
export const TRANSFORM_CAN_ENTER_ENEMY_DEN = cfg.transform.canEnterEnemyDen;
/** Số lượt của chủ quân mà quân vừa biến hình bị kiệt sức (transform.exhaustedOwnTurnsAfter = 1). */
export const TRANSFORM_EXHAUST_TURNS = cfg.transform.exhaustedOwnTurnsAfter;

export function startPosition(): Record<Side, Record<string, string>> {
  return cfg.startPosition_CONFIRM;
}

// ——— Linh khí 🔮 + Bá chủ (GDD §5–§6, số đọc từ mục spirit/summon/legends trong rules.json) ———

/** Trần thanh linh khí (spirit.max = 30). */
export const SPIRIT_MAX = cfg.spirit.max;
/** Ăn quân thường cấp tối thiểu này thì được cộng linh khí (spirit.gain.captureRankAtLeast = 5). */
export const SPIRIT_CAPTURE_MIN_RANK = cfg.spirit.gain.captureRankAtLeast;
/** Linh khí cộng khi ăn quân thường đủ cấp (spirit.gain.captureBonus = 3). */
export const SPIRIT_CAPTURE_BONUS = cfg.spirit.gain.captureBonus;
/** Linh khí phản ứng khi đối thủ triệu hồi (spirit.gain.opponentSummonReaction = 3). */
export const SPIRIT_REACTION = cfg.spirit.gain.opponentSummonReaction;
/** Linh khí thụ động cộng vào đầu lượt của mình (spirit.gain.passivePerOwnTurn_CONFIRM = 1). */
export const SPIRIT_PASSIVE_PER_TURN = cfg.spirit.gain.passivePerOwnTurn_CONFIRM;
/** Đổi năng lượng → linh khí: tốn chừng này ⚡ (spirit.gain.convertEnergyToSpirit.energy = 2). */
export const CONVERT_ENERGY_COST = cfg.spirit.gain.convertEnergyToSpirit.energy;
/** Đổi năng lượng → linh khí: nhận chừng này 🔮 (spirit.gain.convertEnergyToSpirit.spirit = 1). */
export const CONVERT_SPIRIT_GAIN = cfg.spirit.gain.convertEnergyToSpirit.spirit;
/** Mỗi phe tối đa chừng này bá chủ trên bàn cùng lúc (summon.maxLegendsOnBoardPerSide = 1). */
export const MAX_LEGENDS_PER_SIDE = cfg.summon.maxLegendsOnBoardPerSide;

/** Bảng chỉ số 6 bá chủ theo khóa loài trong mục legends của rules.json. */
export const LEGENDS: Record<string, LegendDef> = cfg.legends;

export function legendDef(slug: string): LegendDef | undefined {
  return cfg.legends[slug];
}

/** Chi tiết kỹ năng [MẶC ĐỊNH] của 1 bá chủ (legendDetails_CONFIRM), undefined nếu không có. */
export function legendDetails(slug: string): LegendDetails | undefined {
  return cfg.legendDetails_CONFIRM[slug];
}

/** Đọc 1 số trong legendDetails_CONFIRM của 1 loài theo đường dẫn khóa, vd ('rong','fireBreath','uses'). */
export function legendDetailNumber(
  slug: string,
  ...path: string[]
): number | undefined {
  let cur: unknown = cfg.legendDetails_CONFIRM[slug];
  for (const k of path) {
    if (typeof cur !== 'object' || cur === null) return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return typeof cur === 'number' ? cur : undefined;
}

/** Vòng khắc chế hệ: elements.cycle — hệ đứng sau khắc hệ đứng trước nó trong mảng. */
export const ELEMENT_CYCLE: readonly string[] = cfg.elements.cycle;

export function elementName(key: string): string {
  return cfg.elements.names[key] ?? key;
}

/** Hệ `a` có KHẮC hệ `b` không (a đứng ngay sau b trong vòng: Lửa→Băng→Nước→Đất→Lửa). */
export function elementBeats(a: string, b: string): boolean {
  const i = ELEMENT_CYCLE.indexOf(a);
  const j = ELEMENT_CYCLE.indexOf(b);
  if (i < 0 || j < 0) return false;
  return (j - i + ELEMENT_CYCLE.length) % ELEMENT_CYCLE.length === 1;
}

/** Lượt tồn tại trừ thêm mỗi lần bá chủ ăn quân thường (legendCommon.captureCostsLifetime = 1). */
export const CAPTURE_COSTS_LIFETIME = cfg.legendCommon.captureCostsLifetime;
/** Số lượt của chủ mà bá chủ bị trói khi bước vào bẫy địch (legendCommon.enemyTrapRootsTurns = 1). */
export const ENEMY_TRAP_ROOT_TURNS = cfg.legendCommon.enemyTrapRootsTurns;
/** Các loài bá chủ bay qua được vật cản (legendCommon.flyers). */
export const FLYER_LEGENDS: readonly string[] = cfg.legendCommon.flyers;
/** Hạ bá chủ địch trong trận đấu có tính vào ăn tối đa không (duelCountsAsCapture_CONFIRM = false). */
export const DUEL_COUNTS_AS_CAPTURE = cfg.legendCommon.duelCountsAsCapture_CONFIRM;
/** Khi tấn công bá chủ có Uy lực cao hơn (không khắc chế): kẻ tấn công biến mất (lowerPowerAttackerDies_CONFIRM = true). */
export const LOWER_POWER_ATTACKER_DIES = cfg.legendCommon.lowerPowerAttackerDies_CONFIRM;

/** Nếu ô (c, r) là tế đàn: phe chủ tế đàn; ngược lại null. */
export function altarOwnerAt(c: number, r: number): Side | null {
  return terrainAt(c, r) === 'te_dan' ? rowSide(r) : null;
}

/** Mọi ô tế đàn của một phe (theo bản đồ: 2 ô mỗi phe). */
export function altarCells(side: Side): { c: number; r: number }[] {
  const out: { c: number; r: number }[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (altarOwnerAt(c, r) === side) out.push({ c, r });
    }
  }
  return out;
}

/** Ô hang của một phe. */
export function denCell(side: Side): { c: number; r: number } {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (denOwnerAt(c, r) === side) return { c, r };
    }
  }
  throw new Error(`Không tìm thấy hang của phe ${side} trong bản đồ rules.json`);
}

/** Các ô kề trực giao với hang của một phe (nơi Rùa có thể xuất hiện / Phượng hồi sinh quân). */
export function denAdjacentCells(side: Side): { c: number; r: number }[] {
  const d = denCell(side);
  const out: { c: number; r: number }[] = [];
  for (const [dc, dr] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const c = d.c + dc;
    const r = d.r + dr;
    if (inBounds(c, r) && terrainAt(c, r) !== 'nui' && terrainAt(c, r) !== 'hang') {
      out.push({ c, r });
    }
  }
  return out;
}

/** Mọi ô sông của một nhánh (hoặc cả hai nhánh nếu không truyền nhánh). */
export function riverCells(branch?: RiverBranch): { c: number; r: number }[] {
  const out: { c: number; r: number }[] = [];
  const branches: RiverBranch[] = branch ? [branch] : ['L', 'R'];
  for (const b of branches) {
    const d = cfg.board.river_branches[b];
    for (const r of d.rows) {
      for (const c of d.cols) out.push({ c, r });
    }
  }
  return out;
}
