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
  /** Hệ — v0.2 chỉ còn là NHÃN hiển thị (bỏ khắc chế/Uy lực/đấu). */
  element: string;
  cost: number;
  lifetime: number;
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
    sameEnvironmentRequired: boolean;
    phaoFliesOverRiver: boolean;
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
    enemyTrapRootsTurns: number;
    flyers: string[];
    lifetimeStartsNextOwnTurn: boolean;
  };
  legendDetails_CONFIRM: Record<string, LegendDetails>;
  winConditions: {
    turnLimit_CONFIRM: { turnsPerSide: number };
    /** v0.3: số lượt pass liên tiếp tối đa trước khi hòa (bí nước hai bên). */
    passDrawLimit: number;
  };
  /** v0.7.0: thông số riêng theo chế độ (khối `modes` trong rules.json). */
  modes?: {
    'than-thoai'?: {
      board: {
        cols: number;
        rows: number;
        map: string[];
        owner_by_row: { o: number[]; neutral: number[]; m: number[] };
        river_branches: Record<RiverBranch, { cols: number[]; rows: number[] }>;
      };
      startPosition: Record<Side, Record<string, string>>;
      turnLimitPerSide: number;
      summon: {
        maxLegendsOnBoardPerSide: number;
        maxLegendsOnBoardPerSideAfterEscalation: number;
      };
      escalation: {
        spiritPassiveMultiplier: number;
        ancientLegends: string[];
      };
      forest: { naturalRankBonus: number };
      botMaxDepth: number;
    };
  };
}

const cfg = rawRules as unknown as EngineConfig;

/** Chế độ luật của một ván — tham số của state (PLAN-v070 mục A). */
export type RulesetMode = 'classic' | 'beastmorph' | 'than-thoai';

/** Chế độ ĐẦY ĐỦ (có ⚡/🔮/biến hình/thần thoại): Beastmorph và Thần Thoại. */
export function isFullMode(mode: RulesetMode): boolean {
  return mode === 'beastmorph' || mode === 'than-thoai';
}

/**
 * Hồ sơ hình học bàn của một chế độ: Cổ điển/Beastmorph dùng bàn 9×11 dùng
 * chung ở khối `board`; Thần Thoại dùng bàn 13×13 ở khối `modes.than-thoai`
 * (PLAN-v070 mục B/D). Mọi hàm hình học của engine đọc qua hồ sơ này.
 */
export interface BoardProfile {
  cols: number;
  rows: number;
  map: string[];
  legendChars: Record<string, string>;
  ownerByRow: { o: number[]; neutral: number[]; m: number[] };
  riverBranches: Record<RiverBranch, { cols: number[]; rows: number[] }>;
  startPosition: Record<Side, Record<string, string>>;
  turnLimitPerSide: number;
  /** Lưới địa hình tính sẵn [hàng][cột] (v0.11.0 tăng tốc sinh nước). */
  terrainGrid: string[][];
  /** Phe sở hữu từng hàng tính sẵn (null = hàng giữa). */
  rowSideGrid: (Side | null)[];
  /** Nhánh sông từng ô tính sẵn [hàng][cột] (null = không phải sông). */
  riverBranchGrid: (RiverBranch | null)[][];
}

/** Dựng hồ sơ bàn kèm lưới tra cứu địa hình tính sẵn một lần lúc nạp module. */
function makeProfile(
  base: Omit<BoardProfile, 'terrainGrid' | 'rowSideGrid' | 'riverBranchGrid'>,
): BoardProfile {
  const terrainGrid: string[][] = [];
  const riverBranchGrid: (RiverBranch | null)[][] = [];
  for (let r = 0; r < base.rows; r++) {
    const tRow: string[] = [];
    const bRow: (RiverBranch | null)[] = [];
    for (let c = 0; c < base.cols; c++) {
      const ch = base.map[r]?.[c];
      const terrain = ch ? (base.legendChars[ch] ?? 'dat_trong') : 'dat_trong';
      tRow.push(terrain);
      let branch: RiverBranch | null = null;
      if (terrain === 'song') {
        for (const b of ['L', 'R'] as RiverBranch[]) {
          const d = base.riverBranches[b];
          if (d.cols.includes(c) && d.rows.includes(r)) branch = b;
        }
      }
      bRow.push(branch);
    }
    terrainGrid.push(tRow);
    riverBranchGrid.push(bRow);
  }
  const rowSideGrid: (Side | null)[] = [];
  for (let r = 0; r < base.rows; r++) {
    rowSideGrid.push(
      base.ownerByRow.o.includes(r) ? 'o' : base.ownerByRow.m.includes(r) ? 'm' : null,
    );
  }
  return { ...base, terrainGrid, rowSideGrid, riverBranchGrid };
}

