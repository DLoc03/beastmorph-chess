// Kiểm chứng trình duyệt thật v0.8.0 — ĐỢT THẦN THÚ 2 (Ngưu Lộc + Chim Lạc Việt):
// 1) State dựng sẵn (?bmstate=, Beastmorph, Xanh 30🔮): bấm thẻ Ngưu Lộc →
//    chọn ô xuất hiện (1,9) → rê chuột tâm rừng (4,7) xem trước rừng xanh lá
//    → bấm tâm → rừng 3×3 hiện trên bàn (9 lớp .forestov) + nhật ký ghi tạo rừng.
// 2) State dựng sẵn (Đỏ có Chim Lạc Việt + Mèo): chọn Chim Lạc → nút Dịch
//    chuyển → chọn quân Mèo → chọn ô đích → Mèo tới đích, Chim Lạc biến mất,
//    nhật ký ghi dịch chuyển. Kiểm thanh kỹ năng ở 1366×600 không vượt khung.
// Chạy: npx vite-node scripts/shot-v080.ts (cần `npm run build` trước;
// script tự bật `vite preview` ở cổng 4173).
import { spawn, type ChildProcess } from 'node:child_process';
import { chromium } from 'playwright';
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

function nguuState(): GameState {
  const base = createInitialState('beastmorph');
  return {
    ...base,
    pieces: [
      N('m:meo:1', 'meo', 'm', 4, 7),
      N('m:cho:1', 'cho', 'm', 3, 8),
      N('m:voi:1', 'voi', 'm', 0, 10),
      N('o:voi:1', 'voi', 'o', 0, 0),
      N('o:meo:1', 'meo', 'o', 4, 2),
    ],
    spirit: { m: 30, o: 0 },
    turn: 'm',
  };
}

