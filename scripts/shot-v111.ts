// Kiểm chứng trình duyệt thật v0.11.1 — cân bằng dàn thần thú cũ:
// - Ma Mút vùng băng bán kính 2 (thành cột băng biên vùng, huy hiệu -1,
//   Kỷ Băng Hà toàn màn hình), sông đóng băng cả hai nhánh.
// - Phượng Hoàng highlight bay chéo 3 ô qua sông.
// - Rồng phun lửa NGANG: ô cháy chỉ ở hàng trung tâm.
// Chạy: npx vite-node scripts/shot-v111.ts (vite dev cổng 5178)
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import {
  applyAction,
  createInitialState,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

const OUT = `${process.env.HOME}/workspace/beastmorph-screenshots`;
mkdirSync(OUT, { recursive: true });
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function waitServer(url: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch { /* chưa lên */ }
    await sleep(500);
  }
  throw new Error('vite dev không lên được');
}

const N = (slug: string, side: Side, c: number, r: number): PieceState => ({
  id: `${side}:${slug}:${c},${r}`, slug, side, kind: 'normal', c, r,
});
const L = (slug: string, side: Side, c: number, r: number, extra: Partial<PieceState> = {}): PieceState => ({
  id: `${side}:legend:${slug}`, slug, side, kind: 'legend', c, r,
  lifetimeLeft: 6, summonedPly: -99, skillsUsed: {}, ...extra,
});

async function openState(page: Page, state: GameState): Promise<void> {
  const b64 = Buffer.from(JSON.stringify(state), 'utf8').toString('base64');
  await page.goto(`http://localhost:5178/?bmstate=${encodeURIComponent(b64)}`, {
    waitUntil: 'networkidle',
  });
  await sleep(900);
  await page.click('#ngCancel').catch(() => undefined);
  await sleep(400);
}

async function clickCell(page: Page, c: number, r: number): Promise<void> {
  await page.evaluate(
    ([cc, rr]) => {
      const cell = document.querySelector(
        `.cell[data-c="${cc}"][data-r="${rr}"]`,
      ) as HTMLElement;
      const tok = cell.querySelector(':scope > .tok') as HTMLElement | null;
      (tok ?? cell).click();
    },
    [c, r],
  );
  await sleep(500);
}

async function main(): Promise<void> {
  const server: ChildProcess = spawn('npx', ['vite', '--port', '5178', '--strictPort'], {
    cwd: process.cwd(),
    stdio: 'ignore',
  });
  try {
    await waitServer('http://localhost:5178/');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1366, height: 600 } });
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message));

    // 1) Ma Mút vùng băng bán kính 2 + Kỷ Băng Hà + sông băng hai nhánh
    const mammoth: GameState = {
      ...createInitialState('beastmorph'),
      turn: 'm',
      frozen: { L: true, R: true },
      frozenBy: { L: 'm:legend:ma-mut-bang', R: 'm:legend:ma-mut-bang' },
      pieces: [
        L('ma-mut-bang', 'm', 4, 6, { freezeRadius: 2 }),
        N('ho', 'm', 4, 8),
        N('bao', 'o', 6, 5),
        N('chuot', 'o', 1, 5),
        N('voi', 'm', 0, 10),
        N('voi', 'o', 8, 0),
        N('su-tu', 'o', 8, 2),
      ],
    };
    await openState(page, mammoth);
    const ice = await page.evaluate(() => ({
      iceage: document.getElementById('iceage')?.className ?? '',
      walls: document.querySelectorAll('.freezewall').length,
      zoneCells: document.querySelectorAll('.freezeov').length,
      minus: document.querySelectorAll('.frzminus').length,
    }));
    console.log('Kỷ Băng Hà:', JSON.stringify(ice));
    await page.screenshot({ path: `${OUT}/v111-ma-mut-vung-bang.png` });

    // Mobile: vùng băng không tràn ngang
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    mobile.on('pageerror', (e) => console.log('PAGEERROR mobile', e.message));
    await openState(mobile, mammoth);
    const overflow = await mobile.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    console.log('mobile tràn ngang (px):', overflow);
    await mobile.screenshot({ path: `${OUT}/v111-ma-mut-mobile.png` });

    // 2) Phượng Hoàng bay chéo qua sông: chọn Phượng (0,8), highlight (3,5)
    const phoenix: GameState = {
      ...createInitialState('beastmorph'),
      turn: 'm',
      pieces: [
        L('phuong-hoang', 'm', 0, 8),
        N('bao', 'o', 3, 5),
        N('voi', 'm', 0, 10),
        N('voi', 'o', 8, 0),
      ],
    };
    await openState(page, phoenix);
    await clickCell(page, 0, 8);
    const phx = await page.evaluate(() => {
      const cell = document.querySelector('.cell[data-c="3"][data-r="5"]');
      return cell?.className ?? '';
    });
    console.log('ô đích chéo (3,5) class:', phx);
    await page.screenshot({ path: `${OUT}/v111-phuong-bay-cheo.png` });

    // 3) Rồng phun NGANG qua engine rồi nạp state: ô cháy hàng trung tâm
    const dragonBase: GameState = {
      ...createInitialState('beastmorph'),
      turn: 'm',
      pieces: [
        L('rong', 'm', 4, 5),
        N('ho', 'o', 0, 5),
        N('bao', 'o', 8, 4),
        N('voi', 'm', 0, 10),
        N('voi', 'o', 8, 0),
      ],
    };
    const dragonAfter = applyAction(dragonBase, {
      type: 'skill', at: { c: 4, r: 5 }, skill: 'phun-lua',
      mode: 'duong-thang', dir: 'ngang',
    });
    console.log('ô cháy:', JSON.stringify(dragonAfter.burning));
    await openState(page, { ...dragonAfter, turn: 'm' });
    await sleep(600);
    await page.screenshot({ path: `${OUT}/v111-rong-chay-truc-giua.png` });

    await browser.close();
  } finally {
    server.kill();
  }
}

void main();