const DEFAULT_PROFILE: BoardProfile = makeProfile({
  cols: cfg.board.cols,
  rows: cfg.board.rows,
  map: cfg.board.map,
  legendChars: cfg.board.legend,
  ownerByRow: cfg.board.owner_by_row,
  riverBranches: cfg.board.river_branches,
  startPosition: cfg.startPosition_CONFIRM,
  turnLimitPerSide: cfg.winConditions.turnLimit_CONFIRM.turnsPerSide,
});

const MYTHIC_CFG = cfg.modes?.['than-thoai'];
const MYTHIC_PROFILE: BoardProfile | null = MYTHIC_CFG
  ? makeProfile({
      cols: MYTHIC_CFG.board.cols,
      rows: MYTHIC_CFG.board.rows,
      map: MYTHIC_CFG.board.map,
      legendChars: cfg.board.legend,
      ownerByRow: MYTHIC_CFG.board.owner_by_row,
      riverBranches: MYTHIC_CFG.board.river_branches,
      startPosition: MYTHIC_CFG.startPosition,
      turnLimitPerSide: MYTHIC_CFG.turnLimitPerSide,
    })
  : null;

/** Hồ sơ bàn của một chế độ (không truyền mode = bàn mặc định 9×11). */
export function boardProfile(mode?: RulesetMode): BoardProfile {
  return mode === 'than-thoai' && MYTHIC_PROFILE ? MYTHIC_PROFILE : DEFAULT_PROFILE;
}

export function boardCols(mode?: RulesetMode): number {
  return boardProfile(mode).cols;
}

export function boardRows(mode?: RulesetMode): number {
  return boardProfile(mode).rows;
}

/** Giới hạn lượt mỗi bên của một chế độ (Thần Thoại: 150 — PLAN-v070 mục F). */
export function turnLimitFor(mode?: RulesetMode): number {
  return boardProfile(mode).turnLimitPerSide;
}

/**
 * Tối đa thần thoại trên bàn của MỘT phe tại thời điểm hiện tại của ván:
 * Thần Thoại đọc theo cờ điểm chuyển (trước: 1, sau: 2 — PLAN-v070 mục G);
 * các chế độ khác dùng summon.maxLegendsOnBoardPerSide dùng chung.
 */
export function maxLegendsOnBoard(mode: RulesetMode, escalated: boolean): number {
  if (mode === 'than-thoai' && MYTHIC_CFG) {
    return escalated
      ? MYTHIC_CFG.summon.maxLegendsOnBoardPerSideAfterEscalation
      : MYTHIC_CFG.summon.maxLegendsOnBoardPerSide;
  }
  return cfg.summon.maxLegendsOnBoardPerSide;
}

/** Loài này có phải CỔ THẦN không (Thần Thoại: bị khóa trước điểm chuyển). */
export function isAncientLegend(slug: string): boolean {
  return MYTHIC_CFG?.escalation.ancientLegends.includes(slug) ?? false;
}

/** Hệ số nhân thu nhập linh khí THỤ ĐỘNG theo điểm chuyển (chỉ Thần Thoại sau điểm chuyển mới > 1). */
export function spiritPassiveMultiplier(mode: RulesetMode, escalated: boolean): number {
  if (mode === 'than-thoai' && escalated) {
    return MYTHIC_CFG?.escalation.spiritPassiveMultiplier ?? 1;
  }
  return 1;
}

/** Cộng cấp cho quân đứng trong RỪNG TỰ NHIÊN (chỉ Thần Thoại — PLAN-v070 mục E1). */
export function forestRankBonus(mode: RulesetMode): number {
  return mode === 'than-thoai' ? (MYTHIC_CFG?.forest.naturalRankBonus ?? 0) : 0;
}

/** Trần độ sâu tìm kiếm của bot theo chế độ (config modes.than-thoai.botMaxDepth); undefined = không trần riêng. */
export function botMaxDepthFor(mode: RulesetMode): number | undefined {
  return mode === 'than-thoai' ? MYTHIC_CFG?.botMaxDepth : undefined;
}


export const COLS = cfg.board.cols;
export const ROWS = cfg.board.rows;
export const BOARD_MAP: string[] = cfg.board.map;
export const FIRST_PLAYER: Side = cfg.firstPlayer;

/** Giới hạn lượt mỗi bên trước khi tính điểm (GDD §8 [MẶC ĐỊNH], đọc từ winConditions). */
export const TURN_LIMIT_PER_SIDE = cfg.winConditions.turnLimit_CONFIRM.turnsPerSide;

