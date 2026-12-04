// Điểm vào của app Beastmorph.
// GĐ0: bàn cờ tĩnh port từ reference/. GĐ1: nối engine Cờ Thú cổ điển (src/engine)
// qua controller ván đấu (src/ui/game.ts) — chế độ 2 người cùng máy.
// GĐ2: chế độ Beastmorph (năng lượng ⚡ + biến hình) chọn được ở hộp thoại Ván mới.
// v0.2: icon chức năng dùng thư viện Lucide (thay <i data-lucide="…"> bằng SVG).
import { createIcons, icons } from 'lucide';
import './ui/board.css';
import { buildBoard, wireDisplayButtons } from './ui/board';
import { createGame } from './ui/game';

const boardEl = document.getElementById('board');
if (!boardEl) throw new Error('Không tìm thấy phần tử #board trong index.html');

const view = buildBoard(boardEl);
wireDisplayButtons(boardEl);
createGame(view);

// Vẽ icon Lucide cho các nút tĩnh trong index.html (drawer/cẩm nang tự gọi khi tạo)
try {
  createIcons({ icons });
} catch {
  /* môi trường không hỗ trợ — icon chỉ là trang trí, game vẫn chạy */
}
