// Kiểm chứng trình duyệt thật v0.10.1 — hotfix drawer tự mở:
// click quân (mình/địch) KHÔNG tự mở drawer ở mọi khổ màn; nút ⓘ mở
// đúng quân; mobile nhấn giữ vẫn mở drawer.
// Chạy: npx vite-node scripts/shot-v101.ts (cần `npm run build` trước;
// script tự bật `vite preview` ở cổng 4173).
import { spawn, type ChildProcess } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import { createInitialState, type GameState, type PieceState, type Side } from '../src/engine';

const OUT = `${process.env.HOME}/workspace/beastmorph-screenshots`;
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

const N = (id: string, slug: string, side: Side, c: number, r: number): PieceState => ({
  id,
  slug,
  side,
  kind: 'normal',
  c,
  r,
});

function drawerState(): GameState {
  const base = createInitialState('than-thoai');
  return {
    ...base,
    pieces: [N('m:ho:1', 'ho', 'm', 3, 11), N('m:voi:1', 'voi', 'm', 0, 12), N('o:voi:1', 'voi', 'o', 0, 0)],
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

const drawerOpen = (page: Page): Promise<boolean> =>
  page.$eval('.drawer', (el) => el.classList.contains('open'));

async function main(): Promise<void> {
  const server: ChildProcess = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], {
    cwd: process.cwd(),
    stdio: 'ignore',
  });
  try {
    await waitServer('http://localhost:4173/');
    const browser = await chromium.launch();

    // ——— Desktop 1366×600 ———
    const page = await openState(browser, drawerState(), { width: 1366, height: 600 });
    // 1) Click quân mình: chọn + ô đích sáng, drawer ĐÓNG
    await page.click('.cell[data-c="3"][data-r="11"] .tok');
    await sleep(500);
    const sel = await page.$eval('.cell[data-c="3"][data-r="11"] .tok', (el) =>
      el.classList.contains('sel'),
    );
    const targets = await page.$$eval('.cell.move', (els) => els.length);
    console.log(
      `DESKTOP click quân mình: chọn=${sel} · ô đích=${targets} · drawer mở=${await drawerOpen(page)} (kỳ vọng false)`,
    );
    await page.screenshot({ path: `${OUT}/v101-click-own-no-drawer-1366x600.png` });
    // 2) Click ô đích: đi quân bình thường, drawer vẫn đóng
    await page.click('.cell[data-c="3"][data-r="10"]');
    await sleep(800);
    const hoMoved = await page.$('.cell[data-c="3"][data-r="10"] .tok[data-piece="ho"]');
    console.log(
      `DESKTOP đi quân: Hổ tới (3,10)=${!!hoMoved} · drawer mở=${await drawerOpen(page)} (kỳ vọng false)`,
    );
    // 3) Click quân địch (Voi Đỏ, không thuộc lượt): drawer vẫn ĐÓNG
    await page.click('.cell[data-c="0"][data-r="0"] .tok');
    await sleep(500);
    console.log(`DESKTOP click quân địch: drawer mở=${await drawerOpen(page)} (kỳ vọng false)`);
    // 4) Nút ⓘ mở đúng quân vừa bấm (Voi), bấm lại đóng
    await page.click('#infoBtn');
    await sleep(500);
    const info = await page.evaluate(() => {
      const drawer = document.querySelector('.drawer') as HTMLElement;
      const d = drawer.getBoundingClientRect();
      const b = (document.querySelector('#board') as HTMLElement).getBoundingClientRect();
      return {
        open: drawer.classList.contains('open'),
        title: drawer.querySelector('h2')?.textContent,
        drawerLeft: Math.round(d.left),
        boardRight: Math.round(b.right),
        drawerBottom: Math.round(d.bottom),
      };
    });
    console.log(`DESKTOP nút ⓘ: ${JSON.stringify(info)} (bàn trái drawer, đáy ≤600)`);
    await page.screenshot({ path: `${OUT}/v101-info-btn-drawer-1366x600.png` });
    await page.click('#infoBtn');
    await sleep(400);
    console.log(`DESKTOP nút ⓘ đóng: drawer mở=${await drawerOpen(page)} (kỳ vọng false)`);
    await page.close();

    // ——— Mobile 390×844 ———
    const page2 = await openState(browser, drawerState(), { width: 390, height: 844 });
    await page2.click('.cell[data-c="3"][data-r="11"] .tok');
    await sleep(450);
    console.log(
      `MOBILE chạm quân mình: drawer mở=${await drawerOpen(page2)} (kỳ vọng false)`,
    );
    // Nhấn giữ quân địch → drawer mở (hành vi mobile giữ nguyên)
    await page2.evaluate(() => {
      const tok = document.querySelector('.cell[data-c="0"][data-r="0"] .tok') as HTMLElement;
      tok.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, clientX: 60, clientY: 120 }),
      );
    });
    await sleep(620);
    await page2.evaluate(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, clientX: 60, clientY: 120 }),
      );
      const tok = document.querySelector('.cell[data-c="0"][data-r="0"] .tok') as HTMLElement;
      tok.click();
    });
    await sleep(450);
    const lp = await page2.evaluate(() => {
      const drawer = document.querySelector('.drawer') as HTMLElement;
      return { open: drawer.classList.contains('open'), title: drawer.querySelector('h2')?.textContent };
    });
    console.log(`MOBILE nhấn giữ quân địch: ${JSON.stringify(lp)} (kỳ vọng mở, Voi)`);
    await page2.screenshot({ path: `${OUT}/v101-mobile-longpress.png` });
    await page2.close();

    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill();
  }
}

void main();
