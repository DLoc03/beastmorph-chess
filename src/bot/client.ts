// BotClient (GĐ4): cầu nối UI ↔ bot. Ưu tiên chạy bot trong Web Worker để
// không đơ giao diện; nếu Worker không khả dụng/lỗi thì FALLBACK tính ngay trên
// luồng chính bằng cùng hàm chooseBotTurn (môi trường test jsdom đi đường này).
//
// Chống kết quả lỗi thời: mỗi think() gắn requestId tăng dần + dấu "thế hệ"
// (generation). cancelAll() tăng thế hệ và hủy mọi yêu cầu đang treo — kết quả
// trả về sau đó bị bỏ qua (ván mới / hoàn tác / ván kết thúc trong lúc máy nghĩ).

import type { GameState } from '../engine';
import { chooseBotTurn, type BotLevelKey, type BotTurnOptions, type BotTurnPlan } from './index';

export type { BotLevelKey, BotTurnPlan };

interface PendingEntry {
  resolve: (plan: BotTurnPlan | null) => void;
  reject: (err: unknown) => void;
}

export class BotClient {
  private worker: Worker | null = null;
  private workerBroken = false;
  private seq = 0;
  private generation = 0;
  private readonly pending = new Map<number, PendingEntry>();

  constructor(private readonly fallbackOpts: BotTurnOptions = {}) {}

  /** Hủy mọi yêu cầu đang treo (kết quả đến sau sẽ bị bỏ qua). */
  cancelAll(): void {
    this.generation += 1;
    for (const entry of this.pending.values()) entry.resolve(null);
    this.pending.clear();
  }

  /**
   * Xin bot chọn nước cho phe đang tới lượt trong `state`.
   * Trả BotTurnPlan, hoặc null nếu yêu cầu đã bị hủy / không có nước hợp lệ.
   */
  async think(state: GameState, level: BotLevelKey): Promise<BotTurnPlan | null> {
    const gen = this.generation;
    if (!this.workerBroken) {
      try {
        const plan = await this.thinkViaWorker(state, level);
        return gen === this.generation ? plan : null;
      } catch {
        this.workerBroken = true; // Worker lỗi → từ nay chạy thẳng trên luồng chính
      }
    }
    // Fallback luồng chính: nhường một nhịp cho trình duyệt vẽ chữ "Máy đang nghĩ…".
    await new Promise((r) => setTimeout(r, 0));
    if (gen !== this.generation) return null;
    try {
      return chooseBotTurn(state, level, this.fallbackOpts);
    } catch {
      return null;
    }
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.addEventListener('message', (e: MessageEvent) => {
      const data = e.data as { requestId: number; plan: BotTurnPlan | null };
      const entry = this.pending.get(data.requestId);
      if (entry) {
        this.pending.delete(data.requestId);
        entry.resolve(data.plan);
      }
    });
    w.addEventListener('error', () => {
      this.workerBroken = true;
      for (const entry of this.pending.values()) entry.reject(new Error('Bot worker lỗi.'));
      this.pending.clear();
    });
    this.worker = w;
    return w;
  }

  private thinkViaWorker(state: GameState, level: BotLevelKey): Promise<BotTurnPlan | null> {
    if (typeof Worker === 'undefined') {
      return Promise.reject(new Error('Môi trường không có Web Worker.'));
    }
    let w: Worker;
    try {
      w = this.ensureWorker();
    } catch (err) {
      return Promise.reject(err instanceof Error ? err : new Error(String(err)));
    }
    const requestId = ++this.seq;
    return new Promise<BotTurnPlan | null>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      try {
        w.postMessage({ requestId, state, level });
      } catch (err) {
        this.pending.delete(requestId);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }
}
