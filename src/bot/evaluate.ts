// Hàm lượng giá thế cờ cho bot (GDD §9) — thuần TypeScript, không DOM.
// evaluate(state, side) trả điểm TỪ GÓC NHÌN của `side` (dương = có lợi cho side).
// Thắng/thua chung cuộc KHÔNG chấm ở đây — search.ts xử lý bằng điểm cực trị.
//
// v0.10.8 — ĐẠI TU hàm lượng giá (độ sâu/ngân sách/ngẫu nhiên của bot KHÔNG đổi):
// hàm cũ chấm thần thoại theo giá 🔮×18 + lượt×25 (Rồng 575 < Voi 800 nên bot
// không bao giờ tích gọi thần thoại đắt), linh khí tuyến tính 4đ/🔮, "quyền chọn
// triệu hồi" là tổng mọi loài chưa gọi và BIẾN MẤT toàn bộ khi gọi 1 con (vách
// quyền chọn tối đa ~418đ), bảo vệ tuyệt đối/biến hình/rừng gần như vô hình,
// đe dọa hang tuyến tính 8–11đ/bước. Hàm mới chấm theo kinh tế thật của ván:
//
//   1. Thần thoại định giá THEO LOÀI (thân + giá trị mỗi lượt sống còn lại +
//      quyền chọn kỹ năng chưa dùng: lửa Rồng, đóng băng Ma Mút, dâng nước
//      Thương Long, đuôi Hồ Ly...). Rồng/Đế Giang > Voi (800) rõ rệt. Đế
//      Giang cộng KỲ VỌNG hai mặt của 6 cặp hiệu ứng gương (không nhìn trộm
//      RNG — search.ts cũng lấy trung bình 12 kết quả mặt×hiệu ứng).
//   2. Linh khí + quyền chọn triệu hồi gộp thành MỘT "tiềm năng triệu hồi":
//      loài chưa gọi giá trị nhất mà phe đang trên đường tích tới, chiết khấu
//      theo tỉ lệ 🔮 đã có / giá loài (🔮 càng gần mốc thần thoại lớn càng giá
//      trị biên cao). Gọi một con chỉ làm tiềm năng chuyển sang loài kế tiếp
//      (chiết khấu theo thời gian chờ ô thần thoại trống), không còn vách biến
//      mất toàn bộ. Chênh lệch tiềm năng khi đủ giá và giá trị thần thoại trên
//      bàn là "phí triệu hồi ngay" tự nhiên thúc bot gọi đúng lúc — bot biết
//      tích 🔮 gọi Rồng/Chim Lạc/Đế Giang thay vì tiêu lẻ loài rẻ.
//   3. ⚡ chấm theo đường cong ngưỡng biến hình (nhảy giá trị tại mốc hình
//      hữu ích 5/8/10/12, phẳng dần ở trần để bot chịu tiêu).
//   4. Quân thường: chất liệu theo cấp, +1 rừng đúng giá (rừng tạo/kề Ngưu
//      Lộc/rừng tự nhiên + miễn ăn bởi biến hình), bẫy địch thắng rừng (cấp
//      hiệu dụng 0 → trừ giá trị), bảo vệ tuyệt đối cộng giá trị thật, kiệt
//      sức/aura băng trừ giá trị, quân "treo" bị ăn ngay lượt tới bị chiết khấu.
//   5. Đe dọa hang PHI TUYẾN: địch càng gần hang càng nguy cấp tăng vọt
//      (phòng thủ nặng hơn tấn công), cộng giá trị quân canh hang khi hang
//      đang bị đe dọa; thưởng tiến gần hang địch tương xứng.
//   6. Cuối ván (gần giới hạn lượt): chất liệu nặng dần (điểm tính theo tổng
//      cấp), 🔮 chưa tiêu và thần thoại mất giá dần.
//
// Hàm này chạy ở MỌI lá tìm kiếm nên phải rẻ: bảng loài/đường cong 🔮/lưới
// địa hình tra sẵn theo chế độ, tránh cấp phát Map/Set khi không cần.

import {
  LEGENDS,
  SPIRIT_MAX,
  boardProfile,
  denCell,
  denCellOf,
  isAncientLegend,
  isFullMode,
  isLegendDisabled,
  isPlagueInfected,
  legendDef,
  maxLegendsOnBoard,
  otherSide,
  pieceDef,
  turnLimitFor,
  type GameMode,
  type GameState,
  type PieceState,
  type Side,
} from '../engine';

// ---------------------------------------------------------------------------
// Trọng số lượng giá (điểm nội bộ của bot, không phải số cân bằng rules.json).
// Thang đo: 1 cấp quân thường = 100đ (Voi = 800).
// ---------------------------------------------------------------------------
const W_RANK = 100;

/**
 * Định giá thần thoại theo loài: `base` = giá trị thân + kỹ năng bị động/lặp,
 * `perTurn` = giá trị mỗi lượt tồn tại còn lại. Giá trị "tươi" (đủ lượt sống,
 * kỹ năng một lần chưa dùng) ≈ base + perTurn×lifetime + quyền chọn kỹ năng.
 * Loài rẻ bất động (Rùa/Địa Long/Ngưu Lộc) dưới Voi là cố ý: sức mạnh của
 * chúng nằm ở hào quang/rừng/hang (chấm riêng ở quân được hưởng + hạ tầng),
 * còn loài đắt phải vượt Voi rõ để bot chịu tích 🔮.
 */
