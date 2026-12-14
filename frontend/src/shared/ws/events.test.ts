import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { PassBoxWsOrderEvent } from '@passbox/contracts/ws-events';
import {
  ORDER_EVENT_NAMES,
  describeOrderEvent,
  getPickupCode,
  getStoredDispute,
  isOrderEvent,
} from './events';
import { handleOrderEvent } from './handlers';

const samples: PassBoxWsOrderEvent[] = [
  {
    event: 'OFFER_RECEIVED',
    offerId: 'F1',
    listingId: 'L1',
    buyerId: 'B1',
    sellerId: 'S1',
    price: 600000,
    status: 'PENDING',
  },
  {
    event: 'OFFER_RESPONDED',
    offerId: 'F1',
    parentOfferId: 'F1',
    action: 'ACCEPT',
    status: 'ACCEPTED',
    price: 620000,
  },
  {
    event: 'ORDER_CREATED',
    orderId: 'O1',
    offerId: 'F1',
    listingId: 'L1',
    buyerId: 'B1',
    sellerId: 'S1',
    totalAmount: 669600,
  },
  { event: 'ORDER_ESCROWED', orderId: 'O1', sellerDeadline: '2026-01-02T05:10:00Z' },
  {
    event: 'PICKUP_READY',
    orderId: 'O1',
    pickupCode: '482913',
    buyerDeadline: '2026-01-03T08:00:00Z',
  },
  { event: 'ORDER_INSPECTING', orderId: 'O1', inspectionDeadline: '2026-01-03T09:00:00Z' },
  { event: 'ORDER_HOLDING', orderId: 'O1', holdUntil: '2026-01-04T09:00:00Z' },
  { event: 'ORDER_COMPLETED', orderId: 'O1', releasedAmount: 300000 },
  { event: 'ORDER_CANCELLED', orderId: 'O1', reason: 'PAYMENT_TIMEOUT' },
  { event: 'ORDER_RETURNING', orderId: 'O1', returnDeadline: '2026-01-06T09:00:00Z' },
  {
    event: 'ORDER_DISPUTED',
    orderId: 'O1',
    disputeId: 'D1',
    disputeStatus: 'AWAITING_RETURN',
    evidenceReturnDeadline: '2026-01-05T09:00:00Z',
  },
  { event: 'ORDER_REFUNDED', orderId: 'O1', refundedAmount: 316200 },
  {
    event: 'DISPUTE_DECIDED',
    orderId: 'O1',
    disputeId: 'D1',
    decision: 'PARTIAL_REFUND',
    status: 'DECIDED',
    appealUntil: '2026-01-08T09:00:00Z',
  },
  { event: 'DISPUTE_APPEALED', orderId: 'O1', disputeId: 'D1', appealedBy: 'USR-1' },
];

describe('sự kiện WS', () => {
  it('có mẫu cho cả 14 sự kiện và đều mô tả được bằng tiếng Việt', () => {
    expect(ORDER_EVENT_NAMES).toHaveLength(14);
    expect(samples.map((s) => s.event).sort()).toEqual([...ORDER_EVENT_NAMES].sort());
    for (const s of samples) {
      expect(isOrderEvent(s)).toBe(true);
      expect(describeOrderEvent(s).title.length).toBeGreaterThan(10);
    }
  });

  it('từ chối gói tin lạ', () => {
    expect(isOrderEvent({ event: 'LA_HOAC', orderId: 'x' })).toBe(false);
    expect(isOrderEvent({ event: 'ORDER_ESCROWED' })).toBe(false);
    expect(isOrderEvent(null)).toBe(false);
  });

  it('PICKUP_READY lưu pickupCode vì OrderDto không có, rồi làm mới đơn bằng REST', () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const notify = vi.fn();
    handleOrderEvent(samples[4]!, { queryClient, notify });
    expect(getPickupCode('O1')).toBe('482913');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['order', 'O1'] });
    expect(notify).toHaveBeenCalledWith(expect.stringContaining('Mã nhận hàng'), 'success');
  });

  it('sự kiện tranh chấp được lưu lại vì người mua/bán không có endpoint đọc hồ sơ', () => {
    const queryClient = new QueryClient();
    const deps = { queryClient, notify: vi.fn() };
    handleOrderEvent(samples[10]!, deps);
    handleOrderEvent(samples[12]!, deps);
    expect(getStoredDispute('O1')).toMatchObject({
      disputeId: 'D1',
      status: 'DECIDED',
      appealUntil: '2026-01-08T09:00:00Z',
      evidenceReturnDeadline: '2026-01-05T09:00:00Z',
    });
  });
});
