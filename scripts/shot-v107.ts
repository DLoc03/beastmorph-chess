// Kiểm chứng trình duyệt thật v0.10.7:
// - Đế Giang thực thi: Nuốt Kẻ Mạnh, Ném Kẻ Mạnh Nhất, Sinh Tử mặt úp,
//   Kho Trời (cột sáng xuống thanh 🔮), vòng cảnh báo + nuốt chửng kề bên.
// - Seed RNG dò bằng chính engine để ra đúng hiệu ứng/mặt cần chụp.
// - Mobile 390×844 không tràn ngang.
// Chạy: npx vite-node scripts/shot-v107.ts (tự dựng vite dev cổng 5175)
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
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

/** Dò seed để lần phân giải ra đúng hiệu ứng + mặt mong muốn. */
function seedFor(
  base: GameState,
  at: { c: number; r: number },
  effect: string,
  face: 'heads' | 'tails',
): number {
  for (let seed = 1; seed < 20000; seed++) {
    const s: GameState = { ...base, rngState: seed };
    try {
      const next = applyAction(s, { type: 'skill', at, skill: 'hon-mang' });
      const ev = next.chaosEvents.find((e) => e.kind === 'flip');
      if (ev && ev.kind === 'flip' && ev.effect === effect && ev.face === face) {
        return seed;
      }
    } catch {
      /* seed này không dùng được */
    }
  }
  throw new Error(`Không dò được seed cho ${effect}/${face}`);
}

async function openState(
  browser: Browser,
  state: GameState,
  viewport: { width: number; height: number },
): Promise<Page> {
  const b64 = Buffer.from(JSON.stringify(state), 'utf8').toString('base64');
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`http://localhost:5175/?bmstate=${encodeURIComponent(b64)}`, {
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
  await sleep(300);
}

/** Kích hoạt Hỗn Mang rồi chụp giữa giai đoạn thực thi. */
async function activateAndShoot(
  page: Page,
  at: { c: number; r: number },
  path: string,
  impactDelay = 420,
): Promise<void> {
  await clickTok(page, at.c, at.r);
  const clicked = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('#skillbar button')];
    const b = btns.find((x) =>
      x.textContent?.includes('Hỗn Mang'),
    ) as HTMLButtonElement | undefined;
    b?.click();
    return !!b;
  });
  console.log('hon-mang clicked', clicked);
  // Giai đoạn 1 ~1550ms → giai đoạn 2 tụ ~540ms → va chạm.
  await sleep(1550 + 540 + impactDelay);
  await page.screenshot({ path });
  await sleep(1600);
}

