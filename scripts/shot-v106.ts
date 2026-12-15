// Kiểm chứng trình duyệt thật v0.10.6 (luồng A — hiệu ứng thần thú):
// - Phượng: quầng lửa + 3 khiên lông vũ xoay ellipse quanh quân bảo hộ.
// - Rùa: vòm mai đá 3×3 + khiên đá tĩnh trên đồng minh.
// - Rừng: huy hiệu +1 xanh trên đồng minh được buff; rừng mọc khi triệu
//   hồi Ngưu Lộc thật qua UI.
// - Rồng mẫu B: phun lửa xung quanh + dải dọc qua UI thật, chụp giữa đợt
//   bùng / vết sáng / lửa âm ỉ ô cháy.
// - Mobile 390px: không tràn ngang.
// Chạy: npx vite-node scripts/shot-v106.ts (tự dựng vite dev cổng 5174)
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
  await page.goto(`http://localhost:5174/?bmstate=${encodeURIComponent(b64)}`, {
    waitUntil: 'networkidle',
  });
  await sleep(900);
  await page.click('#ngCancel').catch(() => undefined);
  await sleep(350);
  return page;
}

/** Bấm token ở ô (c,r) qua DOM thật của bàn. */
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
  await sleep(250);
}

async function main(): Promise<void> {
  const server: ChildProcess = spawn(
    'npx',
    ['vite', '--port', '5174', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  );
  try {
    await waitServer('http://localhost:5174/');
    const browser = await chromium.launch();
    const desktop = { width: 1366, height: 900 };
    const mobile = { width: 390, height: 844 };

    // 1) Tĩnh: Phượng bảo hộ + Rùa vòm đá + rừng/+1 + ô cháy âm ỉ.
    const still = bm(
      [
        L('phuong-hoang', 'm', 1, 9),
        N('ho', 'm', 3, 8, { guardedById: 'm:legend:phuong-hoang' }),
        L('rua-co-dai', 'm', 6, 9),
        N('cho', 'm', 6, 8), // trong hào quang Rùa
        L('nguu-loc', 'm', 1, 6),
        N('soi', 'm', 3, 5), // trong rừng tạo Xanh → +1
        N('bao', 'o', 4, 4), // địch trong rừng Xanh → không +1
        N('meo', 'o', 8, 0),
        N('voi', 'o', 0, 0),
      ],
      {
        legendForests: [
          {
            legendId: 'm:legend:nguu-loc',
            side: 'm',
            cells: [2, 3, 4].flatMap((c) => [4, 5, 6].map((r) => `${c},${r}`)),
          },
        ],
        burning: [
          { c: 7, r: 5, owner: 'o', turnsLeft: 2 },
          { c: 8, r: 5, owner: 'o', turnsLeft: 1 },
        ],
      },
    );
    const p1 = await openState(browser, still, desktop);
    await sleep(700);
    await p1.screenshot({ path: `${OUT}/v106-tinh-desktop.png` });
    const counts = await p1.evaluate(() => ({
      shields: document.querySelectorAll('.grd-shield').length,
      badges: document.querySelectorAll('.forestbadge').length,
      domes: document.querySelectorAll('.turtledome').length,
      stones: document.querySelectorAll('.stoneshield').length,
      canvas: !!document.querySelector('canvas.firefx'),
      emoji: document.body.textContent?.includes('🔥') ?? false,
    }));
    console.log('still counts', counts);
    const p1m = await openState(browser, still, mobile);
    await sleep(700);
    await p1m.screenshot({ path: `${OUT}/v106-tinh-mobile.png` });
    const overflow = await p1m.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    console.log('mobile overflow px', overflow);

    // 2) Rồng phun lửa XUNG QUANH qua UI thật.
    const dragon = bm([
      L('rong', 'm', 4, 5),
      N('ho', 'o', 5, 5),
      N('bao', 'o', 3, 4),
      N('cho', 'm', 4, 6), // đồng minh trong vùng lửa cũng bị thiêu
      N('meo', 'm', 0, 10),
      N('meo', 'o', 8, 0),
    ]);
    const p2 = await openState(browser, dragon, desktop);
    await clickTok(p2, 4, 5);
    await p2.click('button[data-skill="phun-lua"]');
    await sleep(300);
    await p2.click('button[data-fire-mode="vung-quanh"]');
    await sleep(260);
    await p2.screenshot({ path: `${OUT}/v106-rong-xungquanh-bung.png` });
    await sleep(650);
    await p2.screenshot({ path: `${OUT}/v106-rong-xungquanh-tan.png` });
    await sleep(1100);
    await p2.screenshot({ path: `${OUT}/v106-rong-ochay-ami.png` });

    // 3) Rồng phun DẢI DỌC qua UI thật (bùng lan xa dần từ hàng Rồng).
    const strip = bm([
      L('rong', 'm', 4, 5),
      N('ho', 'o', 4, 2),
      N('bao', 'o', 3, 8),
      N('cho', 'm', 5, 9),
      N('meo', 'm', 0, 10),
      N('meo', 'o', 8, 0),
    ]);
    const p3 = await openState(browser, strip, desktop);
    await clickTok(p3, 4, 5);
    await p3.click('button[data-skill="phun-lua"]');
    await sleep(300);
    await p3.click('button[data-fire-mode="duong-thang"][data-fire-dir="doc"]');
    await sleep(420);
    await p3.screenshot({ path: `${OUT}/v106-rong-daidoc-bung.png` });
    await sleep(900);
    await p3.screenshot({ path: `${OUT}/v106-rong-daidoc-tan.png` });

    // 4) Triệu hồi Ngưu Lộc thật → rừng mọc từng ô từ tâm.
    const summon = bm(
      [N('meo', 'm', 0, 10), N('soi', 'm', 3, 7), N('meo', 'o', 8, 0)],
      { spirit: { m: 30, o: 0 } },
    );
    const p4 = await openState(browser, summon, desktop);
    const slot = await p4.evaluate(() => {
      const btns = [...document.querySelectorAll('#legendSlots button')];
      const b = btns.find((x) => x.textContent?.includes('Ngưu Lộc')) as
        | HTMLButtonElement
        | undefined;
      b?.click();
      return !!b;
    });
    console.log('nguu-loc slot clicked', slot);
    await sleep(400);
    // Chọn tế đàn (1,9) rồi tâm rừng (3,6) nếu UI hỏi hai bước.
    await p4.evaluate(() => {
      const cell = document.querySelector(
        '.cell[data-c="1"][data-r="9"]',
      ) as HTMLElement;
      cell.click();
    });
    await sleep(500);
    await p4.screenshot({ path: `${OUT}/v106-nguuloc-chon-tam.png` });
    await p4.evaluate(() => {
      const cell = document.querySelector(
        '.cell[data-c="3"][data-r="6"]',
      ) as HTMLElement;
      cell.click();
    });
    await sleep(180);
    await p4.screenshot({ path: `${OUT}/v106-rung-moc.png` });
    await sleep(900);
    await p4.screenshot({ path: `${OUT}/v106-rung-xong.png` });
    const growInfo = await p4.evaluate(() => ({
      forest: document.querySelectorAll('.forestov').length,
      badges: document.querySelectorAll('.forestbadge').length,
      log: document.querySelector('#movelog')?.textContent?.slice(-200),
    }));
    console.log('summon result', growInfo);

    // 5) Reduced-motion: khiên Phượng tĩnh + lửa Rồng một khung tĩnh.
    const ctxRm = await browser.newContext({
      viewport: desktop,
      reducedMotion: 'reduce',
    });
    const b64 = Buffer.from(JSON.stringify(dragon), 'utf8').toString('base64');
    const p5 = await ctxRm.newPage();
    await p5.goto(`http://localhost:5174/?bmstate=${encodeURIComponent(b64)}`, {
      waitUntil: 'networkidle',
    });
    await sleep(900);
    await p5.click('#ngCancel').catch(() => undefined);
    await sleep(300);
    await clickTok(p5, 4, 5);
    await p5.click('button[data-skill="phun-lua"]');
    await sleep(300);
    await p5.click('button[data-fire-mode="vung-quanh"]');
    await sleep(350);
    await p5.screenshot({ path: `${OUT}/v106-reduced-motion.png` });
    await ctxRm.close();

    await browser.close();
    console.log('done', OUT);
  } finally {
    server.kill();
  }
}

void main();
