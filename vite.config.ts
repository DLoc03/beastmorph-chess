import { defineConfig } from 'vitest/config';

// Cấu hình Vite + Vitest cho Beastmorph.
// GĐ0: app tĩnh port từ reference/. GĐ5 sẽ bổ sung base cho GitHub Pages.
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
});
