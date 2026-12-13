import { createUserStore } from '@/shared/lib/userStore';

/**
 * Contract không có danh sách đơn tại Hub (kể cả đơn RETURNING). Nhân viên tìm đơn bằng cách quét hoặc nhập mã;
 * các đơn vừa tra cứu được nhớ để mở lại và để trang Trả hàng lọc ra đơn RETURNING.
 */
const store = createUserStore<string[]>('passbox.hubRecent', []);
const MAX = 30;

export function rememberHubOrder(userId: string, orderId: string): void {
  const cur = store.read(userId);
  if (cur[0] === orderId) return;
  store.write(userId, [orderId, ...cur.filter((i) => i !== orderId)].slice(0, MAX));
}

export function useRecentHubOrders(userId: string): string[] {
  return store.useStore(userId);
}

/** Mã QR được giả định mã hóa orderId (câu hỏi mở cho backend); chấp nhận cả đường dẫn chứa orderId. */
export function extractOrderId(text: string): string {
  const t = text.trim();
  const m = t.match(/(?:orders?\/|orderId=)([A-Za-z0-9_-]+)/);
  return m?.[1] ?? t;
}
