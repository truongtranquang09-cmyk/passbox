import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
import { server } from './msw';
import { clearSession } from '@/shared/api/session';
import { resetServerClock } from '@/shared/lib/clock';
import { resetLocation } from '@/shared/lib/geo';

// Nhiều file jsdom chạy song song làm các truy vấn bất đồng bộ vượt mốc 1s mặc định.
configure({ asyncUtilTimeout: 5000 });

/**
 * Test không có backend STOMP thật. Để nguyên WebSocket của Node, mỗi test đăng nhập sẽ mở
 * kết nối tới localhost:8080; nếu máy đang chạy backend thì undici ném lỗi Event khác realm
 * (`ERR_INVALID_ARG_TYPE`) làm vitest thoát mã 1 dù mọi test đều qua. Thay bằng socket giả
 * không bao giờ mở; sự kiện WS trong test do bộ mô phỏng (`VITE_ENABLE_WS_SIMULATOR`) phát.
 */
class SilentWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;
  readyState = SilentWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: unknown) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public readonly url: string) {}
  send(): void {}
  close(): void {
    this.readyState = SilentWebSocket.CLOSED;
  }
  addEventListener(): void {}
  removeEventListener(): void {}
  dispatchEvent(): boolean {
    return false;
  }
}
vi.stubGlobal('WebSocket', SilentWebSocket as unknown as typeof WebSocket);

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
