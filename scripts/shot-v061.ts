// Chụp ảnh kiểm chứng v0.6.1: thanh chọn kỹ năng lửa của Rồng có đủ 3 lựa
// chọn (Đốt xung quanh / Đường thẳng DỌC / Đường thẳng NGANG) trên bản build
// thật bằng Playwright. Chạy: npx vite-node scripts/shot-v061.ts
// (cần `npm run build` trước; script tự bật `vite preview` ở cổng 4173).
import { spawn, type ChildProcess } from 'node:child_process';
import { chromium } from 'playwright';
import {
  createInitialState,
  legendDef,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

type P = [slug: string, side: Side, c: number, r: number];

function buildState(): GameState {
  const base = createInitialState('beastmorph');
  const normals: P[] = [
    ['voi', 'm', 0, 10],
    ['voi', 'o', 8, 0],
    ['ho', 'o', 4, 2], // trong dải dọc của Rồng (4,5)
    ['bao', 'o', 0, 5], // chỉ thuộc dải ngang
    ['cho', 'm', 4, 8], // quân mình trong dải dọc
  ];
  const pieces: PieceState[] = [
    ...normals.map(([slug, side, c, r], i) => ({
      id: `${side}:${slug}:${i}`,
      slug,
      side,
      kind: 'normal' as const,
      c,
      r,
    })),
    {
      id: 'm:legend:rong',
      slug: 'rong',
      side: 'm' as Side,
      kind: 'legend' as const,
      c: 4,
      r: 5,
      lifetimeLeft: legendDef('rong')!.lifetime,
      capturesUsed: 0,
      skillsUsed: {},
      summonedPly: -1,
    },
  ];
  return { ...base, pieces, spirit: { m: 0, o: 0 }, turn: 'm' };
}

const sleep = (ms: number): Promise<void> =>
  new Promise((r) => setTimeout(r, ms));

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

async function main(): Promise<void> {
  const state = buildState();
  const b64 = Buffer.from(JSON.stringify(state), 'utf8').toString('base64');
  const url = `http://localhost:4173/?bmstate=${encodeURIComponent(b64)}`;

  const server: ChildProcess = spawn(
    'npx',
    ['vite', 'preview', '--port', '4173', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  );
  try {
    await waitServer('http://localhost:4173/');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    await page.goto(url, { waitUntil: 'networkidle' });
    await sleep(800);
    // Đóng màn hình mở đầu (state đã nạp qua ?bmstate — chỉ đóng lớp phủ)
    await page.click('#ngCancel');
    await sleep(400);
    // Bấm token Rồng ở ô thật (c=4, r=5)
    await page.click('.cell[data-c="4"][data-r="5"] .tok');
    await sleep(500);
    // Mở lựa chọn chế độ phun lửa
    await page.click('#skillbar button[data-skill="phun-lua"]');
    await sleep(500);
    const barText = await page.textContent('#skillbar');
    console.log('SKILLBAR:', barText?.replace(/\s+/g, ' ').trim());
    const modes = await page.$$eval('#skillbar button[data-fire-mode]', (els) =>
      els.map((e) => `${e.getAttribute('data-fire-mode')}/${e.getAttribute('data-fire-dir') ?? ''}`),
    );
    console.log('FIRE BUTTONS:', JSON.stringify(modes));
    const out = `${process.env.HOME}/workspace/beastmorph-screenshots/v061-fire-choice-1366x768.png`;
    await page.screenshot({ path: out });
    console.log('SCREENSHOT:', out);
    await browser.close();
  } finally {
    server.kill('SIGTERM');
  }
}

await main();
