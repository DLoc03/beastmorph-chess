// Kiểm chứng trình duyệt thật v0.9.0 — ĐỢT THẦN THÚ 3 (Hồ Ly + Địa Long):
// 1) Triệu hồi Hồ Ly (thẻ thứ 10, huy hiệu đuôi ×3) → Hoán đổi với Mèo địch.
// 2) Địa Long Đào hang (lớp miệng hang A/B) → quân Xanh chui hang → quân Đỏ
//    ăn quân trên miệng hang rồi chui ngược lại (cả hai phe dùng hang).
// 3) Chó ăn Hồ Ly → Đuôi Thế Mạng thoát sang ô kề + băng rôn + nhật ký.
// 4) 1366×600: thanh kỹ năng Hoán đổi + Cẩm nang tab Thần thú (10 thẻ)
//    không vượt khung, cuộn nội bộ.
// Chạy: npx vite-node scripts/shot-v090.ts (cần `npm run build` trước;
// script tự bật `vite preview` ở cổng 4173).
import { spawn, type ChildProcess } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import {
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
  extra: Partial<PieceState> = {},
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
  ...extra,
});

function summonSwapState(): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    pieces: [
      N('m:voi:1', 'voi', 'm', 0, 10),
      N('m:cho:1', 'cho', 'm', 4, 8),
      N('o:voi:1', 'voi', 'o', 0, 0),
      N('o:meo:1', 'meo', 'o', 4, 2),
    ],
    spirit: { m: 30, o: 0 },
    turn: 'm',
  };
}

function digState(): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    pieces: [
      LG('dia-long', 'm', 4, 7, 8),
      N('m:meo:1', 'meo', 'm', 4, 8),
      N('m:voi:1', 'voi', 'm', 0, 10),
      N('o:voi:1', 'voi', 'o', 0, 0),
      N('o:meo:1', 'meo', 'o', 4, 1),
    ],
    turn: 'm',
    summonedSpecies: { m: ['dia-long'], o: [] },
  };
}

function tunnelState(): GameState {
  const base = createInitialState('beastmorph');
  const worm = LG('dia-long', 'm', 0, 9, 8);
  return {
    ...base,
    pieces: [
      worm,
      N('m:meo:1', 'meo', 'm', 4, 8),
      N('m:voi:1', 'voi', 'm', 0, 10),
      N('o:voi:1', 'voi', 'o', 0, 0),
      N('o:meo:1', 'meo', 'o', 4, 1),
    ],
    turn: 'm',
    summonedSpecies: { m: ['dia-long'], o: [] },
    burrows: [
      { legendId: worm.id, side: 'm', a: { c: 4, r: 7 }, b: { c: 4, r: 2 } },
    ],
  };
}

function escapeState(): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    pieces: [
      LG('ho-ly', 'o', 4, 7, 6, { tailsLeft: 3 }),
      N('m:cho:1', 'cho', 'm', 4, 8),
      N('m:voi:1', 'voi', 'm', 0, 10),
      N('o:voi:1', 'voi', 'o', 0, 0),
    ],
    turn: 'm',
    summonedSpecies: { m: [], o: ['ho-ly'] },
  };
}