function chimState(): GameState {
  const base = createInitialState('beastmorph');
  const bird: PieceState = {
    id: 'o:legend:chim',
    slug: 'chim-lac-viet',
    side: 'o',
    kind: 'legend',
    c: 4,
    r: 3,
    lifetimeLeft: 4,
    skillsUsed: {},
    summonedPly: -1,
  };
  return {
    ...base,
    pieces: [
      bird,
      N('o:meo:1', 'meo', 'o', 3, 2),
      N('o:voi:1', 'voi', 'o', 0, 0),
      N('m:voi:1', 'voi', 'm', 0, 10),
      N('m:meo:1', 'meo', 'm', 4, 8),
    ],
    spirit: { m: 0, o: 0 },
    turn: 'o',
    summonedSpecies: { m: [], o: ['chim-lac-viet'] },
  };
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

    // ——— Phần 1: triệu hồi Ngưu Lộc + đặt rừng (1366×768) ———
    const b64a = Buffer.from(JSON.stringify(nguuState()), 'utf8').toString('base64');
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    await page.goto(`http://localhost:4173/?bmstate=${encodeURIComponent(b64a)}`, {
      waitUntil: 'networkidle',
    });
    await sleep(900);
    await page.click('#ngCancel');
    await sleep(400);
    const slotCount = await page.$$eval('#legendSlots .lgslot', (els) => els.length);
    console.log(`THẺ THẦN THÚ: ${slotCount} thẻ (kỳ vọng 8)`);
    await page.click('#legendSlots .lgslot[data-species="nguu-loc"]');
    await sleep(400);
    const hint1 = await page.$eval('#skillbar .sk-hint', (el) => el.textContent);
    console.log(`BƯỚC 1 hướng dẫn: "${hint1}"`);
    await page.click('.cell[data-c="1"][data-r="9"]');
    await sleep(400);
    const hint2 = await page.$eval('#skillbar .sk-hint', (el) => el.textContent);
    const centerCount = await page.$$eval('#board .cell.move.tgt', (els) => els.length);
    console.log(`BƯỚC 2 hướng dẫn: "${hint2}" · ô tâm sáng=${centerCount}`);
    // Rê chuột lên tâm (4,7) → xem trước rừng 3×3
    const center = page.locator('.cell[data-c="4"][data-r="7"]');
    const cb = await center.boundingBox();
    if (!cb) throw new Error('Không lấy được khung ô tâm rừng');
    await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
    await sleep(500);
    const previewCount = await page.$$eval('#board .cell.forestprev', (els) => els.length);
    console.log(`XEM TRƯỚC RỪNG: ${previewCount} ô forestprev (kỳ vọng 9)`);
    await page.screenshot({ path: `${OUT}/v080-nguu-forest-preview.png` });
    await page.click('.cell[data-c="4"][data-r="7"]');
    await sleep(2600); // chờ hiệu ứng triệu hồi
    const forestOv = await page.$$eval('#board .forestov', (els) => els.length);
    const deerTok = await page.$('.cell[data-c="1"][data-r="9"] .tok');
    const logA = await page.$eval('#movelog', (el) => el.textContent ?? '');
    console.log(
      `SAU TRIỆU HỒI: lớp rừng=${forestOv} (kỳ vọng 9) · Ngưu Lộc trên bàn=${!!deerTok} · nhật ký có "tạo rừng"=${logA.includes('tạo rừng')}`,
    );
    await page.screenshot({ path: `${OUT}/v080-nguu-forest.png` });
    await page.close();

    // ——— Phần 2: Chim Lạc Việt dịch chuyển (1366×600 — quy ước dialog) ———
    const b64b = Buffer.from(JSON.stringify(chimState()), 'utf8').toString('base64');
    const page2 = await browser.newPage({ viewport: { width: 1366, height: 600 } });
    await page2.goto(`http://localhost:4173/?bmstate=${encodeURIComponent(b64b)}`, {
      waitUntil: 'networkidle',
    });
    await sleep(900);
    await page2.click('#ngCancel');
    await sleep(400);
    await page2.click('.cell[data-c="4"][data-r="3"] .tok');
    await sleep(500);
    const skillBtn = await page2.$('#skillbar button[data-skill="dich-chuyen"]');
    console.log(`NÚT DỊCH CHUYỂN hiện=${!!skillBtn}`);
    await page2.screenshot({ path: `${OUT}/v080-chim-selected-1366x600.png` });
    await page2.click('#skillbar button[data-skill="dich-chuyen"]');
    await sleep(400);
    const hint3 = await page2.$eval('#skillbar .sk-hint', (el) => el.textContent);
    const barBox = await page2.$eval('#skillbar', (el) => {
      const r = el.getBoundingClientRect();
      return { h: r.height, bottom: r.bottom };
    });
    console.log(
      `CHỌN QUÂN hướng dẫn: "${hint3}" · skillbar cao=${Math.round(barBox.h)}px đáy=${Math.round(barBox.bottom)} (khung 600)`,
    );
    await page2.click('.cell[data-c="3"][data-r="2"]');
    await sleep(400);
    const hint4 = await page2.$eval('#skillbar .sk-hint', (el) => el.textContent);
    const destCount = await page2.$$eval('#board .cell.move.tgt', (els) => els.length);
    console.log(`CHỌN ĐÍCH hướng dẫn: "${hint4}" · ô đích sáng=${destCount}`);
    await page2.screenshot({ path: `${OUT}/v080-chim-teleport-targets-1366x600.png` });
    // Đích (4,7): đất trống gần hang Xanh
    await page2.click('.cell[data-c="4"][data-r="7"]');
    await sleep(900);
    const catAtDest = await page2.$('.cell[data-c="4"][data-r="7"] .tok');
    const birdGone = await page2.$('.cell[data-c="4"][data-r="3"] .tok');
    const logB = await page2.$eval('#movelog', (el) => el.textContent ?? '');
    console.log(
      `SAU DỊCH CHUYỂN: Mèo ở đích=${!!catAtDest} · Chim Lạc còn trên bàn=${!!birdGone} (kỳ vọng false) · nhật ký có "Dịch chuyển"=${logB.includes('Dịch chuyển')}`,
    );
    await page2.screenshot({ path: `${OUT}/v080-chim-after-teleport.png` });
    await page2.close();
    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill('SIGTERM');
  }
}

await main();