const LEGEND_VALUE: Record<string, { base: number; perTurn: number }> = {
  'rua-co-dai': { base: 420, perTurn: 30 }, // v0.11.1 hào quang 5×5: tươi ≈ 660 (+ hào quang chấm ở quân được bảo vệ)
  'dia-long': { base: 700, perTurn: 40 }, // v0.12.3: 21🔮 (trên T-Rex)/sống 7, đi 3 ô xuyên quân + sống sót cơ động vượt trội ≈ 980 + đào hang (+ cặp hang chấm riêng)
  'ma-mut-bang': { base: 560, perTurn: 34 }, // v0.11.1 thiết kế lại sống 6: ≈ 764 (băng cả hai sông + vùng băng lan)
  'thuong-long': { base: 540, perTurn: 38 }, // v0.11.3 đoạn bờ 3 ô + kéo mồi + bơi lãnh hải: ≈ 844 + tiềm năng dâng
  'nguu-loc': { base: 620, perTurn: 36 }, // v0.13.0 rừng TOÀN BÀN giá 20, mất biến hình hai phe
  'phuong-hoang': { base: 590, perTurn: 40 }, // v0.11.1 bay 8 hướng: ≈ 790 (+ quân hồi sinh/bảo hộ chấm riêng)
  'ho-ly': { base: 520, perTurn: 38 }, // v0.11.0: hoán đổi chỉ đồng minh + bị biến hình ăn → ≈ 892
  't-rex': { base: 700, perTurn: 52 }, // v0.11.1 sống 7: ≈ 1064 (ăn chuỗi)
  'chim-lac-viet': { base: 840, perTurn: 40 }, // ≈ 1000 (dịch chuyển đồng minh tới bất kỳ ô nào)
  rong: { base: 850, perTurn: 52 }, // v0.13.0 giá 28, ô cháy toàn quy mô
  // Thân ≈ 1324 + vùng nuốt chửng, nhưng kỳ vọng Hỗn Mang âm (mặt úp Sinh tử
  // 1/12 mỗi lần phân giải) kéo giá trị thật xuống ~1080 — vẫn trên Voi.
  'de-giang': { base: 1040, perTurn: 52 },
  // v0.12.0: Kỳ Lân/Djinn tức thời (sống 1, tan ngay) — base là giá trị
  // điều ước/giải hiệu ứng kỳ vọng; Nhân Sư + quyền ra câu đố chấm riêng.
  'ky-lan': { base: 520, perTurn: 0 },
  'nhan-su': { base: 600, perTurn: 38 }, // v0.13.0 nhập tay, giá 21
  djinn: { base: 980, perTurn: 0 },
  'than-suong': { base: 700, perTurn: 55 },
  'nguyet-lao': { base: 500, perTurn: 36 }, // v0.12.1: không ăn quân
  pesta: { base: 430, perTurn: 34 },
  'tho-dia': { base: 680, perTurn: 0 }, // v0.13.0 dời hang cứu thế một lần, giá 21 // v0.12.3: gieo 1 lần, không ăn quân, vùng trần 1, vật chủ 2 lượt, độc chỉ quân thường
};

/** Giá trị quyền chọn kỹ năng MỘT LẦN chưa dùng (dùng rồi thì hệ quả tự chấm). */
const SKILL_OPTION = {
  fire: 220, // lửa Rồng chưa phun (một lần duy nhất, diện rộng toàn bàn)
  flood: 130, // tiềm năng thủy triều đoạn bờ + kéo mồi Thương Long (tươi)
  burrowUndug: 45, // Địa Long chưa đào hang (đào tốn lượt nhưng đích toàn bàn, cặp hang chấm riêng)
  tail: 48, // mỗi đuôi thế mạng còn lại của Hồ Ly
  swallowAura: 80, // vùng nuốt chửng kề Đế Giang (địch không dám áp sát)
  chaosExpectationTypical: -260, // kỳ vọng Hỗn Mang điển hình (âm) trong giá tươi Đế Giang
  riddle: 170, // v0.13.0 nhập tay phân tầng: đối thủ đáp sai nhiều hơn
  fog: 180, // sương mù Thần Sương còn che được đối thủ
};

/**
 * "Phí triệu hồi ngay": tiềm năng triệu hồi khi đã đủ 🔮 cho một loài chỉ
 * chấm (giá trị tươi của loài − phí này). Chênh lệch đó là phần thưởng của
 * việc gọi NGAY thay vì giữ 🔮 — bot không hoãn vô hạn mà cũng không tiêu lẻ
 * loài rẻ khi đang trên đường tới loài lớn.
 */
const SUMMON_PREMIUM = 260;
/** Tiềm năng nền khi 🔮 = 0 (thu nhập thụ động tương lai vẫn còn bài). */
const SPIRIT_BASE_POTENTIAL = 34;
/** Loài tốt thứ hai cộng thêm tỉ lệ này (đa dạng lựa chọn), trần 90đ. */
const SECOND_OPTION_SHARE = 0.1;
/** Cổ thần bị khóa trước điểm chuyển (Thần Thoại): tiềm năng chiết khấu còn bấy nhiêu. */
const ANCIENT_LOCK_DISCOUNT = 0.55;

/** Giá trị thanh ⚡ theo mức hiện có — nhảy tại mốc hình biến hình hữu ích. */
const ENERGY_VALUE = [0, 18, 36, 55, 75, 105, 128, 150, 178, 195, 228, 248, 285];

/** Đe dọa hang theo khoảng cách Manhattan tới hang địch (phi tuyến, tăng vọt khi kề). */
const DEN_THREAT = [0, 540, 305, 175, 98, 54, 28, 14, 6, 2];
/** Phòng thủ nặng hơn tấn công: đe dọa của địch vào hang mình nhân hệ số này. */
const DEN_DEFENSE_WEIGHT = 1.22;
/** Giá trị quân canh hang theo khoảng cách tới hang nhà (nhân mức nguy cấp). */
const DEN_GUARD = [0, 70, 52, 30, 14];

const FOREST_RANK_BONUS_VALUE = 68; // +1 cấp hiệu dụng + miễn ăn bởi biến hình (đứng trong rừng)
const FOREST_ADJACENT_VALUE = 48; // chỉ kề Ngưu Lộc (+1 cấp, không miễn biến hình)
const FOREST_IMMUNITY_ONLY = 22; // đứng trong rừng tạo của địch (chỉ miễn biến hình)
const PROTECTED_NORMAL_BASE = 42; // bảo vệ tuyệt đối: nền + theo cấp quân
const PROTECTED_NORMAL_PER_RANK = 16;
const PROTECTED_LEGEND = 110;
const EXHAUSTED_PENALTY = 38; // quân vừa biến hình, lượt tới của chủ không đi được
const AURA_FROZEN_PENALTY = 95; // v0.11.1 vùng băng: không đi được + quân thường -1 cấp
const ROOTED_PENALTY = 130; // thần thoại bị trói vì bẫy địch
const ENEMY_TRAP_LEGEND_PENALTY = 55; // thần thoại đang đứng bẫy địch (sắp bị trói)
const HANGING_SHARE = 0.5; // quân treo bị ăn ngay lượt tới: chiết khấu bấy nhiêu giá trị

