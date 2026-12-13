import { useSyncExternalStore } from 'react';

/**
 * Kho JSON nhỏ trong localStorage theo từng tài khoản, dùng cho dữ liệu mà contract chưa có endpoint đọc lại
 * (đề xuất giá đã gửi, danh sách đơn của tôi...). Snapshot ổn định theo chuỗi gốc nên dùng được với useSyncExternalStore.
 */
export function createUserStore<T>(prefix: string, empty: T) {
  const listeners = new Set<() => void>();
  const cache = new Map<string, T>();
  const keyOf = (userId: string) => `${prefix}.${userId}`;

  function read(userId: string): T {
    const raw = (() => {
      try {
        return localStorage.getItem(keyOf(userId));
      } catch {
        return null;
      }
    })();
    if (raw === null) return empty;
    const hit = cache.get(raw);
    if (hit !== undefined) return hit;
    let value = empty;
    try {
      value = JSON.parse(raw) as T;
    } catch {
      /* dữ liệu hỏng: coi như rỗng */
    }
    cache.set(raw, value);
    return value;
  }

  function write(userId: string, value: T): void {
    try {
      localStorage.setItem(keyOf(userId), JSON.stringify(value));
    } catch {
      /* bộ nhớ bị chặn: bỏ qua */
    }
    listeners.forEach((l) => l());
  }

  function useStore(userId: string): T {
    return useSyncExternalStore(
      (cb) => {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
      () => read(userId),
      () => read(userId),
    );
  }

  return { read, write, useStore };
}
