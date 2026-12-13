import { createUserStore } from '@/shared/lib/userStore';

/**
 * Contract chưa có "đơn của tôi". Lưu orderId các đơn đã tạo trên thiết bị này và đọc lại bằng GET /orders/{id}.
 * `byOffer` giúp quay lại bước thanh toán sau khi tải lại trang.
 */
export interface OrderMemory {
  ids: string[];
  byOffer: Record<string, string>;
}

const store = createUserStore<OrderMemory>('passbox.orders', { ids: [], byOffer: {} });

export function rememberOrder(userId: string, orderId: string, offerId?: string): void {
  const cur = store.read(userId);
  store.write(userId, {
    ids: cur.ids.includes(orderId) ? cur.ids : [orderId, ...cur.ids],
    byOffer: offerId ? { ...cur.byOffer, [offerId]: orderId } : cur.byOffer,
  });
}

export function useOrderMemory(userId: string): OrderMemory {
  return store.useStore(userId);
}

export function getOrderIdForOffer(userId: string, offerId: string): string | undefined {
  return store.read(userId).byOffer[offerId];
}
