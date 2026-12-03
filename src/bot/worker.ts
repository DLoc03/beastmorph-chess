// Web Worker chạy bot (GĐ4): nhận { state, level, requestId } từ luồng chính,
// tính nước đi bằng chooseBotTurn (alpha-beta, giới hạn bot.maxThinkMs) rồi trả
// { plan, requestId }. Luồng chính tự bỏ qua kết quả có requestId đã lỗi thời
// (ván mới / hoàn tác trong lúc máy đang nghĩ — xem client.ts).

import type { GameState } from '../engine';
import { chooseBotTurn, type BotLevelKey, type BotTurnPlan } from './index';

export interface BotRequestMessage {
  requestId: number;
  state: GameState;
  level: BotLevelKey;
}

export interface BotResponseMessage {
  requestId: number;
  plan: BotTurnPlan | null;
}

interface WorkerScope {
  postMessage: (msg: BotResponseMessage) => void;
  addEventListener: (
    type: 'message',
    cb: (e: MessageEvent<BotRequestMessage>) => void,
  ) => void;
}

const scope = self as unknown as WorkerScope;

scope.addEventListener('message', (e) => {
  const { requestId, state, level } = e.data;
  let plan: BotTurnPlan | null = null;
  try {
    plan = chooseBotTurn(state, level);
  } catch {
    plan = null; // lỗi bất ngờ → trả null, luồng chính xử lý như "không có nước"
  }
  scope.postMessage({ requestId, plan });
});
