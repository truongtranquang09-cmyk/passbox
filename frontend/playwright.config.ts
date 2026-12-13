import { defineConfig, devices } from '@playwright/test';

// Trên máy bạn: `npx playwright install chromium` rồi `npm run e2e`. Chỉ khi môi trường có sẵn Chromium ở chỗ khác
// (ví dụ sandbox CI), đặt PW_CHROMIUM_PATH để dùng bản đó.
const executablePath = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5173',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    env: {
      VITE_API_BASE_URL: 'http://127.0.0.1:4010',
      VITE_ENABLE_WS_SIMULATOR: 'true',
    },
  },
});
