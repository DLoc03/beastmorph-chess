// Kiểm chứng trình duyệt thật v0.10.2 — thẻ hậu quả Đế Giang:
// mặt/hiệu ứng + dòng hậu quả cụ thể + highlight ô bị ảnh hưởng,
// desktop 1366×600 và mobile 390×844.
// Chạy: npx vite-node scripts/shot-v102.ts (cần `npm run build` trước).
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import {
  chaosRandomStep,
  createInitialState,
  type ChaosEffect,
  type ChaosFace,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

const OUT = `${process.env.HOME}/workspace/beastmorph-screenshots`;
mkdirSync(OUT, { recursive: true });
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function waitServer(url: string, tries = 60): Promise<void> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* chưa lên */
    }
    await sleep(500);
  }
  throw new Error('vite preview không lên được');
}

const EFFECTS: ChaosEffect[] = [
  'kho-troi',
  'nang-luong-dai-loan',
  'nuot-ke-manh',
  'sinh-tu',
  'nem-ke-manh-nhat',
  'hoi-sinh-dai-loan',
];
function seedFor(face: ChaosFace, effect: ChaosEffect): number {
  const idx = EFFECTS.indexOf(effect);
  for (let seed = 1; seed < 200000; seed++) {
    const a = chaosRandomStep(seed);
    if ((a.value < 0.5 ? 'heads' : 'tails') !== face) continue;
    const b = chaosRandomStep(a.state);
    if (Math.floor(b.value * EFFECTS.length) === idx) return seed;
  }
  throw new Error(`Không tìm thấy hạt giống ${face}/${effect}`);
}

const N = (id: string, slug: string, side: Side, c: number, r: number): PieceState => ({
  id, slug, side, kind: 'normal', c, r,
});
const L = (id: string, slug: string, side: Side, c: number, r: number, lifetimeLeft = 7): PieceState => ({
  id, slug, side, kind: 'legend', c, r, lifetimeLeft, summonedPly: -99, skillsUsed: {},
});

function stateFor(face: ChaosFace, effect: ChaosEffect, extra: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState('beastmorph'),
    pieces: [
      L('m:de-giang', 'de-giang', 'm', 4, 7),
      N('m:meo', 'meo', 'm', 0, 10),
      N('o:meo', 'meo', 'o', 0, 0),
      N('o:bao', 'bao', 'o', 8, 2),
      N('o:ho', 'ho', 'o', 8, 3),
      N('o:voi', 'voi', 'o', 2, 1),
      L('o:rua', 'rua-co-dai', 'o', 2, 2, 8),
    ],
    rngState: seedFor(face, effect),
    ...extra,
  };
}

async function openState(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  state: GameState,
  viewport: { width: number; height: number },
): Promise<Page> {
  const b64 = Buffer.from(JSON.stringify(state), 'utf8').toString('base64');
  const page = await browser.newPage({ viewport });
  await page.goto(`http://localhost:4173/?bmstate=${encodeURIComponent(b64)}`, {
    waitUntil: 'networkidle',
  });
  await sleep(900);
  await page.click('#ngCancel');
  await sleep(400);
  return page;
}

async function resolveAndReport(page: Page, label: string, shot: string): Promise<void> {
  await page.getByRole('button', { name: /Hỗn Mang tự phân giải/ }).click();
  await sleep(700);
  const info = await page.evaluate(() => {
    const notice = document.querySelector('#chaosNotice') as HTMLElement;
    const rect = notice.getBoundingClientRect();
    return {
      hidden: notice.hidden,
      title: document.querySelector('#chaosTitle')?.textContent,
      body: document.querySelector('#chaosBody')?.textContent?.replace(/\s+/g, ' ').trim(),
      top: Math.round(rect.top),
      bottom: Math.round(rect.bottom),
      height: Math.round(rect.height),
      highlights: [...document.querySelectorAll('.cell.chaos-hit')].map((el) => ({
        at: `${(el as HTMLElement).dataset.c},${(el as HTMLElement).dataset.r}`,
        cls: el.className,
        label: el.getAttribute('data-chaos-label'),
      })),
      log: document.querySelector('#movelog')?.textContent?.replace(/\s+/g, ' ').trim(),
    };
  });
  console.log(label, JSON.stringify(info, null, 2));
  await page.screenshot({ path: `${OUT}/${shot}` });
}

async function main(): Promise<void> {
  const server: ChildProcess = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], {
    cwd: process.cwd(),
    stdio: 'ignore',
  });
  try {
    await waitServer('http://localhost:4173/');
    const browser = await chromium.launch();

    const desktop = await openState(
      browser,
      stateFor('heads', 'nuot-ke-manh'),
      { width: 1366, height: 600 },
    );
    await resolveAndReport(desktop, 'DESKTOP 1366×600 Nuốt kẻ mạnh:', 'v102-chaos-notice-desktop-1366x600.png');
    await desktop.click('#chaosClose');
    await sleep(300);
    console.log(
      'DESKTOP đóng thẻ:',
      await desktop.evaluate(() => ({
        hidden: (document.querySelector('#chaosNotice') as HTMLElement).hidden,
        highlights: document.querySelectorAll('.cell.chaos-hit').length,
      })),
    );
    await desktop.close();

    const mobile = await openState(
      browser,
      stateFor('tails', 'kho-troi', { spirit: { m: 8, o: 25 } }),
      { width: 390, height: 844 },
    );
    await resolveAndReport(mobile, 'MOBILE 390×844 Kho trời mặt úp:', 'v102-chaos-notice-mobile.png');
    await mobile.close();

    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill();
  }
}

void main();
