import type { OrderStatus } from '@passbox/contracts/ws-events';
import type { HandoverType, Order } from './hooks';

export type OrderRole = 'BUYER' | 'SELLER';

/** Mỗi hành động tương ứng một khối giao diện trong OrderStatusPanel. */
export type PanelAction =
  | 'PAY'
  | 'HUB_INFO'
  | 'P2P_QR'
  | 'P2P_SCAN'
  | 'PICKUP_CODE'
  | 'STORAGE_WARNING'
  | 'INSPECT_DECISION'
  | 'DISPUTE_OPEN'
  | 'DISPUTE_VIEW'
  | 'RESULT'
  | 'REVIEW';

export type DeadlineField = keyof Pick<
  Order,
  | 'paymentExpiresAt'
  | 'sellerDeadline'
  | 'buyerDeadline'
  | 'inspectionDeadline'
  | 'holdUntil'
  | 'evidenceReturnDeadline'
  | 'returnDeadline'
>;

export interface PanelCell {
  title: string;
  hint: string;
  deadline?: { field: DeadlineField; label: string };
  actions: PanelAction[];
}

/**
 * Bảng ánh xạ DUY NHẤT (trạng thái, vai trò, hình thức giao nhận) sang nội dung và hành động. Căn cứ:
 * contracts/domain/order-state-machine.yaml (ORD-T01..T23) và business-rules QT08, QT09, QT11, QT12, QT15.
 * Giao diện không tự suy luận thêm: muốn đổi hành vi thì sửa ở đây và ở test tương ứng.
 */
