// ============================================================
// CẨM NANG QUÂN CỜ (v0.2) — modal mở từ màn hình mở đầu và nút sách (Lucide
// book-open) ở thanh trên trong ván. 3 tab: Quân thường / Biến hình / Thần thú.
// Nội dung đọc từ config/rules.json (số liệu) + pieceInfo.ts (phần chữ) nên
// luôn khớp luật engine hiện tại. Style ở board.css (khối .book-*).
// ============================================================

import { createIcons, icons } from 'lucide';
import { elementName, rules } from './rules';
import {
  DESCRIPTIONS,
  LEGEND_NOTES,
  LEGEND_SKILLS,
  TRANSFORM_GLYPHS,
  TRANSFORM_MOVES,
  TRANSFORM_NOTES,
  TRANSFORM_SHORT_NAMES,
  captureNotes,
  pieceImage,
} from './pieceInfo';

export type BookTab = 'normal' | 'transform' | 'legend' | 'than-thoai';

export interface BookModal {
  element: HTMLElement;
  open: (tab?: BookTab) => void;
  close: () => void;
  readonly isOpen: boolean;
}

/**
 * v0.5 — Dải CHUỖI CẤP ĐỘ ở đầu tab Quân thường: thứ hạng ăn quân 8 → 1
 * ("Voi > Sư tử > … > Chuột", kèm số cấp), dựng từ rules.pieces xếp theo
 * rank giảm dần nên luôn khớp số liệu engine. (Ngoại lệ Chuột ăn Voi có ghi
 * chú riêng ở thẻ Chuột bên dưới.)
 */
function rankChain(): string {
  const items = Object.values(rules.pieces)
    .sort((a, b) => b.rank - a.rank)
    .map(
      (d) =>
        `<span class="bk-rc-item">${d.name}<span class="bk-rc-rank">${d.rank}</span></span>`,
    )
    .join('<span class="bk-rc-sep">&gt;</span>');
  return `<div class="bk-rankchain"><div class="bk-rc-label">CHUỖI CẤP ĐỘ — CẤP CAO ĂN CẤP THẤP</div><div class="bk-rc-row">${items}</div></div>`;
}

function normalPane(): string {
  const cards = Object.entries(rules.pieces)
    .map(([slug, def]) => {
      const notes = captureNotes(slug)
        .slice(1) // bỏ ghi chú bẫy chung (đã có ở luật chung cuối tab)
        .map((n) => `<p class="bk-note">${n}</p>`)
        .join('');
      return `<div class="bk-card">
        <div class="bk-top"><img alt="${def.name}" src="${pieceImage(slug, 'm', false)}">
        <div><h4>${def.name}</h4><div class="bk-meta"><span class="bk-chip gold">Cấp ${def.rank}</span></div></div></div>
        <p>${DESCRIPTIONS[slug] ?? ''}</p>${notes}
      </div>`;
    })
    .join('');
  return `${rankChain()}
    <div class="bk-grid species">${cards}</div>
    <div class="bk-common"><b>Luật chung:</b> mỗi lượt đi 1 ô ngang/dọc (trừ Sư tử/Hổ nhảy sông).
    Cấp cao ăn cấp thấp hoặc bằng cấp; quân đứng trên <b>Bẫy</b> của địch bị tính là cấp 0.
    Không quân nào được vào Hang của chính mình — đưa quân vào <b>Hang đối phương</b> là thắng.</div>`;
}

