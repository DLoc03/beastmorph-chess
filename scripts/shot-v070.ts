// Kiểm chứng trình duyệt thật v0.7.0 — chế độ THẦN THOẠI (PLAN-v070 mục K):
// 1) Hộp thoại Ván mới ở viewport 1366×600: có radio Thần Thoại, dialog
//    không vượt chiều cao khung nhìn (cuộn nội dung bên trong).
// 2) Vào ván Thần Thoại 2 người cùng máy: bàn 11×13 (143 ô, class mythic),
//    24 quân, cụm rừng hiện trên bàn, thẻ Rồng KHÓA cổ thần.
// 3) Ghế Xanh đi 1 nước bằng CLICK; ghế Đỏ đi 1 nước bằng KÉO–THẢ — cả hai
//    đều phải ghi vào nhật ký nước đi (bàn hiển thị từ phía người chơi).
// 4) State dựng sẵn qua ?bmstate=: thần thú hết hạn → ĐIỂM CHUYỂN hiện
//    trong nhật ký + thẻ Rồng mở khóa.
// Chạy: npx vite-node scripts/shot-v070.ts (cần `npm run build` trước;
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

function stagedState(): GameState {
  const base = createInitialState('than-thoai');
  const pieces: PieceState[] = [
    {
      id: 'm:legend:rua',
      slug: 'rua-co-dai',
      side: 'm' as Side,
      kind: 'legend' as const,
      c: 1,
      r: 11,
      lifetimeLeft: 1, // hết hạn ngay cuối lượt Xanh này → ĐIỂM CHUYỂN
      capturesUsed: 0,
      skillsUsed: {},
      summonedPly: -1,
    },
    { id: 'm:cho:1', slug: 'cho', side: 'm' as Side, kind: 'normal' as const, c: 3, r: 9 },
    { id: 'o:cho:1', slug: 'cho', side: 'o' as Side, kind: 'normal' as const, c: 0, r: 2 },
  ];
  return { ...base, pieces, spirit: { m: 0, o: 0 }, turn: 'm', escalated: false };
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

    // ——— Phần 1+2+3: hộp thoại 1366×600 → ván Thần Thoại → click + kéo ———
    const page = await browser.newPage({ viewport: { width: 1366, height: 600 } });
    await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
    await sleep(900);
    const dlg = await page.$eval('#ngdlg', (el) => {
      const r = el.getBoundingClientRect();
      return { h: r.height, hidden: (el as HTMLElement).hidden };
    });
    const hasRadio = await page.$('input[name="ng-mode"][value="than-thoai"]');
    console.log(
      `DIALOG 1366×600: hiện=${!dlg.hidden} · cao=${Math.round(dlg.h)}px (khung 600) · radio Thần Thoại=${!!hasRadio}`,
    );
    await page.screenshot({ path: `${OUT}/v070-dialog-1366x600.png` });
    await page.check('input[name="ng-mode"][value="than-thoai"]');
    // 2 người cùng máy — cả hai ghế đều là người (radio ng-opp nằm trong thẻ
    // modecard ẩn trực quan nên đặt checked bằng JS; game.ts đọc :checked
    // lúc bấm Bắt đầu)
    await page.evaluate(() => {
      const el = document.querySelector(
        'input[name="ng-opp"][value="human"]',
      ) as HTMLInputElement | null;
      if (el) {
        el.checked = true;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await page.click('#ngStart');
    await sleep(900);
    const boardInfo = await page.$eval('#board', (el) => ({
      mythic: el.classList.contains('mythic'),
      cells: el.querySelectorAll('.cell').length,
      toks: el.querySelectorAll('.tok').length,
    }));
    const forestHtml = await page.$eval(
      '.cell[data-c="3"][data-r="5"]',
      (el) => el.innerHTML.includes('rung'),
    );
    const dragonLocked = await page.$eval(
      '#legendSlots .lgslot[data-species="rong"]',
      (el) => (el as HTMLElement).dataset.locked ?? null,
    );
    console.log(
      `BÀN THẦN THOẠI: mythic=${boardInfo.mythic} · ô=${boardInfo.cells} (kỳ vọng 143) · quân=${boardInfo.toks} (kỳ vọng 24) · ô rừng (3,5) có ảnh rừng=${forestHtml} · Rồng khóa=${dragonLocked} (kỳ vọng 'ancient')`,
    );
    await page.screenshot({ path: `${OUT}/v070-mythic-board.png` });

    // Ghế Xanh: CLICK Chó #2 (3,9) → ô (3,8) — đội hình PLAN mục D
    await page.click('.cell[data-c="3"][data-r="9"] .tok');
    await sleep(400);
    await page.click('.cell[data-c="3"][data-r="8"]');
    await sleep(700);
    const logAfterGreen = await page.$$eval('#movelog li', (els) => els.length);
    const turnAfterGreen = await page.$eval('#turnText', (el) => el.textContent);
    console.log(
      `CLICK ghế Xanh: nhật ký=${logAfterGreen} dòng (kỳ vọng ≥1) · lượt kế="${turnAfterGreen}" (kỳ vọng nhắc Đỏ)`,
    );

    // Ghế Đỏ: KÉO–THẢ Chó #2 (7,3) → (7,4)
    const tok = page.locator('.cell[data-c="7"][data-r="3"] .tok');
    const cell = page.locator('.cell[data-c="7"][data-r="4"]');
    const tb = await tok.boundingBox();
    const cb = await cell.boundingBox();
    if (!tb || !cb) throw new Error('Không lấy được khung token/ô để kéo');
    await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
    await page.mouse.down();
    await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2, { steps: 14 });
    await page.mouse.up();
    await sleep(700);
    const logAfterRed = await page.$$eval('#movelog li', (els) => els.length);
    console.log(
      `KÉO–THẢ ghế Đỏ: nhật ký=${logAfterRed} dòng (kỳ vọng ≥2)`,
    );
    await page.screenshot({ path: `${OUT}/v070-mythic-after-moves.png` });
    await page.close();

    // ——— Phần 4: điểm chuyển qua ?bmstate= ———
    const b64 = Buffer.from(JSON.stringify(stagedState()), 'utf8').toString('base64');
    const page2 = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    await page2.goto(`http://localhost:4173/?bmstate=${encodeURIComponent(b64)}`, {
      waitUntil: 'networkidle',
    });
    await sleep(900);
    await page2.click('#ngCancel');
    await sleep(400);
    await page2.click('.cell[data-c="3"][data-r="9"] .tok');
    await sleep(400);
    await page2.click('.cell[data-c="3"][data-r="8"]');
    await sleep(900);
    const logText = await page2.$eval('#movelog', (el) => el.textContent ?? '');
    const dragonLocked2 = await page2.$eval(
      '#legendSlots .lgslot[data-species="rong"]',
      (el) => (el as HTMLElement).dataset.locked ?? null,
    );
    console.log(
      `ĐIỂM CHUYỂN: nhật ký có "ĐIỂM CHUYỂN"=${logText.includes('ĐIỂM CHUYỂN')} · Rồng khóa sau điểm chuyển=${dragonLocked2} (kỳ vọng null)`,
    );
    await page2.screenshot({ path: `${OUT}/v070-escalation.png` });
    await page2.close();
    await browser.close();
    console.log('SCREENSHOTS:', OUT);
  } finally {
    server.kill('SIGTERM');
  }
}

await main();