function dialogState(): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    pieces: [
      LG('ho-ly', 'm', 4, 7, 6, { tailsLeft: 2 }),
      N('m:voi:1', 'voi', 'm', 0, 10),
      N('m:cho:1', 'cho', 'm', 3, 8),
      N('o:voi:1', 'voi', 'o', 0, 0),
      N('o:meo:1', 'meo', 'o', 4, 2),
      N('o:bao:1', 'bao', 'o', 5, 2),
    ],
    turn: 'm',
    summonedSpecies: { m: ['ho-ly'], o: [] },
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

    // ——— Phần 1: triệu hồi Hồ Ly + Hoán đổi (1366×768) ———
    const page = await openState(browser, summonSwapState(), {
      width: 1366,
      height: 768,
    });
    const slotCount = await page.$$eval('#legendSlots .lgslot', (els) => els.length);
    console.log(`THẺ THẦN THÚ: ${slotCount} thẻ (kỳ vọng 10)`);
    await page.click('#legendSlots .lgslot[data-species="ho-ly"]');
    await sleep(400);
    await page.click('.cell[data-c="1"][data-r="9"]');
    await sleep(5200); // chờ hiệu ứng triệu hồi (khóa bàn ~4s)
    const tailBadge = await page.$eval(
      '.cell[data-c="1"][data-r="9"] .tailbadge',
      (el) => el.textContent,
    ).catch(() => null);
    console.log(`SAU TRIỆU HỒI: huy hiệu đuôi="${tailBadge}" (kỳ vọng "đuôi ×3")`);
    await page.screenshot({ path: `${OUT}/v090-ho-ly-summoned.png` });
    // Lượt Đỏ: Mèo (4,2) → (4,3)
    await page.click('.cell[data-c="4"][data-r="2"] .tok');
    await sleep(350);
    await page.click('.cell[data-c="4"][data-r="3"]');
    await sleep(700);
    // Lượt Xanh: chọn Hồ Ly → Hoán đổi → chọn Mèo địch (4,3)
    await page.click('.cell[data-c="1"][data-r="9"] .tok');
    await sleep(500);
    const swapBtn = await page.$('#skillbar button[data-skill="hoan-doi"]');
    console.log(`NÚT HOÁN ĐỔI hiện=${!!swapBtn}`);
    await page.click('#skillbar button[data-skill="hoan-doi"]');
    await sleep(400);
    const hint = await page.$eval('#skillbar .sk-hint', (el) => el.textContent);
    const swapTargets = await page.$$eval('#board .cell.move.tgt', (els) => els.length);
    console.log(`HOÁN ĐỔI hướng dẫn: "${hint}" · ô đích sáng=${swapTargets}`);
    await page.screenshot({ path: `${OUT}/v090-ho-ly-swap-targets.png` });
    await page.click('.cell[data-c="4"][data-r="3"]');
    await sleep(900);
    const foxAt = await page.$('.cell[data-c="4"][data-r="3"] .tok[data-piece="ho-ly"]');
    const catAt = await page.$('.cell[data-c="1"][data-r="9"] .tok[data-piece="meo"]');
    const logA = await page.$eval('#movelog', (el) => el.textContent ?? '');
    console.log(
      `SAU HOÁN ĐỔI: Hồ Ly ở (4,3)=${!!foxAt} · Mèo ở (1,9)=${!!catAt} · nhật ký có "Hoán đổi"=${logA.includes('Hoán đổi')}`,
    );
    await page.screenshot({ path: `${OUT}/v090-ho-ly-after-swap.png` });
    await page.close();

    // ——— Phần 2a: Địa Long đào hang (1366×768) ———
    const page2 = await openState(browser, digState(), {
      width: 1366,
      height: 768,
    });
    await page2.click('.cell[data-c="4"][data-r="7"] .tok');
    await sleep(500);
    const digBtn = await page2.$('#skillbar button[data-skill="dao-hang"]');
    console.log(`NÚT ĐÀO HANG hiện=${!!digBtn}`);
    await page2.click('#skillbar button[data-skill="dao-hang"]');
    await sleep(400);
    const digHint = await page2.$eval('#skillbar .sk-hint', (el) => el.textContent);
    const digTargets = await page2.$$eval('#board .cell.move.tgt', (els) => els.length);
    console.log(`ĐÀO HANG hướng dẫn: "${digHint}" · ô miệng B sáng=${digTargets}`);
    await page2.screenshot({ path: `${OUT}/v090-dia-long-dig-targets.png` });
    await page2.click('.cell[data-c="4"][data-r="2"]');
    await sleep(900);
    const burrowOv = await page2.$$eval('#board .burrowov', (els) =>
      els.map((el) => el.className),
    );
    const logB = await page2.$eval('#movelog', (el) => el.textContent ?? '');
    console.log(
      `SAU ĐÀO HANG: lớp miệng hang=${JSON.stringify(burrowOv)} · nhật ký có "Đào hang"=${logB.includes('Đào hang')}`,
    );
    await page2.screenshot({ path: `${OUT}/v090-dia-long-burrow.png` });
    await page2.close();

    // ——— Phần 2b: chui hang cả hai phe ———
    const page3 = await openState(browser, tunnelState(), {
      width: 1366,
      height: 768,
    });
    const preOv = await page3.$$eval('#board .burrowov', (els) => els.length);
    console.log(`HANG DỰNG SẴN: lớp miệng hang=${preOv} (kỳ vọng 2)`);
    // Xanh: Mèo (4,8) → miệng A (4,7) → chui ra miệng B (4,2)
    await page3.click('.cell[data-c="4"][data-r="8"] .tok');
    await sleep(350);
    await page3.click('.cell[data-c="4"][data-r="7"]');
    await sleep(1100);
    const catGreen = await page3.$('.cell[data-c="4"][data-r="2"] .tok[data-piece="meo"][data-side="m"]');
    const logC = await page3.$eval('#movelog', (el) => el.textContent ?? '');
    console.log(
      `XANH CHUI HANG: Mèo Xanh ở miệng B (4,2)=${!!catGreen} · nhật ký có "chui hang"=${logC.includes('chui hang')}`,
    );
    await page3.screenshot({ path: `${OUT}/v090-tunnel-green.png` });
    // Đỏ: Mèo (4,1) ăn Mèo Xanh trên miệng B (4,2) → chui ra miệng A (4,7)
    await page3.click('.cell[data-c="4"][data-r="1"] .tok');
    await sleep(350);
    await page3.click('.cell[data-c="4"][data-r="2"]');
    await sleep(1100);
    const catRed = await page3.$('.cell[data-c="4"][data-r="7"] .tok[data-piece="meo"][data-side="o"]');
    console.log(`ĐỎ CHUI HANG: Mèo Đỏ ở miệng A (4,7)=${!!catRed}`);
    await page3.screenshot({ path: `${OUT}/v090-tunnel-red.png` });
    await page3.close();

    // ——— Phần 3: Đuôi Thế Mạng ———
    const page4 = await openState(browser, escapeState(), {
      width: 1366,
      height: 768,
    });
    await page4.click('.cell[data-c="4"][data-r="8"] .tok');
    await sleep(350);
    const choTargets = await page4.$$eval('#board .cell.move', (els) =>
      els.map((el) => `${(el as HTMLElement).dataset.c},${(el as HTMLElement).dataset.r}`),
    );
    console.log(`Ô ĐÍCH CỦA CHÓ: ${JSON.stringify(choTargets)} (phải có 4,7 — ăn được Hồ Ly)`);
    await page4.click('.cell[data-c="4"][data-r="7"]');
    await sleep(1100);
    const foxEscaped = await page4.$('.cell[data-c="5"][data-r="7"] .tok[data-piece="ho-ly"]');
    const tailAfter = await page4.$eval(
      '.cell[data-c="5"][data-r="7"] .tailbadge',
      (el) => el.textContent,
    ).catch(() => null);
    const banner = await page4.$eval('#tfbText', (el) => el.textContent).catch(() => '');
    const logD = await page4.$eval('#movelog', (el) => el.textContent ?? '');
    console.log(
      `ĐUÔI THẾ MẠNG: Hồ Ly thoát sang (5,7)=${!!foxEscaped} · huy hiệu="${tailAfter}" · băng rôn="${banner}" · nhật ký có "cắt đuôi"=${logD.includes('cắt đuôi')}`,
    );
    await page4.screenshot({ path: `${OUT}/v090-tail-escape.png` });
    await page4.close();

    // ——— Phần 4: dialog 1366×600 — skillbar Hoán đổi + Cẩm nang ———
    const page5 = await openState(browser, dialogState(), {
      width: 1366,
      height: 600,
    });
    await page5.click('.cell[data-c="4"][data-r="7"] .tok');
    await sleep(500);
    await page5.click('#skillbar button[data-skill="hoan-doi"]');
    await sleep(400);
    const barBox = await page5.$eval('#skillbar', (el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, h: r.height, bottom: r.bottom };
    });
    console.log(
      `SKILLBAR 1366×600: top=${Math.round(barBox.top)} cao=${Math.round(barBox.h)} đáy=${Math.round(barBox.bottom)} (khung 600)`,
    );
    await page5.screenshot({ path: `${OUT}/v090-swap-skillbar-1366x600.png` });
    // Ngăn thông tin quân (desktop tự mở khi chọn) che một phần thanh kỹ
    // năng ở khung 600 — đóng ngăn trước rồi mới bấm Hủy/Cẩm nang.
    await page5.evaluate(() => {
      document.querySelector<HTMLElement>('.drawer-close')?.click();
    });
    await sleep(300);
    await page5.click('#skillbar button'); // Hủy chọn đích (nút đầu trong skillbar lúc targeting)
    await sleep(300);
    await page5.click('#bookBtn');
    await sleep(700);
    const bookInfo = await page5.$eval('.book-box', (el) => {
      const r = el.getBoundingClientRect();
      const body = el.querySelector('.book-body') as HTMLElement;
      return {
        h: r.height,
        bottom: r.bottom,
        scrollable: body.scrollHeight > body.clientHeight,
        cards: el.querySelectorAll('.book-pane.on .bk-card').length,
      };
    });
    console.log(
      `CẨM NANG 1366×600: hộp cao=${Math.round(bookInfo.h)} đáy=${Math.round(bookInfo.bottom)} cuộn nội bộ=${bookInfo.scrollable} thẻ thần thú=${bookInfo.cards} (kỳ vọng 10)`,
    );
    await page5.screenshot({ path: `${OUT}/v090-book-legends-1366x600.png` });
    await page5.close();

    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill('SIGTERM');
  }
}

await main();
