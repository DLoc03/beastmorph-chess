// ============================================================
// Drawer thông tin quân — panel trượt từ cạnh phải khi chọn một quân
// (mobile ≤820px: bottom sheet trượt từ dưới lên — xem board.css).
// Phong cách HUD theo UI_SPEC §5: viền mảnh màu theo phe (cyan Xanh / đỏ Đỏ),
// nền rgba(4,14,22,.75), font Montserrat. Style nằm ở cuối board.css (.drawer...).
// Nội dung: quân thường → mô tả loài + ăn được + biến hình;
//           thần thoại  → hệ (nhãn) + giá + tồn tại + cách đi/kỹ năng theo luật v0.2
//           (v0.2 đã bỏ Uy lực và vòng khắc chế hệ).
// Số liệu luôn đọc từ config/rules.json (qua rules.ts); phần chữ ở pieceInfo.ts.
// ============================================================

import { createIcons, icons } from 'lucide';
import { elementName, rules, type Side } from './rules';
import {
  DESCRIPTIONS,
  LEGEND_NOTES,
  LEGEND_SKILLS,
  TRANSFORM_MOVES,
  TRANSFORM_NOTES,
  TRANSFORM_SHORT_NAMES,
  captureNotes,
  capturesOf,
  pieceImage,
  sideName,
} from './pieceInfo';

export interface PieceDrawer {
  element: HTMLElement;
  open: (slug: string, side: Side) => void;
  close: () => void;
  readonly isOpen: boolean;
  readonly currentSlug: string | null;
  readonly currentSide: Side | null;
}

function normalBody(slug: string, side: Side): string {
  const def = rules.pieces[slug]!;
  const chips = capturesOf(slug)
    .map((e) => `<span class="chip">${e.name} · cấp ${e.rank}</span>`)
    .join('');
  const capNotes = captureNotes(slug)
    .map((n) => `<p class="note">${n}</p>`)
    .join('');
  const tiers = Object.entries(rules.transform.tiers)
    .map(
      ([key, tier]) => `<div class="tf"><b>${TRANSFORM_SHORT_NAMES[key] ?? tier.name}</b><span class="cost">⚡${tier.cost}</span><p>${TRANSFORM_MOVES[key] ?? ''}</p></div>`,
    )
    .join('');
  const tfNotes = TRANSFORM_NOTES.map((n) => `<p class="note">${n}</p>`).join('');
  // v0.2.1: bỏ dòng "Đang mang hình…" — hình biến hình chỉ hiện thoáng qua
  // trên token lúc đi nước biến hình; muốn xem lại thì xem Nhật ký nước đi.
  return `
    <img class="drawer-art" alt="${def.name}" src="${pieceImage(slug, side, false)}">
    <h2>${def.name}</h2>
    <div class="meta">Cấp ${def.rank} · ${sideName(side)}</div>
    <h3>Mô tả</h3>
    <p>${DESCRIPTIONS[slug] ?? ''}</p>
    <h3>Ăn được</h3>
    <div class="sec-captures"><div class="chips">${chips}</div></div>
    ${capNotes}
    <h3>Biến hình</h3>
    ${tiers}
    ${tfNotes}`;
}

function legendBody(slug: string, side: Side): string {
  const def = rules.legends[slug]!;
  if (slug === 'de-giang') {
    return `
    <img class="drawer-art" alt="${def.name}" src="${pieceImage(slug, side, true)}">
    <h2>ĐẾ GIANG (HỖN ĐỘN)</h2>
    <div class="meta">?</div>
    <p class="note" style="text-align:center">Bạn có dám triệu hồi một sinh vật mà đến bạn cũng không thể thao túng chứ?</p>`;
  }
  const skills = (LEGEND_SKILLS[slug] ?? []).map((s) => `<li>${s}</li>`).join('');
  const notes = LEGEND_NOTES.map((n) => `<p class="note">${n}</p>`).join('');
  return `
    <img class="drawer-art" alt="${def.name}" src="${pieceImage(slug, side, true)}">
    <h2>${def.name}</h2>
    <div class="meta">Thần thoại · Hệ ${elementName(def.element)} · ${sideName(side)}</div>
    <div class="stats">
      <div class="stat"><b>🔮 ${def.cost}</b><span>Giá linh khí</span></div>
      <div class="stat"><b>${def.lifetime}</b><span>Lượt tồn tại</span></div>
      <div class="stat"><b>${elementName(def.element)}</b><span>Hệ (nhãn)</span></div>
    </div>
    <h3>Cách đi &amp; kỹ năng</h3>
    <ul>${skills}</ul>
    ${notes}`;
}

/** Tạo drawer thông tin quân (phần tử <aside class="drawer">, mặc định đang đóng). */
export function createPieceDrawer(): PieceDrawer {
  const el = document.createElement('aside');
  el.className = 'drawer';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('aria-label', 'Thông tin quân cờ');
  el.innerHTML =
    '<div class="drawer-grip" aria-hidden="true"></div>' +
    '<button class="drawer-close" type="button" aria-label="Đóng thông tin quân"><i data-lucide="x"></i></button>' +
    '<div class="drawer-body"></div>';
  try {
    createIcons({ icons, attrs: {}, nameAttr: 'data-lucide' });
  } catch {
    /* không dựng được icon — nút đóng vẫn bấm được */
  }
  const body = el.querySelector('.drawer-body') as HTMLElement;
  let current: string | null = null;
  let currentSide: Side | null = null;

  const drawer: PieceDrawer = {
    element: el,
    open(slug, side) {
      current = slug;
      currentSide = side;
      el.classList.toggle('side-o', side === 'o');
      el.classList.toggle('side-m', side === 'm');
      body.innerHTML =
        slug in rules.legends ? legendBody(slug, side) : normalBody(slug, side);
      body.scrollTop = 0;
      el.classList.add('open');
      document.body.classList.add('drawer-open');
      el.setAttribute('aria-hidden', 'false');
      document.dispatchEvent(new CustomEvent('bm-drawer-change'));
    },
    close() {
      current = null;
      currentSide = null;
      el.classList.remove('open');
      document.body.classList.remove('drawer-open');
      el.setAttribute('aria-hidden', 'true');
      document.dispatchEvent(new CustomEvent('bm-drawer-change'));
    },
    get isOpen() {
      return el.classList.contains('open');
    },
    get currentSlug() {
      return current;
    },
    get currentSide() {
      return currentSide;
    },
  };
  el.querySelector('.drawer-close')?.addEventListener('click', () => drawer.close());

  // Mobile (bottom sheet): vuốt xuống ở vùng grip/đầu drawer để đóng.
  let swipeY: number | null = null;
  el.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('.drawer-body')) return;
    swipeY = e.clientY;
  });
  el.addEventListener('pointerup', (e) => {
    if (swipeY !== null && e.clientY - swipeY > 56) drawer.close();
    swipeY = null;
  });
  return drawer;
}