function transformPane(): string {
  const cards = Object.entries(rules.transform.tiers)
    .map(
      ([key, tier]) => `<div class="bk-card">
        <div class="bk-top"><div class="bk-glyph">${TRANSFORM_GLYPHS[key] ?? '?'}</div>
        <div><h4>${TRANSFORM_SHORT_NAMES[key] ?? tier.name}</h4>
        <div class="bk-meta"><span class="bk-chip gold">⚡ ${tier.cost}</span></div></div></div>
        <p>${TRANSFORM_MOVES[key] ?? ''}</p>
      </div>`,
    )
    .join('');
  const notes = TRANSFORM_NOTES.map((n) => `<p class="bk-note">${n}</p>`).join('');
  return `<div class="bk-common warn"><b>Đã loại khỏi biến hình:</b> Mã cờ tướng, Hậu và Voi tướng — dư thừa so với Mã / Tượng / Xe. Kim Tướng rút khỏi danh sách từ v0.5 (luật đi của Kim vẫn áp dụng cho ván đang dở).</div>
    <div class="bk-grid">${cards}
      <div class="bk-card bk-tfdemo">
        <div class="bk-tfbanner">Mèo của Xanh biến hình thành XE (cờ vua)!<small>THÔNG BÁO BIẾN HÌNH — HIỆN TRÊN MÀN HÌNH MỖI KHI CÓ NGƯỜI BIẾN HÌNH</small></div>
        <p>Quân sau biến hình mang <b>huy hiệu + nhãn quân đích</b> ngay trên token (vd ♜ XE) để ai cũng nhận ra nó vừa hóa thành quân gì.</p>
      </div>
    </div>${notes}`;
}

function legendPane(): string {
  const cards = Object.entries(rules.legends)
    .map(([slug, def]) => {
      const skills = (LEGEND_SKILLS[slug] ?? []).map((s) => `<p>${s}</p>`).join('');
      return `<div class="bk-card">
        <div class="bk-top"><img alt="${def.name}" src="${pieceImage(slug, 'm', true)}">
        <div><h4>${def.name}</h4><div class="bk-meta">
          <span class="bk-chip sp">🔮 ${def.cost}</span>
          <span class="bk-chip">Hệ ${elementName(def.element)}</span>
          <span class="bk-chip gold">Tồn tại: ${def.lifetime} lượt</span>
        </div></div></div>
        ${skills}
      </div>`;
    })
    .join('');
  const notes = LEGEND_NOTES.map((n) => `<p class="bk-note">${n}</p>`).join('');
  return `<div class="bk-grid">${cards}</div>
    <div class="bk-common warn"><b>Luật chung thần thú:</b> thần thú <b>không phân cấp</b> —
    hơn thua nằm ngay trong năng lực riêng của từng loài. Trong phạm vi tấn công, thần thú ăn được mọi quân thường và ăn lẫn nhau;
    năng lực của chúng <b>có thể hại cả quân mình</b> — hãy cân nhắc trước khi dùng.</div>${notes}`;
}

/** Tạo modal Cẩm nang (mặc định đang đóng, gắn vào body khi tạo). */
/**
 * v0.7.0 — Pane CHẾ ĐỘ THẦN THOẠI: khung bàn lớn, rừng tự nhiên, hai đường
 * thắng và sự kiện ĐIỂM CHUYỂN (PLAN-v070 mục B/E/F/G). Số liệu (giới hạn
 * lượt, hệ số linh khí) đọc từ rules.json để không lệch config.
 */