/** Loài thần thoại ăn được quân kề (8 hướng) — trừ Chim Lạc (không ăn), Rùa/Ngưu Lộc (bất động). */
const ADJACENT_CAPTURERS = new Set([
  't-rex',
  'rong',
  'phuong-hoang',
  'ma-mut-bang',
  'ho-ly',
  'dia-long',
  'de-giang',
  'nhan-su',
  'than-suong',
  'nguyet-lao',
  'pesta',
]);

/** Giá trị "tươi" của một loài thần thoại (đủ lượt sống + kỹ năng một lần chưa dùng). */
function freshLegendValue(slug: string): number {
  const def = legendDef(slug);
  const v = LEGEND_VALUE[slug];
  if (!def || !v) return 0;
  let total = v.base + v.perTurn * def.lifetime;
  if (slug === 'rong') total += SKILL_OPTION.fire;
  else if (slug === 'thuong-long') total += SKILL_OPTION.flood;
  else if (slug === 'dia-long') total += SKILL_OPTION.burrowUndug;
  else if (slug === 'ho-ly') total += SKILL_OPTION.tail * 3;
  else if (slug === 'de-giang') {
    total += SKILL_OPTION.swallowAura + SKILL_OPTION.chaosExpectationTypical;
  } else if (slug === 'nhan-su') total += SKILL_OPTION.riddle;
  else if (slug === 'than-suong') total += SKILL_OPTION.fog;
  return total;
}

/** Bảng loài thần thoại tra sẵn (giá 🔮 + giá trị tươi) cho tiềm năng triệu hồi. */
const SPECIES_TABLE: { slug: string; cost: number; fresh: number; bit: number }[] =
  // v0.11.4: loài tạm ngưng (Thương Long) không tính vào tiềm năng triệu
  // hồi — bot không tích 🔮 chờ gọi một loài không còn gọi được.
  Object.keys(LEGENDS)
    .filter((slug) => !isLegendDisabled(slug))
    .map((slug, i) => ({
    slug,
    cost: legendDef(slug)!.cost,
    fresh: freshLegendValue(slug),
    bit: 1 << i,
  }));
const SPECIES_BIT: Record<string, number> = Object.fromEntries(
  SPECIES_TABLE.map((e) => [e.slug, e.bit]),
);

/**
 * Hệ số tiến độ tích lũy theo (🔮 hiện có, giá loài) — bảng tra sẵn để
 * evaluate không gọi Math.pow ở mỗi lá tìm kiếm. Đường cong (🔮/giá)^0.8
 * nhân hệ số "khởi động" ở đoạn đầu: vài 🔮 đầu tiên chưa gần mốc nào nên
 * giá trị biên phải thấp (nếu không, khoản +3🔮 phản ứng khi đối thủ triệu
 * hồi bị chấm quá tay và bot sợ gọi thần thoại).
 */
const SPIRIT_PROGRESS: number[][] = (() => {
  const table: number[][] = [];
  for (let spirit = 0; spirit <= SPIRIT_MAX; spirit++) {
    const row: number[] = [];
    for (let cost = 0; cost <= SPIRIT_MAX; cost++) {
      if (cost === 0 || spirit >= cost) {
        row.push(1);
      } else {
        const x = spirit / cost;
        row.push(Math.pow(x, 0.8) * (0.35 + 0.65 * Math.min(1, x / 0.35)));
      }
    }
    table.push(row);
  }
  return table;
})();

/** Lưới địa hình tĩnh theo chế độ (bẫy/tế đàn/sông/rừng tự nhiên + ô hang). */
interface TerrainGrid {
  cols: number;
  rows: number;
  trapOwner: (Side | null)[];
  altarOwner: (Side | null)[];
  river: boolean[];
  naturalForest: boolean[];
  dens: Record<Side, { c: number; r: number }>;
}
const terrainCache = new Map<GameMode, TerrainGrid>();
function terrainGrid(mode: GameMode): TerrainGrid {
  let grid = terrainCache.get(mode);
  if (grid) return grid;
  const profile = boardProfile(mode);
  const trapOwner: (Side | null)[] = [];
  const altarOwner: (Side | null)[] = [];
  const river: boolean[] = [];
  const naturalForest: boolean[] = [];
  for (let r = 0; r < profile.rows; r++) {
    const rowSide: Side | null = profile.ownerByRow.o.includes(r)
      ? 'o'
      : profile.ownerByRow.m.includes(r)
        ? 'm'
        : null;
    for (let c = 0; c < profile.cols; c++) {
      const terrain = profile.legendChars[profile.map[r]?.[c] ?? '.'] ?? 'dat_trong';
      trapOwner.push(terrain === 'bay' ? rowSide : null);
      altarOwner.push(terrain === 'te_dan' ? rowSide : null);
      river.push(terrain === 'song');
      // Rừng TỰ NHIÊN chỉ có cơ chế +1 cấp ở Thần Thoại (ô 'R' trên bàn
      // Beastmorph là địa hình trang trí, engine không cộng cấp ở đó).
      naturalForest.push(mode === 'than-thoai' && terrain === 'rung');
    }
  }
  grid = {
    cols: profile.cols,
    rows: profile.rows,
    trapOwner,
    altarOwner,
    river,
    naturalForest,
    dens: { m: denCell('m', mode), o: denCell('o', mode) },
  };
  terrainCache.set(mode, grid);
  return grid;
}

