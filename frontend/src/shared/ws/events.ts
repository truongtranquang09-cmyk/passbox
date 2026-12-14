import type { PassBoxWsOrderEvent } from '@passbox/contracts/ws-events';
import { formatVnd } from '@/shared/lib/money';

export type OrderEventName = PassBoxWsOrderEvent['event'];

export const ORDER_EVENT_NAMES: readonly OrderEventName[] = [
  'OFFER_RECEIVED',
  'OFFER_RESPONDED',
  'ORDER_CREATED',
  'ORDER_ESCROWED',
  'PICKUP_READY',
  'ORDER_INSPECTING',
  'ORDER_HOLDING',
  'ORDER_COMPLETED',
  'ORDER_CANCELLED',
  'ORDER_RETURNING',
  'ORDER_DISPUTED',
  'ORDER_REFUNDED',
  'DISPUTE_DECIDED',
  'DISPUTE_APPEALED',
];

export function isOrderEvent(value: unknown): value is PassBoxWsOrderEvent {
  if (!value || typeof value !== 'object') return false;
  const e = (value as { event?: unknown }).event;
  const orderId = (value as { orderId?: unknown }).orderId;
  const offerId = (value as { offerId?: unknown }).offerId;
  return (
    typeof e === 'string' &&
    (ORDER_EVENT_NAMES as readonly string[]).includes(e) &&
    (typeof orderId === 'string' || typeof offerId === 'string')
  );
}

export interface EventNotice {
  title: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

/** Nội dung toast tiếng Việt cho từng sự kiện. Switch đầy đủ: thêm sự kiện mới mà thiếu nhánh sẽ lỗi biên dịch. */
export function describeOrderEvent(e: PassBoxWsOrderEvent): EventNotice {
  switch (e.event) {
    case 'OFFER_RECEIVED':
      return { title: `Bạn nhận được đề xuất ${formatVnd(e.price)}.`, tone: 'info' };
    case 'OFFER_RESPONDED':
      return {
        title:
          e.action === 'COUNTER'
            ? `Đối phương trả giá ${formatVnd(e.price)}.`
            : e.action === 'ACCEPT'
              ? 'Đề xuất của bạn đã được chấp nhận. Hãy tạo đơn hàng.'
              : 'Đề xuất của bạn đã bị từ chối.',
        tone: e.action === 'DECLINE' ? 'warning' : 'info',
      };
    case 'ORDER_CREATED':
      return { title: 'Người mua đã tạo đơn hàng mới.', tone: 'info' };
    case 'ORDER_ESCROWED':
      return { title: 'Đơn hàng đã được ký quỹ thành công.', tone: 'success' };
    case 'PICKUP_READY':
      return { title: 'Hàng đã vào kho Hub. Mã nhận hàng của bạn đã sẵn sàng.', tone: 'success' };
    case 'ORDER_INSPECTING':
      return { title: 'Bắt đầu kiểm tra hàng tại Hub.', tone: 'info' };
    case 'ORDER_HOLDING':
      return { title: 'Đã nghiệm thu. Tiền được giữ thêm 24 giờ để bảo đảm lỗi ẩn.', tone: 'info' };
    case 'ORDER_COMPLETED':
      return {
        title: `Đơn hàng hoàn tất. Giải ngân ${formatVnd(e.releasedAmount)}.`,
        tone: 'success',
      };
    case 'ORDER_CANCELLED':
      return { title: 'Đơn hàng đã bị hủy.', tone: 'warning' };
    case 'ORDER_RETURNING':
      return {
        title: 'Quá hạn nhận hàng. Đơn chuyển sang chờ người bán thu hồi.',
        tone: 'warning',
      };
    case 'ORDER_DISPUTED':
      return { title: 'Đơn hàng phát sinh tranh chấp.', tone: 'danger' };
    case 'ORDER_REFUNDED':
      return { title: `Đã hoàn ${formatVnd(e.refundedAmount)} về ví của bạn.`, tone: 'success' };
    case 'DISPUTE_DECIDED':
      return { title: 'Trọng tài đã ra phán quyết cho tranh chấp.', tone: 'info' };
    case 'DISPUTE_APPEALED':
      return { title: 'Phán quyết đã bị kháng nghị.', tone: 'warning' };
  }
}

const PICKUP_PREFIX = 'passbox.pickup.';

/** OrderDto không có pickupCode; mã chỉ đến qua PICKUP_READY nên phải lưu ngay khi nhận. */
export function storePickupCode(orderId: string, code: string): void {
  try {
    localStorage.setItem(PICKUP_PREFIX + orderId, code);
  } catch {
    /* bỏ qua */
  }
}

export function getPickupCode(orderId: string): string | null {
  try {
    return localStorage.getItem(PICKUP_PREFIX + orderId);
  } catch {
    return null;
  }
}

const DISPUTE_PREFIX = 'passbox.dispute.';

export interface StoredDispute {
  disputeId: string;
  status?: string;
  appealUntil?: string;
  evidenceReturnDeadline?: string;
  decision?: string;
  refundAmount?: number;
  creditDelta?: number;
}

/** Người mua/bán không có endpoint đọc hồ sơ tranh chấp nên giữ dữ liệu từ sự kiện WS. */
export function mergeStoredDispute(orderId: string, patch: StoredDispute): void {
  try {
    const prev = getStoredDispute(orderId);
    localStorage.setItem(DISPUTE_PREFIX + orderId, JSON.stringify({ ...prev, ...patch }));
  } catch {
    /* bỏ qua */
  }
}

export function getStoredDispute(orderId: string): StoredDispute | null {
  try {
    const raw = localStorage.getItem(DISPUTE_PREFIX + orderId);
    return raw ? (JSON.parse(raw) as StoredDispute) : null;
  } catch {
    return null;
  }
}

const RESULT_PREFIX = 'passbox.orderResult.';

/** Kết quả tiền/điểm của đơn: chỉ có trong sự kiện WS, OrderDto không trả lại. Lưu để mở lại trang vẫn còn. */
export interface StoredResult {
  releasedAmount?: number;
  refundedAmount?: number;
  storageFee?: number;
  creditDelta?: number;
  buyerCreditDelta?: number;
  reason?: string;
}

export function mergeStoredResult(orderId: string, patch: StoredResult): void {
  try {
    const prev = getStoredResult(orderId);
    localStorage.setItem(RESULT_PREFIX + orderId, JSON.stringify({ ...prev, ...patch }));
  } catch {
    /* bỏ qua */
  }
}

export function getStoredResult(orderId: string): StoredResult | null {
  try {
    const raw = localStorage.getItem(RESULT_PREFIX + orderId);
    return raw ? (JSON.parse(raw) as StoredResult) : null;
  } catch {
    return null;
  }
}
