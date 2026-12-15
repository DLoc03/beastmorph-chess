// Kiểm chứng trình duyệt thật v0.10.5:
// - Đế Giang đủ 3 giai đoạn desktop + giai đoạn 1 mobile.
// - Chỉ dẫn Phượng Hoàng từng bước, Chim Lạc/Hồ Ly mẫu.
// - Thông báo Hồ Ly cắt đuôi.
// - Cẩm nang Tổng quan/Thần thú desktop + Tổng quan mobile.
// Chạy: npm run build && npx vite-node scripts/shot-v105.ts
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import {
  chaosRandomStep,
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
  throw new Error('vite preview không lên được');
}

const N = (slug: string, side: Side, c: number, r: number): PieceState => ({
  id: `${side}:${slug}:${c},${r}`, slug, side, kind: 'normal', c, r,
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
  ...(slug === 'ho-ly' ? { tailsLeft: 3 } : {}),
  ...extra,
});
const bm = (pieces: PieceState[], patch: Partial<GameState> = {}): GameState => ({
  ...createInitialState('beastmorph'),
  pieces,
  ...patch,
});

function seedNuotKeManhHeads(): number {
  for (let seed = 1; seed < 200000; seed++) {
    const a = chaosRandomStep(seed);
    if (a.value >= 0.5) continue;
    const b = chaosRandomStep(a.state);
    if (Math.floor(b.value * 6) === 2) return seed;
  }
  throw new Error('không tìm thấy seed');
}

async function openState(
  browser: Browser,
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
  await sleep(350);
  return page;
}

