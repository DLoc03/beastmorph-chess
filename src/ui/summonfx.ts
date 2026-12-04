// ============================================================
// Hiệu ứng TRIỆU HỒI BÁ CHỦ — port nguyên module summon() từ reference/index.html
// (UI_SPEC §4): tụ lực ~1100ms (vignette, ấn chú, cột sáng, vòng bốc lên, hạt dữ liệu),
// rơi từ trên cao, VA CHẠM ở 1360ms (chớp sáng, rung, bàn lún, sóng lưới pulsewave),
// quét hiện hình scan-in, băng rôn glitch. Âm thanh: tiếng gầm thật trong
// assets/sounds/<slug>.mp3 căn đỉnh theo bảng ROAR + tiếng charge/impact/glitch
// tổng hợp của reference (giữ nguyên vì hợp với mốc tụ lực/va chạm).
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

/** Bảng căn tiếng gầm (port nguyên từ reference): pk = giây đỉnh tiếng, g = hệ số âm lượng. */
const ROAR: Record<string, { pk: number; g: number }> = {
  rong: { pk: 1.71, g: 1.3 },
  'phuong-hoang': { pk: 0.07, g: 1.0 },
  't-rex': { pk: 2.56, g: 0.85 },
  'rua-co-dai': { pk: 1.65, g: 0.9 },
  'thuong-long': { pk: 1.49, g: 3.0 },
  'ma-mut-bang': { pk: 1.24, g: 0.7 },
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
  /** Tải trước 6 file tiếng gầm bằng Web Audio. */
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
    await Promise.all(
      Object.keys(ROAR).map(async (k) => {
        if (BUF[k]) return;
        try {
          const r = await fetch(`assets/sounds/${k}.mp3`);
          BUF[k] = await a.decodeAudioData(await r.arrayBuffer());
        } catch {
          /* thiếu file — bỏ qua loài đó */
        }
      }),
    );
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

  // ——— Hạt dữ liệu / vòng xung kích / ấn chú (canvas, port từ reference) ———
  interface Part {
    x: number; y: number; vx: number; vy: number; ay?: number;
    to?: { x: number; y: number }; k?: number;
    l: number; m: number; sz: number; c: string; ph: number;
  }
  interface Ring { x: number; y: number; r: number; v: number; l: number; m: number; w: number; c: string }
  let parts: Part[] = [];
  let rings: Ring[] = [];
  let vig = 0;
  let vigT = 0;
  let rune = 0;
  let runeT = 0;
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
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(1, 0.78);
        ctx.globalAlpha = rune;
        ctx.lineWidth = 2 * s;
        ctx.strokeStyle = `rgb(${R},${G},${B})`;
        for (const [r, d, sp] of [
          [86, [14, 8], -90],
          [62, [4, 10], 140],
          [110, [2, 14], 60],
        ] as const) {
          ctx.setLineDash(d.map((x) => x * s));
          ctx.lineDashOffset = t * sp;
          ctx.beginPath();
          ctx.arc(0, 0, r * s, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 8; i++) {
          const a = t * 1.8 + (i * Math.PI) / 4;
          ctx.fillRect(Math.cos(a) * 86 * s - 3, Math.sin(a) * 86 * s - 3, 6, 6);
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
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    rings = rings.filter((r) => r.l < r.m);
    for (const q of parts) {
      const k = q.l / q.m;
      ctx.globalAlpha = Math.max(0, 1 - k) * (0.6 + 0.4 * Math.sin(q.l * 30 + q.ph));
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

  // ——— Kịch bản ———
  let running = false;
  let placed = false;
  let pendingPlace: (() => HTMLElement | null) | null = null;
  let resolveRun: (() => void) | null = null;

  function clearFx(): void {
    run++;
    anims.forEach((a) => a.cancel());
    anims = [];
    parts = [];
    rings = [];
    vigT = 0;
    runeT = 0;
    if (banner) banner.style.opacity = '0';
    board.querySelectorAll('.sbeam,.srise').forEach((e) => e.remove());
    board.querySelectorAll('.pulsewave').forEach((c) => c.classList.remove('pulsewave'));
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
        void runSummon(slug, side, at, place);
      }),
    skip,
    setSlowMo: (on) => {
      TS = on ? 0.35 : 1;
    },
    preload: loadSounds,
    isRunning: () => running,
  };
}
