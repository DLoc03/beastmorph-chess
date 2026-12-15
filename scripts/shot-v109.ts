// Kiểm chứng trình duyệt thật v0.10.9 — Địa Long thiết kế lại:
// - Chọn Địa Long → Đào hang: miệng đích sáng toàn bàn (trừ bẫy/hang/sông).
// - Đào đích xa (3,1): cặp hang + nhãn CHỜ CHUI + thẻ thông báo hai phe.
// - Quân chờ chọn chui sang ăn luôn quân chặn cấp thấp hơn.
// - Mobile 390×844: quân chờ + nút Chui hang không tràn.
// Chạy: npx vite-node scripts/shot-v109.ts (tự dựng vite dev cổng 5176)
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import {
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
    } catch {
      /* chưa lên */
    }
    await sleep(500);
  }
  throw new Error('vite dev không lên được');
}

const N = (
  slug: string,
  side: Side,
  c: number,
  r: number,
  extra: Partial<PieceState> = {},
): PieceState => ({
  id: `${side}:${slug}:${c},${r}`,
  slug,
  side,
  kind: 'normal',
  c,
  r,
  ...extra,
});
const L = (
  slug: string,
  side: Side,
  c: number,
  r: number,
  extra: Partial<PieceState> = {},
): PieceState => ({
  id: `${side}:legend:${slug}`,
  slug,
  side,
  kind: 'legend',
  c,
  r,
  lifetimeLeft: 7,
  summonedPly: -99,
  skillsUsed: {},
  ...extra,
});
const bm = (pieces: PieceState[], patch: Partial<GameState> = {}): GameState => ({
  ...createInitialState('beastmorph'),
  pieces,
  turn: 'm',
  ...patch,
});

async function openState(
  browser: Browser,
  state: GameState,
  viewport: { width: number; height: number },
): Promise<Page> {
  const b64 = Buffer.from(JSON.stringify(state), 'utf8').toString('base64');
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`http://localhost:5176/?bmstate=${encodeURIComponent(b64)}`, {
    waitUntil: 'networkidle',
  });
  await sleep(900);
  await page.click('#ngCancel').catch(() => undefined);
  await sleep(350);
  return page;
}

async function clickTok(page: Page, c: number, r: number): Promise<void> {
  await page.evaluate(
    ([cc, rr]) => {
      const cell = document.querySelector(
        `.cell[data-c="${cc}"][data-r="${rr}"]`,
      ) as HTMLElement;
      (cell.querySelector(':scope > .tok') as HTMLElement).click();
    },
    [c, r],
  );
  await sleep(350);
}

async function clickSkill(page: Page, skill: string): Promise<boolean> {
  const ok = await page.evaluate((sk) => {
    const b = document.querySelector(
      `#skillbar button[data-skill="${sk}"]`,
    ) as HTMLButtonElement | null;
    b?.click();
    return !!b;
  }, skill);
  await sleep(400);
  return ok;
}

