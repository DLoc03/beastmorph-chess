// ============================================================
// Âm thanh TÙY CHỈNH (v0.2) — đọc các file MP3 người dùng đặt trong
// public/assets/audio/ theo đúng tên ở README của thư mục đó:
//   background.mp3 (nhạc nền, lặp vô hạn), transformation.mp3, move.mp3,
//   capture.mp3, summon.mp3, victory.mp3, defeat.mp3, invalid.mp3.
// Nguyên tắc: NẠP LƯỜI (chỉ tạo Audio khi cần phát lần đầu) và CHỊU LỖI
// THIẾU FILE — file chưa có (404/lỗi nạp) thì bỏ qua trong im lặng và
// ĐÁNH DẤU KHÔNG THỬ LẠI trong phiên. Mọi tiếng đều qua một công tắc
// chung (nút Âm thanh của game.ts — lựa chọn lưu localStorage ở đó).
// ============================================================

export type CustomSound =
  | 'background'
  | 'transformation'
  | 'move'
  | 'capture'
  | 'summon'
  | 'victory'
  | 'defeat'
  | 'invalid';

/** Âm lượng từng tiếng (0..1). Nhạc nền vừa phải để không lấn tiếng gầm/hiệu ứng. */
const VOLUMES: Record<CustomSound, number> = {
  background: 0.35,
  transformation: 0.8,
  move: 0.5,
  capture: 0.7,
  summon: 0.8,
  victory: 0.9,
  defeat: 0.9,
  invalid: 0.55,
};

export interface CustomAudio {
  /** Phát một tiếng ngắn (không làm gì nếu đang tắt tiếng hoặc file thiếu/lỗi). */
  play: (name: Exclude<CustomSound, 'background'>) => void;
  /** Bắt đầu nhạc nền lặp vô hạn (gọi sau tương tác đầu tiên của người chơi). */
  startBackground: () => void;
  /** Dừng nhạc nền. */
  stopBackground: () => void;
  /** Bật/tắt toàn bộ hệ thống tiếng tùy chỉnh (đồng bộ với nút Âm thanh). */
  setEnabled: (on: boolean) => void;
}

export function createCustomAudio(deps: { enabled: () => boolean }): CustomAudio {
  /** Cache phần tử Audio theo tên; `null` = file thiếu/lỗi — không thử lại nữa. */
  const cache = new Map<CustomSound, HTMLAudioElement | null>();
  let bgStarted = false;
  /** Người chơi đã vào ván (đã có tương tác đầu) — nhạc nền được phép phát khi bật tiếng. */
  let bgWanted = false;

  function load(name: CustomSound): HTMLAudioElement | null {
    if (cache.has(name)) return cache.get(name) ?? null;
    let el: HTMLAudioElement | null = null;
    try {
      if (typeof Audio === 'undefined') throw new Error('no Audio');
      el = new Audio(`assets/audio/${name}.mp3`);
      el.preload = 'auto';
      el.volume = VOLUMES[name];
      if (name === 'background') el.loop = true;
      el.addEventListener('error', () => {
        // File chưa có / nạp lỗi → đánh dấu hỏng, bỏ qua im lặng từ nay
        cache.set(name, null);
      });
    } catch {
      el = null;
    }
    cache.set(name, el);
    return el;
  }

  function tryPlay(el: HTMLAudioElement): void {
    try {
      el.currentTime = 0;
    } catch {
      /* chưa nạp đủ dữ liệu — play() vẫn thử được */
    }
    try {
      const p = el.play() as unknown;
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch(() => {
          /* trình duyệt chặn tự phát / file lỗi — bỏ qua im lặng */
        });
      }
    } catch {
      /* môi trường không hỗ trợ phát (jsdom test) — bỏ qua */
    }
  }

  function stopBackground(): void {
    bgStarted = false;
    const el = cache.get('background');
    if (el) {
      try {
        el.pause();
      } catch {
        /* bỏ qua */
      }
    }
  }

  return {
    play(name) {
      if (!deps.enabled()) return;
      const el = load(name);
      if (el) tryPlay(el);
    },
    startBackground() {
      bgWanted = true;
      if (bgStarted || !deps.enabled()) return;
      const el = load('background');
      if (!el) return;
      bgStarted = true;
      tryPlay(el);
    },
    stopBackground,
    setEnabled(on) {
      if (!on) {
        stopBackground();
      } else if (bgWanted && !bgStarted) {
        // Bật tiếng lại giữa ván → phát tiếp nhạc nền
        const el = load('background');
        if (el) {
          bgStarted = true;
          tryPlay(el);
        }
      }
    },
  };
}
