import { useCallback } from 'react';

const store = new Map<string, string>();

function newKey(): string {
  return crypto.randomUUID();
}

/**
 * Một khóa Idempotency-Key cho mỗi "ý định" của người dùng (ví dụ `order:OFR-0031`).
 * Gọi lại với cùng ý định (bấm đúp, thử lại sau lỗi mạng) trả về cùng khóa;
 * chỉ gọi `releaseKey` khi ý định đã hoàn tất hoặc người dùng chủ động làm lại.
 */
export function getIntentKey(intent: string): string {
  let key = store.get(intent);
  if (!key) {
    key = newKey();
    store.set(intent, key);
  }
  return key;
}

export function releaseKey(intent: string): void {
  store.delete(intent);
}

export function useIdempotencyKey(intent: string) {
  const getKey = useCallback(() => getIntentKey(intent), [intent]);
  const release = useCallback(() => releaseKey(intent), [intent]);
  return { getKey, release };
}
