// ============================================================
// Hiệu ứng TRIỆU HỒI BÁ CHỦ — port nguyên module summon() từ reference/index.html
// (UI_SPEC §4): tụ lực ~1100ms (vignette, ấn chú, cột sáng, vòng bốc lên, hạt dữ liệu),
// rơi từ trên cao, VA CHẠM ở 1360ms (chớp sáng, rung, bàn lún, sóng lưới pulsewave),
// quét hiện hình scan-in, băng rôn glitch. Âm thanh: tiếng gầm thật trong
// assets/sounds/<slug>.mp3 căn đỉnh theo bảng ROAR + tiếng charge/impact/glitch
// tổng hợp của reference (giữ nguyên vì hợp với mốc tụ lực/va chạm).
// Đế Giang dùng màn riêng GIÁNG LÂM HỖN MANG (runChaosEntrance) — bản Nguyen
// duyệt trên trang demo 2026-12-14: ~5,2 giây, nặng hơn vũ đạo thường, tông
// hỗn mang tối (đen khói/tím thẫm/đỏ máu trầm), glitch xé hình lệch nhịp.
// Khác reference có chủ đích:
//  - Vị trí lấy từ ô engine trả về (tham số), không dùng ALTAR cố định.
//  - Đặt quân qua callback `place()` của game.ts (engine là nguồn sự thật) —
//    hàm trả về phần tử token vừa dựng để hiệu ứng làm rơi/scan-in đúng quân đó.
//  - Băng rôn dùng id #sbanner (tránh trùng #banner kết thúc ván của GĐ1).
//  - Phòng thủ môi trường: không có canvas 2D hoặc không có WAAPI (jsdom test)
//    → đặt quân ngay và kết thúc, không treo.
// ============================================================

import { elementName, rules } from './rules';
import type { Side } from './rules';

const COLS: Record<Side, [number, number, number]> = {
  m: [95, 227, 255],
  o: [255, 50, 66],
};

/** Bảng căn tiếng gầm: pk = giây đỉnh tiếng (đỉnh rơi đúng mốc va chạm
 *  1360ms của vũ đạo thường), g = hệ số âm lượng cân theo RMS/đỉnh file.
 *  6 con gốc port từ reference; 4 con mới dùng file Nguyen cấp 2026-12-14
 *  (đo pk/gain bằng ffmpeg: nguu-loc 4,30s đỉnh 2,50s; lac-viet 1,87s
 *  đỉnh 0,65s tiếng nhỏ nên gain 1,8; ho-ly 3,12s đỉnh đầu 0,65s tiếng lớn
 *  nên gain 0,75; dia-long 4,69s đỉnh 0,35s). `file` khi tên file khác slug. */
const ROAR: Record<string, { pk: number; g: number; file?: string }> = {
  rong: { pk: 1.71, g: 1.3 },
  'phuong-hoang': { pk: 0.07, g: 1.0 },
  't-rex': { pk: 2.56, g: 0.85 },
  'rua-co-dai': { pk: 1.65, g: 0.9 },
  'thuong-long': { pk: 1.49, g: 3.0 },
  'ma-mut-bang': { pk: 1.24, g: 0.7 },
  'nguu-loc': { pk: 2.5, g: 0.9 },
  'chim-lac-viet': { pk: 0.65, g: 1.8, file: 'lac-viet' },
  'ho-ly': { pk: 0.65, g: 0.75 },
  'dia-long': { pk: 0.35, g: 1.35 },
};
const IMPACT_MS = 1360; // thời điểm va chạm trong cảnh triệu hồi (như reference)

export interface SummonFx {
  /**
   * Chạy toàn bộ cảnh triệu hồi cho `slug` của phe `side` tại ô (c, r).
   * `place()` được gọi đúng lúc bá chủ giáng xuống — nó đồng bộ bàn từ engine
   * và trả về token của bá chủ (hoặc null nếu không tìm thấy).
   */
  summon: (
    slug: string,
    side: Side,
    at: { c: number; r: number },
    place: () => HTMLElement | null,
  ) => Promise<void>;
  /** Bỏ qua hiệu ứng đang chạy: đặt quân ngay (nếu chưa) và kết thúc cảnh. */
  skip: () => void;
  /** Quay chậm (dev, như reference): TS = 0.35 khi bật. */
  setSlowMo: (on: boolean) => void;
  /** Tải trước file tiếng gầm (10 thần thoại) + file Đế Giang bằng Web Audio. */
  preload: () => Promise<void>;
  isRunning: () => boolean;
}