interface EvalCtx {
  state: GameState;
  full: boolean;
  grid: TerrainGrid;
  maxDist: number;
  /** Quân theo chỉ số ô (r*cols+c), undefined nếu trống. */
  pieceGrid: (PieceState | undefined)[];
  /** Id quân được bảo vệ tuyệt đối (rỗng nếu không có Rùa/Phượng trên bàn). */
  protectedIds: Set<string>;
  /** Ô rừng tạo theo phe chủ rừng (chỉ số ô); null nếu phe đó không có rừng. */
  createdForest: [Set<number> | null, Set<number> | null];
  ruaList: PieceState[];
  mammothList: PieceState[];
  nguuList: PieceState[];
  /** Khoảng cách quân thường địch gần hang nhất, theo phe chủ hang [m, o]. */
  nearestThreat: [number, number];
  materialFactor: number;
  legendFactor: number;
  spiritFactor: [number, number];
  /** Mặt nạ loài đã triệu hồi + số thần thoại trên bàn theo phe [m, o] (tiềm năng 🔮). */
  summonedMask: [number, number];
  legendCount: [number, number];
  minLegendLifetime: [number, number];
  /** Cache tiềm năng triệu hồi — chỉ dựng khi có Đế Giang (kỳ vọng cần tra nhiều mức 🔮). */
  potentialCache: Map<string, number> | null;
}

const EMPTY_SET: Set<string> = new Set();

const sideIdx = (side: Side): 0 | 1 => (side === 'm' ? 0 : 1);
const chebyshev = (a: PieceState, b: PieceState): number =>
  Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));

function buildCtx(state: GameState): EvalCtx {
  const baseGrid = terrainGrid(state.mode);
  const grid = state.dens ? { ...baseGrid, dens: { m: denCellOf(state,'m'), o: denCellOf(state,'o') } } : baseGrid;
  const pieceGrid: (PieceState | undefined)[] = new Array(grid.cols * grid.rows);
  const ruaList: PieceState[] = [];
  const mammothList: PieceState[] = [];
  const nguuList: PieceState[] = [];
  const nearestThreat: [number, number] = [99, 99];
  let hasGuarded = false;
  let hasDeGiang = false;
  for (const p of state.pieces) {
    pieceGrid[p.r * grid.cols + p.c] = p;
    if (p.guardedById !== undefined) hasGuarded = true;
    if (p.kind === 'legend') {
      if (p.slug === 'rua-co-dai') ruaList.push(p);
      else if (p.slug === 'ma-mut-bang') mammothList.push(p);
      else if (p.slug === 'nguu-loc') nguuList.push(p);
      else if (p.slug === 'de-giang') hasDeGiang = true;
    } else {
      const foe = otherSide(p.side);
      const foeDen = grid.dens[foe];
      const d = Math.abs(p.c - foeDen.c) + Math.abs(p.r - foeDen.r);
      if (d < nearestThreat[sideIdx(foe)]) nearestThreat[sideIdx(foe)] = d;
    }
  }
  // Bảo vệ tuyệt đối: bảo hộ Phượng (con Phượng còn trên bàn) hoặc hào quang Rùa.
  let protectedIds: Set<string> = EMPTY_SET;
  if (ruaList.length > 0 || hasGuarded) {
    protectedIds = new Set<string>();
    const ids = hasGuarded ? new Set(state.pieces.map((p) => p.id)) : null;
    for (const p of state.pieces) {
      if (p.guardedById !== undefined && ids?.has(p.guardedById)) {
        protectedIds.add(p.id);
      } else if (
        ruaList.some((r) => r.id !== p.id && r.side === p.side && chebyshev(r, p) <= 2)
      ) {
        protectedIds.add(p.id);
      }
    }
  }
  const createdForest: [Set<number> | null, Set<number> | null] = [null, null];
  for (const f of state.legendForests ?? []) {
    const set = (createdForest[sideIdx(f.side)] ??= new Set<number>());
    for (const cell of f.cells) {
      const comma = cell.indexOf(',');
      const c = Number(cell.slice(0, comma));
      const r = Number(cell.slice(comma + 1));
      set.add(r * grid.cols + c);
    }
  }
  // Cuối ván: giới hạn lượt tính điểm theo tổng cấp quân thường còn lại.
  const limit = turnLimitFor(state.mode);
  const rem = Math.max(0, limit - Math.max(state.turnsPlayed.m, state.turnsPlayed.o));
  const spiritFactor: [number, number] = [1, 1];
  for (const s of ['m', 'o'] as Side[]) {
    const r = Math.max(0, limit - state.turnsPlayed[s]);
    spiritFactor[sideIdx(s)] = r >= 18 ? 1 : Math.max(0.12, r / 18);
  }
  const summonedMask: [number, number] = [0, 0];
  for (const s of ['m', 'o'] as Side[]) {
    for (const slug of state.summonedSpecies[s]) {
      summonedMask[sideIdx(s)] |= SPECIES_BIT[slug] ?? 0;
    }
  }
  const legendCount: [number, number] = [0, 0];
  const minLegendLifetime: [number, number] = [Infinity, Infinity];
  for (const p of state.pieces) {
    if (p.kind !== 'legend') continue;
    const i = sideIdx(p.side);
    legendCount[i] += 1;
    if ((p.lifetimeLeft ?? 0) < minLegendLifetime[i]) {
      minLegendLifetime[i] = p.lifetimeLeft ?? 0;
    }
  }
  return {
    state,
    full: isFullMode(state.mode),
    grid,
    maxDist: grid.cols - 1 + (grid.rows - 1),
    pieceGrid,
    protectedIds,
    createdForest,
    ruaList,
    mammothList,
    nguuList,
    nearestThreat,
    materialFactor: rem <= 10 ? 1 + (10 - rem) * 0.05 : 1,
    legendFactor: rem >= 10 ? 1 : 0.45 + 0.55 * (rem / 10),
    spiritFactor,
    summonedMask,
    legendCount,
    minLegendLifetime,
    potentialCache: hasDeGiang ? new Map() : null,
  };
}

