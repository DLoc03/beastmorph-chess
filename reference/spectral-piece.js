/* ============================================================
   SPECTRAL PIECE — Cờ Thú (vanilla JS, không phụ thuộc framework)
   Dùng kèm spectral-piece.css và CLAUDE_DESIGN_SPEC.md.

   Cách dùng:
     cellEl.appendChild(createPiece('ho', 'm'));      // Hổ phe mình -> ảnh lưng, token xanh
     cellEl.appendChild(createPiece('ho', 'o'));      // Hổ phe địch -> ảnh mặt, token đỏ
     cellEl.appendChild(createPiece('rong', 'L'));    // Rồng huyền thoại -> cỡ 2.5 ô, glow vàng

   Quy ước asset (PNG nền trong suốt, xem spec mục 6):
     assets/animals/<slug>_<back|front>_<m|o>.png
     - phe mình 'm' luôn dùng góc BACK  (thú quay về phía đối thủ)
     - phe địch 'o' luôn dùng góc FRONT (thú quay về phía mình)
   ============================================================ */

// Cấp bậc theo demo đã chốt — Chó 4 > Sói 3, KHÔNG đổi theo cờ thú truyền thống.
const PIECES = {
  'voi':   { name: 'Voi',   rank: 8 },
  'su-tu': { name: 'Sư tử', rank: 7 },
  'ho':    { name: 'Hổ',    rank: 6 },
  'bao':   { name: 'Báo',   rank: 5 },
  'cho':   { name: 'Chó',   rank: 4 },
  'soi':   { name: 'Sói',   rank: 3 },
  'meo':   { name: 'Mèo',   rank: 2 },
  'chuot': { name: 'Chuột', rank: 1 },
  'rong':  { name: 'Rồng',  rank: null }, // quân triệu hồi đặc biệt, token hiện số lượt thay vì cấp
};

const ASSET_DIR = 'assets/animals';

/** Trả về đường dẫn asset đúng góc nhìn + đúng phe. */
function pieceAsset(slug, side) {
  if (side === 'L') return `${ASSET_DIR}/${slug}_front_L.png`;
  const view = side === 'o' ? 'front' : 'back';
  return `${ASSET_DIR}/${slug}_${view}_${side}.png`;
}

/**
 * Tạo một quân cờ hoàn chỉnh (token + linh thú) để gắn vào ô cờ.
 * @param {string} slug  khóa trong PIECES, vd 'ho'
 * @param {'m'|'o'|'h'|'L'} side  m = phe mình, o = phe địch, h = ẩn, L = huyền thoại
 * @param {{turnsLeft?: number}} [opts]  Rồng: số lượt tồn tại hiện trên token
 * @returns {HTMLDivElement} phần tử .tok
 */
function createPiece(slug, side, opts = {}) {
  const def = PIECES[slug];
  if (!def) throw new Error(`Loài chưa có trong bảng cấp: ${slug}`);

  const tok = document.createElement('div');
  tok.className = 'tok';
  tok.dataset.side = side === 'L' ? 'h' : side;
  tok.dataset.piece = slug;

  const label = document.createElement('b');
  label.textContent = side === 'L' ? (opts.turnsLeft ?? '') : def.rank;
  tok.appendChild(label);

  const fig = document.createElement('div');
  fig.className = `fig ${side}`;
  const bob = document.createElement('div');
  bob.className = 'bob';
  const img = document.createElement('img');
  img.src = pieceAsset(slug, side);
  img.alt = def.name;
  img.draggable = false;
  bob.appendChild(img);
  fig.appendChild(bob);
  tok.appendChild(fig);

  return tok;
}

/* Gradient chuẩn cho bản SVG (nếu một loài chưa có PNG và phải vẽ SVG tạm).
   Nhúng một lần vào <body> — id gm/go/gL được CSS/demo tham chiếu:
   gm = phe mình (trắng -> cyan -> xanh), go = phe địch (trắng -> hồng -> đỏ),
   gL = huyền thoại (trắng vàng -> vàng -> cam lửa). */
const SPECTRAL_GRADIENTS_SVG = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".45" stop-color="#a8f2ff" stop-opacity=".8"/><stop offset="1" stop-color="#1f8fd0" stop-opacity=".45"/></linearGradient>
<linearGradient id="go" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".45" stop-color="#ffb8a6" stop-opacity=".8"/><stop offset="1" stop-color="#d0301f" stop-opacity=".45"/></linearGradient>
<linearGradient id="gL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffc24a" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a14" stop-opacity=".6"/></linearGradient>
</defs></svg>`;