export function createSummonFx(deps: {
  board: HTMLElement;
  cells: HTMLDivElement[][];
  soundOn: () => boolean;
}): SummonFx {
  const { board, cells } = deps;
  const $ = (id: string) => document.getElementById(id);
  const cv = $('fx') as HTMLCanvasElement | null;
  const ctx = cv?.getContext('2d') ?? null;
  const persp = $('persp');
  const banner = $('sbanner');
  const bnKicker = banner?.querySelector('.k') as HTMLElement | null;
  const bnName = $('sbName');
  const bnInfo = $('sbInfo');
  const flash = $('flash');
  const capable =
    !!ctx && !!cv && typeof Element.prototype.animate === 'function';

  const prefersReduced = (): boolean => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  };

  // ——— Âm thanh (port từ reference) ———
  let AC: AudioContext | null = null;
  const ac = (): AudioContext => {
    if (!AC) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      AC = new Ctor();
    }
    return AC;
  };
  function noise(a: AudioContext, d: number): AudioBufferSourceNode {
    const b = a.createBuffer(1, a.sampleRate * d, a.sampleRate);
    const x = b.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    const n = a.createBufferSource();
    n.buffer = b;
    return n;
  }
  function env(
    g: GainNode,
    t: number,
    p: number,
    at: number,
    de: number,
  ): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(p, t + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + de);
  }
  let TS = 1;
  const SY = {
    charge(a: AudioContext, t: number): void {
      const o = a.createOscillator();
      const g = a.createGain();
      const f = a.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(70 * TS, t);
      o.frequency.exponentialRampToValueAtTime(420 * TS, t + 1.1 / TS);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(3000, t + 1.1 / TS);
      env(g, t, 0.22, 0.9 / TS, 0.25 / TS);
      o.connect(f).connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + 1.3 / TS);
    },
    impact(a: AudioContext, t: number): void {
      const o = a.createOscillator();
      const g = a.createGain();
      o.frequency.setValueAtTime(110 * TS, t);
      o.frequency.exponentialRampToValueAtTime(30 * TS, t + 0.6 / TS);
      env(g, t, 1, 0.005, 0.7 / TS);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + 0.9 / TS);
      const n = noise(a, 0.7);
      const f = a.createBiquadFilter();
      const g2 = a.createGain();
      f.type = 'lowpass';
      f.frequency.value = 1200;
      env(g2, t, 0.9, 0.005, 0.4 / TS);
      n.connect(f).connect(g2).connect(a.destination);
      n.start(t);
    },
    glitch(a: AudioContext, t: number): void {
      for (let i = 0; i < 7; i++) {
        const o = a.createOscillator();
        const g = a.createGain();
        const tt = t + (i * 0.045) / TS;
        o.type = 'square';
        o.frequency.value = 300 + Math.random() * 1500;
        env(g, tt, 0.09, 0.003, 0.035 / TS);
        o.connect(g).connect(a.destination);
        o.start(tt);
        o.stop(tt + 0.06 / TS);
      }
    },
  };
  function play(n: keyof typeof SY): void {
    if (!deps.soundOn()) return;
    try {
      const a = ac();
      if (a.state === 'suspended') void a.resume();
      SY[n](a, a.currentTime);
    } catch {
      /* môi trường không có Web Audio — bỏ qua */
    }
  }
  const BUF: Record<string, AudioBuffer> = {};
  async function loadSounds(): Promise<void> {
    let a: AudioContext;
    try {
      a = ac();
    } catch {
      return;
    }
    const jobs = Object.keys(ROAR).map(async (k) => {
      if (BUF[k]) return;
      try {
        const r = await fetch(`assets/sounds/${ROAR[k]!.file ?? k}.mp3`);
        BUF[k] = await a.decodeAudioData(await r.arrayBuffer());
      } catch {
        /* thiếu file — bỏ qua loài đó */
      }
    });
    if (CHAOS_SOUND_FILE && !BUF['de-giang']) {
      jobs.push(
        (async () => {
          try {
            const r = await fetch(CHAOS_SOUND_FILE);
            BUF['de-giang'] = await a.decodeAudioData(await r.arrayBuffer());
          } catch {
            /* thiếu file — âm tổng hợp vẫn chạy */
          }
        })(),
      );
    }
    await Promise.all(jobs);
  }
  function roar(slug: string): void {
    if (!deps.soundOn() || !BUF[slug]) return;
    try {
      const a = ac();
      const src = a.createBufferSource();
      const g = a.createGain();
      src.buffer = BUF[slug];
      src.playbackRate.value = TS;
      g.gain.value = ROAR[slug]!.g;
      src.connect(g).connect(a.destination);
      src.start();
    } catch {
      /* bỏ qua */
    }
  }

  // ——— Âm thanh Giáng Lâm Hỗn Mang (port bản demo Nguyen duyệt) ———
  // Nặng hơn triệu hồi thường ở mọi lớp: trầm swell + tụ lực lệch tông →
  // va chạm sâu → chuông trầm ngân dài. Mọi lớp đi qua một master gain để
  // bấm bỏ qua/tắt tiếng là im ngay.
  //
  // File âm thanh Đế Giang do Nguyen cấp (2026-12-14): lớp âm CHÍNH của
  // cảnh chào sân; các lớp tổng hợp bên dưới (trầm swell, va chạm, chuông
  // lệch, ping bảy khiếu) giữ vai trò lớp trầm/glitch PHỤ underneath.
  // File dài 3,20s, đỉnh năng lượng ở 1,65s, RMS cao (0,44) nên gain 0,55;
  // phát trễ 0,28s để đỉnh rơi đúng mốc va chạm giáng lâm ~1,93s.
  // Đổi file khác: thay file trong public/assets/sounds/ và sửa hai hằng
  // CHAOS_SOUND_FILE / CHAOS_SOUND_PEAK_S cho khớp đỉnh của file mới.
  const CHAOS_SOUND_FILE: string | null = 'assets/sounds/de-giang.mp3';
  const CHAOS_SOUND_PEAK_S = 1.65;
  const CHAOS_IMPACT_S = 1.93;
  let chaosGain: GainNode | null = null;
  let chaosFileSrc: AudioBufferSourceNode | null = null;
  function chaosMaster(): GainNode {
    const a = ac();
    if (!chaosGain) {
      chaosGain = a.createGain();
      chaosGain.gain.value = 0.95;
      chaosGain.connect(a.destination);
    }
    return chaosGain;
  }
  function stopChaosBell(): void {
    if (chaosFileSrc) {
      try { chaosFileSrc.stop(); } catch { /* đã dừng */ }
      chaosFileSrc = null;
    }
    if (!chaosGain || !AC) return;
    try {
      const t = AC.currentTime;
      chaosGain.gain.cancelScheduledValues(t);
      chaosGain.gain.setTargetAtTime(0.0001, t, 0.05);
    } catch {
      /* bỏ qua */
    }
    chaosGain = null;
  }
  /** Phát file âm thanh Đế Giang (lớp chính), đỉnh căn vào mốc va chạm. */
  async function playChaosSoundFile(delayS = 0): Promise<boolean> {
    if (!CHAOS_SOUND_FILE || !deps.soundOn()) return false;
    try {
      const a = ac();
      if (a.state === 'suspended') void a.resume();
      let buf = BUF['de-giang'];
      if (!buf) {
        const r = await fetch(CHAOS_SOUND_FILE);
        buf = await a.decodeAudioData(await r.arrayBuffer());
        BUF['de-giang'] = buf;
      }
      const srcNode = a.createBufferSource();
      const g = a.createGain();
      g.gain.value = 0.55;
      srcNode.buffer = buf;
      srcNode.playbackRate.value = TS;
      srcNode.connect(g).connect(chaosMaster());
      srcNode.start(a.currentTime + delayS / TS);
      chaosFileSrc = srcNode;
      return true;
    } catch {
      return false; // thiếu file/hỏng → chỉ còn lớp tổng hợp phụ
    }
  }
  /** Chặng tụ lực: sub swell rất trầm + saw lệch tông rung méo + gió xoáy
   *  + lớp nhiễu trầm và tiếng rít lệch — nặng và bất an. */
  function playChaosCharge(): void {
    if (!deps.soundOn()) return;
    try {
      const a = ac();
      if (a.state === 'suspended') void a.resume();
      const t = a.currentTime;
      const out = chaosMaster();
      const dur = 1.65 / TS;
      const sub = a.createOscillator();
      const sg = a.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(26 * TS, t);
      sub.frequency.exponentialRampToValueAtTime(44 * TS, t + dur);
      env(sg, t, 0.95, dur * 0.8, 0.24 / TS);
      sub.connect(sg).connect(out);
      sub.start(t);
      sub.stop(t + dur + 0.3 / TS);
      const sub2 = a.createOscillator();
      const sg2 = a.createGain();
      sub2.type = 'triangle';
      sub2.frequency.setValueAtTime(19 * TS, t);
      sub2.frequency.exponentialRampToValueAtTime(31 * TS, t + dur);
      env(sg2, t, 0.5, dur * 0.85, 0.2 / TS);
      sub2.connect(sg2).connect(out);
      sub2.start(t);
      sub2.stop(t + dur + 0.25 / TS);
      [1, 1.021, 0.471, 2.93].forEach((mul, i) => {
        const o = a.createOscillator();
        const g = a.createGain();
        const f = a.createBiquadFilter();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(38 * mul * TS, t);
        o.frequency.exponentialRampToValueAtTime((240 - i * 38) * mul * TS, t + dur);
        const lfo = a.createOscillator();
        const lg = a.createGain();
        lfo.frequency.setValueAtTime(2.3 / TS, t);
        lfo.frequency.exponentialRampToValueAtTime(23 / TS, t + dur);
        lg.gain.setValueAtTime(4, t);
        lg.gain.exponentialRampToValueAtTime(64, t + dur);
        lfo.connect(lg).connect(o.detune);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(180, t);
        f.frequency.exponentialRampToValueAtTime(1500, t + dur);
        env(g, t, i === 2 ? 0.16 : 0.09, dur * 0.85, 0.18 / TS);
        o.connect(f).connect(g).connect(out);
        o.start(t);
        o.stop(t + dur + 0.25 / TS);
        lfo.start(t);
        lfo.stop(t + dur + 0.25 / TS);
      });
      const n = noise(a, 2);
      const nf = a.createBiquadFilter();
      const ng = a.createGain();
      nf.type = 'bandpass';
      nf.Q.value = 2.6;
      nf.frequency.setValueAtTime(110, t);
      nf.frequency.exponentialRampToValueAtTime(900, t + dur * 0.6);
      nf.frequency.exponentialRampToValueAtTime(340, t + dur);
      env(ng, t, 0.26, dur * 0.78, 0.22 / TS);
      n.connect(nf).connect(ng).connect(out);
      n.start(t);
      const hn = noise(a, 2);
      const hf = a.createBiquadFilter();
      const hg = a.createGain();
      hf.type = 'highpass';
      hf.frequency.value = 3200;
      env(hg, t, 0.045, dur * 0.7, 0.3 / TS);
      hn.connect(hf).connect(hg).connect(out);
      hn.start(t);
      for (let bi = 0; bi < 13; bi++) {
        const bo = a.createOscillator();
        const bg = a.createGain();
        const bt = t + Math.random() * 1.5 / TS;
        bo.type = Math.random() < 0.5 ? 'square' : 'triangle';
        bo.frequency.value = (45 + Math.random() * 780) * TS;
        env(bg, bt, 0.05, 0.003, 0.05 / TS);
        bo.connect(bg).connect(out);
        bo.start(bt);
        bo.stop(bt + 0.09 / TS);
      }
    } catch {
      /* môi trường không có Web Audio — bỏ qua */
    }
  }
  /** Va chạm giáng lâm: sâu, dài, kèm partial kim loại lệch tông và glitch trầm. */
  function playChaosImpact(): void {
    if (!deps.soundOn()) return;
    try {
      const a = ac();
      if (a.state === 'suspended') void a.resume();
      const t = a.currentTime;
      const out = chaosMaster();
      const o = a.createOscillator();
      const g = a.createGain();
      o.frequency.setValueAtTime(118 * TS, t);
      o.frequency.exponentialRampToValueAtTime(17 * TS, t + 1.05 / TS);
      env(g, t, 1.2, 0.005, 1.15 / TS);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 1.35 / TS);
      const o2 = a.createOscillator();
      const g2 = a.createGain();
      const t2 = t + 0.13 / TS;
      o2.frequency.setValueAtTime(63 * TS, t2);
      o2.frequency.exponentialRampToValueAtTime(21 * TS, t2 + 0.8 / TS);
      env(g2, t2, 0.85, 0.005, 0.9 / TS);
      o2.connect(g2).connect(out);
      o2.start(t2);
      o2.stop(t2 + 1.1 / TS);
      for (const [freq, gain] of [[61.74, 0.3], [92.5, 0.22], [138.59, 0.14], [185, 0.08]] as const) {
        const po = a.createOscillator();
        const pg = a.createGain();
        po.type = 'triangle';
        po.frequency.value = freq * TS;
        po.detune.value = -18 + Math.random() * 30;
        env(pg, t, gain, 0.004, 0.85 / TS);
        po.connect(pg).connect(out);
        po.start(t);
        po.stop(t + 1 / TS);
      }
      const n = noise(a, 1.2);
      const f = a.createBiquadFilter();
      const g3 = a.createGain();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(1500, t);
      f.frequency.exponentialRampToValueAtTime(110, t + 1 / TS);
      env(g3, t, 1.0, 0.005, 0.72 / TS);
      n.connect(f).connect(g3).connect(out);
      n.start(t);
      const hn = noise(a, 0.8);
      const hf = a.createBiquadFilter();
      const hg = a.createGain();
      hf.type = 'bandpass';
      hf.Q.value = 3.2;
      hf.frequency.value = 2600;
      env(hg, t, 0.12, 0.01, 0.5 / TS);
      hn.connect(hf).connect(hg).connect(out);
      hn.start(t);
      for (let i = 0; i < 11; i++) {
        const go = a.createOscillator();
        const gg = a.createGain();
        const gt = t + Math.random() * 0.55 / TS;
        go.type = 'square';
        go.frequency.value = 40 + Math.random() * 380;
        env(gg, gt, 0.09, 0.003, 0.05 / TS);
        go.connect(gg).connect(out);
        go.start(gt);
        go.stop(gt + 0.09 / TS);
      }
    } catch {
      /* bỏ qua */
    }
  }
  /** Âm trầm chính lúc sóng xung kích lan: partial thấp lệch tông rõ,
   *  thêm rumble nhiễu và rít trầm — ngân như kim loại nứt, không ngân đẹp. */
  function playChaosBell(reduced = false): void {
    if (!deps.soundOn()) return;
    try {
      const a = ac();
      if (a.state === 'suspended') void a.resume();
      const t = a.currentTime;
      const out = chaosMaster();
      const partials: [number, number, number][] = reduced
        ? [[36.71, 0.5, 0], [73.42, 0.22, -9], [110, 0.1, 7]]
        : [[36.71, 0.78, 0], [38.89, 0.3, -14], [51.91, 0.42, 6], [73.42, 0.34, -11],
           [77.78, 0.2, 16], [110, 0.16, -19], [155.56, 0.1, 23], [220, 0.05, -27]];
      for (const [freq, gain, detune] of partials) {
        const o = a.createOscillator();
        const g = a.createGain();
        o.type = 'sine';
        o.frequency.value = freq * TS;
        o.detune.value = detune;
        env(g, t, gain, 0.012, (reduced ? 1.1 : 4.1) / TS);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + (reduced ? 1.3 : 4.5) / TS);
      }
      if (!reduced) {
        const n = noise(a, 2.6);
        const f = a.createBiquadFilter();
        const g2 = a.createGain();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(520, t);
        f.frequency.exponentialRampToValueAtTime(80, t + 2.3 / TS);
        env(g2, t, 0.3, 0.35 / TS, 2 / TS);
        n.connect(f).connect(g2).connect(out);
        n.start(t);
        const hn = noise(a, 2);
        const hf = a.createBiquadFilter();
        const hg = a.createGain();
        hf.type = 'bandpass';
        hf.Q.value = 4;
        hf.frequency.value = 2400;
        env(hg, t, 0.05, 0.5 / TS, 1.4 / TS);
        hn.connect(hf).connect(hg).connect(out);
        hn.start(t);
      }
    } catch {
      /* bỏ qua */
    }
  }
  /** Tiếng điểm sáng bảy khiếu: nốt lệch tông, thứ tự cao thấp rối loạn. */
  function playOrificePing(i: number): void {
    if (!deps.soundOn()) return;
    try {
      const a = ac();
      if (a.state === 'suspended') void a.resume();
      const t = a.currentTime;
      const out = chaosMaster();
      const base = [311.13, 233.08, 369.99, 196, 277.18, 466.16, 174.61][i % 7]!;
      [1, 2.76].forEach((mul, j) => {
        const o = a.createOscillator();
        const g = a.createGain();
        o.type = j ? 'sine' : 'triangle';
        o.frequency.value = base * mul * TS;
        o.detune.value = j ? -23 : 9;
        env(g, t, j ? 0.03 : 0.1, 0.006, 0.42 / TS);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + 0.55 / TS);
      });
    } catch {
      /* bỏ qua */
    }
  }

  // ——— Hạt dữ liệu / vòng xung kích / ấn chú (canvas, port từ reference) ———
  interface Part {
    x: number; y: number; vx: number; vy: number; ay?: number;
    to?: { x: number; y: number } | null; k?: number;
    /** Hỗn mang: giật cục ngẫu nhiên + nhấp nháy bất ổn. */
    jit?: number; flick?: boolean;
    l: number; m: number; sz: number; c: string; ph: number;
  }
  interface Ring {
    x: number; y: number; r: number; v: number; l: number; m: number; w: number; c: string;
    /** Hỗn mang: vòng méo lệch tâm (góc xoay, độ bẹp, lệch tâm). */
    rot?: number; sq?: number; jx?: number; jy?: number;
  }
  let parts: Part[] = [];
  let rings: Ring[] = [];
  let vig = 0;
  let vigT = 0;
  let rune = 0;
  let runeT = 0;
  /** Độ nứt vỡ ấn chú khi Đế Giang giáng lâm (0 = nguyên vẹn, 1 = vỡ hẳn). */
  let runeWarp = 0;
  let runeWarpT = 0;
  let chaosCracks: { pts: [number, number][] }[] = [];
  let timers: ReturnType<typeof setTimeout>[] = [];
  const later = (fn: () => void, ms: number): void => {
    timers.push(setTimeout(fn, ms / TS));
  };
  let target: HTMLElement | null = null;
  let col: [number, number, number] = COLS.m;
  let last = performance.now();
  let run = 0;
  let anims: Animation[] = [];
  let rafOn = false;

  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  const S = (): number => (cells[0]?.[0]?.getBoundingClientRect().width || 64) / 64;
  const ctr = (el: HTMLElement): { x: number; y: number } => {
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  };
  const wait = (ms: number): Promise<void> =>
    new Promise((res) => setTimeout(res, ms / TS));
  const A = (
    el: Element,
    k: Keyframe[] | PropertyIndexedKeyframes,
    o: KeyframeAnimationOptions & { duration: number },
  ): Animation => {
    const a = el.animate(k, {
      ...o,
      duration: o.duration / TS,
      delay: (o.delay ?? 0) / TS,
    });
    anims.push(a);
    return a;
  };

  function size(): void {
    if (!cv || !ctx) return;
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = window.innerWidth * DPR;
    cv.height = window.innerHeight * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  if (capable) {
    size();
    window.addEventListener('resize', size);
  }

  function loop(now: number): void {
    if (!ctx || !cv) return;
    const dt = Math.min(0.05, (now - last) / 1000) * TS;
    last = now;
    vig += (vigT - vig) * Math.min(1, dt * 5);
    rune += (runeT - rune) * Math.min(1, dt * 6);
    runeWarp += (runeWarpT - runeWarp) * Math.min(1, dt * 3.2);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (target) {
      const p = ctr(target);
      const s = S();
      const [R, G, B] = col;
      if (vig > 0.01) {
        const g = ctx.createRadialGradient(
          p.x, p.y, 50 * s, p.x, p.y,
          Math.max(window.innerWidth, window.innerHeight) * 0.8,
        );
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, `rgba(0,0,0,${0.8 * vig})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      }
      if (rune > 0.01) {
        const t = (now / 1000) * TS;
        const w = runeWarp;
        ctx.save();
        // Hỗn mang: tâm ấn chú giật lệch, vòng bẹp méo dần theo độ nứt.
        ctx.translate(p.x + Math.sin(t * 31) * 7 * s * w, p.y + Math.cos(t * 27) * 5 * s * w);
        ctx.scale(1 + 0.1 * w * Math.sin(t * 9), 0.78 - 0.16 * w + 0.06 * w * Math.cos(t * 11));
        ctx.globalAlpha = rune;
        ctx.lineWidth = (2 + 1.6 * w) * s;
        ctx.strokeStyle = `rgb(${R},${G},${B})`;
        const ringCfgs: [number, number[], number][] = [
          [86, [14, 8], -90],
          [62, [4, 10], 140],
          [110, [2, 14], 60],
        ];
        ringCfgs.forEach(([r, d, sp], ri) => {
          ctx.setLineDash(d.map((x) => x * s));
          ctx.lineDashOffset = t * sp * (1 + w * 1.6);
          if (w > 0.03) {
            // Vòng vỡ thành cung lệch tâm, khe hở rộng dần — ấn chú không giữ nổi.
            const segs = 5 + ri * 2;
            for (let sg = 0; sg < segs; sg++) {
              const a0 = (sg / segs) * Math.PI * 2 + t * (0.4 + ri * 0.23) * (ri % 2 ? -1 : 1);
              const span = ((Math.PI * 2) / segs) * (1 - 0.55 * w);
              const rr2 = r * s * (1 + w * 0.14 * Math.sin(sg * 2.7 + ri));
              ctx.beginPath();
              ctx.arc(Math.cos(a0) * 9 * s * w, Math.sin(a0) * 9 * s * w, rr2, a0, a0 + span);
              ctx.stroke();
            }
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, r * s, 0, Math.PI * 2);
            ctx.stroke();
          }
        });
        ctx.setLineDash([]);
        if (w > 0.05) {
          // Vết nứt lửa chạy từ tâm ra ngoài khi ấn chú vỡ.
          ctx.globalAlpha = rune * Math.min(1, w * 1.4);
          ctx.strokeStyle = '#8a2b33';
          ctx.lineWidth = 2.4 * s;
          ctx.shadowColor = 'rgba(96,32,160,.95)';
          ctx.shadowBlur = 12 * s;
          for (const cr of chaosCracks) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            cr.pts.forEach((pt, pi) => {
              const f = Math.min(1, w * 1.5 - pi * 0.16);
              if (f <= 0) return;
              ctx.lineTo(pt[0] * s * f, pt[1] * s * f);
            });
            ctx.stroke();
          }
          ctx.shadowBlur = 0;
        }
        ctx.globalAlpha = rune;
        ctx.fillStyle = w > 0.03 ? '#b8a6d9' : '#fff';
        for (let i = 0; i < 8; i++) {
          const a = t * 1.8 * (1 + w) + (i * Math.PI) / 4;
          const orb = 86 * s * (1 + w * 0.22 * Math.sin(t * 6 + i * 1.7));
          ctx.fillRect(Math.cos(a) * orb - 3, Math.sin(a) * orb - 3, 6, 6);
        }
        ctx.restore();
      }
    }
    for (const q of parts) {
      q.l += dt;
      if (q.to) {
        const dx = q.to.x - q.x;
        const dy = q.to.y - q.y;
        q.vx += dx * (q.k ?? 5) * dt;
        q.vy += dy * (q.k ?? 5) * dt;
        q.vx *= 0.93;
        q.vy *= 0.93;
      } else {
        q.vy += (q.ay ?? 0) * dt;
        if (q.jit) {
          q.vx += (Math.random() - 0.5) * q.jit * dt * 9;
          q.vy += (Math.random() - 0.5) * q.jit * dt * 9;
        }
        q.vx *= Math.pow(0.985, dt * 60);
        q.vy *= Math.pow(0.985, dt * 60);
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
    parts = parts.filter((q) => q.l < q.m);
    ctx.globalCompositeOperation = 'lighter';
    for (const r of rings) {
      r.l += dt;
      if (r.l < 0) continue;
      r.r += r.v * dt;
      r.v *= Math.pow(0.93, dt * 60);
      const k = r.l / r.m;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.strokeStyle = r.c;
      ctx.lineWidth = r.w * (1 - k) + 1;
      ctx.beginPath();
      ctx.ellipse(r.x + (r.jx ?? 0), r.y + (r.jy ?? 0), r.r, r.r * (r.sq ?? 0.78), r.rot ?? 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    rings = rings.filter((r) => r.l < r.m);
    for (const q of parts) {
      const k = q.l / q.m;
      ctx.globalAlpha =
        Math.max(0, 1 - k) *
        (0.6 + 0.4 * Math.sin(q.l * 30 + q.ph)) *
        (q.flick && Math.random() < 0.32 ? 0.12 : 1);
      ctx.fillStyle = q.c;
      ctx.fillRect(q.x - q.sz / 2, q.y - q.sz / 2, q.sz, q.sz);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (rafOn) requestAnimationFrame(loop);
  }
  function startLoop(): void {
    if (rafOn || !capable) return;
    rafOn = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }
  function stopLoopSoon(): void {
    setTimeout(() => {
      if (!running) {
        rafOn = false;
        if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }, 600);
  }

  function gather(): void {
    if (!target) return;
    const p = ctr(target);
    const s = S();
    const [R, G, B] = col;
    for (let i = 0; i < 140; i++) {
      const a = rnd(0, Math.PI * 2);
      const d = rnd(180, 520) * s;
      parts.push({
        x: p.x + Math.cos(a) * d,
        y: p.y + Math.sin(a) * d * 0.8,
        vx: -Math.sin(a) * rnd(60, 160) * s,
        vy: Math.cos(a) * rnd(60, 160) * s,
        to: p,
        k: rnd(5, 9),
        l: -rnd(0, 0.5),
        m: 1.3,
        sz: rnd(2, 5) * s,
        c: Math.random() < 0.25 ? '#fff' : `rgb(${R},${G},${B})`,
        ph: rnd(0, 6),
      });
    }
  }
  function burst(): void {
    if (!target) return;
    const p = ctr(target);
    const s = S();
    const [R, G, B] = col;
    const cc = `rgb(${R},${G},${B})`;
    for (let i = 0; i < 220; i++) {
      const a = rnd(0, Math.PI * 2);
      const sp = rnd(200, 900) * s;
      parts.push({
        x: p.x, y: p.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.78 - rnd(0, 200) * s,
        ay: 300 * s, l: 0, m: rnd(0.5, 1.2),
        sz: rnd(2, 7) * s,
        c: Math.random() < 0.3 ? '#fff' : cc,
        ph: rnd(0, 6),
      });
    }
    for (let i = 0; i < 70; i++) {
      parts.push({
        x: p.x + rnd(-12, 12) * s, y: p.y,
        vx: rnd(-60, 60) * s,
        vy: -rnd(400, 1000) * s,
        ay: 500 * s, l: 0, m: rnd(0.5, 1),
        sz: rnd(2, 5) * s, c: '#fff', ph: rnd(0, 6),
      });
    }
    rings.push(
      { x: p.x, y: p.y, r: 6, v: 1500 * s, l: 0, m: 0.45, w: 18 * s, c: '#ffffff' },
      { x: p.x, y: p.y, r: 6, v: 950 * s, l: -0.06, m: 0.6, w: 10 * s, c: cc },
      { x: p.x, y: p.y, r: 6, v: 600 * s, l: -0.16, m: 0.75, w: 6 * s, c: cc },
    );
  }

  /** Hạt hỗn mang: màu bẩn (đỏ máu, tím thẫm, hổ phách xỉn), bay rối loạn —
   *  đổi hướng, giật cục, nhấp nháy, một phần không hề bị hút về tâm. */
  const FIRE = ['#8a5a2b', '#6e1423', '#3b1d5a', '#5c0f16', '#a66a2e', '#7a4a72', '#c2a878'];
  function gatherChaos(): void {
    if (!target) return;
    const p = ctr(target);
    const s = S();
    for (let i = 0; i < 260; i++) {
      const a = rnd(0, Math.PI * 2);
      const d = rnd(140, 660) * s;
      const dir = Math.random() < 0.72 ? 1 : -1;
      const tang = rnd(40, 380) * s * dir;
      const stray = Math.random() < 0.22;
      parts.push({
        x: p.x + Math.cos(a) * d + rnd(-40, 40) * s,
        y: p.y + Math.sin(a) * d * rnd(0.45, 1.05) + rnd(-30, 30) * s,
        vx: -Math.sin(a) * tang + rnd(-90, 90) * s,
        vy: Math.cos(a) * tang * rnd(0.4, 1.1) + rnd(-90, 90) * s,
        to: stray ? null : { x: p.x + rnd(-46, 46) * s, y: p.y + rnd(-34, 34) * s },
        k: rnd(2.5, 12),
        ay: stray ? rnd(-160, 220) * s : 0,
        jit: rnd(120, 420) * s,
        flick: Math.random() < 0.45,
        l: -rnd(0, 0.85),
        m: rnd(0.9, 2),
        sz: rnd(1.6, 6.5) * s,
        c: FIRE[(Math.random() * FIRE.length) | 0]!,
        ph: rnd(0, 6),
      });
    }
  }
  function burstChaos(): void {
    if (!target) return;
    const p = ctr(target);
    const s = S();
    const clusters = [rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)];
    for (let i = 0; i < 360; i++) {
      const a =
        Math.random() < 0.55 ? clusters[i % 3]! + rnd(-0.55, 0.55) : rnd(0, Math.PI * 2);
      const sp = rnd(90, 1180) * s * (Math.random() < 0.18 ? 0.32 : 1);
      parts.push({
        x: p.x + rnd(-14, 14) * s,
        y: p.y + rnd(-10, 10) * s,
        vx: Math.cos(a) * sp + rnd(-70, 70) * s,
        vy: Math.sin(a) * sp * rnd(0.4, 1) - rnd(-60, 280) * s,
        ay: rnd(140, 620) * s,
        jit: rnd(80, 340) * s,
        flick: Math.random() < 0.4,
        l: -rnd(0, 0.12),
        m: rnd(0.45, 1.7),
        sz: rnd(1.6, 8) * s,
        c: Math.random() < 0.1 ? '#d8c9a3' : FIRE[(Math.random() * FIRE.length) | 0]!,
        ph: rnd(0, 6),
      });
    }
    for (let i = 0; i < 130; i++) {
      parts.push({
        x: p.x + rnd(-22, 22) * s,
        y: p.y,
        vx: rnd(-190, 190) * s,
        vy: -rnd(240, 1280) * s,
        ay: rnd(300, 760) * s,
        jit: rnd(60, 260) * s,
        flick: Math.random() < 0.35,
        l: 0,
        m: rnd(0.45, 1.35),
        sz: rnd(1.6, 5) * s,
        c: i % 4 ? '#a66a2e' : '#7a4a72',
        ph: rnd(0, 6),
      });
    }
    rings.push(
      { x: p.x, y: p.y, r: 6, v: 1850 * s, l: 0, m: 0.55, w: 22 * s, c: '#c2a878', rot: rnd(-0.3, 0.3), sq: rnd(0.5, 0.95), jx: rnd(-8, 8) * s, jy: rnd(-6, 6) * s },
      { x: p.x, y: p.y, r: 6, v: 1240 * s, l: -0.07, m: 0.78, w: 13 * s, c: '#8a2b33', rot: rnd(-0.45, 0.45), sq: rnd(0.45, 0.9), jx: rnd(-12, 12) * s, jy: rnd(-8, 8) * s },
      { x: p.x, y: p.y, r: 6, v: 860 * s, l: -0.19, m: 0.98, w: 8 * s, c: '#5a2d82', rot: rnd(-0.6, 0.6), sq: rnd(0.5, 1), jx: rnd(-14, 14) * s, jy: rnd(-9, 9) * s },
      { x: p.x, y: p.y, r: 6, v: 590 * s, l: -0.36, m: 1.18, w: 6 * s, c: '#6e1423', rot: rnd(-0.5, 0.5), sq: rnd(0.42, 0.88), jx: rnd(-10, 10) * s, jy: rnd(-7, 7) * s },
      { x: p.x, y: p.y, r: 6, v: 400 * s, l: -0.58, m: 1.4, w: 4 * s, c: '#8a5a2b', rot: rnd(-0.7, 0.7), sq: rnd(0.5, 0.95), jx: rnd(-8, 8) * s, jy: rnd(-6, 6) * s },
    );
  }
  /** Tàn khói quanh thân khi ngưng tụ: trôi loạn hướng, có hạt rơi xuống. */
  function chaosMotes(n: number): void {
    if (!target) return;
    const p = ctr(target);
    const s = S();
    for (let i = 0; i < n; i++) {
      parts.push({
        x: p.x + rnd(-150, 150) * s,
        y: p.y + rnd(-70, 60) * s,
        vx: rnd(-150, 150) * s,
        vy: rnd(-210, 90) * s,
        ay: rnd(-90, 150) * s,
        jit: rnd(90, 320) * s,
        flick: Math.random() < 0.5,
        l: 0,
        m: rnd(0.7, 2),
        sz: rnd(1.6, 5) * s,
        c: FIRE[(Math.random() * FIRE.length) | 0]!,
        ph: rnd(0, 6),
      });
    }
  }

  // ——— Kịch bản ———
  let running = false;
  let placed = false;
  let pendingPlace: (() => HTMLElement | null) | null = null;
  let resolveRun: (() => void) | null = null;

  function clearFx(): void {
    run++;
    anims.forEach((a) => a.cancel());
    anims = [];
    timers.forEach(clearTimeout);
    timers = [];
    parts = [];
    rings = [];
    vigT = 0;
    runeT = 0;
    runeWarp = 0;
    runeWarpT = 0;
    chaosCracks = [];
    document.body.classList.remove('chaos-on');
    board.style.removeProperty('--pwc');
    if (banner) {
      banner.style.opacity = '0';
      banner.classList.remove('chaos');
    }
    if (bnKicker) bnKicker.textContent = 'TRIỆU HỒI THẦN THOẠI';
    bnName?.removeAttribute('data-text');
    document
      .querySelectorAll('.chaos-veil,.chaos-mist,.chaos-noise,.chaos-glitch,.chaos-skip')
      .forEach((e) => e.remove());
    stopChaosBell();
    board.querySelectorAll('.sbeam,.srise,.scanln,.chaos-orifice').forEach((e) => e.remove());
    board.querySelectorAll('.tok.chaos-tok').forEach((e) => e.classList.remove('chaos-tok'));
    board.querySelectorAll('.pulsewave').forEach((c) => c.classList.remove('pulsewave'));
    const img = board.querySelector('.fig img') as HTMLElement | null;
    if (img) img.style.clipPath = '';
    if (flash) flash.style.opacity = '0';
  }

  function finish(): void {
    running = false;
    target = null;
    const res = resolveRun;
    resolveRun = null;
    pendingPlace = null;
    stopLoopSoon();
    res?.();
  }

  function skip(): void {
    if (!running) return;
    clearFx();
    if (!placed && pendingPlace) {
      pendingPlace();
      placed = true;
    }
    finish();
  }


  /**
   * GIÁNG LÂM HỖN MANG — màn chào sân riêng của Đế Giang, bản Nguyen duyệt
   * trên trang demo 2026-12-14 (port nguyên thông số từ demo, thích ứng
   * toạ độ toàn màn hình của game). Cùng cấu trúc chặng + thời lượng ~5,2s
   * như bản dựng lại, nhưng tâm trạng là hỗn mang đổ xuống chứ không phải lễ
   * triệu hồi: bảng màu tối/bẩn (đen khói, tím thẫm, đỏ máu trầm), glitch xé
   * hình, nhấp nháy lệch nhịp, viền sắc lệch, sương cuộn loạn hướng, hạt bay
   * rối loạn, bàn rung giật kèm nghiêng/biến dạng thoáng qua, màu bàn hồi
   * chậm. Khác demo có chủ đích: cuối cảnh dọn sạch vệt đảo sắc + tông tối
   * (demo giữ đọng trên sân khấu; trong game phải trả bàn sạch để chơi tiếp)
   * và thân lắng về đúng cỡ/màu thường. Bấm bất cứ đâu để bỏ qua;
   * reduced-motion chỉ hiện thẻ tên ngắn. Không hình ảnh đồng xu.
   * 1) 0–1,3s    Tụ lực: bàn đảo sắc sâu, sương tối ba lớp cuộn loạn hướng,
   *               ấn chú lệch trục, cột sáng nghiêng nhấp nháy, hạt rối loạn.
   * 2) 1,3–1,65s Ấn chú nứt vỡ, glitch cắt đột ngột.
   * 3) 1,65s     Giáng lâm va chạm: rung giật bất thường, bàn lún + méo,
   *               vòng xung kích lệch tâm, lưới ô nảy không đều, vài ô bị bỏ qua.
   * 4) 1,8–3,1s  Ngưng tụ từ khói tối ở cỡ lớn, thân nhấp nháy/viền sắc lệch,
   *               7 điểm sáng chớp tắt lệch nhịp. Bàn vẫn mất màu.
   * 5) 3,1s      Sóng xung kích méo + âm trầm lệch tông; màu bàn hồi chậm.
   * 6) 3,25–5,2s Thẻ tên hiện kèm glitch, giữ, rồi bị xé mất.
   */
  async function runChaosEntrance(
    side: Side,
    at: { c: number; r: number },
    place: () => HTMLElement | null,
  ): Promise<void> {
    void side;
    if (!capable) {
      place();
      placed = true;
      finish();
      return;
    }
    clearFx();
    const my = ++run;
    const alive = (): boolean => my === run;
    running = true;
    placed = false;
    pendingPlace = place;
    col = [150, 62, 52];
    const cell = cells[at.r]?.[at.c];
    if (!cell) {
      place();
      placed = true;
      finish();
      return;
    }
    target = cell;
    const reduced = prefersReduced();
    const center = ctr(cell);
    const s = S();
    const tilt = $('tilt');
    const tiltDeg =
      (tilt && getComputedStyle(tilt).getPropertyValue('--board-tilt').trim()) || '34deg';
    const skipLayer = document.createElement('div');
    skipLayer.className = 'chaos-skip';
    skipLayer.title = 'Bấm để bỏ qua';
    skipLayer.addEventListener('click', () => skip());
    document.body.appendChild(skipLayer);

    if (banner && bnName && bnInfo) {
      banner.classList.add('chaos');
      banner.style.setProperty('--bc', '150,62,72');
      if (bnKicker) bnKicker.textContent = 'GIÁNG LÂM HỖN MANG';
      bnName.textContent = 'ĐẾ GIANG (HỖN ĐỘN)';
      bnName.setAttribute('data-text', 'ĐẾ GIANG (HỖN ĐỘN)');
      bnInfo.textContent =
        'Bạn có dám triệu hồi một sinh vật mà đến bạn cũng không thể thao túng chứ?';
    }

    if (reduced) {
      place();
      placed = true;
      void playChaosSoundFile(0);
      playChaosBell(true);
      if (banner) {
        A(banner, [{ opacity: '0' }, { opacity: '1' }], {
          duration: 180,
          fill: 'forwards',
        });
      }
      await wait(1100);
      if (!alive()) return;
      if (banner) {
        A(banner, [{ opacity: '1' }, { opacity: '0' }], {
          duration: 300,
          fill: 'forwards',
        });
      }
      await wait(300);
      if (!alive()) return;
      clearFx();
      finish();
      return;
    }

    startLoop();
    document.body.classList.add('chaos-on');
    board.style.setProperty('--pwc', '140,45,60');
    // File của Nguyen là lớp chính, đỉnh căn vào mốc va chạm 1,93s.
    void playChaosSoundFile(Math.max(0, CHAOS_IMPACT_S - CHAOS_SOUND_PEAK_S));

    // Glitch xé hình: dải ngang dịch khối + đảo sắc thoáng chốc, nổ ở những
    // thời điểm lệch nhịp suốt cảnh (kèm méo bàn nhẹ).
    const glitchBurst = (strength: number): void => {
      if (!alive()) return;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const n = 3 + ((Math.random() * 5) | 0);
      for (let gi = 0; gi < n; gi++) {
        const strip = document.createElement('div');
        strip.className = 'chaos-glitch';
        // Giới hạn trong viewport để không tràn ngang trên mobile
        // (demo nằm trong sân khấu overflow:hidden, game phủ toàn màn).
        const leftPx = rnd(-0.04, 0.3) * W;
        strip.style.left = `${leftPx}px`;
        strip.style.width = `${Math.min(rnd(0.45, 1.08) * W, W - leftPx)}px`;
        strip.style.top = `${Math.random() * H}px`;
        strip.style.height = `${rnd(3, 15) * strength}px`;
        document.body.appendChild(strip);
        const dx = rnd(-46, 46) * strength;
        A(
          strip,
          [
            { opacity: '0', transform: 'translateX(0)' },
            { opacity: String(rnd(0.55, 1)), transform: `translateX(${dx}px)`, offset: 0.18 },
            { opacity: String(rnd(0.2, 0.7)), transform: `translateX(${-dx * 0.7}px)`, offset: 0.46 },
            {
              opacity: String(rnd(0.5, 0.95)),
              transform: `translateX(${dx * 0.4}px) skewX(${rnd(-9, 9)}deg)`,
              offset: 0.72,
            },
            { opacity: '0', transform: 'translateX(0)' },
          ],
          { duration: rnd(120, 300), fill: 'forwards', easing: 'steps(2)' },
        );
        later(() => strip.remove(), 420);
      }
      if (tilt) {
        A(
          tilt,
          [
            { transform: `rotateX(${tiltDeg})` },
            {
              transform: `rotateX(${tiltDeg}) skewX(${rnd(-2.4, 2.4) * strength}deg) scaleY(${rnd(0.965, 1.03)})`,
              offset: 0.35,
            },
            {
              transform: `rotateX(${tiltDeg}) skewX(${rnd(-1.4, 1.4) * strength}deg)`,
              offset: 0.68,
            },
            { transform: `rotateX(${tiltDeg})` },
          ],
          { duration: rnd(160, 320), easing: 'steps(3)' },
        );
      }
    };
    [210, 540, 880, 1240, 1490, 1960, 2380, 2790, 3260, 3710, 4280].forEach((ms) => {
      later(() => glitchBurst(ms > 3000 ? 0.8 : 1.15), ms);
    });

    // Vết nứt ấn chú: 9 tia gãy khúc sinh sẵn, chạy dài dần theo độ vỡ.
    chaosCracks = [];
    for (let ci = 0; ci < 9; ci++) {
      let ca = (ci / 9) * Math.PI * 2 + rnd(-0.35, 0.35);
      const pts: [number, number][] = [];
      let px = 0;
      let py = 0;
      for (let cj = 0; cj < 5; cj++) {
        const step = rnd(20, 52);
        ca += rnd(-0.5, 0.5);
        px += Math.cos(ca) * step;
        py += Math.sin(ca) * step;
        pts.push([px, py]);
      }
      chaosCracks.push({ pts });
    }

    // ——— Chặng 1: tụ lực hỗn mang (0–1,3s) ———
    vigT = 1;
    runeT = 1;
    runeWarpT = 0.55;
    playChaosCharge();
    gatherChaos();
    later(() => { if (alive()) gatherChaos(); }, 570);
    later(() => { if (alive()) gatherChaos(); }, 1080);

    const veil = document.createElement('div');
    veil.className = 'chaos-veil';
    veil.style.setProperty('--cx', `${center.x}px`);
    veil.style.setProperty('--cy', `${center.y}px`);
    document.body.appendChild(veil);
    // Đảo sắc sâu, nhấp nháy bất ổn; hồi màu chậm và đọng vệt bẩn quanh rìa,
    // rồi tan hẳn ở cuối cảnh để trả bàn sạch cho ván đấu.
    A(
      veil,
      [
        { opacity: '0' },
        { opacity: '0.92', offset: 0.07 },
        { opacity: '0.55', offset: 0.12 },
        { opacity: '1', offset: 0.19 },
        { opacity: '0.86', offset: 0.34 },
        { opacity: '1', offset: 0.52 },
        { opacity: '0.94', offset: 0.68 },
        { opacity: '0.78', offset: 0.8 },
        { opacity: '0.46', offset: 0.9 },
        { opacity: '0.2', offset: 0.96 },
        { opacity: '0' },
      ],
      { duration: 5400, fill: 'forwards', easing: 'ease-in-out' },
    );

    const noise = document.createElement('div');
    noise.className = 'chaos-noise';
    document.body.appendChild(noise);
    A(
      noise,
      [
        { opacity: '0' }, { opacity: '0.85', offset: 0.09 }, { opacity: '0.3', offset: 0.16 },
        { opacity: '0.95', offset: 0.27 }, { opacity: '0.45', offset: 0.41 },
        { opacity: '1', offset: 0.55 }, { opacity: '0.35', offset: 0.63 },
        { opacity: '0.8', offset: 0.76 }, { opacity: '0.25', offset: 0.88 }, { opacity: '0' },
      ],
      { duration: 4700, fill: 'forwards', easing: 'steps(3)' },
    );

    // Sương tối ba lớp cuộn loạn hướng: quay tới rồi giật ngược, phồng xẹp
    // và trôi lệch tâm không đều nhịp — không xoáy đều đẹp.
    const mistSize = Math.max(280, cell.getBoundingClientRect().width * 7);
    const mists: HTMLDivElement[] = [];
    const mistCfgs: [string, number, number][] = [
      ['', 1, 1],
      [' rev', 0.8, -1],
      [' smoke', 1.22, -1],
    ];
    mistCfgs.forEach(([suffix, scaleMul, dir], mi) => {
      const mist = document.createElement('div');
      mist.className = `chaos-mist${suffix}`;
      const ms = mistSize * scaleMul;
      mist.style.width = `${ms}px`;
      mist.style.height = `${ms}px`;
      mist.style.left = `${center.x - ms / 2}px`;
      mist.style.top = `${center.y - ms / 2}px`;
      document.body.appendChild(mist);
      mists.push(mist);
      const ph = mi * 37;
      const mf = (
        rot: number, sc: number, tx: number, ty: number, op: number, off: number,
      ): Keyframe => ({
        opacity: String(op),
        offset: off,
        transform:
          `translate(${tx}px,${ty}px) rotate(${dir * rot + ph}deg) ` +
          `scale(${sc},${(sc * rnd(0.82, 1.05)).toFixed(3)})`,
      });
      A(
        mist,
        [
          mf(0, 0.42, 0, 0, 0, 0),
          mf(96, 0.88, rnd(-26, 26), rnd(-18, 18), 0.92, 0.14),
          mf(58, 0.74, rnd(-34, 34), rnd(-22, 22), 0.6, 0.23),
          mf(215, 1.04, rnd(-20, 20), rnd(-26, 14), 1, 0.39),
          mf(168, 0.94, rnd(-38, 38), rnd(-14, 24), 0.68, 0.52),
          mf(330, 1.16, rnd(-24, 24), rnd(-20, 20), 0.95, 0.67),
          mf(286, 1.08, rnd(-30, 30), rnd(-24, 16), 0.55, 0.79),
          mf(430, 1.3, rnd(-18, 18), rnd(-16, 16), 0.34, 0.9),
          mf(478, 1.42, 0, 0, 0, 1),
        ],
        { duration: 4700, fill: 'forwards', easing: 'ease-in-out' },
      );
    });

    const beam = document.createElement('div');
    beam.className = 'sbeam chaos-beam';
    cell.appendChild(beam);
    A(
      beam,
      [
        { transform: 'translateZ(2px) rotateX(-34deg) skewX(0deg) scaleX(0)', opacity: '0' },
        { transform: 'translateZ(2px) rotateX(-34deg) skewX(-9deg) scaleX(.72)', opacity: '.85', offset: 0.3 },
        { transform: 'translateZ(2px) rotateX(-34deg) skewX(5deg) scaleX(.38)', opacity: '.35', offset: 0.44 },
        { transform: 'translateZ(2px) rotateX(-34deg) skewX(-13deg) scaleX(1.08)', opacity: '.95', offset: 0.62 },
        { transform: 'translateZ(2px) rotateX(-34deg) skewX(8deg) scaleX(.66)', opacity: '.5', offset: 0.78 },
        { transform: 'translateZ(2px) rotateX(-34deg) skewX(-16deg) scaleX(1.45)', opacity: '1' },
      ],
      { duration: 1600, fill: 'forwards', easing: 'ease-in' },
    );
    const riseDur = [0.7, 0.43, 0.95, 0.58, 0.8];
    for (let i = 0; i < 5; i++) {
      const ri = document.createElement('div');
      ri.className = 'srise chaos-rise';
      ri.style.animationDelay = `${-i * 0.19 - (i % 2) * 0.11}s`;
      ri.style.animationDuration = `${riseDur[i]}s`;
      if (i % 2) ri.style.animationDirection = 'reverse';
      cell.appendChild(ri);
    }
    if (persp) {
      const jitter: Keyframe[] = [];
      for (let jk = 0; jk < 18; jk++) {
        jitter.push({
          transform:
            `translate(${rnd(-2.6, 2.6)}px,${rnd(-2.2, 2.2)}px) skewX(${rnd(-0.7, 0.7)}deg)`,
        });
      }
      jitter.push({ transform: 'translate(0,0)' });
      A(persp, jitter, { duration: 1300, easing: 'steps(2)' });
    }

    await wait(1300);
    if (!alive()) return;

    // ——— Chặng 2: ấn chú nứt vỡ (1,3–1,65s) ———
    runeWarpT = 1;
    glitchBurst(1.3);
    if (persp) {
      A(
        persp,
        [
          { transform: 'translate(0,0)' },
          { transform: 'translate(5px,-4px) rotate(.6deg) skewX(-1.6deg)' },
          { transform: 'translate(-6px,4px) rotate(-.5deg) skewX(1.2deg)' },
          { transform: 'translate(2px,5px) skewX(-.8deg)' },
          { transform: 'translate(-3px,-2px)' },
          { transform: 'translate(0,0)' },
        ],
        { duration: 350, easing: 'steps(2)' },
      );
    }
    if (flash) {
      flash.style.setProperty('--fl', '110,20,35');
      A(
        flash,
        [
          { opacity: '0' }, { opacity: '.5', offset: 0.2 }, { opacity: '.08', offset: 0.42 },
          { opacity: '.38', offset: 0.6 }, { opacity: '0' },
        ],
        { duration: 340 },
      );
    }
    chaosMotes(60);
    await wait(350);
    if (!alive()) return;

    // ——— Chặng 3: giáng lâm va chạm (1,65s) ———
    const tok = place();
    placed = true;
    if (!tok) {
      clearFx();
      finish();
      return;
    }
    tok.classList.add('chaos-tok');
    const fig = tok.querySelector('.fig') as HTMLElement | null;
    const bob = fig?.querySelector('.bob') as HTMLElement | null;
    if (bob) bob.style.opacity = '0';
    const th = s * 64 * 0.26;
    A(
      tok,
      [
        { transform: `translateZ(${1050 * s}px) scale(1.35)`, opacity: '0.15' },
        { transform: `translateZ(${420 * s}px) scale(1.35)`, opacity: '0.55', offset: 0.55 },
        { transform: `translateZ(${th}px) scale(1.35)`, opacity: '1' },
      ],
      { duration: 280, easing: 'cubic-bezier(.6,0,1,.6)' },
    );
    await wait(280);
    if (!alive()) return;

    playChaosImpact();
    glitchBurst(1.6);
    cell.querySelectorAll('.sbeam,.srise').forEach((e) => e.remove());
    runeT = 0;
    runeWarpT = 0;
    if (flash) {
      flash.style.setProperty('--fl', '110,20,35');
      A(
        flash,
        [
          { opacity: '0' }, { opacity: '.78', offset: 0.12 }, { opacity: '.18', offset: 0.3 },
          { opacity: '.52', offset: 0.48 }, { opacity: '.1', offset: 0.66 }, { opacity: '0' },
        ],
        { duration: 420 },
      );
    }
    if (persp) {
      const shake: Keyframe[] = [];
      for (let j = 0; j <= 16; j++) {
        const amp = Math.pow(1 - j / 16, 1.2) * 48 * s * rnd(0.4, 1.3);
        const sc2 = 1 + (j < 3 ? 0.1 * (1 - j / 3) : rnd(-0.012, 0.012));
        shake.push({
          transform:
            `translate(${rnd(-amp, amp)}px,${rnd(-amp, amp)}px) scale(${sc2}) ` +
            `rotate(${rnd(-1, 1) * amp * 0.06}deg) skewX(${rnd(-1, 1) * amp * 0.045}deg)`,
        });
      }
      shake[16] = { transform: 'translate(0,0) scale(1)' };
      A(persp, shake, { duration: 980, easing: 'ease-out' });
      A(
        persp,
        [
          { transform: 'translate(0,0)' },
          { transform: `translate(${12 * s}px,${-9 * s}px) skewX(-1.4deg)` },
          { transform: `translate(${-9 * s}px,${8 * s}px) skewX(1deg)` },
          { transform: 'translate(0,0)' },
        ],
        { duration: 300, delay: 800 },
      );
    }
    A(
      board,
      [
        { transform: 'translateZ(0)' },
        { transform: `translateZ(${-40 * s}px)`, offset: 0.16 },
        { transform: `translateZ(${15 * s}px)`, offset: 0.44 },
        { transform: `translateZ(${-11 * s}px)`, offset: 0.62 },
        { transform: `translateZ(${5 * s}px)`, offset: 0.82 },
        { transform: 'translateZ(0)' },
      ],
      { duration: 720, easing: 'ease-out' },
    );
    burstChaos();
    for (let rr = 0; rr < cells.length; rr++) {
      for (let cc = 0; cc < cells[rr]!.length; cc++) {
        const el = cells[rr]![cc]!;
        const d = Math.hypot(cc - at.c, rr - at.r);
        if (el !== cell && Math.random() < 0.18) continue;
        const delay = Math.max(0, 20 + d * 55 + rnd(-28, 85));
        el.style.setProperty('--pd', `${delay / TS}ms`);
        el.classList.remove('pulsewave');
        void el.offsetWidth;
        el.classList.add('pulsewave');
        if (el !== cell) {
          const h =
            Math.max(4, 58 - d * 4.5) * s * rnd(0.45, 1.35) *
            (el.querySelector('.tok') ? 1.6 : 1);
          A(
            el,
            [
              { transform: 'translateZ(0)' },
              { transform: `translateZ(${h}px)`, offset: 0.32 },
              { transform: `translateZ(${-h * 0.22}px)`, offset: 0.58 },
              { transform: `translateZ(${h * rnd(0.15, 0.5)}px)`, offset: 0.8 },
              { transform: 'translateZ(0)' },
            ],
            { duration: rnd(640, 980), delay, easing: 'ease-out' },
          );
        }
      }
    }
    later(() => {
      cells.flat().forEach((e) => e.classList.remove('pulsewave'));
    }, 2000);
    A(
      tok,
      [
        { transform: `translateZ(${th}px) scale(1.58,.58) skewX(-4deg)` },
        { transform: `translateZ(${th}px) scale(1.14,1.34) skewX(3deg)`, offset: 0.4 },
        { transform: `translateZ(${th}px) scale(1.4,.88) skewX(-2deg)`, offset: 0.68 },
        { transform: `translateZ(${th}px) scale(1.3)`, offset: 0.86 },
        { transform: `translateZ(${th}px) scale(1)` },
      ],
      { duration: 640, easing: 'ease-out' },
    );

    // ——— Chặng 4: ngưng tụ từ khói tối + bảy khiếu lệch nhịp (1,8–3,1s) ———
    if (bob) {
      A(
        bob,
        [
          { opacity: '0', filter: 'blur(26px) brightness(.4) contrast(1.35) saturate(.4) hue-rotate(-22deg)', transform: 'translate(4%,10%) scale(.4) skewX(-5deg)' },
          { opacity: '.9', filter: 'blur(10px) brightness(.55) contrast(1.3) saturate(.5) hue-rotate(-16deg)', transform: 'translate(-3%,-4%) scale(1.56) skewX(3deg)', offset: 0.3 },
          { opacity: '.38', filter: 'blur(5px) brightness(.48) contrast(1.4) saturate(.45)', transform: 'translate(2%,1%) scale(1.34) skewX(-4deg)', offset: 0.44 },
          { opacity: '1', filter: 'blur(3px) brightness(.68) contrast(1.25) saturate(.62) hue-rotate(-10deg)', transform: 'translate(-1%,0) scale(1.22)', offset: 0.6 },
          { opacity: '.62', filter: 'blur(1px) brightness(.6) contrast(1.32) saturate(.55)', transform: 'translate(1.5%,0) scale(1.13) skewX(2deg)', offset: 0.76 },
          { opacity: '1', filter: 'blur(0) brightness(.8) contrast(1.18) saturate(.74)', transform: 'translate(0,0) scale(1.08)', offset: 0.9 },
          { opacity: '1', filter: 'blur(0) brightness(1) contrast(1) saturate(1)', transform: 'translate(0,0) scale(1)' },
        ],
        { duration: 1750, delay: 120, fill: 'both', easing: 'cubic-bezier(.2,.8,.25,1)' },
      );
      bob.style.opacity = '';
    }

    const motesUntil = performance.now() + 2400 / TS;
    const moteLoop = (): void => {
      if (!alive() || performance.now() > motesUntil) return;
      chaosMotes(14 + ((Math.random() * 14) | 0));
      later(moteLoop, rnd(70, 230));
    };
    moteLoop();

    if (fig) {
      const spots: [number, number][] = [
        [50, 22], [37, 35], [63, 35], [50, 47], [33, 58], [67, 58], [50, 69],
      ];
      const spotDelay = [360, 780, 590, 1210, 940, 1530, 1330];
      const spotDur = [880, 1240, 760, 1080, 1420, 820, 1160];
      spots.forEach(([x, y], i) => {
        const dot = document.createElement('span');
        dot.className = 'chaos-orifice';
        dot.style.left = `${x}%`;
        dot.style.top = `${y}%`;
        fig.appendChild(dot);
        A(
          dot,
          [
            { opacity: '0', transform: 'translate(-50%,-50%) scale(.3)' },
            { opacity: '1', transform: 'translate(-58%,-44%) scale(1.25)', offset: 0.16 },
            { opacity: '.15', transform: 'translate(-44%,-56%) scale(.7)', offset: 0.3 },
            { opacity: '.95', transform: 'translate(-52%,-48%) scale(1.05)', offset: 0.47 },
            { opacity: '.3', transform: 'translate(-47%,-53%) scale(1.4)', offset: 0.63 },
            { opacity: '.85', transform: 'translate(-50%,-50%) scale(.95)', offset: 0.8 },
            { opacity: '0', transform: 'translate(-50%,-50%) scale(1.9)' },
          ],
          { duration: spotDur[i]!, delay: spotDelay[i]!, fill: 'forwards', easing: 'steps(2)' },
        );
        later(() => { if (alive()) playOrificePing(i); }, spotDelay[i]! + 160);
      });
    }

    await wait(1180);
    if (!alive()) return;

    // ——— Chặng 5: sóng xung kích méo + âm trầm lệch tông (3,1s);
    // màu bàn hồi chậm, không sạch hẳn ngay ———
    playChaosBell(false);
    glitchBurst(1.05);
    const p2 = ctr(cell);
    rings.push(
      { x: p2.x, y: p2.y, r: 10, v: 1700 * s, l: 0, m: 0.85, w: 19 * s, c: '#c2a878', rot: rnd(-0.35, 0.35), sq: rnd(0.5, 0.92), jx: rnd(-10, 10) * s, jy: rnd(-7, 7) * s },
      { x: p2.x, y: p2.y, r: 10, v: 1180 * s, l: -0.13, m: 1.05, w: 11 * s, c: '#8a2b33', rot: rnd(-0.5, 0.5), sq: rnd(0.45, 0.9), jx: rnd(-13, 13) * s, jy: rnd(-8, 8) * s },
      { x: p2.x, y: p2.y, r: 10, v: 800 * s, l: -0.3, m: 1.25, w: 7 * s, c: '#5a2d82', rot: rnd(-0.65, 0.65), sq: rnd(0.5, 1), jx: rnd(-11, 11) * s, jy: rnd(-8, 8) * s },
    );
    chaosMotes(80);
    if (persp) {
      A(
        persp,
        [
          { transform: 'translate(0,0) scale(1)' },
          { transform: `translate(${rnd(-6, 6)}px,${6 * s}px) scale(1.02) skewX(-1.2deg)`, offset: 0.32 },
          { transform: `translate(${rnd(-4, 4)}px,${-3 * s}px) scale(.995) skewX(.7deg)`, offset: 0.62 },
          { transform: 'translate(0,0) scale(1)' },
        ],
        { duration: 560, easing: 'ease-out' },
      );
    }
    vigT = 0.38;

    await wait(150);
    if (!alive()) return;

    // ——— Chặng 6: thẻ tên hiện kèm glitch (3,25–5,2s) ———
    if (banner) {
      A(
        banner,
        [
          { opacity: '0', transform: 'translate(-56%,-50%) scale(1.8) skewX(-9deg)', filter: 'blur(12px) contrast(1.5)', clipPath: 'inset(38% 0 34% 0)' },
          { opacity: '1', transform: 'translate(-47%,-51%) scale(1.06) skewX(4deg)', filter: 'blur(2px)', clipPath: 'inset(6% 0 58% 0)', offset: 0.34 },
          { opacity: '.35', transform: 'translate(-52%,-49%) scale(.98) skewX(-3deg)', filter: 'blur(4px)', clipPath: 'inset(52% 0 8% 0)', offset: 0.52 },
          { opacity: '1', transform: 'translate(-50%,-50%) scale(1.01)', filter: 'blur(0)', clipPath: 'inset(0 0 0 0)', offset: 0.74 },
          { opacity: '1', transform: 'translate(-50%,-50%) scale(1)', filter: 'blur(0)', clipPath: 'inset(0 0 0 0)' },
        ],
        { duration: 520, easing: 'steps(3)', fill: 'forwards' },
      );
    }
    if (persp) {
      A(
        persp,
        [
          { transform: 'translate(0,0)' },
          { transform: 'translate(3.5px,-2.5px) skewX(-1deg)' },
          { transform: 'translate(-3px,2.5px) skewX(.8deg)' },
          { transform: 'translate(1.5px,-1px)' },
          { transform: 'translate(0,0)' },
        ],
        { duration: 260, delay: 330, easing: 'steps(2)' },
      );
    }

    await wait(1500);
    if (!alive()) return;
    if (banner) {
      A(
        banner,
        [
          { opacity: '1', transform: 'translate(-50%,-50%) scale(1)', filter: 'blur(0)', clipPath: 'inset(0 0 0 0)' },
          { opacity: '.7', transform: 'translate(-54%,-51%) scale(1.02) skewX(-6deg)', filter: 'blur(3px)', clipPath: 'inset(24% 0 42% 0)', offset: 0.45 },
          { opacity: '0', transform: 'translate(-58%,-54%) scale(.97) skewX(5deg)', filter: 'blur(7px)', clipPath: 'inset(58% 0 6% 0)' },
        ],
        { duration: 450, fill: 'forwards', easing: 'steps(3)' },
      );
    }
    await wait(450);
    if (!alive()) return;
    // Dọn sạch toàn bộ lớp hỗn mang, trả bàn sạch cho ván đấu.
    noise.remove();
    mists.forEach((m) => m.remove());
    fig?.querySelectorAll('.chaos-orifice').forEach((e) => e.remove());
    clearFx();
    finish();
  }

  async function runSummon(
    slug: string,
    side: Side,
    at: { c: number; r: number },
    place: () => HTMLElement | null,
  ): Promise<void> {
    if (!capable || prefersReduced()) {
      place();
      placed = true;
      finish();
      return;
    }
    clearFx();
    const my = ++run;
    const alive = (): boolean => my === run;
    running = true;
    placed = false;
    pendingPlace = place;
    col = COLS[side];
    const cell = cells[at.r]?.[at.c];
    if (!cell) {
      place();
      placed = true;
      finish();
      return;
    }
    target = cell;
    const s = S();
    startLoop();
    await Promise.race([loadSounds(), new Promise((r) => setTimeout(r, 400))]);
    if (!alive()) return;
    // 1) Nạp năng lượng: tối bàn, ấn chú, vòng sáng bốc lên, hạt dữ liệu hút về tế đàn
    vigT = 1;
    runeT = 1;
    play('charge');
    gather();
    const roarDelay = Math.max(0, IMPACT_MS - (ROAR[slug]?.pk ?? 0) * 1000) / TS;
    setTimeout(() => {
      if (alive()) roar(slug);
    }, roarDelay);
    const beam = document.createElement('div');
    beam.className = 'sbeam';
    target.appendChild(beam);
    A(
      beam,
      [
        { transform: 'translateZ(2px) rotateX(-34deg) scaleX(0)', opacity: '0' },
        { transform: 'translateZ(2px) rotateX(-34deg) scaleX(1)', opacity: '1' },
      ],
      { duration: 900, fill: 'forwards', easing: 'ease-in' },
    );
    for (let i = 0; i < 4; i++) {
      const ri = document.createElement('div');
      ri.className = 'srise';
      ri.style.animationDelay = `${-i * 0.17}s`;
      target.appendChild(ri);
    }
    if (persp) {
      A(
        persp,
        [
          { transform: 'translate(0,0)' },
          { transform: 'translate(1px,-1px)' },
          { transform: 'translate(-1px,1px)' },
          { transform: 'translate(0,0)' },
        ],
        { duration: 110, iterations: 9 },
      );
    }
    await wait(1100);
    if (!alive()) return;
    // 2) Bá chủ giáng xuống từ trên cao (game.ts đồng bộ quân từ engine qua place())
    const tok = place();
    placed = true;
    if (!tok) {
      finish();
      return;
    }
    const fig = tok.querySelector('.fig');
    const img = fig?.querySelector('img') as HTMLElement | null;
    if (img) img.style.clipPath = 'inset(100% 0 0 0)';
    const th = s * 64 * 0.26;
    A(
      tok,
      [
        { transform: `translateZ(${900 * s}px)`, opacity: '0.25' },
        { transform: `translateZ(${th}px)`, opacity: '1' },
      ],
      { duration: 260, easing: 'cubic-bezier(.6,0,1,.6)' },
    );
    await wait(260);
    if (!alive()) return;
    // 3) Va chạm: chớp sáng, rung mạnh, bàn lún, sóng xung kích, ô nảy, lưới sáng lan
    play('impact');
    play('glitch');
    target.querySelectorAll('.sbeam,.srise').forEach((e) => e.remove());
    if (flash) {
      flash.style.setProperty('--fl', col.join(','));
      A(flash, [{ opacity: '0' }, { opacity: '1' }, { opacity: '0.25' }, { opacity: '0' }], {
        duration: 280,
      });
    }
    if (persp) {
      const k: Keyframe[] = [];
      for (let i = 0; i <= 14; i++) {
        const amp = Math.pow(1 - i / 14, 1.4) * 30 * s;
        const sc = 1 + (i < 3 ? 0.07 * (1 - i / 3) : 0);
        k.push({
          transform: `translate(${rnd(-amp, amp)}px,${rnd(-amp, amp)}px) scale(${sc}) rotate(${rnd(-1, 1) * amp * 0.04}deg)`,
        });
      }
      k[14] = { transform: 'translate(0,0) scale(1)' };
      A(persp, k, { duration: 780, easing: 'ease-out' });
      A(
        persp,
        [
          { transform: 'translate(0,0)' },
          { transform: `translate(${8 * s}px,${-6 * s}px)` },
          { transform: `translate(${-6 * s}px,${5 * s}px)` },
          { transform: 'translate(0,0)' },
        ],
        { duration: 240, delay: 640 },
      );
    }
    A(
      board,
      [
        { transform: 'translateZ(0)' },
        { transform: `translateZ(${-24 * s}px)`, offset: 0.2 },
        { transform: `translateZ(${9 * s}px)`, offset: 0.55 },
        { transform: 'translateZ(0)' },
      ],
      { duration: 540, easing: 'ease-out' },
    );
    burst();
    runeT = 0;
    for (let rr = 0; rr < cells.length; rr++) {
      for (let cc = 0; cc < cells[rr]!.length; cc++) {
        const el = cells[rr]![cc]!;
        const d = Math.hypot(cc - at.c, rr - at.r);
        const delay = 20 + d * 42;
        el.style.setProperty('--pd', `${delay / TS}ms`);
        el.classList.remove('pulsewave');
        void el.offsetWidth;
        el.classList.add('pulsewave');
        if (el !== cell) {
          const h = Math.max(4, 40 - d * 3) * s * (el.querySelector('.tok') ? 1.6 : 1);
          A(
            el,
            [
              { transform: 'translateZ(0)' },
              { transform: `translateZ(${h}px)`, offset: 0.35 },
              { transform: 'translateZ(0)', offset: 0.66 },
              { transform: `translateZ(${h * 0.3}px)`, offset: 0.82 },
              { transform: 'translateZ(0)' },
            ],
            { duration: 700, delay, easing: 'ease-out' },
          );
        }
      }
    }
    setTimeout(() => {
      cells.flat().forEach((e) => e.classList.remove('pulsewave'));
    }, 1600 / TS);
    A(
      tok,
      [
        { transform: `translateZ(${th}px) scale(1.3,.7)` },
        { transform: `translateZ(${th}px) scale(.92,1.1)` },
        { transform: `translateZ(${th}px) scale(1)` },
      ],
      { duration: 320, easing: 'ease-out' },
    );
    // 4) Linh thú hiện dần từ chân lên kiểu máy quét hologram + băng rôn glitch
    await wait(160);
    if (!alive()) return;
    const bob = fig?.querySelector('.bob');
    let ln: HTMLDivElement | null = null;
    if (fig && img && bob) {
      ln = document.createElement('div');
      ln.className = 'scanln';
      bob.appendChild(ln);
      A(img, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
        duration: 650,
        easing: 'ease-out',
        fill: 'forwards',
      });
      A(ln, [{ bottom: '0%', opacity: '1' }, { bottom: '100%', opacity: '1' }, { bottom: '100%', opacity: '0' }], {
        duration: 760,
        easing: 'ease-out',
      });
      A(
        fig,
        [
          { opacity: '0' },
          { opacity: '1', offset: 0.15 },
          { opacity: '0.3', offset: 0.25 },
          { opacity: '1', offset: 0.35 },
          { opacity: '0.55', offset: 0.5 },
          { opacity: '1' },
        ],
        { duration: 900 },
      );
    }
    const def = rules.legends[slug];
    if (banner && bnName && bnInfo && def) {
      banner.style.setProperty('--bc', col.join(','));
      bnName.textContent = def.name.toUpperCase();
      bnInfo.textContent = `Hệ ${elementName(def.element)} · Tồn tại ${def.lifetime} lượt`;
      A(
        banner,
        [
          { opacity: '0', transform: 'translate(-50%,-50%) scale(1.4)', filter: 'blur(6px)' },
          { opacity: '1', transform: 'translate(-50%,-50%) scale(1)', filter: 'blur(0)' },
        ],
        { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'forwards' },
      );
    }
    await wait(900);
    if (!alive()) return;
    vigT = 0;
    if (img) img.style.clipPath = '';
    ln?.remove();
    await wait(1500);
    if (!alive()) return;
    if (banner) {
      A(banner, [{ opacity: '1' }, { opacity: '0' }], { duration: 400, fill: 'forwards' });
    }
    finish();
  }

  return {
    summon: (slug, side, at, place) =>
      new Promise<void>((resolve) => {
        resolveRun = resolve;
        if (slug === 'de-giang') void runChaosEntrance(side, at, place);
        else void runSummon(slug, side, at, place);
      }),
    skip,
    setSlowMo: (on) => {
      TS = on ? 0.35 : 1;
    },
    preload: loadSounds,
    isRunning: () => running,
  };
}
