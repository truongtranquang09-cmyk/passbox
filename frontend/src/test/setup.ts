import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
import { server } from './msw';
import { clearSession } from '@/shared/api/session';
import { resetServerClock } from '@/shared/lib/clock';
import { resetLocation } from '@/shared/lib/geo';

// Nhiều file jsdom chạy song song làm các truy vấn bất đồng bộ vượt mốc 1s mặc định.
configure({ asyncUtilTimeout: 5000 });

beforeAll(() => server.listen());
afterEach(() => {
  cleanup();
  server.resetHandlers();
  clearSession();
  resetServerClock();
  localStorage.clear();
  sessionStorage.clear();
  resetLocation();
});
afterAll(() => server.close());
