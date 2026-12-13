import { describe, expect, it } from 'vitest';
import { resolveWsUrl } from './stomp';

describe('resolveWsUrl', () => {
  it('giữ nguyên URL tuyệt đối', () => {
    expect(resolveWsUrl('ws://localhost:8080/ws/orders', { protocol: 'https:', host: 'x' })).toBe(
      'ws://localhost:8080/ws/orders',
    );
  });
  it('đường dẫn tương đối: https → wss, http → ws, theo host của trang', () => {
    expect(resolveWsUrl('/ws/orders', { protocol: 'https:', host: 'passbox.vn' })).toBe(
      'wss://passbox.vn/ws/orders',
    );
    expect(resolveWsUrl('/ws/orders', { protocol: 'http:', host: 'localhost:8080' })).toBe(
      'ws://localhost:8080/ws/orders',
    );
  });
});
