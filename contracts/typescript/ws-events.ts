/**
 * PassBox WebSocket STOMP Order Events Contract
 * Source: contracts/asyncapi/ws-orders.yaml, Mục 5.2.3g
 * Endpoint: /ws/orders (STOMP) | Subscribe topic: /user/queue/orders (x-decision: D-05)
 */

export const WS_ENDPOINT = '/ws/orders';
export const WS_USER_ORDERS_DESTINATION = '/user/queue/orders';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'ESCROWED'
  | 'STORED'
  | 'INSPECTING'
  | 'HOLDING'
  | 'DISPUTED'
  | 'RETURNING'
  | 'COMPLETED'
  | 'REFUNDED'
  | 'CANCELLED';

export type DisputeStatus =
  | 'OPEN'
  | 'AWAITING_RETURN'
  | 'AWAITING_EVIDENCE'
  | 'DECIDED'
  | 'APPEALED'
  | 'CLOSED';

export type DisputeDecision =
  | 'REFUND_BUYER'
  | 'RELEASE_SELLER'
  | 'PARTIAL_REFUND';

export type OfferAction = 'ACCEPT' | 'DECLINE' | 'COUNTER';

/** Đẩy tới bên nhận đề xuất (responderId) khi người mua gửi Offer mới. */
export interface OfferReceivedEvent {
  event: 'OFFER_RECEIVED';
  offerId: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  price: number;
  status: 'PENDING';
  expiresAt?: string;
  timestamp?: string;
}

/** Đẩy tới bên đề xuất ban đầu (proposerId) khi đối phương phản hồi. */
export interface OfferRespondedEvent {
  event: 'OFFER_RESPONDED';
  offerId: string;
  parentOfferId: string;
  action: OfferAction;
  status: 'ACCEPTED' | 'DECLINED' | 'COUNTERED';
  price: number;
  orderDeadline?: string;
  timestamp?: string;
}

/** Đẩy tới người bán khi người mua tạo đơn từ Offer đã chấp nhận. */
export interface OrderCreatedEvent {
  event: 'ORDER_CREATED';
  orderId: string;
  offerId: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  totalAmount: number;
  timestamp?: string;
}

export interface OrderEscrowedEvent {
  event: 'ORDER_ESCROWED';
  orderId: string;
  handoverType?: 'HUB' | 'P2P';
  sellerDeadline: string;
  timestamp?: string;
}

export interface PickupReadyEvent {
  event: 'PICKUP_READY';
  orderId: string;
  hubId?: string;
  /** Chỉ có trong bản gửi người mua; bản gửi người bán lược bỏ trường này. */
  pickupCode?: string;
  buyerDeadline: string;
  timestamp?: string;
}

/** x-derived: true */
export interface OrderInspectingEvent {
  event: 'ORDER_INSPECTING';
  orderId: string;
  inspectionDeadline: string;
  warningAtMinute?: number;
  timestamp?: string;
}

/** x-derived: true */
export interface OrderHoldingEvent {
  event: 'ORDER_HOLDING';
  orderId: string;
  holdUntil: string;
  timestamp?: string;
}

/** x-derived: true */
export interface OrderCompletedEvent {
  event: 'ORDER_COMPLETED';
  orderId: string;
  releasedAmount: number;
  creditDelta?: number;
  timestamp?: string;
}

/** x-derived: true */
export interface OrderCancelledEvent {
  event: 'ORDER_CANCELLED';
  orderId: string;
  reason: string;
  refundedAmount?: number;
  storageFee?: number;
  creditDelta?: number;
  timestamp?: string;
}

/** x-derived: true */
export interface OrderReturningEvent {
  event: 'ORDER_RETURNING';
  orderId: string;
  returnDeadline: string;
  buyerCreditDelta?: number;
  timestamp?: string;
}

/** x-derived: true */
export interface OrderDisputedEvent {
  event: 'ORDER_DISPUTED';
  orderId: string;
  disputeId: string;
  disputeStatus: DisputeStatus;
  evidenceReturnDeadline?: string;
  timestamp?: string;
}

/** x-derived: true */
export interface OrderRefundedEvent {
  event: 'ORDER_REFUNDED';
  orderId: string;
  disputeId?: string;
  refundedAmount: number;
  timestamp?: string;
}

/** x-derived: true */
export interface DisputeDecidedEvent {
  event: 'DISPUTE_DECIDED';
  orderId: string;
  disputeId: string;
  decision: DisputeDecision;
  status: 'DECIDED' | 'CLOSED';
  refundAmount?: number;
  appealUntil?: string;
  creditDelta?: number;
  timestamp?: string;
}

/** x-derived: true */
export interface DisputeAppealedEvent {
  event: 'DISPUTE_APPEALED';
  orderId: string;
  disputeId: string;
  appealedBy: string;
  timestamp?: string;
}

export type PassBoxWsOrderEvent =
  | OfferReceivedEvent
  | OfferRespondedEvent
  | OrderCreatedEvent
  | OrderEscrowedEvent
  | PickupReadyEvent
  | OrderInspectingEvent
  | OrderHoldingEvent
  | OrderCompletedEvent
  | OrderCancelledEvent
  | OrderReturningEvent
  | OrderDisputedEvent
  | OrderRefundedEvent
  | DisputeDecidedEvent
  | DisputeAppealedEvent;
