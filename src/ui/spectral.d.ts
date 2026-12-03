// Khai báo toàn cục từ public/reference/spectral-piece.js — file spec của chủ dự án,
// nạp bằng thẻ <script> cổ điển trong index.html trước module của app. KHÔNG sửa file gốc.
declare function createPiece(
  slug: string,
  side: string,
  opts?: { turnsLeft?: number },
): HTMLDivElement;