/** Bị vùng băng Ma Mút đóng băng (v0.11.1: cả hai phe, trừ thần thoại bay/Đế Giang/bảo vệ tuyệt đối). */
function isFrozen(ctx: EvalCtx, p: PieceState, protectedNow: boolean): boolean {
  if (protectedNow || ctx.mammothList.length === 0) return false;
  if (
    p.kind === 'legend' &&
    ['chim-lac-viet', 'phuong-hoang', 'rong', 'de-giang'].includes(p.slug)
  ) {
    return false;
  }
  const dispelled = new Set(
    (ctx.state.dispels ?? [])
      .filter((d) => d.side === p.side && d.kind === 'freeze')
      .map((d) => d.legendId),
  );
  return ctx.mammothList.some(
    (m) =>
      m.id !== p.id &&
      !dispelled.has(m.id) &&
      chebyshev(m, p) <= (m.freezeRadius ?? 1),
  );
}

/**
 * Tiềm năng triệu hồi của một phe ở mức 🔮 cho trước: giá trị của bài triệu
 * hồi tốt nhất phe đang trên đường tích tới (+ một phần loài thứ hai). Ô thần
 * thú đang đầy thì chiết khấu theo lượt sống còn lại của con đang chiếm ô —
 * gọi một con không còn làm mất toàn bộ quyền chọn các loài chưa gọi.
 */
function summonPotential(ctx: EvalCtx, side: Side, spirit: number): number {
  if (!ctx.full) return 0;
  const cacheKey = `${side}:${spirit}`;
  const cached = ctx.potentialCache?.get(cacheKey);
  if (cached !== undefined) return cached;

  const state = ctx.state;
  const mask = ctx.summonedMask[sideIdx(side)];
  let result: number;
  if (state.summonedSpecies[side].length >= SPECIES_TABLE.length) {
    result = spirit * 2; // hết loài để gọi: 🔮 gần như vô giá trị
  } else {
    const slotsFree =
      ctx.legendCount[sideIdx(side)] <
      maxLegendsOnBoard(state.mode, state.escalated ?? false);
    const occupancy = slotsFree
      ? 1
      : 1 / (1 + 0.13 * ctx.minLegendLifetime[sideIdx(side)]);
    const ancientLocked = state.mode === 'than-thoai' && !state.escalated;
    const progressRow = SPIRIT_PROGRESS[Math.max(0, Math.min(SPIRIT_MAX, spirit))]!;

    let best = 0;
    let secondBest = 0;
    for (const entry of SPECIES_TABLE) {
      if (mask & entry.bit) continue;
      let cand = (entry.fresh - SUMMON_PREMIUM) * progressRow[entry.cost]!;
      // Thần Thoại trước điểm chuyển: cổ thần bị khóa — tích cho chúng vẫn
      // có giá nhưng chiết khấu vì chưa biết khi nào mở khóa.
      if (ancientLocked && isAncientLegend(entry.slug)) {
        cand *= ANCIENT_LOCK_DISCOUNT;
      }
      if (cand > best) {
        secondBest = best;
        best = cand;
      } else if (cand > secondBest) {
        secondBest = cand;
      }
    }
    const second = Math.min(90, secondBest * SECOND_OPTION_SHARE);
    result =
      (SPIRIT_BASE_POTENTIAL + best + second) * occupancy * ctx.spiritFactor[sideIdx(side)];
  }
  ctx.potentialCache?.set(cacheKey, result);
  return result;
}

function energyValue(energy: number): number {
  const e = Math.max(0, Math.min(ENERGY_VALUE.length - 1, Math.floor(energy)));
  return ENERGY_VALUE[e]!;
}

/**
 * Kỳ vọng MỘT lần phân giải Hỗn Mang của Đế Giang (góc nhìn chủ của nó):
 * trung bình đều trên 6 cặp hiệu ứng gương × 2 mặt — không nhìn trộm RNG.
 * Mặt ngửa lợi chủ, mặt úp lợi địch (hoặc hại chủ), bảo vệ tuyệt đối thắng
 * mọi hiệu ứng hủy diệt ở cả hai chiều.
 */
function chaosFlipExpectation(ctx: EvalCtx, owner: Side, bodyValue: number): number {
  const state = ctx.state;
  const foe = otherSide(owner);
  // Kho trời: +12🔮 cho chủ (ngửa) / cho địch (úp), chạm trần SPIRIT_MAX.
  const spiritGain = (s: Side): number =>
    summonPotential(ctx, s, Math.min(SPIRIT_MAX, state.spirit[s] + 12)) -
    summonPotential(ctx, s, state.spirit[s]);
  const khoTroi = spiritGain(owner) - spiritGain(foe);
  // Năng lượng đại loạn: ⚡ chủ đầy (ngửa) / về 0 (úp).
  const e = state.energy[owner];
  const nangLuong = energyValue(12) - energyValue(e) - (energyValue(e) - energyValue(0));
  // Nuốt kẻ mạnh: diệt mọi quân thường cấp ≥5 không được bảo vệ của địch/chủ.
  const strongSum = (s: Side): number => {
    let sum = 0;
    for (const p of state.pieces) {
      if (
        p.kind === 'normal' &&
        p.side === s &&
        (pieceDef(p.slug)?.rank ?? 0) >= 5 &&
        !ctx.protectedIds.has(p.id)
      ) {
        sum += (pieceDef(p.slug)?.rank ?? 0) * W_RANK;
      }
    }
    return sum;
  };
  const nuotKeManh = strongSum(foe) - strongSum(owner);
  // Sinh tử: +3 lượt sống (ngửa) / tan biến (úp).
  const sinhTu = 3 * LEGEND_VALUE['de-giang']!.perTurn - bodyValue;
  // Ném kẻ mạnh nhất: quân mạnh nhất của địch/chủ bị ném ngẫu nhiên
  // (kỳ vọng thiệt hại ≈ 35% giá trị quân: chết vì nước/lửa/nuốt + mất vị trí).
  const strongest = (s: Side): number => {
    let max = 0;
    for (const p of state.pieces) {
      if (p.kind === 'normal' && p.side === s && !ctx.protectedIds.has(p.id)) {
        const v = (pieceDef(p.slug)?.rank ?? 0) * W_RANK;
        if (v > max) max = v;
      }
    }
    return max;
  };
  const nemKeManh = 0.35 * (strongest(foe) - strongest(owner));
  // Hồi sinh đại loạn: tối đa 2 quân đã mất mạnh nhất của chủ/địch trở lại gần hang.
  const reviveValue = (s: Side): number =>
    state.lostPieces[s]
      .map((slug) => (pieceDef(slug)?.rank ?? 0) * W_RANK)
      .sort((a, b) => b - a)
      .slice(0, 2)
      .reduce((sum, v) => sum + v * 0.8, 0);
  const hoiSinh = reviveValue(owner) - reviveValue(foe);
  // Mỗi hiệu ứng xác suất 1/6, mỗi mặt 1/2.
  return (khoTroi + nangLuong + nuotKeManh + sinhTu + nemKeManh + hoiSinh) / 12;
}

