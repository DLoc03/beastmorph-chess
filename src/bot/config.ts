// Lớp truy cập mục `bot` trong config/rules.json cho bot (GDD §9).
// Mọi con số (độ sâu, độ ngẫu nhiên, giới hạn thời gian) đọc từ rules.json — không code cứng.

import rawRules from '../../config/rules.json';

export interface BotLevelDef {
  name: string;
  depth: number;
  randomness: number;
}

/** Khóa mức máy trong rules.json (bot.levels). */
export type BotLevelKey = 'de' | 'vua' | 'kho';

interface BotConfig {
  levels: Record<string, BotLevelDef>;
  maxThinkMs: number;
}

const botCfg = (rawRules as unknown as { bot: BotConfig }).bot;

/** Bảng mức máy: de (Dễ) / vua (Vừa) / kho (Khó) — độ sâu + độ ngẫu nhiên theo rules.json. */
export const BOT_LEVELS: Record<string, BotLevelDef> = botCfg.levels;

/** Giới hạn thời gian suy nghĩ cho MỘT nước của bot (bot.maxThinkMs = 1500). */
export const BOT_MAX_THINK_MS = botCfg.maxThinkMs;

export function botLevel(key: BotLevelKey): BotLevelDef {
  const def = BOT_LEVELS[key];
  if (!def) throw new Error(`Mức máy "${key}" không tồn tại trong rules.json (bot.levels).`);
  return def;
}
