// Kiểm chứng trình duyệt thật v0.10.3 — màn chào sân GIÁNG LÂM HỖN MANG
// bản dựng lại (~5,2s): chụp các chặng chính ở desktop + mobile, xác nhận
// dọn sạch sau cảnh và vũ đạo thường của Rồng không đổi.
// Chạy: npx vite-node scripts/shot-v103.ts (cần `npm run build` trước;
// script tự bật `vite preview` ở cổng 4173).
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
      N('o:ho:1', 'ho', 'o', 2, 9), // kề tế đàn (1,9) → bị nuốt khi giáng lâm
      N('o:voi:1', 'voi', 'o', 0, 0),
    ],
    spirit: { m: 30, o: 0 },
    turn: 'm',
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

async function chaosStageInfo(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => ({
    veil: !!document.querySelector('.chaos-veil'),
    noise: !!document.querySelector('.chaos-noise'),
    mists: document.querySelectorAll('.chaos-mist').length,
    glitch: document.querySelectorAll('.chaos-glitch').length,
    orifices: document.querySelectorAll('.chaos-orifice').length,
    bodyChaos: document.body.classList.contains('chaos-on'),
    tok: !!document.querySelector('.tok[data-piece="de-giang"]'),
    chaosTok: !!document.querySelector('.tok.chaos-tok'),
    bannerCls: document.querySelector('#sbanner')?.className,
    bannerOpacity: getComputedStyle(document.querySelector('#sbanner')!).opacity,
    bannerText: document
      .querySelector('#sbanner')
      ?.textContent?.replace(/\s+/g, ' ')
      .trim(),
    scrollW: document.documentElement.scrollWidth,
    bodyOverflowX: getComputedStyle(document.body).overflowX,
    innerW: window.innerWidth,
  }));
}

async function runChaos(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  viewport: { width: number; height: number },
  tag: string,
): Promise<void> {
  const page = await openState(browser, summonState(), viewport);
  // Quay chậm (TS=0.35) để chụp đúng chặng bất chấp độ trễ chụp ảnh headless.
  await page.evaluate(() => {
    (document.querySelector('#slowBtn') as HTMLButtonElement).click();
  });
  await page.click('#legendSlots .lgslot[data-species="de-giang"]');
  await sleep(400);
  const t0 = Date.now();
  const until = async (ms: number): Promise<void> => {
    const left = ms / 0.35 - (Date.now() - t0);
    if (left > 0) await sleep(left);
    console.log(`${tag} mốc thực ${Date.now() - t0}ms (đích cảnh ${ms}ms)`);
  };
  await page.click('.cell[data-c="1"][data-r="9"]');
  // Chặng 1: tụ lực đảo sắc + sương (0,9s)
  await until(900);
  console.log(`${tag} 0.9s tụ lực:`, JSON.stringify(await chaosStageInfo(page)));
  await page.screenshot({ path: `${OUT}/v103-${tag}-1-tu-luc.png` });
  // Chặng 2: ấn chú nứt vỡ (1,5s)
  await until(1500);
  console.log(`${tag} 1.5s ấn chú nứt:`, JSON.stringify(await chaosStageInfo(page)));
  await page.screenshot({ path: `${OUT}/v103-${tag}-2-an-chu-nut.png` });
  // Chặng 4: ngưng tụ + 7 điểm sáng (2,6s)
  await until(2600);
  console.log(`${tag} 2.6s ngưng tụ:`, JSON.stringify(await chaosStageInfo(page)));
  await page.screenshot({ path: `${OUT}/v103-${tag}-3-ngung-tu.png` });
  // Chặng 5–6: sóng xung kích + thẻ tên (3,6s)
  await until(3600);
  console.log(`${tag} 3.6s thẻ tên:`, JSON.stringify(await chaosStageInfo(page)));
  await page.screenshot({ path: `${OUT}/v103-${tag}-4-the-ten.png` });
  // Sau cảnh (~5,6s): dọn sạch, Đế Giang trên bàn, Hổ kề bị nuốt
  await until(5800);
  const after = await page.evaluate(() => ({
    overlay: !!document.querySelector(
      '.chaos-veil,.chaos-mist,.chaos-noise,.chaos-glitch,.chaos-skip,.chaos-orifice',
    ),
    bodyChaos: document.body.classList.contains('chaos-on'),
    chaosTok: !!document.querySelector('.tok.chaos-tok'),
    tok: !!document.querySelector('.tok[data-piece="de-giang"]'),
    hoAlive: !!document.querySelector('.tok[data-piece="ho"][data-side="o"]'),
    bannerOpacity: getComputedStyle(document.querySelector('#sbanner')!).opacity,
    log: document.querySelector('#movelog')?.textContent ?? '',
  }));
  console.log(
    `${tag} sau cảnh (${Date.now() - t0}ms): overlay=${after.overlay} bodyChaos=${after.bodyChaos} chaosTok=${after.chaosTok} ĐếGiang=${after.tok} HổCòn=${after.hoAlive} bannerOpacity=${after.bannerOpacity} nhậtKýNuốt=${after.log.includes('bị nuốt chửng')}`,
  );
  await page.screenshot({ path: `${OUT}/v103-${tag}-5-sau-canh.png` });
  await page.close();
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

    await runChaos(browser, { width: 1366, height: 768 }, 'desktop');
    await runChaos(browser, { width: 390, height: 844 }, 'mobile');

    // Vũ đạo thường của Rồng không đổi: tụ lực + băng rôn TRIỆU HỒI THẦN THÚ.
    const page = await openState(browser, summonState(), {
      width: 1366,
      height: 768,
    });
    await page.click('#legendSlots .lgslot[data-species="rong"]');
    await sleep(400);
    await page.click('.cell[data-c="1"][data-r="9"]');
    await sleep(700);
    const charge = await page.evaluate(() => ({
      beam: !!document.querySelector('.sbeam:not(.chaos-beam)'),
      chaosVeil: !!document.querySelector('.chaos-veil'),
      bodyChaos: document.body.classList.contains('chaos-on'),
    }));
    console.log('RỒNG tụ lực thường:', JSON.stringify(charge));
    await page.screenshot({ path: `${OUT}/v103-rong-tu-luc.png` });
    await sleep(1600);
    const banner = await page.$eval('#sbanner', (el) => ({
      cls: el.className,
      text: el.textContent?.replace(/\s+/g, ' ').trim(),
      opacity: getComputedStyle(el).opacity,
    }));
    console.log('RỒNG băng rôn:', JSON.stringify(banner));
    await page.screenshot({ path: `${OUT}/v103-rong-bang-ron.png` });
    await page.close();

    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill();
  }
}

void main();
