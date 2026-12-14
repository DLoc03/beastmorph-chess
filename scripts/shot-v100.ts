// Kiểm chứng trình duyệt thật v0.10.0 — ĐẾ GIANG (HỖN ĐỘN) +
// GIÁNG LÂM HỖN MANG + drawer click/ⓘ + cẩm nang hai thanh ⚡🔮.
// Chạy: npx vite-node scripts/shot-v100.ts (cần `npm run build` trước;
// script tự bật `vite preview` ở cổng 4173).
import { spawn, type ChildProcess } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import {
  chaosRandomStep,
  createInitialState,
  type GameState,
  type PieceState,
  type Side,
} from '../src/engine';

const OUT = `${process.env.HOME}/workspace/beastmorph-screenshots`;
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

const LG = (
  slug: string,
  side: Side,
  c: number,
  r: number,
  lifetimeLeft: number,
): PieceState => ({
  id: `${side}:legend:${slug}`,
  slug,
  side,
  kind: 'legend',
  c,
  r,
  lifetimeLeft,
  skillsUsed: {},
  summonedPly: -1,
});

/** Hạt giống cho mặt ngửa + hiệu ứng thứ ba (Nuốt kẻ mạnh). */
function seedHeadsStrong(): number {
  for (let seed = 1; seed < 200000; seed++) {
    const a = chaosRandomStep(seed);
    if (a.value >= 0.5) continue;
    const b = chaosRandomStep(a.state);
    if (Math.floor(b.value * 6) === 2) return seed;
  }
  throw new Error('không tìm thấy hạt giống');
}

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

function flipState(): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    pieces: [
      LG('de-giang', 'm', 4, 7, 7),
      N('m:voi:1', 'voi', 'm', 0, 10),
      N('o:bao:1', 'bao', 'o', 8, 2),
      N('o:cho:1', 'cho', 'o', 8, 3),
      N('o:voi:1', 'voi', 'o', 0, 0),
    ],
    turn: 'm',
    rngState: seedHeadsStrong(),
    summonedSpecies: { m: ['de-giang'], o: [] },
  };
}

function mythicLockState(): GameState {
  const base = createInitialState('than-thoai');
  return {
    ...base,
    pieces: [N('m:voi:1', 'voi', 'm', 0, 12), N('o:voi:1', 'voi', 'o', 0, 0)],
    spirit: { m: 30, o: 0 },
    turn: 'm',
  };
}

