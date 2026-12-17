// Lớp truy cập mục `bot` trong config/rules.json cho bot (GDD §9).
// Mọi con số (độ sâu, độ ngẫu nhiên, giới hạn thời gian) đọc từ rules.json — không code cứng.

import rawRules from '../../config/rules.json';

export interface BotLevelDef {
  name: string;
  /** Trần độ sâu tìm kiếm ở Beastmorph/Cổ điển. */
  depth: number;
  /** Trần độ sâu tìm kiếm ở Thần Thoại (bàn 13×13, nhánh nước rộng hơn). */
  mythicDepth?: number;
  /** Xác suất đi ngẫu nhiên thuần một nước hợp lệ bất kỳ. */
  randomness: number;
  /**
   * Sai lầm CÓ KIỂM SOÁT (v0.11.0, mức Dễ): chọn ngẫu nhiên trong các nước
   * kém nước tốt nhất không quá `blunderWindow` điểm lượng giá — yếu đi một
   * cách "người" hơn là đi ngẫu nhiên thuần. 0 = tắt.
   */
  blunderWindow?: number;
  /** Độ sâu tìm kiếm yên tĩnh (quiescence) cho chuỗi ăn quân; 0 = tắt. */
  quiescence?: number;
  /** Xác suất máy trả lời ĐÚNG câu đố Nhân Sư theo mức (v0.12.0). */
  riddleAccuracy?: number;
  /** Ngân sách nghĩ cứng cho MỘT nước ở mức này (ms). */
  maxThinkMs?: number;
}

/** Khóa mức máy trong rules.json (bot.levels). */
export type BotLevelKey = 'de' | 'vua' | 'kho' | 'cao-thu';

interface BotConfig {
  levels: Record<string, BotLevelDef>;
  maxThinkMs: number;
}

const botCfg = (rawRules as unknown as { bot: BotConfig }).bot;

/** Bảng mức máy: de (Dễ) / vua (Vừa) / kho (Khó) / cao-thu (Cao thủ) — tham số theo rules.json. */
export const BOT_LEVELS: Record<string, BotLevelDef> = botCfg.levels;

/** Giới hạn thời gian suy nghĩ mặc định cho MỘT nước của bot (bot.maxThinkMs). */
export const BOT_MAX_THINK_MS = botCfg.maxThinkMs;

export function botLevel(key: BotLevelKey): BotLevelDef {
  const def = BOT_LEVELS[key];
  if (!def) throw new Error(`Mức máy "${key}" không tồn tại trong rules.json (bot.levels).`);
  return def;
}