/** Giá trị một thần thoại đang trên bàn (chưa nhân dấu phe). */
function legendBoardValue(ctx: EvalCtx, p: PieceState, protectedNow: boolean): number {
  const def = legendDef(p.slug);
  const v = LEGEND_VALUE[p.slug];
  if (!def || !v) return 0;
  const lifetime = Math.max(0, Math.min(p.lifetimeLeft ?? 0, def.lifetime + 3));
  let total = v.base + v.perTurn * lifetime;
  const used = (skill: string): number => p.skillsUsed?.[skill] ?? 0;
  switch (p.slug) {
    case 'rong':
      // Lửa chưa dùng: giá trị quyền chọn, giảm dần khi sắp hết hạn.
      if (used('phun-lua') === 0) {
        total += SKILL_OPTION.fire * (0.55 + 0.45 * Math.min(1, lifetime / 4));
      }
      break;
    case 'ma-mut-bang':
      // v0.11.1: vùng băng càng rộng càng giá trị (quân trong vùng tự
      // bị trừ riêng ở từng quân).
      total += ((p.freezeRadius ?? 1) - 1) * 45;
      break;
    case 'thuong-long': {
      // v0.11.3: mỗi lượt sống còn lại là một đoạn bờ 3 ô/kéo mồi tiềm
      // năng; vùng nước đã dâng chấm theo số ô (trần, tránh phình).
      void used;
      const floodCells = (ctx.state.floods ?? [])
        .filter((f) => f.legendId === p.id)
        .reduce((n, f) => n + f.cells.length, 0);
      total += Math.min(lifetime, 8) * 20 + Math.min(floodCells, 15) * 14;
      break;
    }
    case 'dia-long':
      if (!(ctx.state.burrows ?? []).some((b) => b.legendId === p.id)) {
        total += SKILL_OPTION.burrowUndug;
      }
      break;
    case 'ho-ly':
      total += SKILL_OPTION.tail * (p.tailsLeft ?? 3);
      break;
    case 'de-giang': {
      total += SKILL_OPTION.swallowAura;
      // Kỳ vọng các lần phân giải còn lại (chiết khấu sống sót qua mặt úp Sinh tử).
      const flips = Math.min(lifetime, 6) * 0.85;
      const ev = chaosFlipExpectation(ctx, p.side, total) * flips;
      total += Math.max(-380, Math.min(380, ev));
      break;
    }
    case 'nhan-su':
      total += SKILL_OPTION.riddle * (0.4 + 0.6 * Math.min(1, lifetime / 4));
      break;
    case 'than-suong': {
      const dispelled = (ctx.state.dispels ?? []).some(
        (d) => d.kind === 'fog' && d.legendId === p.id && d.side !== p.side,
      );
      if (!dispelled) total += SKILL_OPTION.fog;
      break;
    }
    case 'nguyet-lao':
      // v0.12.1: quyền chọn buộc chỉ chỉ còn khi chưa buộc lần nào.
      if (used('buoc-chi-do') === 0) total += 90;
      break;
    case 'pesta':
      // v0.12.3: quyền chọn gieo bệnh (vùng 3×3, chỉ quân thường) khi chưa gieo.
      if (used('gieo-benh') === 0) total += 70;
      break;
    default:
      break;
  }
  // Vị trí: loài cơ động áp sát hang địch gây sức ép; loài bất động canh hang nhà.
  if (p.slug === 'rua-co-dai' || p.slug === 'nguu-loc') {
    const ownDen = ctx.grid.dens[p.side];
    const gd = Math.abs(p.c - ownDen.c) + Math.abs(p.r - ownDen.r);
    total += Math.max(0, 6 - gd) * 10;
  } else if (p.slug !== 'thuong-long') {
    const foeDen = ctx.grid.dens[otherSide(p.side)];
    const d = Math.abs(p.c - foeDen.c) + Math.abs(p.r - foeDen.r);
    total += Math.max(0, 8 - d) * 7;
  }
  if (protectedNow) total += PROTECTED_LEGEND;
  if (isFrozen(ctx, p, protectedNow)) total -= AURA_FROZEN_PENALTY;
  if (ctx.state.rooted.includes(p.id)) total -= ROOTED_PENALTY;
  const trapOwner = ctx.grid.trapOwner[p.r * ctx.grid.cols + p.c];
  if (trapOwner && trapOwner !== p.side) total -= ENEMY_TRAP_LEGEND_PENALTY;
  return total * ctx.legendFactor;
}

/** +1 cấp rừng của một quân thường (rừng tạo phe mình / tự nhiên / kề Ngưu Lộc), 0 nếu bẫy địch. */
function forestRankBonusOf(ctx: EvalCtx, p: PieceState): number {
  const idx = p.r * ctx.grid.cols + p.c;
  const trap = ctx.grid.trapOwner[idx];
  if (trap && trap !== p.side) return 0; // bẫy thắng rừng
  // v0.11.1: Ma Mút sống → ô rừng mất +1; kề Ngưu Lộc vẫn +1.
  if (ctx.mammothList.length === 0) {
    if ((ctx.createdForest[sideIdx(p.side)]?.size ?? 0) > 0) return 1; // v0.13.0 rừng toàn bàn
    if (ctx.grid.naturalForest[idx]) return 1;
  }
  return 0;
}

