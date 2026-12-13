import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { cleanup } from '@testing-library/react';
import { server } from './msw';
import { clearSession } from '@/shared/api/session';
import { resetServerClock } from '@/shared/lib/clock';
import { resetLocation } from '@/shared/lib/geo';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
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