async function main(): Promise<void> {
  const server: ChildProcess = spawn(
    'npx',
    ['vite', '--port', '5176', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  );
  try {
    await waitServer('http://localhost:5176/');
    const browser = await chromium.launch();
    const desktop = { width: 1366, height: 600 };
    const mobile = { width: 390, height: 844 };

    // 1) Đào hang đích xa: Địa Long Xanh (4,8), đích (3,1) sát sân Đỏ.
    const dig = bm(
      [
        L('dia-long', 'm', 4, 8),
        N('cho', 'm', 3, 8),
        N('voi', 'm', 0, 10),
        N('voi', 'o', 8, 0),
        N('meo', 'o', 5, 2),
      ],
      { spirit: { m: 12, o: 10 } },
    );
    const p1 = await openState(browser, dig, desktop);
    await clickTok(p1, 4, 8);
    console.log('dig btn', await clickSkill(p1, 'dao-hang'));
    const tgt = await p1.evaluate(() => {
      const cells = [...document.querySelectorAll('.cell.tgt')].map(
        (el) => `${(el as HTMLElement).dataset.c},${(el as HTMLElement).dataset.r}`,
      );
      return {
        count: cells.length,
        far: cells.includes('3,1'),
        trap: cells.includes('4,9'),
        den: cells.includes('4,0'),
        river: cells.includes('1,5'),
        guide: document.getElementById('skillbar')?.textContent ?? '',
      };
    });
    console.log('dig targets', tgt.count, 'far', tgt.far, 'trap', tgt.trap, 'den', tgt.den, 'river', tgt.river);
    console.log('guide has anywhere', tgt.guide.includes('bất kỳ đâu'));
    await p1.screenshot({ path: `${OUT}/v109-dao-hang-dich-xa.png` });
    // Bấm ô đích xa (3,1) → đào ngay, Địa Long chờ tại miệng vào.
    await p1.evaluate(() => {
      (document.querySelector('.cell[data-c="3"][data-r="1"]') as HTMLElement).click();
    });
    await sleep(700);
    const afterDig = await p1.evaluate(() => ({
      burrows: document.querySelectorAll('.burrowov').length,
      waiting: document.querySelectorAll('.burrowov.waiting').length,
      log: document.getElementById('movelog')?.textContent ?? '',
    }));
    console.log('after dig', afterDig.burrows, 'waiting labels', afterDig.waiting);
    console.log('log dig', afterDig.log.includes('Đào hang'));
    await p1.screenshot({ path: `${OUT}/v109-dao-xong-cho.png` });
    await p1.close();

    // 2) Quân chờ chui sang ăn quân chặn: Chó Xanh chờ (4,7) → Mèo Đỏ chặn (4,2).
    const worm = L('dia-long', 'm', 0, 9);
    const cho = N('cho', 'm', 4, 7);
    const wait = bm(
      [worm, cho, N('meo', 'o', 4, 2), N('voi', 'm', 0, 10), N('voi', 'o', 8, 0)],
      {
        spirit: { m: 12, o: 10 },
        burrows: [{ legendId: worm.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } }],
        burrowWaiting: [
          { pieceId: cho.id, legendId: worm.id, entry: { c: 4, r: 7 }, exit: { c: 4, r: 2 } },
        ],
      },
    );
    const p2 = await openState(browser, wait, desktop);
    await clickTok(p2, 4, 7);
    const guide2 = await p2.evaluate(
      () => document.getElementById('skillbar')?.textContent ?? '',
    );
    console.log('wait guide', guide2.includes('đang chờ tại miệng hang'), guide2.includes('ăn luôn quân chặn'));
    await p2.screenshot({ path: `${OUT}/v109-quan-cho.png` });
    console.log('burrow btn', await clickSkill(p2, 'chui-hang'));
    await sleep(800);
    const afterBurrow = await p2.evaluate(() => ({
      choAt: (() => {
        const tok = document.querySelector('.cell[data-c="4"][data-r="2"] .tok') as HTMLElement | null;
        return tok?.dataset.piece ?? null;
      })(),
      log: document.getElementById('movelog')?.textContent ?? '',
    }));
    console.log('after burrow cho at (4,2):', afterBurrow.choAt, 'log', afterBurrow.log.includes('chui hang'));
    await p2.screenshot({ path: `${OUT}/v109-chui-an-chan.png` });
    await p2.close();

    // 3) Mobile: quân chờ + nút Chui hang.
    const p3 = await openState(browser, wait, mobile);
    await clickTok(p3, 4, 7);
    const mob = await p3.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      btn: !!document.querySelector('#skillbar button[data-skill="chui-hang"]'),
      waiting: document.querySelectorAll('.burrowov.waiting').length,
    }));
    console.log('mobile', mob);
    await p3.screenshot({ path: `${OUT}/v109-mobile-cho.png` });
    await p3.close();

    await browser.close();
    console.log('DONE', OUT);
  } finally {
    server.kill();
  }
}

void main();