/** v0.3: đạt chừng này lượt BỎ QUA (pass) LIÊN TIẾP thì ván hòa — hai bên cùng bí nước. */
export const PASS_DRAW_LIMIT = cfg.winConditions.passDrawLimit;

/**
 * Cặp loài của luật đặc biệt GDD §3.3: Chuột ăn được Voi, Voi không ăn được Chuột.
 * Slug Chuột suy từ cờ `capturesElephant` trong rules.json; Voi là loài còn lại của cặp luật.
 */
export const RAT_SLUG =
  Object.keys(cfg.pieces).find((s) => cfg.pieces[s]!.capturesElephant) ?? 'chuot';
export const ELEPHANT_SLUG = 'voi';

export function inBounds(c: number, r: number, mode?: RulesetMode): boolean {
  const p = boardProfile(mode);
  return c >= 0 && c < p.cols && r >= 0 && r < p.rows;
}

/** Tên địa hình tại ô (c, r) theo board.legend trong rules.json, vd 'song', 'nui', 'hang'. */
export function terrainAt(c: number, r: number, mode?: RulesetMode): string {
  return boardProfile(mode).terrainGrid[r]?.[c] ?? 'dat_trong';
}

/** Phe sở hữu nửa bàn chứa hàng r ('o' = hàng nhà Đỏ, 'm' = hàng nhà Xanh), null ở hàng giữa. */
function rowSide(r: number, mode?: RulesetMode): Side | null {
  return boardProfile(mode).rowSideGrid[r] ?? null;
}

/** Nếu ô (c, r) là hang: phe chủ hang; ngược lại null. */
export function denOwnerAt(c: number, r: number, mode?: RulesetMode): Side | null {
  return terrainAt(c, r, mode) === 'hang' ? rowSide(r, mode) : null;
}

/** Nếu ô (c, r) là bẫy: phe chủ bẫy; ngược lại null. */
export function trapOwnerAt(c: number, r: number, mode?: RulesetMode): Side | null {
  return terrainAt(c, r, mode) === 'bay' ? rowSide(r, mode) : null;
}