function mythicPane(): string {
  const m = rules.modes?.['than-thoai'];
  const turnLimit = m?.turnLimitPerSide ?? 150;
  const ancients = (m?.escalation.ancientLegends ?? [])
    .map((slug) => rules.legends[slug]?.name ?? slug)
    .join(', ');
  return `<div class="bk-sec">
    <div class="bk-sec-t">BÀN CỜ LỚN 11×13 — 12 QUÂN MỖI PHE</div>
    <p class="bk-note">Đội hình nhân đôi nhóm yếu: Chuột ×2, Mèo ×2, Sói ×2, Chó ×2; nhóm mạnh
    (Báo, Hổ, Sư tử, Voi) mỗi loài 1 quân. Chuỗi cấp độ 1–8 giữ nguyên như Cờ Thú gốc.
    Xanh vẫn đi trước; giới hạn ${turnLimit} lượt mỗi phe, hết giới hạn thì so tổng cấp như thường lệ.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">RỪNG TỰ NHIÊN</div>
    <p class="bk-note">Hai cụm rừng 2×2 nằm đối xứng ở vùng trung lập. Quân thường đứng trong rừng được
    <b>+1 cấp hiệu dụng</b> khi ăn và khi bị ăn (Chuột trong rừng vẫn ăn được Voi theo luật riêng).
    Quân BIẾN HÌNH không di chuyển vào ô rừng và không ăn được quân đang đứng trong rừng —
    rừng là nơi trú ẩn trước các hình dạng biến hình. Thần thú không bị rừng ảnh hưởng.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">HAI ĐƯỜNG THẮNG</div>
    <p class="bk-note">1) Vào hang địch như thường lệ. 2) <b>DIỆT SẠCH QUÂN THƯỜNG</b>: phe nào mất
    toàn bộ quân thường là thua NGAY, kể cả đang có thần thú trên bàn — hãy luôn giữ lại
    ít nhất một quân thường!</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">ĐIỂM CHUYỂN — KHI THẦN THÚ ĐẦU TIÊN RỜI BÀN</div>
    <p class="bk-note">Trước điểm chuyển: mỗi phe tối đa 1 thần thú trên bàn và tầng CỔ THẦN
    (${ancients}) bị khóa. Ngay khi thần thú đầu tiên của ván rời bàn — bị hạ, hết hạn hay
    bất kỳ cách nào — bước ngoặt kích hoạt cho CẢ HAI PHE: linh khí thụ động mỗi lượt ×2,
    mở khóa Cổ Thần, và mỗi phe được có 2 thần thú trên bàn cùng lúc. Phe triệu hồi thần thú
    đầu tiên là phe mở cổng cho cả hai — hãy cân nhắc thời điểm mở ván!</p>
  </div>`;
}

export function createBook(): BookModal {
  const el = document.createElement('div');
  el.className = 'book-overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Cẩm nang quân cờ');
  el.innerHTML = `
    <div class="book-box">
      <div class="book-head">
        <i data-lucide="book-open" class="bk-ic"></i>
        <h3>CẨM NANG QUÂN CỜ</h3>
        <span class="book-sub">Luật &amp; năng lực đầy đủ — bản v0.5</span>
        <button class="icon-btn book-close" type="button" aria-label="Đóng cẩm nang"><i data-lucide="x"></i></button>
      </div>
      <div class="book-tabs" role="tablist">
        <button type="button" class="book-tab" data-tab="normal">Quân thường</button>
        <button type="button" class="book-tab" data-tab="transform">Biến hình</button>
        <button type="button" class="book-tab on" data-tab="legend">Thần thú</button>
        <button type="button" class="book-tab" data-tab="than-thoai">Thần Thoại</button>
      </div>
      <div class="book-body">
        <div class="book-pane" data-pane="normal">${normalPane()}</div>
        <div class="book-pane" data-pane="transform">${transformPane()}</div>
        <div class="book-pane on" data-pane="legend">${legendPane()}</div>
        <div class="book-pane" data-pane="than-thoai">${mythicPane()}</div>
      </div>
    </div>`;
  document.body.appendChild(el);
  try {
    createIcons({ icons, attrs: {}, nameAttr: 'data-lucide' });
  } catch {
    /* môi trường không dựng được icon — modal vẫn dùng được */
  }

  const tabs = [...el.querySelectorAll<HTMLButtonElement>('.book-tab')];
  const panes = [...el.querySelectorAll<HTMLElement>('.book-pane')];
  function show(tab: BookTab): void {
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab === tab));
    panes.forEach((p) => p.classList.toggle('on', p.dataset.pane === tab));
  }
  tabs.forEach((t) =>
    t.addEventListener('click', () => show((t.dataset.tab as BookTab) ?? 'legend')),
  );

  const book: BookModal = {
    element: el,
    open(tab: BookTab = 'legend') {
      show(tab);
      el.hidden = false;
    },
    close() {
      el.hidden = true;
    },
    get isOpen() {
      return !el.hidden;
    },
  };
  el.querySelector('.book-close')?.addEventListener('click', () => book.close());
  el.addEventListener('click', (e) => {
    if (e.target === el) book.close();
  });
  return book;
}
