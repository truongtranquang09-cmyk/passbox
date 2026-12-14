/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const backend = process.env.PASSBOX_BACKEND_URL ?? 'http://localhost:8080';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@passbox/contracts': path.resolve(import.meta.dirname, '../contracts/typescript'),
    },
  },
  server: {
    host: true,
    fs: { allow: ['..'] },
    // Chạy với backend thật: đặt VITE_API_BASE_URL=/v1 và VITE_WS_URL=/ws/orders để gọi cùng origin, không cần CORS.
    // changeOrigin: false giữ nguyên Host của trang (5173) để khớp Origin của trình duyệt; Spring (CORS và WebSocket)
    // coi đây là cùng origin nên không chặn.
    proxy: {
      '/v1': { target: backend },
      '/ws': { target: backend, ws: true },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    exclude: ['e2e/**', 'node_modules/**'],
    // Unit test dùng MSW với URL tuyệt đối; không phụ thuộc `.env` dùng cho dev (VITE_API_BASE_URL=/v1).
    env: {
      VITE_API_BASE_URL: 'http://localhost:4010',
      VITE_WS_URL: 'ws://localhost:8080/ws/orders',
      VITE_ENABLE_WS_SIMULATOR: 'true',
    },
    // 25 file jsdom chạy song song trên Windows làm waitFor mặc định 1s hết hạn; 2 worker ổn định.
    maxWorkers: 2,
  },
});