/** Nhánh sông chứa ô (c, r), null nếu ô không phải sông. */
export function riverBranchAt(c: number, r: number, mode?: RulesetMode): RiverBranch | null {
  return boardProfile(mode).riverBranchGrid[r]?.[c] ?? null;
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

/**
 * v0.5 — Hình biến hình ĐÃ RÚT khỏi roster được chọn nhưng luật di chuyển +
 * giá cũ VẪN được engine tôn trọng, để ván đang dở (quân đang mang hình đó,
 * hoặc client cũ gửi nước biến hình đó) không vỡ. KHÔNG BAO GIỜ xuất hiện
 * trong legalActions/UI/cẩm nang — những bề mặt đó chỉ đọc TRANSFORM_TIERS.
 * - kim: Kim Tướng (Shogi) ⚡6 — rút khỏi roster ở v0.5 (quyết định Nguyen).
 */
export const LEGACY_TRANSFORM_TIERS: Record<string, TransformTierDef> = {
  kim: { name: 'Kim Tướng (Shogi)', cost: 6 },
};

/** Tier hiệu lực của một hình: roster hiện tại trước, legacy sau (v0.5). */
export function transformTierWithLegacy(form: string): TransformTierDef | undefined {
  return transformTier(form) ?? LEGACY_TRANSFORM_TIERS[form];
}

/** Biến hình có được ăn bá chủ không (transform.canCaptureLegends = false). */
export const TRANSFORM_CAN_CAPTURE_LEGENDS = cfg.transform.canCaptureLegends;
/** v0.2: nước biến hình phải cùng môi trường nước/đất với ô xuất phát (transform.sameEnvironmentRequired = true). */
export const TRANSFORM_SAME_ENV_REQUIRED = cfg.transform.sameEnvironmentRequired;
/** v0.2: ngoại lệ duy nhất của rào cản sông — Pháo bay được qua sông (transform.phaoFliesOverRiver = true). */
export const PHAO_FLIES_OVER_RIVER = cfg.transform.phaoFliesOverRiver;
/** Biến hình có được vào hang đối phương không (transform.canEnterEnemyDen = false). */
export const TRANSFORM_CAN_ENTER_ENEMY_DEN = cfg.transform.canEnterEnemyDen;
/** Số lượt của chủ quân mà quân vừa biến hình bị kiệt sức (transform.exhaustedOwnTurnsAfter = 1). */
export const TRANSFORM_EXHAUST_TURNS = cfg.transform.exhaustedOwnTurnsAfter;

export function startPosition(mode?: RulesetMode): Record<Side, Record<string, string>> {
  return boardProfile(mode).startPosition;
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

/** Tên hiển thị của một hệ (v0.2: hệ chỉ còn là nhãn, không còn khắc chế). */
export function elementName(key: string): string {
  return cfg.elements.names[key] ?? key;
}

/** Số lượt của chủ mà bá chủ bị trói khi bước vào bẫy địch (legendCommon.enemyTrapRootsTurns = 1). */
export const ENEMY_TRAP_ROOT_TURNS = cfg.legendCommon.enemyTrapRootsTurns;
/** Các loài bá chủ bay qua được vật cản (legendCommon.flyers). */
export const FLYER_LEGENDS: readonly string[] = cfg.legendCommon.flyers;

/**
 * v0.11.4: loài thần thoại TẠM NGƯNG khỏi roster (legendCommon.disabled) —
 * không triệu hồi được nữa nhưng code/asset giữ nguyên chờ thiết kế lại.
 * Thương Long bị Nguyen tạm bỏ 2026-12-16 vì khả năng thực hiện chưa
 * đúng; ván đang dở có nó trên bàn vẫn chơi tiếp tới khi rời bàn.
 */
export const DISABLED_LEGENDS: readonly string[] =
  (cfg.legendCommon as { disabled?: string[] }).disabled ?? [];

export function isLegendDisabled(slug: string): boolean {
  return DISABLED_LEGENDS.includes(slug);
}

/** Hàng `r` có thuộc NỬA BÀN của phe `side` không (theo owner_by_row của chế độ). */
export function isOwnHalf(side: Side, r: number, mode?: RulesetMode): boolean {
  return rowSide(r, mode) === side;
}

/** Nếu ô (c, r) là tế đàn: phe chủ tế đàn; ngược lại null. */
export function altarOwnerAt(c: number, r: number, mode?: RulesetMode): Side | null {
  return terrainAt(c, r, mode) === 'te_dan' ? rowSide(r, mode) : null;
}

/** Cache ô hang/tế đàn theo hồ sơ bàn (v0.11.0 — trước đây quét toàn bàn mỗi lần gọi). */
const denCellCache = new Map<BoardProfile, Record<Side, { c: number; r: number }>>();
const altarCellsCache = new Map<BoardProfile, Record<Side, { c: number; r: number }[]>>();

/** Mọi ô tế đàn của một phe (theo bản đồ: 2 ô mỗi phe). */
export function altarCells(side: Side, mode?: RulesetMode): { c: number; r: number }[] {
  const p = boardProfile(mode);
  let cached = altarCellsCache.get(p);
  if (!cached) {
    cached = { m: [], o: [] };
    for (let r = 0; r < p.rows; r++) {
      for (let c = 0; c < p.cols; c++) {
        const owner = altarOwnerAt(c, r, mode);
        if (owner) cached[owner].push({ c, r });
      }
    }
    altarCellsCache.set(p, cached);
  }
  return cached[side].map((cell) => ({ ...cell }));
}

/** Ô hang của một phe. */
export function denCell(side: Side, mode?: RulesetMode): { c: number; r: number } {
  const p = boardProfile(mode);
  let cached = denCellCache.get(p);
  if (!cached) {
    cached = {} as Record<Side, { c: number; r: number }>;
    for (let r = 0; r < p.rows; r++) {
      for (let c = 0; c < p.cols; c++) {
        const owner = denOwnerAt(c, r, mode);
        if (owner) cached[owner] = { c, r };
      }
    }
    denCellCache.set(p, cached);
  }
  const cell = cached[side];
  if (!cell) throw new Error(`Không tìm thấy hang của phe ${side} trong bản đồ rules.json`);
  return { ...cell };
}

/** Các ô kề trực giao với hang của một phe (nơi Rùa có thể xuất hiện / Phượng hồi sinh quân). */
export function denAdjacentCells(side: Side, mode?: RulesetMode): { c: number; r: number }[] {
  const d = denCell(side, mode);
  const out: { c: number; r: number }[] = [];
  for (const [dc, dr] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const c = d.c + dc;
    const r = d.r + dr;
    if (inBounds(c, r, mode) && terrainAt(c, r, mode) !== 'hang') {
      out.push({ c, r });
    }
  }
  return out;
}

/** Mọi ô sông của một nhánh (hoặc cả hai nhánh nếu không truyền nhánh). */
export function riverCells(branch?: RiverBranch, mode?: RulesetMode): { c: number; r: number }[] {
  const p = boardProfile(mode);
  const out: { c: number; r: number }[] = [];
  const branches: RiverBranch[] = branch ? [branch] : ['L', 'R'];
  for (const b of branches) {
    const d = p.riverBranches[b];
    for (const r of d.rows) {
      for (const c of d.cols) out.push({ c, r });
    }
  }
  return out;
}
