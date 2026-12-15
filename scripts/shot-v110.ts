// Kiểm chứng trình duyệt thật v0.11.0 — mức máy Cao thủ:
// - Hộp thoại ván mới có radio Cao thủ, chọn được, nhớ lựa chọn sau reload.
// - Bắt đầu Người vs Máy (Cao thủ), đi một nước, máy nghĩ ("Máy đang nghĩ…")
//   rồi trả nước trong ngân sách; nhãn mức hiện trên thanh trạng thái.
// - Mobile 390×844: hộp thoại mức máy không tràn.
// Chạy: npx vite-node scripts/shot-v110.ts (tự dựng vite dev cổng 5177)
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

async function statusText(page: Page): Promise<string> {
  return page.evaluate(() => document.body.innerText.slice(0, 4000));
}

async function main(): Promise<void> {
  const server: ChildProcess = spawn('npx', ['vite', '--port', '5177', '--strictPort'], {
    cwd: process.cwd(),
    stdio: 'ignore',
  });
  try {
    await waitServer('http://localhost:5177/');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1366, height: 600 } });
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    await page.goto('http://localhost:5177/', { waitUntil: 'networkidle' });
    await sleep(1000);

    // Hộp thoại ván mới mở sẵn lúc vào trang; chọn Người vs Máy + Cao thủ.
    await page.evaluate(() => (document.querySelector('input[name="ng-opp"][value="bot"]') as HTMLInputElement).click());
    await sleep(300);
    const hasCaoThu = await page.evaluate(
      () => !!document.querySelector('input[name="ng-level"][value="cao-thu"]'),
    );
    console.log('radio Cao thủ tồn tại:', hasCaoThu);
    await page.evaluate(() => (document.querySelector('input[name="ng-level"][value="cao-thu"]') as HTMLInputElement).click());
    await sleep(300);
    await page.screenshot({ path: `${OUT}/v110-dialog-cao-thu-desktop.png` });
    await page.click('#ngStart');
    await sleep(800);
    let text = await statusText(page);
    console.log('nhãn mức Cao thủ trên thanh trạng thái:', text.includes('Cao thủ'));

    // Đi một nước Xanh: Chuột (1,8) tiến lên (1,7) — bấm quân rồi bấm ô đích.
    const clickCell = async (c: number, r: number): Promise<void> => {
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
      await sleep(400);
    };
    await clickCell(7, 8);
    await clickCell(7, 7);
    // Chờ máy nghĩ + trả nước (ngân sách Cao thủ tối đa ~4 giây).
    let sawThinking = false;
    const t0 = Date.now();
    for (let i = 0; i < 40; i++) {
      text = await statusText(page);
      if (text.includes('Máy đang nghĩ')) sawThinking = true;
      if (sawThinking && text.includes('Lượt của Xanh')) break;
      await sleep(400);
    }
    console.log('thấy chỉ báo Máy đang nghĩ:', sawThinking);
    console.log('máy trả nước sau ~ms:', Date.now() - t0);
    await page.screenshot({ path: `${OUT}/v110-cao-thu-tra-nuoc-desktop.png` });

    // Reload: mức Cao thủ phải được nhớ trong hộp thoại.
    await page.reload({ waitUntil: 'networkidle' });
    await sleep(1000);
    await page.evaluate(() => (document.querySelector('input[name="ng-opp"][value="bot"]') as HTMLInputElement).click());
    await sleep(300);
    const remembered = await page.evaluate(
      () =>
        (document.querySelector('input[name="ng-level"][value="cao-thu"]') as HTMLInputElement)
          .checked,
    );
    console.log('nhớ lựa chọn Cao thủ sau reload:', remembered);

    // Mobile: hộp thoại mức máy không tràn ngang.
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    mobile.on('pageerror', (e) => console.log('PAGEERROR mobile', e.message));
    await mobile.goto('http://localhost:5177/', { waitUntil: 'networkidle' });
    await sleep(1000);
    await mobile.evaluate(() => (document.querySelector('input[name="ng-opp"][value="bot"]') as HTMLInputElement).click());
    await sleep(300);
    const overflow = await mobile.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    console.log('mobile tràn ngang (px):', overflow);
    await mobile.screenshot({ path: `${OUT}/v110-dialog-cao-thu-mobile.png` });

    // ---- Bản vá cân bằng: Địa Long đào chọn cả hai miệng + Hồ Ly
    // hoán đổi chỉ đồng minh (thế cờ dựng qua ?bmstate=).
    const N = (slug: string, side: Side, c: number, r: number): PieceState => ({
      id: `${side}:${slug}:${c},${r}`, slug, side, kind: 'normal', c, r,
    });
    const L = (slug: string, side: Side, c: number, r: number): PieceState => ({
      id: `${side}:legend:${slug}`, slug, side, kind: 'legend', c, r,
      lifetimeLeft: 6, summonedPly: -99, skillsUsed: {},
      ...(slug === 'ho-ly' ? { tailsLeft: 3 } : {}),
    });
    const state: GameState = {
      ...createInitialState('beastmorph'),
      turn: 'm',
      pieces: [
        L('dia-long', 'm', 4, 8),
        L('ho-ly', 'm', 6, 8),
        N('voi', 'm', 0, 10),
        N('meo', 'm', 8, 10),
        N('voi', 'o', 0, 0),
        N('su-tu', 'o', 6, 1),
      ],
    };
    const b64 = Buffer.from(JSON.stringify(state), 'utf8').toString('base64');
    const bal = await browser.newPage({ viewport: { width: 1366, height: 600 } });
    bal.on('pageerror', (e) => console.log('PAGEERROR balance', e.message));
    await bal.goto(`http://localhost:5177/?bmstate=${encodeURIComponent(b64)}`, {
      waitUntil: 'networkidle',
    });
    await sleep(900);
    await bal.click('#ngCancel').catch(() => undefined);
    await sleep(350);
    const clickBal = async (c: number, r: number): Promise<void> => {
      await bal.evaluate(
        ([cc, rr]) => {
          const cell = document.querySelector(
            `.cell[data-c="${cc}"][data-r="${rr}"]`,
          ) as HTMLElement;
          const tok = cell.querySelector(':scope > .tok') as HTMLElement | null;
          (tok ?? cell).click();
        },
        [c, r],
      );
      await sleep(450);
    };
    // Chọn Địa Long (4,8) → Đào hang → bước chọn miệng VÀO.
    await clickBal(4, 8);
    await bal.click('button[data-skill="dao-hang"]');
    await sleep(450);
    let balText = await bal.evaluate(() => document.body.innerText);
    console.log('bước chọn miệng vào:', balText.includes('Chọn miệng hang VÀO'));
    await bal.screenshot({ path: `${OUT}/v110-dao-hang-mieng-vao.png` });
    // Chọn miệng vào (0,8) → bước chọn miệng ĐÍCH, đào đích (3,1).
    await clickBal(0, 8);
    balText = await bal.evaluate(() => document.body.innerText);
    console.log('bước chọn miệng đích:', balText.includes('Chọn miệng hang ĐÍCH'));
    await bal.screenshot({ path: `${OUT}/v110-dao-hang-mieng-dich.png` });
    await clickBal(3, 1);
    await sleep(600);
    balText = await bal.evaluate(() => document.body.innerText);
    console.log('thông báo đào hang hai miệng:', balText.includes('miệng vào (0,8)'));

    // Hồ Ly: thế mới, chọn Hồ Ly → Hoán Đổi chỉ sáng đồng minh.
    const state2: GameState = { ...state, turn: 'm' };
    const b642 = Buffer.from(JSON.stringify(state2), 'utf8').toString('base64');
    await bal.goto(`http://localhost:5177/?bmstate=${encodeURIComponent(b642)}`, {
      waitUntil: 'networkidle',
    });
    await sleep(900);
    await bal.click('#ngCancel').catch(() => undefined);
    await sleep(350);
    await clickBal(6, 8);
    await bal.click('button[data-skill="hoan-doi"]');
    await sleep(450);
    balText = await bal.evaluate(() => document.body.innerText);
    console.log('chỉ dẫn hoán đổi đồng minh:', balText.includes('ĐỒNG MINH'));
    const tgtCells = await bal.evaluate(() =>
      [...document.querySelectorAll('.cell.tgt')].map(
        (el) => `${el.getAttribute('data-c')},${el.getAttribute('data-r')}`,
      ),
    );
    console.log('ô hoán đổi sáng (chỉ quân nhà):', tgtCells.join(' '));
    await bal.screenshot({ path: `${OUT}/v110-hoan-doi-dong-minh.png` });
    await browser.close();
  } finally {
    server.kill();
  }
}

void main();
