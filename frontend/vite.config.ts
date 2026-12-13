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
  },
});
