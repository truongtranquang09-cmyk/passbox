import { defineConfig, devices } from '@playwright/test';

/**
 * E2E với backend THẬT (Spring Boot + PostgreSQL + MinIO), ba trình duyệt độc lập cho
 * người mua / người bán / nhân viên Hub.
 *
 * Chuẩn bị (từ thư mục gốc repo):
 *   docker compose up -d postgres minio
 *   ./scripts/reset-demo.sh            # PowerShell: ./scripts/reset-demo.ps1
 *   cd backend && ./mvnw spring-boot:run
 *
 * Chạy:
 *   cd frontend && npm run test:e2e:real
 *
 * Không dùng Prism/MockBackend. Nếu máy không có Chrome, đặt PW_CHROMIUM_PATH trỏ tới
 * executable Chromium/Chrome khác. Chạy lại kịch bản thì reset-demo trước.
 */
const port = Number(process.env.PASSBOX_E2E_PORT ?? 5174);
const executablePath = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: './e2e',
  testMatch: /demo-flow\.spec\.ts/,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    ...(executablePath
      ? { launchOptions: { executablePath } }
      : { channel: process.env.PW_CHANNEL ?? 'chrome' }),
  },
  projects: [{ name: 'real-backend', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      VITE_API_BASE_URL: '/v1',
      VITE_WS_URL: '/ws/orders',
      VITE_ENABLE_WS_SIMULATOR: 'false',
      PASSBOX_BACKEND_URL: process.env.PASSBOX_BACKEND_URL ?? 'http://127.0.0.1:8080',
    },
  },
});