async function report(page: Page, label: string): Promise<void> {
  const info = await page.evaluate(() => {
    const stage = document.querySelector('#chaosStageCard') as HTMLElement;
    const notice = document.querySelector('#chaosNotice') as HTMLElement;
    const book = document.querySelector('.book-box') as HTMLElement | null;
    const rect = (el: HTMLElement | null) =>
      el
        ? {
            hidden: el.hidden,
            top: Math.round(el.getBoundingClientRect().top),
            bottom: Math.round(el.getBoundingClientRect().bottom),
            left: Math.round(el.getBoundingClientRect().left),
            right: Math.round(el.getBoundingClientRect().right),
          }
        : null;
    return {
      viewport: [window.innerWidth, window.innerHeight],
      stage: rect(stage),
      stageTitle: document.querySelector('#chaosStageTitle')?.textContent,
      stageBody: document.querySelector('#chaosStageBody')?.textContent,
      notice: rect(notice),
      noticeKicker: document.querySelector('#chaosKicker')?.textContent,
      noticeTitle: document.querySelector('#chaosTitle')?.textContent,
      noticeBody: document.querySelector('#chaosBody')?.textContent?.replace(/\s+/g, ' ').trim(),
      skillbar: document.querySelector('#skillbar')?.textContent?.replace(/\s+/g, ' ').trim(),
      summonbar: document.querySelector('#summonbar')?.textContent?.replace(/\s+/g, ' ').trim(),
      book: rect(book),
      activeTab: document.querySelector('.book-tab.on')?.textContent?.trim(),
      log: document.querySelector('#movelog')?.textContent?.replace(/\s+/g, ' ').trim(),
    };
  });
  console.log(label, JSON.stringify(info, null, 2));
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
    const desktop = { width: 1366, height: 600 };
    const mobile = { width: 390, height: 844 };

    const chaosState = bm(
      [
        L('de-giang', 'm', 4, 7),
        N('meo', 'm', 0, 10),
        N('meo', 'o', 0, 0),
        N('bao', 'o', 8, 2),
        N('ho', 'o', 8, 3),
        N('voi', 'o', 2, 1),
        L('rua-co-dai', 'o', 2, 2, { lifetimeLeft: 8 }),
      ],
      { rngState: seedNuotKeManhHeads() },
    );
    const chaos = await openState(browser, chaosState, desktop);
    await chaos.getByRole('button', { name: /Hỗn Mang tự phân giải/ }).click();
    await sleep(250);
    await chaos.screenshot({ path: `${OUT}/v105-de-giang-stage1-desktop-1366x600.png` });
    await report(chaos, 'ĐẾ GIANG GIAI ĐOẠN 1 desktop:');
    await chaos.evaluate(() => (document.querySelector('#chaosStageNext') as HTMLButtonElement).click());
    await sleep(220);
    await chaos.screenshot({ path: `${OUT}/v105-de-giang-stage2-desktop-1366x600.png` });
    await report(chaos, 'ĐẾ GIANG GIAI ĐOẠN 2 desktop:');
    await sleep(1700);
    await report(chaos, 'ĐẾ GIANG GIAI ĐOẠN 3 desktop:');
    await chaos.screenshot({ path: `${OUT}/v105-de-giang-stage3-desktop-1366x600.png` });
    await chaos.close();

    const chaosMobile = await openState(browser, chaosState, mobile);
    await chaosMobile.getByRole('button', { name: /Hỗn Mang tự phân giải/ }).click();
    await sleep(250);
    await chaosMobile.screenshot({ path: `${OUT}/v105-de-giang-stage1-mobile-390x844.png` });
    await report(chaosMobile, 'ĐẾ GIANG GIAI ĐOẠN 1 mobile:');
    await chaosMobile.close();

    const phoenix = await openState(
      browser,
      bm([N('voi', 'm', 0, 10), N('voi', 'o', 0, 0)], {
        spirit: { m: 30, o: 0 },
        lostPieces: { m: ['ho'], o: [] },
      }),
      desktop,
    );
    await phoenix.click('.lgslot[data-species="phuong-hoang"]');
    await sleep(300);
    await report(phoenix, 'PHƯỢNG BƯỚC 1:');
    await phoenix.screenshot({ path: `${OUT}/v105-phuong-step1-desktop.png` });
    await phoenix.getByRole('button', { name: /^Hổ$/ }).click();
    await sleep(300);
    await report(phoenix, 'PHƯỢNG BƯỚC 2:');
    await phoenix.screenshot({ path: `${OUT}/v105-phuong-step2-desktop.png` });
    await phoenix.click('.cell[data-c="1"][data-r="9"]');
    await sleep(300);
    await report(phoenix, 'PHƯỢNG BƯỚC 3:');
    await phoenix.screenshot({ path: `${OUT}/v105-phuong-step3-desktop.png` });
    await phoenix.close();

    const bird = await openState(
      browser,
      bm([
        L('chim-lac-viet', 'm', 4, 8, { lifetimeLeft: 4 }),
        N('ho', 'm', 3, 8),
        N('voi', 'm', 0, 10),
        N('voi', 'o', 0, 0),
      ]),
      desktop,
    );
    await bird.click('.cell[data-c="4"][data-r="8"] .tok');
    await sleep(250);
    await bird.getByRole('button', { name: /Dịch chuyển/ }).click();
    await sleep(300);
    await report(bird, 'CHIM LẠC BƯỚC 2:');
    await bird.screenshot({ path: `${OUT}/v105-chim-lac-step2-desktop.png` });
    await bird.close();

    const foxGuide = await openState(
      browser,
      bm([
        L('ho-ly', 'm', 4, 8, { lifetimeLeft: 6 }),
        N('voi', 'o', 8, 0),
        N('meo', 'm', 0, 10),
        N('meo', 'o', 0, 0),
      ]),
      desktop,
    );
    await foxGuide.click('.cell[data-c="4"][data-r="8"] .tok');
    await sleep(250);
    await foxGuide.getByRole('button', { name: /Hoán đổi/ }).click();
    await sleep(300);
    await report(foxGuide, 'HỒ LY BƯỚC 2:');
    await foxGuide.screenshot({ path: `${OUT}/v105-ho-ly-step2-desktop.png` });
    await foxGuide.close();

    const foxNotice = await openState(
      browser,
      bm(
        [
          L('ho-ly', 'o', 4, 5, { lifetimeLeft: 6 }),
          N('cho', 'm', 4, 6),
          N('voi', 'm', 0, 10),
          N('voi', 'o', 0, 0),
        ],
        { turn: 'm' },
      ),
      desktop,
    );
    await foxNotice.click('.cell[data-c="4"][data-r="6"] .tok');
    await sleep(250);
    await foxNotice.click('.cell[data-c="4"][data-r="5"]');
    await sleep(700);
    await report(foxNotice, 'HỒ LY CẮT ĐUÔI:');
    await foxNotice.screenshot({ path: `${OUT}/v105-ho-ly-tail-notice-desktop.png` });
    await foxNotice.close();

    const bookDesktop = await openState(
      browser,
      bm([N('voi', 'm', 0, 10), N('voi', 'o', 0, 0)]),
      desktop,
    );
    await bookDesktop.click('#bookBtn');
    await sleep(350);
    await report(bookDesktop, 'CẨM NANG TỔNG QUAN desktop:');
    await bookDesktop.screenshot({ path: `${OUT}/v105-book-overview-desktop-1366x600.png` });
    await bookDesktop.click('.book-tab[data-tab="legend"]');
    await sleep(300);
    await report(bookDesktop, 'CẨM NANG THẦN THÚ desktop:');
    await bookDesktop.screenshot({ path: `${OUT}/v105-book-legends-desktop-1366x600.png` });
    await bookDesktop.click('.book-tab[data-tab="than-thoai"]');
    await sleep(300);
    await bookDesktop.screenshot({ path: `${OUT}/v105-book-modes-desktop-1366x600.png` });
    await bookDesktop.close();

    const bookMobile = await openState(
      browser,
      bm([N('voi', 'm', 0, 10), N('voi', 'o', 0, 0)]),
      mobile,
    );
    await bookMobile.click('#bookBtn');
    await sleep(350);
    await report(bookMobile, 'CẨM NANG TỔNG QUAN mobile:');
    await bookMobile.screenshot({ path: `${OUT}/v105-book-overview-mobile-390x844.png` });
    await bookMobile.close();

    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill();
  }
}

void main();
