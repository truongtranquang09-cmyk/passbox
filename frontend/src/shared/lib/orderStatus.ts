import type { OrderStatus } from '@passbox/contracts/ws-events';

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Chờ thanh toán',
  ESCROWED: 'Đã ký quỹ',
  STORED: 'Đã nhập kho Hub',
  INSPECTING: 'Đang kiểm tra hàng',
  HOLDING: 'Đang bảo đảm 24 giờ',
  DISPUTED: 'Đang tranh chấp',
  RETURNING: 'Chờ người bán thu hồi',
  COMPLETED: 'Hoàn tất',
  REFUNDED: 'Đã hoàn tiền',
  CANCELLED: 'Đã hủy',
};

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export const ORDER_STATUS_TONE: Record<OrderStatus, StatusTone> = {
  PENDING_PAYMENT: 'warning',
  ESCROWED: 'info',
  STORED: 'info',
  INSPECTING: 'info',
  HOLDING: 'info',
  DISPUTED: 'danger',
  RETURNING: 'warning',
  COMPLETED: 'success',
  REFUNDED: 'neutral',
  CANCELLED: 'neutral',
};