/**
 * Quân này có bị phe đang tới lượt ăn ngay nước tới không (xấp xỉ rẻ):
 * quân thường địch kề ngang/dọc ăn được theo cấp hiệu dụng (kể cả Chuột–Voi
 * và ngoại lệ Hồ Ly), hoặc thần thoại địch kề 8 hướng thuộc loài ăn được.
 * Quân được bảo vệ tuyệt đối không bao giờ bị ăn.
 */
function isHanging(ctx: EvalCtx, p: PieceState, protectedNow: boolean): boolean {
  if (protectedNow || p.side === ctx.state.turn) return false;
  const foe = otherSide(p.side);
  const { cols, rows } = ctx.grid;
  const effRank = (q: PieceState): number => {
    const trap = ctx.grid.trapOwner[q.r * cols + q.c];
    if (trap && trap !== q.side) return 0;
    return pieceDef(q.slug)?.rank ?? 0;
  };
  const pWater = ctx.grid.river[p.r * cols + p.c];
  const defBonus = p.kind === 'normal' ? forestRankBonusOf(ctx, p) : 0;
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const c = p.c + dc;
    const r = p.r + dr;
    if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
    const q = ctx.pieceGrid[r * cols + c];
    if (!q || q.side !== foe || q.kind !== 'normal') continue;
    if (ctx.state.exhausted.includes(q.id)) continue;
    // Nước/bờ: một quân dưới nước một quân trên bờ không ăn được nhau.
    if (ctx.grid.river[r * cols + c] !== pWater) continue;
    if (p.kind === 'legend') {
      // Chỉ Hồ Ly bị quân thường cấp ≥4 ăn được.
      if (p.slug === 'ho-ly' && (pieceDef(q.slug)?.rank ?? 0) >= 4) return true;
      continue;
    }
    if (q.slug === 'chuot' && p.slug === 'voi') return true;
    if (q.slug === 'voi' && p.slug === 'chuot') continue;
    const atkBase = effRank(q);
    const defBase = effRank(p);
    const atk = atkBase === 0 ? 0 : atkBase + forestRankBonusOf(ctx, q);
    const def = defBase === 0 ? 0 : defBase + defBonus;
    if (atk >= def) return true;
  }
  for (let dc = -1; dc <= 1; dc++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (dc === 0 && dr === 0) continue;
      const c = p.c + dc;
      const r = p.r + dr;
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      const q = ctx.pieceGrid[r * cols + c];
      if (!q || q.side !== foe || q.kind !== 'legend') continue;
      if (ctx.state.rooted.includes(q.id)) continue;
      if (ADJACENT_CAPTURERS.has(q.slug)) return true;
      // Thương Long đớp bờ: quân kề vùng nước của nó cũng nguy hiểm.
      if (q.slug === 'thuong-long' && ctx.grid.river[r * cols + c]) return true;
    }
  }
  // v0.10.9: Địa Long ăn tới 3 ô thẳng/chéo xuyên quân (đường đất liền)
  // — quân nằm trên tia của nó cũng là quân treo.
  for (const [dc, dr] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]] as const) {
    for (let step = 1; step <= 3; step++) {
      const c = p.c + dc * step;
      const r = p.r + dr * step;
      if (c < 0 || c >= cols || r < 0 || r >= rows) break;
      if (ctx.grid.river[r * cols + c]) break; // sông chặn tia (băng xấp xỉ như sông ở đây)
      const q = ctx.pieceGrid[r * cols + c];
      if (q && q.side === foe && q.kind === 'legend' && q.slug === 'dia-long' &&
          !ctx.state.rooted.includes(q.id)) return true;
    }
  }
  return false;
}

/** Mức nguy cấp của hang một phe theo khoảng cách quân địch gần nhất. */
function denDangerFactor(nearest: number): number {
  if (nearest <= 4) return 1;
  if (nearest === 5) return 0.8;
  if (nearest === 6) return 0.6;
  if (nearest === 7) return 0.4;
  if (nearest === 8) return 0.25;
  return 0.12;
}

