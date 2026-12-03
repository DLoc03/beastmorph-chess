// ============================================================
// Drawer thông tin quân — panel trượt từ cạnh phải khi chọn một quân.
// Phong cách HUD theo UI_SPEC §5: viền mảnh màu theo phe (cyan Xanh / đỏ Đỏ),
// nền rgba(4,14,22,.75), font Chakra Petch. Style nằm ở cuối board.css (.drawer...).
// Nội dung: quân thường → mô tả loài + ăn được + biến hình;
//           bá chủ    → chỉ số + kỹ năng đặc biệt + khắc chế.
// Số liệu luôn đọc từ config/rules.json (qua rules.ts); phần chữ ở pieceInfo.ts.
// ============================================================

import { elementBeatenBy, elementBeats, elementName, rules, type Side } from './rules';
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
  const el = def.element;
  const skills = (LEGEND_SKILLS[slug] ?? []).map((s) => `<li>${s}</li>`).join('');
  const notes = LEGEND_NOTES.map((n) => `<p class="note">${n}</p>`).join('');
  return `
    <img class="drawer-art" alt="${def.name}" src="${pieceImage(slug, side, true)}">
    <h2>${def.name}</h2>
    <div class="meta">Bá chủ · Hệ ${elementName(el)} · ${sideName(side)}</div>
    <div class="stats">
      <div class="stat"><b>${def.power}</b><span>Uy lực</span></div>
      <div class="stat"><b>🔮 ${def.cost}</b><span>Giá linh khí</span></div>
      <div class="stat"><b>${def.lifetime}</b><span>Lượt tồn tại</span></div>
      <div class="stat"><b>${def.maxCaptures}</b><span>Ăn tối đa</span></div>
    </div>
    <h3>Kỹ năng đặc biệt</h3>
    <ul>${skills}</ul>
    <h3>Khắc chế</h3>
    <p>Hệ ${elementName(el)} <b>khắc</b> hệ ${elementName(elementBeats(el))}, bị hệ ${elementName(elementBeatenBy(el))} <b>khắc</b>.</p>
    <p class="note">Vòng khắc chế: Lửa → Băng → Nước → Đất → Lửa. Khắc hệ thì hạ đối thủ bất kể Uy lực; không liên quan hoặc cùng hệ thì so Uy lực, bằng nhau cả hai cùng biến mất.</p>
    ${notes}`;
}

/** Tạo drawer thông tin quân (phần tử <aside class="drawer">, mặc định đang đóng). */
export function createPieceDrawer(): PieceDrawer {
  const el = document.createElement('aside');
  el.className = 'drawer';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('aria-label', 'Thông tin quân cờ');
  el.innerHTML =
    '<button class="drawer-close" type="button" aria-label="Đóng thông tin quân">×</button>' +
    '<div class="drawer-body"></div>';
  const body = el.querySelector('.drawer-body') as HTMLElement;
  let current: string | null = null;

  const drawer: PieceDrawer = {
    element: el,
    open(slug, side) {
      current = slug;
      el.classList.toggle('side-o', side === 'o');
      el.classList.toggle('side-m', side === 'm');
      body.innerHTML =
        slug in rules.legends ? legendBody(slug, side) : normalBody(slug, side);
      body.scrollTop = 0;
      el.classList.add('open');
      el.setAttribute('aria-hidden', 'false');
    },
    close() {
      current = null;
      el.classList.remove('open');
      el.setAttribute('aria-hidden', 'true');
    },
    get isOpen() {
      return el.classList.contains('open');
    },
    get currentSlug() {
      return current;
    },
  };
  el.querySelector('.drawer-close')?.addEventListener('click', () => drawer.close());
  return drawer;
}
