import { useSyncExternalStore } from 'react';

/**
 * Contract chưa có "danh sách tin của tôi". Tạm lưu listingId các tin đã đăng trên thiết bị này (theo tài khoản)
 * rồi đọc lại từng tin bằng GET /listings/{id}. Mất khi xóa dữ liệu trình duyệt: chờ backend bổ sung endpoint.
 */
const listeners = new Set<() => void>();
const keyOf = (userId: string) => `passbox.myListings.${userId}`;
const cache = new Map<string, readonly string[]>();

export function getMyListingIds(userId: string): readonly string[] {
  const raw = (() => {
    try {
      return localStorage.getItem(keyOf(userId)) ?? '[]';
    } catch {
      return '[]';
    }
  })();
  const hit = cache.get(raw);
  if (hit) return hit;
  let ids: string[] = [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) ids = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    /* dữ liệu hỏng: coi như rỗng */
  }
  cache.set(raw, ids);
  return ids;
}

export function rememberListing(userId: string, listingId: string): void {
  const ids = getMyListingIds(userId);
  if (ids.includes(listingId)) return;
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify([listingId, ...ids]));
  } catch {
    /* bộ nhớ bị chặn: bỏ qua */
  }
  listeners.forEach((l) => l());
}

export function forgetListing(userId: string, listingId: string): void {
  try {
    localStorage.setItem(
      keyOf(userId),
      JSON.stringify(getMyListingIds(userId).filter((i) => i !== listingId)),
    );
  } catch {
    /* bỏ qua */
  }
  listeners.forEach((l) => l());
}

export function useMyListingIds(userId: string): readonly string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => getMyListingIds(userId),
    () => getMyListingIds(userId),
  );
}
