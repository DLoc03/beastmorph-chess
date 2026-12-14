// Kiểm chứng trình duyệt thật v0.10.4 — tiếng gầm 5 thần thú mới
// (file Nguyen cấp): preview phải tải được đủ 5 file, triệu hồi Ngưu Lộc
// và Đế Giang chạy trọn cảnh không lỗi console.
// Chạy: npx vite-node scripts/shot-v104.ts (cần `npm run build` trước).
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import {
  createInitialState,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

const OUT = `${process.env.HOME}/workspace/beastmorph-screenshots`;
mkdirSync(OUT, { recursive: true });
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

const N = (
  id: string,
  slug: string,
  side: Side,
  c: number,
  r: number,
): PieceState => ({ id, slug, side, kind: 'normal', c, r });

function summonState(): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    pieces: [
      N('m:voi:1', 'voi', 'm', 8, 10),
      N('o:voi:1', 'voi', 'o', 0, 0),
    ],
    spirit: { m: 30, o: 0 },
    turn: 'm',
  };
}

async function openState(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  viewport: { width: number; height: number },
): Promise<Page> {
  const b64 = Buffer.from(JSON.stringify(summonState()), 'utf8').toString(
    'base64',
  );
  const page = await browser.newPage({ viewport });
  await page.goto(`http://localhost:4173/?bmstate=${encodeURIComponent(b64)}`, {
    waitUntil: 'networkidle',
  });
  await sleep(900);
  await page.click('#ngCancel');
  await sleep(400);
  return page;
}

async function main(): Promise<void> {
  const server: ChildProcess = spawn(
    'npx',
    ['vite', 'preview', '--port', '4173', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  );
  try {
    await waitServer('http://localhost:4173/');
    const browser = await chromium.launch();
    const page = await openState(browser, { width: 1366, height: 768 });

    const files = [
      'de-giang.mp3',
      'nguu-loc.mp3',
      'lac-viet.mp3',
      'ho-ly.mp3',
      'dia-long.mp3',
    ];
    const fetched = await page.evaluate(async (names: string[]) => {
      const out: Record<string, number> = {};
      for (const name of names) {
        const r = await fetch(`assets/sounds/${name}`);
        out[name] = r.ok ? (await r.arrayBuffer()).byteLength : -r.status;
      }
      return out;
    }, files);
    console.log('FILE SOUND tải từ preview:', JSON.stringify(fetched));
    const decoded = await page.evaluate(async (names: string[]) => {
      const ctx = new OfflineAudioContext(1, 22050, 22050);
      const out: Record<string, number> = {};
      for (const name of names) {
        const r = await fetch(`assets/sounds/${name}`);
        const buf = await ctx.decodeAudioData(await r.arrayBuffer());
        out[name] = Math.round(buf.duration * 100) / 100;
      }
      return out;
    }, files);
    console.log('DECODE WebAudio (giây):', JSON.stringify(decoded));

    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(String(err)));

    // Ngưu Lộc: vũ đạo thường + tiếng gầm riêng (pk 2,5s).
    await page.click('#legendSlots .lgslot[data-species="nguu-loc"]');
    await sleep(400);
    await page.click('.cell[data-c="1"][data-r="9"]');
    await sleep(500);
    // Luồng Ngưu Lộc còn bước chọn tâm rừng — bấm tâm hợp lệ gần tế đàn.
    const prompt = await page.evaluate(
      () => document.body.textContent?.includes('Chọn TÂM RỪNG') ?? false,
    );
    console.log('NGƯU LỘC bước chọn tâm rừng:', prompt);
    await page.click('.cell[data-c="2"][data-r="8"]');
    await page.screenshot({ path: `${OUT}/v104-nguu-loc-summon.png` });
    await sleep(6000);
    const nguu = await page.$('.tok[data-piece="nguu-loc"]');
    console.log('NGƯU LỘC trên bàn sau cảnh:', !!nguu);
    await page.close();

    // Đế Giang: file riêng lớp chính + synth phụ, cảnh chạy trọn.
    const page2 = await openState(browser, { width: 1366, height: 768 });
    page2.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page2.on('pageerror', (err) => errors.push(String(err)));
    await page2.click('#legendSlots .lgslot[data-species="de-giang"]');
    await sleep(400);
    await page2.click('.cell[data-c="1"][data-r="9"]');
    await sleep(3600);
    const banner = await page2.$eval('#sbanner', (el) => ({
      cls: el.className,
      opacity: getComputedStyle(el).opacity,
      text: el.textContent?.replace(/\s+/g, ' ').trim(),
    }));
    console.log('ĐẾ GIANG thẻ tên 3,6s:', JSON.stringify(banner));
    await page2.screenshot({ path: `${OUT}/v104-de-giang-the-ten.png` });
    await sleep(3200);
    const after = await page2.evaluate(() => ({
      overlay: !!document.querySelector(
        '.chaos-veil,.chaos-mist,.chaos-noise,.chaos-glitch,.chaos-skip',
      ),
      tok: !!document.querySelector('.tok[data-piece="de-giang"]'),
    }));
    console.log('ĐẾ GIANG sau cảnh:', JSON.stringify(after));
    await page2.close();

    console.log('LỖI CONSOLE:', errors.length ? errors : 'không có');
    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill();
  }
}

void main();
