// Điểm vào của app Beastmorph (GĐ0: bàn cờ tĩnh port từ reference/).
import './ui/board.css';
import { buildBoard, wireDisplayButtons } from './ui/board';

const boardEl = document.getElementById('board');
if (!boardEl) throw new Error('Không tìm thấy phần tử #board trong index.html');

buildBoard(boardEl);
wireDisplayButtons(boardEl);
