import type { QueryClient } from '@tanstack/react-query';
import type { PassBoxWsOrderEvent } from '@passbox/contracts/ws-events';
import {
  describeOrderEvent,
  mergeStoredDispute,
  mergeStoredResult,
  storePickupCode,
} from './events';

export interface HandlerDeps {
  queryClient: QueryClient;
  notify: (title: string, tone: 'info' | 'success' | 'warning' | 'danger') => void;
}

/**
 * WebSocket chỉ là tín hiệu: lưu phần dữ liệu REST không có, rồi làm mới đơn bằng REST và báo người dùng.
 */
export function handleOrderEvent(e: PassBoxWsOrderEvent, deps: HandlerDeps): void {
  // Người bán cũng nhận PICKUP_READY nhưng không có mã; chỉ lưu khi có mã (người mua).
  if (e.event === 'PICKUP_READY' && e.pickupCode) storePickupCode(e.orderId, e.pickupCode);
  if (e.event === 'ORDER_DISPUTED') {
    mergeStoredDispute(e.orderId, {
      disputeId: e.disputeId,
      status: e.disputeStatus,
      evidenceReturnDeadline: e.evidenceReturnDeadline,
    });
  }
  if (e.event === 'DISPUTE_DECIDED') {
    mergeStoredDispute(e.orderId, {
      disputeId: e.disputeId,
      status: e.status,
      appealUntil: e.appealUntil,
      decision: e.decision,
      refundAmount: e.refundAmount,
      creditDelta: e.creditDelta,
    });
  }
  if (e.event === 'DISPUTE_APPEALED') {
    mergeStoredDispute(e.orderId, { disputeId: e.disputeId, status: 'APPEALED' });
  }

  if (e.event === 'ORDER_COMPLETED') {
    mergeStoredResult(e.orderId, { releasedAmount: e.releasedAmount, creditDelta: e.creditDelta });
  }
  if (e.event === 'ORDER_CANCELLED') {
    mergeStoredResult(e.orderId, {
      reason: e.reason,
      refundedAmount: e.refundedAmount,
      storageFee: e.storageFee,
      creditDelta: e.creditDelta,
    });
  }
  if (e.event === 'ORDER_REFUNDED')
    mergeStoredResult(e.orderId, { refundedAmount: e.refundedAmount });
  if (e.event === 'ORDER_RETURNING') {
    mergeStoredResult(e.orderId, { buyerCreditDelta: e.buyerCreditDelta });
  }

  if ('orderId' in e) {
    void deps.queryClient.invalidateQueries({ queryKey: ['order', e.orderId] });
    void deps.queryClient.invalidateQueries({ queryKey: ['orders'] });
  }
  if (e.event === 'OFFER_RECEIVED' || e.event === 'OFFER_RESPONDED') {
    void deps.queryClient.invalidateQueries({ queryKey: ['offers'] });
  }
  if (e.event === 'ORDER_CREATED') {
    void deps.queryClient.invalidateQueries({ queryKey: ['orders'] });
  }
  void deps.queryClient.invalidateQueries({ queryKey: ['wallet'] });
  const n = describeOrderEvent(e);
  deps.notify(n.title, n.tone);
}

/** Sau khi nối lại, có thể đã lỡ sự kiện: làm mới mọi đơn đang mở. */
export function refreshAfterReconnect(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: ['order'] });
  void queryClient.invalidateQueries({ queryKey: ['orders'] });
  void queryClient.invalidateQueries({ queryKey: ['offers'] });
  void queryClient.invalidateQueries({ queryKey: ['wallet'] });
}