export function evaluate(state: GameState, side: Side): number {
  const ctx = buildCtx(state);
  const foe = otherSide(side);
  const { cols } = ctx.grid;
  let score = 0;

  let hasRatM = false;
  let hasRatO = false;
  let hasElephantM = false;
  let hasElephantO = false;
  for (const p of state.pieces) {
    if (p.kind !== 'normal') continue;
    if (p.slug === 'chuot') {
      if (p.side === 'm') hasRatM = true;
      else hasRatO = true;
    } else if (p.slug === 'voi') {
      if (p.side === 'm') hasElephantM = true;
      else hasElephantO = true;
    }
  }

  for (const p of state.pieces) {
    const sign = p.side === side ? 1 : -1;
    const protectedNow = ctx.protectedIds.has(p.id);
    if (p.kind === 'legend') {
      let v = legendBoardValue(ctx, p, protectedNow);
      if (isHanging(ctx, p, protectedNow)) v -= HANGING_SHARE * v;
      score += sign * v;
      continue;
    }
    // v0.12.0: quân nhiễm bệnh Pesta cấp hiệu dụng 0.
    const rank = isPlagueInfected(state, p)
      ? 0
      : (pieceDef(p.slug)?.rank ?? 0);
    const idx = p.r * cols + p.c;
    const trapOwner = ctx.grid.trapOwner[idx];
    const onEnemyTrap = trapOwner !== null && trapOwner !== p.side;

    // Chất liệu + rừng/bẫy: bẫy địch thắng rừng (cấp hiệu dụng 0).
    let material = rank * W_RANK * ctx.materialFactor;
    if (onEnemyTrap) {
      material *= 0.45;
    } else if (ctx.full) {
      const inOwnForest = ctx.createdForest[sideIdx(p.side)]?.has(idx) ?? false;
      const inNatural = ctx.grid.naturalForest[idx];
      const inFoeForest = ctx.createdForest[sideIdx(otherSide(p.side))]?.has(idx) ?? false;
      if ((inOwnForest || inNatural) && ctx.mammothList.length === 0) material += FOREST_RANK_BONUS_VALUE;
      else if (ctx.nguuList.some((n) => n.side === p.side && chebyshev(n, p) <= 1)) {
        material += FOREST_ADJACENT_VALUE;
      } else if (inFoeForest) material += FOREST_IMMUNITY_ONLY;
    }
    if (p.slug === 'chuot' && (p.side === 'm' ? hasElephantO : hasElephantM)) material += 26;
    if (p.slug === 'voi' && (p.side === 'm' ? hasRatO : hasRatM)) material -= 18;
    if (protectedNow) material += PROTECTED_NORMAL_BASE + PROTECTED_NORMAL_PER_RANK * rank;

    const exhausted = state.exhausted.includes(p.id);
    const frozen = isFrozen(ctx, p, protectedNow);
    if (exhausted) material -= EXHAUSTED_PENALTY;
    if (frozen) material -= AURA_FROZEN_PENALTY;
    if (ctx.full && ctx.grid.altarOwner[idx] === p.side) material += 14;

    // Đe dọa hang địch (phi tuyến) + tiến quân nhẹ.
    const foeDen = ctx.grid.dens[otherSide(p.side)];
    const d = Math.abs(p.c - foeDen.c) + Math.abs(p.r - foeDen.r);
    let threat = DEN_THREAT[Math.min(d, DEN_THREAT.length - 1)]! * (0.78 + 0.045 * rank);
    threat += Math.max(0, ctx.maxDist - d) * 1.2;
    if (onEnemyTrap) threat *= 0.55;
    if (exhausted) threat *= 0.45;
    if (frozen) threat *= 0.35;
    if (protectedNow) threat *= 1.35;
    if (p.side !== side) threat *= DEN_DEFENSE_WEIGHT;

    // Canh hang nhà khi hang đang bị đe dọa.
    const ownDen = ctx.grid.dens[p.side];
    const gd = Math.abs(p.c - ownDen.c) + Math.abs(p.r - ownDen.r);
    const guard =
      gd < DEN_GUARD.length
        ? DEN_GUARD[gd]! * (0.7 + 0.06 * rank) * denDangerFactor(ctx.nearestThreat[sideIdx(p.side)])
        : 0;

    let v = material + threat + guard;
    if (isHanging(ctx, p, protectedNow)) {
      v -= HANGING_SHARE * material + 0.45 * threat;
    }
    score += sign * v;
  }

  if (ctx.full) {
    // ⚡ theo ngưỡng biến hình + 🔮/quyền chọn theo tiềm năng triệu hồi.
    score += energyValue(state.energy[side]) - energyValue(state.energy[foe]);
    score +=
      summonPotential(ctx, side, state.spirit[side]) -
      summonPotential(ctx, foe, state.spirit[foe]);

    // Hạ tầng: rừng tạo (ô còn sống), cặp miệng hang, ô cháy.
    for (const f of state.legendForests ?? []) {
      score += (f.side === side ? 1 : -1) * f.cells.length * 5;
    }
    for (const b of state.burrows ?? []) {
      const sign = b.side === side ? 1 : -1;
      const foeDenOfOwner = ctx.grid.dens[otherSide(b.side)];
      const nearest = Math.min(
        Math.abs(b.a.c - foeDenOfOwner.c) + Math.abs(b.a.r - foeDenOfOwner.r),
        Math.abs(b.b.c - foeDenOfOwner.c) + Math.abs(b.b.r - foeDenOfOwner.r),
      );
      // v0.10.9: miệng đích toàn bàn — cặp càng dài (nối hai vùng xa)
      // càng giá trị, nhưng địch chui nhờ được nên không chấm quá tay.
      const span = Math.abs(b.a.c - b.b.c) + Math.abs(b.a.r - b.b.r);
      score += sign * (40 + Math.max(0, 10 - nearest) * 4 + Math.min(42, span * 2));
    }
    // v0.10.9: quân đang chờ tại miệng hang sắp chui sang miệng kia
    // (kể cả ăn quân chặn) — quyền chọn dịch chuyển cho phe của quân chờ.
    for (const w of state.burrowWaiting ?? []) {
      const piece = state.pieces.find((p) => p.id === w.pieceId);
      if (!piece) continue;
      const foeDenOfWaiter = ctx.grid.dens[otherSide(piece.side)];
      const exitDist =
        Math.abs(w.exit.c - foeDenOfWaiter.c) + Math.abs(w.exit.r - foeDenOfWaiter.r);
      const rank = piece.kind === 'legend' ? 7 : (pieceDef(piece.slug)?.rank ?? 0);
      score +=
        (piece.side === side ? 1 : -1) *
        (26 + rank * 5 + Math.max(0, 9 - exitDist) * 4);
    }
    for (const burn of state.burning ?? []) {
      score += (burn.owner === side ? 1 : -1) * 6;
    }
    // v0.12.0: chỉ đỏ (buộc quân yếu nhà với quân mạnh địch càng lợi),
    // bệnh Pesta (vật chủ càng giá trị/bán kính càng rộng càng lợi cho
    // chủ bệnh), câu đố đang chờ (kỳ vọng đáp sai cho phe ra đố).
    for (const link of state.fateLinks ?? []) {
      const ally = state.pieces.find((p) => p.id === link.allyId);
      const enemy = state.pieces.find((p) => p.id === link.enemyId);
      if (!ally || !enemy) continue;
      const allyRank = pieceDef(ally.slug)?.rank ?? 0;
      const enemyRank = pieceDef(enemy.slug)?.rank ?? 0;
      score +=
        (link.side === side ? 1 : -1) * (90 + (enemyRank - allyRank) * 55);
    }
    for (const plague of state.plagues ?? []) {
      const host = state.pieces.find((p) => p.id === plague.hostId);
      if (!host) continue;
      // v0.12.3: vật chủ luôn là quân thường; vùng trần bán kính 1.
      const hostValue = (pieceDef(host.slug)?.rank ?? 0) * 45;
      score +=
        (plague.side === side ? 1 : -1) *
        (hostValue + plague.radius * 35 + Math.max(0, 2 - plague.turnsLeft) * 20);
    }
    if (state.pendingRiddle) {
      score += (state.pendingRiddle.askerSide === side ? 1 : -1) * 70;
    }
  }
  return score;
}