async function main(): Promise<void> {
  const server: ChildProcess = spawn(
    'npx',
    ['vite', '--port', '5175', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  );
  try {
    await waitServer('http://localhost:5175/');
    const browser = await chromium.launch();
    const desktop = { width: 1366, height: 600 };
    const mobile = { width: 390, height: 844 };
    const dgAt = { c: 4, r: 5 };

    // 1) Nuốt Kẻ Mạnh mặt ngửa: địch cấp ≥5 tan vào khói, Voi bảo vệ sống.
    const nuot = bm(
      [
        L('de-giang', 'm', dgAt.c, dgAt.r),
        L('rua-co-dai', 'o', 4, 1),
        N('voi', 'o', 4, 2), // kề Rùa → bảo vệ tuyệt đối
        N('ho', 'o', 1, 2),
        N('bao', 'o', 7, 2),
        N('su-tu', 'o', 6, 3),
        N('meo', 'm', 0, 10),
        N('meo', 'o', 8, 0),
      ],
      { spirit: { m: 10, o: 10 } },
    );
    nuot.rngState = seedFor(nuot, dgAt, 'nuot-ke-manh', 'heads');
    const p1 = await openState(browser, nuot, desktop);
    await p1.screenshot({ path: `${OUT}/v107-vong-canh-bao.png` });
    const guard = await p1.evaluate(() => ({
      guards: document.querySelectorAll('.chaosguard').length,
      alert: document.querySelector('.chaosguard.alert') !== null,
    }));
    console.log('guard', guard);
    await activateAndShoot(p1, dgAt, `${OUT}/v107-nuot-ke-manh.png`);
    await p1.close();

    // 2) Ném Kẻ Mạnh Nhất mặt ngửa: vòi khói quăng Voi địch.
    const nem = bm(
      [
        L('de-giang', 'm', dgAt.c, dgAt.r),
        N('voi', 'o', 0, 0),
        N('ho', 'o', 7, 1),
        N('meo', 'm', 0, 10),
        N('cho', 'm', 6, 9),
      ],
      { spirit: { m: 10, o: 10 } },
    );
    nem.rngState = seedFor(nem, dgAt, 'nem-ke-manh-nhat', 'heads');
    const p2 = await openState(browser, nem, desktop);
    await clickTok(p2, dgAt.c, dgAt.r);
    await p2.evaluate(() => {
      const btns = [...document.querySelectorAll('#skillbar button')];
      (btns.find((x) => x.textContent?.includes('Hỗn Mang')) as HTMLButtonElement)?.click();
    });
    await sleep(1550 + 540 + 330); // giữa chặng bay
    await p2.screenshot({ path: `${OUT}/v107-nem-voi-khoi.png` });
    await sleep(1500);
    await p2.close();

    // 3) Sinh Tử mặt úp: Đế Giang sụp tan, bảy điểm sáng tắt dần.
    const sinhTu = bm(
      [
        L('de-giang', 'm', dgAt.c, dgAt.r),
        N('meo', 'm', 0, 10),
        N('ho', 'm', 2, 9),
        N('meo', 'o', 8, 0),
        N('voi', 'o', 6, 1),
      ],
      { spirit: { m: 10, o: 10 } },
    );
    sinhTu.rngState = seedFor(sinhTu, dgAt, 'sinh-tu', 'tails');
    const p3 = await openState(browser, sinhTu, desktop);
    await activateAndShoot(p3, dgAt, `${OUT}/v107-sinh-tu-up.png`, 380);
    await p3.close();

    // 4) Kho Trời mặt ngửa: cột sáng + số +12 tại thanh 🔮.
    const kho = bm(
      [
        L('de-giang', 'm', dgAt.c, dgAt.r),
        N('meo', 'm', 0, 10),
        N('meo', 'o', 8, 0),
      ],
      { spirit: { m: 8, o: 10 } },
    );
    kho.rngState = seedFor(kho, dgAt, 'kho-troi', 'heads');
    const p4 = await openState(browser, kho, desktop);
    await activateAndShoot(p4, dgAt, `${OUT}/v107-kho-troi.png`, 300);
    await p4.close();

    // 5) Nuốt chửng kề bên: Hổ Đỏ bước vào ô kề Đế Giang (lượt Đỏ).
    const swallow = bm(
      [
        L('de-giang', 'm', dgAt.c, dgAt.r),
        N('ho', 'o', 4, 3),
        N('meo', 'm', 0, 10),
        N('meo', 'o', 8, 0),
      ],
      { turn: 'o', spirit: { m: 10, o: 10 } },
    );
    const p5 = await openState(browser, swallow, desktop);
    await clickTok(p5, 4, 3);
    await p5.evaluate(() => {
      const cell = document.querySelector(
        '.cell[data-c="4"][data-r="4"]',
      ) as HTMLElement;
      cell.click();
    });
    await sleep(650);
    await p5.screenshot({ path: `${OUT}/v107-nuot-chung-ke.png` });
    await sleep(900);
    await p5.close();

    // 6) Mobile: vòng cảnh báo + không tràn ngang.
    const p6 = await openState(browser, nuot, mobile);
    await sleep(500);
    await p6.screenshot({ path: `${OUT}/v107-mobile.png` });
    const overflow = await p6.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    console.log('mobile overflow px', overflow);
    await p6.close();

    await browser.close();
    console.log('shot-v107 done');
  } finally {
    server.kill();
  }
}

main().catch((e: unknown) => {
  console.error('shot-v107 lỗi:', e instanceof Error ? e.message : e);
  process.exit(1);
});