export function panelCell(status: OrderStatus, role: OrderRole, handover: HandoverType): PanelCell {
  const buyer = role === 'BUYER';
  const hub = handover === 'HUB';
  switch (status) {
    case 'PENDING_PAYMENT':
      return buyer
        ? {
            title: 'Chờ bạn thanh toán',
            hint: 'Đơn tự hủy nếu quá hạn thanh toán.',
            deadline: { field: 'paymentExpiresAt', label: 'Hạn thanh toán' },
            actions: ['PAY'],
          }
        : {
            title: 'Chờ người mua thanh toán',
            hint: 'Tin của bạn đang được giữ cho người mua. Chưa cần làm gì.',
            deadline: { field: 'paymentExpiresAt', label: 'Hạn thanh toán' },
            actions: [],
          };
    case 'ESCROWED':
      if (hub) {
        return buyer
          ? {
              title: 'Đã ký quỹ, chờ người bán gửi hàng tới Hub',
              hint: 'Tiền của bạn được giữ an toàn. Quá hạn mà hàng chưa tới Hub, bạn được hoàn 100%.',
              deadline: { field: 'sellerDeadline', label: 'Hạn người bán gửi hàng' },
              actions: ['HUB_INFO'],
            }
          : {
              title: 'Mang hàng tới Hub để nhập kho',
              hint: 'Mang đúng món hàng đã đăng, đủ phụ kiện. Quá hạn bạn bị hủy đơn và trừ điểm tín nhiệm.',
              deadline: { field: 'sellerDeadline', label: 'Hạn gửi hàng' },
              actions: ['HUB_INFO'],
            };
      }
      return buyer
        ? {
            title: 'Gặp người bán và quét mã QR',
            hint: 'Kiểm tra hàng kỹ trước khi quét. Quét xong tiền được giải ngân ngay.',
            deadline: { field: 'sellerDeadline', label: 'Hạn gặp mặt' },
            actions: ['P2P_SCAN'],
          }
        : {
            title: 'Gặp người mua và đưa mã QR',
            hint: 'Người mua quét mã của bạn để xác nhận nhận hàng. Mã chỉ dùng một lần.',
            deadline: { field: 'sellerDeadline', label: 'Hạn gặp mặt' },
            actions: ['P2P_QR'],
          };
    case 'STORED':
      return buyer
        ? {
            title: 'Hàng đã vào Hub, mời bạn đến nhận',
            hint: 'Đưa mã nhận hàng cho nhân viên Hub để kiểm tra và nhận hàng.',
            deadline: { field: 'buyerDeadline', label: 'Hạn nhận hàng' },
            actions: ['PICKUP_CODE', 'HUB_INFO', 'STORAGE_WARNING'],
          }
        : {
            title: 'Hàng đã vào Hub, chờ người mua nhận',
            hint: 'Nếu người mua không đến nhận đúng hạn, bạn sẽ được thu hồi hàng.',
            deadline: { field: 'buyerDeadline', label: 'Hạn người mua nhận' },
            actions: [],
          };
    case 'INSPECTING':
      return buyer
        ? {
            title: 'Kiểm tra hàng tại Hub',
            hint: 'Bạn có thời gian để thử hàng và quyết định. Quá giờ, hệ thống mặc định đồng ý.',
            deadline: { field: 'inspectionDeadline', label: 'Còn lại để quyết định' },
            actions: ['INSPECT_DECISION'],
          }
        : {
            title: 'Người mua đang kiểm tra hàng',
            hint: 'Chờ người mua đồng ý hoặc từ chối. Tiền vẫn được giữ.',
            deadline: { field: 'inspectionDeadline', label: 'Hạn kiểm tra' },
            actions: [],
          };
    case 'HOLDING':
      return buyer
        ? {
            title: 'Đang trong thời gian bảo đảm lỗi ẩn',
            hint: 'Nếu phát hiện lỗi ẩn, bạn có thể khiếu nại trước khi hết hạn bảo đảm.',
            deadline: { field: 'holdUntil', label: 'Bảo đảm đến' },
            actions: ['DISPUTE_OPEN'],
          }
        : {
            title: 'Tiền đang được giữ bảo đảm',
            hint: 'Hết thời gian bảo đảm mà không có khiếu nại, tiền được giải ngân cho bạn.',
            deadline: { field: 'holdUntil', label: 'Giải ngân sau' },
            actions: [],
          };
    case 'DISPUTED':
      return {
        title: 'Đơn đang có tranh chấp',
        hint: buyer
          ? 'Trọng tài sẽ xem xét bằng chứng và ra phán quyết. Tiền được giữ trong thời gian này.'
          : 'Trọng tài sẽ xem xét bằng chứng và ra phán quyết. Hãy bổ sung bằng chứng nếu được yêu cầu.',
        deadline: { field: 'evidenceReturnDeadline', label: 'Hạn đưa hàng về Hub' },
        actions: ['DISPUTE_VIEW'],
      };
    case 'RETURNING':
      return buyer
        ? {
            title: 'Quá hạn nhận hàng',
            hint: 'Hàng được trả lại người bán. Bạn bị trừ điểm tín nhiệm và phát sinh phí lưu kho theo chính sách.',
            deadline: { field: 'returnDeadline', label: 'Người bán thu hồi trước' },
            actions: ['RESULT'],
          }
        : {
            title: 'Đến Hub thu hồi hàng',
            hint: 'Người mua không nhận hàng đúng hạn. Hãy đến Hub nhận lại hàng trước hạn.',
            deadline: { field: 'returnDeadline', label: 'Hạn thu hồi hàng' },
            actions: ['HUB_INFO'],
          };
    case 'COMPLETED':
      return {
        title: 'Đơn hàng đã hoàn tất',
        hint: buyer
          ? 'Cảm ơn bạn đã mua hàng trên PassBox.'
          : 'Tiền đã được giải ngân về ví của bạn.',
        actions: ['RESULT', 'REVIEW'],
      };
    case 'REFUNDED':
      return {
        title: 'Đơn hàng đã được hoàn tiền',
        hint: buyer
          ? 'Số tiền hoàn đã về ví của bạn.'
          : 'Trọng tài đã quyết định hoàn tiền cho người mua.',
        actions: ['RESULT'],
      };
    case 'CANCELLED':
      return {
        title: 'Đơn hàng đã hủy',
        hint: '',
        actions: ['RESULT'],
      };
  }
}

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDING_PAYMENT',
  'ESCROWED',
  'STORED',
  'INSPECTING',
  'HOLDING',
  'DISPUTED',
  'RETURNING',
  'COMPLETED',
  'REFUNDED',
  'CANCELLED',
];

/** Đơn đã kết thúc: không còn thao tác nào ngoài xem kết quả. */
export function isTerminal(status: OrderStatus): boolean {
  return status === 'COMPLETED' || status === 'REFUNDED' || status === 'CANCELLED';
}

export type OrderTab = 'ACTIVE' | 'DONE' | 'CLOSED';

export function tabOf(status: OrderStatus): OrderTab {
  if (status === 'COMPLETED') return 'DONE';
  if (status === 'CANCELLED' || status === 'REFUNDED') return 'CLOSED';
  return 'ACTIVE';
}

export function roleOf(
  order: Pick<Order, 'buyerId' | 'sellerId'>,
  userId: string,
): OrderRole | null {
  if (order.buyerId === userId) return 'BUYER';
  if (order.sellerId === userId) return 'SELLER';
  return null;
}
