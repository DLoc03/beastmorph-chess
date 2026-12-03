// Điểm vào của bot (GĐ4) — API công khai cho UI, Worker, test và selfplay.
// Bot là TypeScript thuần trên engine (không DOM): alpha-beta + lượng giá ở
// search.ts/evaluate.ts, cấu hình mức máy đọc từ rules.json ở config.ts.

export { BOT_LEVELS, BOT_MAX_THINK_MS, botLevel, type BotLevelDef, type BotLevelKey } from './config';
export { evaluate } from './evaluate';
export {
  WIN_SCORE,
  chooseBotTurn,
  type BotTurnOptions,
  type BotTurnPlan,
} from './search';