function drawerState(): GameState {
  const base = createInitialState('than-thoai');
  return {
    ...base,
    pieces: [
      N('m:ho:1', 'ho', 'm', 3, 11),
      N('m:voi:1', 'voi', 'm', 0, 12),
      N('o:voi:1', 'voi', 'o', 0, 0),
    ],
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

async function main(): Promise<void> {
  const server: ChildProcess = spawn(
    'npx',
    ['vite', 'preview', '--port', '4173', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  );
  try {
    await waitServer('http://localhost:4173/');
    const browser = await chromium.launch();

    // ——— 1) Giáng Lâm Hỗn Mang: các chặng chào sân + nuốt quân kề ———
    const page = await openState(browser, summonState(), { width: 1366, height: 768 });
    const slotCount = await page.$$eval('#legendSlots .lgslot', (els) => els.length);
    const dgSlot = await page.$eval(
      '#legendSlots .lgslot[data-species="de-giang"]',
      (el) => el.textContent?.replace(/\s+/g, ' ').trim(),
    );
    console.log(`THẺ THẦN THÚ: ${slotCount} thẻ (kỳ vọng 11) · thẻ Đế Giang="${dgSlot}"`);
    await page.click('#legendSlots .lgslot[data-species="de-giang"]');
    await sleep(400);
    await page.click('.cell[data-c="1"][data-r="9"]');
    await sleep(300);
    const veil = await page.$('.chaos-veil');
    const mist = await page.$('.chaos-mist');
    const bannerEarly = await page.$eval('#sbanner', (el) => ({
      cls: el.className,
      text: el.textContent?.replace(/\s+/g, ' ').trim(),
      opacity: getComputedStyle(el).opacity,
    }));
    console.log(
      `GIÁNG LÂM chặng đầu: veil=${!!veil} sương=${!!mist} thẻ tên=${JSON.stringify(bannerEarly)}`,
    );
    await page.screenshot({ path: `${OUT}/v100-giang-lam-early.png` });
    await sleep(420);
    const orifices = await page.$$eval('.chaos-orifice', (els) => els.length);
    const tokMid = await page.$('.cell[data-c="1"][data-r="9"] .tok[data-piece="de-giang"]');
    console.log(`GIÁNG LÂM ngưng tụ: token=${!!tokMid} điểm sáng=${orifices} (kỳ vọng 7)`);
    await page.screenshot({ path: `${OUT}/v100-giang-lam-condense.png` });
    await sleep(1700);
    const tokAfter = await page.$('.cell[data-c="1"][data-r="9"] .tok[data-piece="de-giang"]');
    const hoAfter = await page.$('.tok[data-piece="ho"][data-side="o"]');
    const overlayAfter = await page.$('.chaos-veil,.chaos-mist,.chaos-skip');
    const log1 = await page.$eval('#movelog', (el) => el.textContent ?? '');
    console.log(
      `SAU GIÁNG LÂM: Đế Giang trên bàn=${!!tokAfter} · Hổ địch kề bị nuốt=${!hoAfter} · overlay còn=${!!overlayAfter} · nhật ký nuốt=${log1.includes('bị Đế Giang nuốt chửng')}`,
    );
    await page.screenshot({ path: `${OUT}/v100-de-giang-on-board.png` });
    await page.close();

    // ——— 2) Tự phân giải bằng nút skillbar (state dựng sẵn, hạt giống cố định) ———
    const page2 = await openState(browser, flipState(), { width: 1366, height: 768 });
    const flipBtn = await page2.$('#skillbar button[data-skill="hon-mang"]');
    const skillHint = await page2.$eval('#skillbar', (el) =>
      el.textContent?.replace(/\s+/g, ' ').trim(),
    );
    console.log(`CỔNG LƯỢT: nút phân giải=${!!flipBtn} · skillbar="${skillHint}"`);
    await page2.screenshot({ path: `${OUT}/v100-chaos-gate-skillbar.png` });
    await page2.click('#skillbar button[data-skill="hon-mang"]');
    await sleep(900);
    const baoAfter = await page2.$('.tok[data-piece="bao"][data-side="o"]');
    const choAfter = await page2.$('.tok[data-piece="cho"][data-side="o"]');
    const log2 = await page2.$eval('#movelog', (el) => el.textContent ?? '');
    const banner2 = await page2.$eval('#tfbText', (el) => el.textContent).catch(() => '');
    console.log(
      `PHÂN GIẢI: Báo địch cấp5 mất=${!baoAfter} · Chó cấp4 còn=${!!choAfter} · banner="${banner2}" · nhật ký mặt ngửa=${log2.includes('mặt ngửa')}`,
    );
    await page2.screenshot({ path: `${OUT}/v100-chaos-flip-result.png` });
    await page2.close();

    // ——— 3) Thần Thoại trước điểm chuyển: thẻ Đế Giang khóa cổ thần ———
    const page3 = await openState(browser, mythicLockState(), { width: 1366, height: 768 });
    const lockText = await page3.$eval(
      '#legendSlots .lgslot[data-species="de-giang"]',
      (el) => el.textContent?.replace(/\s+/g, ' ').trim(),
    );
    console.log(`KHÓA CỔ THẦN Thần Thoại: thẻ="${lockText}"`);
    await page3.screenshot({ path: `${OUT}/v100-mythic-ancient-lock.png` });
    await page3.close();

    // ——— 4) Drawer desktop 1366×600 trên bàn Thần Thoại + nút ⓘ + đi quân ———
    const page4 = await openState(browser, drawerState(), { width: 1366, height: 600 });
    const infoBefore = await page4.$eval('#infoBtn', (el) => ({
      hidden: (el as HTMLButtonElement).hidden,
      disabled: (el as HTMLButtonElement).disabled,
    }));
    await page4.click('.cell[data-c="3"][data-r="11"] .tok');
    await sleep(600);
    const drawerInfo = await page4.evaluate(() => {
      const drawer = document.querySelector('.drawer') as HTMLElement;
      const board = document.querySelector('#board') as HTMLElement;
      const d = drawer.getBoundingClientRect();
      const b = board.getBoundingClientRect();
      return {
        open: drawer.classList.contains('open'),
        drawerLeft: Math.round(d.left),
        drawerRight: Math.round(d.right),
        drawerBottom: Math.round(d.bottom),
        boardRight: Math.round(b.right),
        bodyClass: document.body.classList.contains('drawer-open'),
      };
    });
    console.log(
      `DRAWER 1366×600: nút ⓘ trước=${JSON.stringify(infoBefore)} · ${JSON.stringify(drawerInfo)} (bàn phải nằm trái drawer)`,
    );
    await page4.screenshot({ path: `${OUT}/v100-drawer-desktop-1366x600.png` });
    await page4.click('#infoBtn');
    await sleep(350);
    const closedByInfo = await page4.$eval('.drawer', (el) => !el.classList.contains('open'));
    const stillSelected = await page4.$eval(
      '.cell[data-c="3"][data-r="11"] .tok',
      (el) => el.classList.contains('sel'),
    );
    await page4.click('#infoBtn');
    await sleep(350);
    const reopened = await page4.$eval('.drawer', (el) => el.classList.contains('open'));
    console.log(
      `NÚT ⓘ: đóng=${closedByInfo} · vẫn chọn quân=${stillSelected} · mở lại=${reopened}`,
    );
    // Click ô đích khi drawer mở → đi quân + drawer đóng.
    await page4.click('.cell[data-c="3"][data-r="10"]');
    await sleep(800);
    const hoMoved = await page4.$('.cell[data-c="3"][data-r="10"] .tok[data-piece="ho"]');
    const drawerAfterMove = await page4.$eval('.drawer', (el) => el.classList.contains('open'));
    console.log(`ĐI QUÂN KHI DRAWER MỞ: Hổ tới (3,10)=${!!hoMoved} · drawer còn mở=${drawerAfterMove}`);
    await page4.screenshot({ path: `${OUT}/v100-drawer-after-move.png` });

    // ——— 5) Cẩm nang 1366×600: Đế Giang bí mật + hai thanh + Thần Thoại ———
    await page4.click('#bookBtn');
    await sleep(700);
    const bookInfo = await page4.evaluate(() => {
      const box = document.querySelector('.book-box') as HTMLElement;
      const r = box.getBoundingClientRect();
      const card = box.querySelector('[data-legend="de-giang"]');
      const res = box.querySelector('.book-pane[data-pane="resources"]');
      const mythic = box.querySelector('.book-pane[data-pane="than-thoai"]');
      return {
        h: Math.round(r.height),
        bottom: Math.round(r.bottom),
        cards: box.querySelectorAll('.book-pane[data-pane="legend"] .bk-card').length,
        dgCard: card?.textContent?.replace(/\s+/g, ' ').trim(),
        resHasCaps: !!res?.textContent?.includes('TRẦN 12⚡') && !!res?.textContent?.includes('TRẦN 30🔮'),
        mythicName: !!mythic?.textContent?.includes('Đế Giang (Hỗn Độn)'),
        mythicSlugLeak: !!mythic?.textContent?.includes('hon-don'),
      };
    });
    console.log(`CẨM NANG 1366×600: ${JSON.stringify(bookInfo)}`);
    await page4.screenshot({ path: `${OUT}/v100-book-legends-1366x600.png` });
    await page4.click('.book-tab[data-tab="resources"]');
    await sleep(500);
    await page4.screenshot({ path: `${OUT}/v100-book-resources-1366x600.png` });
    await page4.close();

    // ——— 6) Khổ hẹp 390×844: chạm chọn không mở, ⓘ mở bottom sheet, nhấn giữ mở ———
    const page5 = await openState(browser, drawerState(), { width: 390, height: 844 });
    await page5.click('.cell[data-c="3"][data-r="11"] .tok');
    await sleep(450);
    const tapOpened = await page5.$eval('.drawer', (el) => el.classList.contains('open'));
    await page5.click('#infoBtn');
    await sleep(500);
    const sheet = await page5.evaluate(() => {
      const drawer = document.querySelector('.drawer') as HTMLElement;
      const r = drawer.getBoundingClientRect();
      const body = drawer.querySelector('.drawer-body') as HTMLElement;
      return {
        open: drawer.classList.contains('open'),
        h: Math.round(r.height),
        maxH: Math.round(window.innerHeight * 0.58),
        bottom: Math.round(r.bottom),
        scrollable: body.scrollHeight >= body.clientHeight,
      };
    });
    console.log(`MOBILE 390×844: chạm mở drawer=${tapOpened} (kỳ vọng false) · bottom sheet=${JSON.stringify(sheet)}`);
    await page5.screenshot({ path: `${OUT}/v100-drawer-mobile-sheet.png` });
    await page5.click('#infoBtn');
    await sleep(400);
    // Nhấn giữ quân địch xem thông tin (hành vi mobile giữ nguyên).
    await page5.evaluate(() => {
      const tok = document.querySelector(
        '.cell[data-c="0"][data-r="0"] .tok',
      ) as HTMLElement;
      tok.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 60, clientY: 120 }));
    });
    await sleep(620);
    await page5.evaluate(() => {
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 60, clientY: 120 }));
      const tok = document.querySelector(
        '.cell[data-c="0"][data-r="0"] .tok',
      ) as HTMLElement;
      tok.click();
    });
    await sleep(450);
    const longPress = await page5.evaluate(() => {
      const drawer = document.querySelector('.drawer') as HTMLElement;
      return { open: drawer.classList.contains('open'), text: drawer.querySelector('h2')?.textContent };
    });
    console.log(`MOBILE nhấn giữ quân địch: ${JSON.stringify(longPress)}`);
    await page5.screenshot({ path: `${OUT}/v100-drawer-mobile-longpress.png` });
    await page5.close();

    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill('SIGTERM');
  }
}

await main();
