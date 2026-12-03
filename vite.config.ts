import { defineConfig } from 'vitest/config';

// Cấu hình Vite + Vitest cho Beastmorph.
// GĐ5: bản build production và `vite preview` dùng base '/beastmorph-chess/'
// cho GitHub Pages (repo DLoc03/beastmorph-chess); dev server và Vitest giữ
// base '/' như cũ. Mọi đường dẫn tài nguyên trong code đều tương đối
// ('assets/...') nên chạy đúng dưới cả hai base.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/beastmorph-chess/' : '/',
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
}));
