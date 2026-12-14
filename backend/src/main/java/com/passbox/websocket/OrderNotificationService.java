package com.passbox.websocket;

import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.Offer;
import com.passbox.domain.entity.Order;
import com.passbox.domain.enums.DisputeDecision;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.OfferAction;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class OrderNotificationService {

    private static final String USER_ORDERS_DEST = "/queue/orders";

    private final SimpMessagingTemplate messagingTemplate;
    private final Clock clock;

    public OrderNotificationService(SimpMessagingTemplate messagingTemplate, Clock clock) {
        this.messagingTemplate = messagingTemplate;
        this.clock = clock;
    }

    public void notifyOfferReceived(Offer offer) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "OFFER_RECEIVED");
        payload.put("offerId", offer.getOfferId());
        payload.put("listingId", offer.getListingId());
        payload.put("buyerId", offer.getBuyerId());
        payload.put("sellerId", offer.getSellerId());
        payload.put("price", offer.getPrice());
        payload.put("status", offer.getStatus().name());
        payload.put("expiresAt", offer.getExpiresAt());
        payload.put("timestamp", Instant.now(clock));
        sendAfterCommit(offer.getResponderId(), payload);
    }

    public void notifyOfferResponded(Offer original, Offer result, OfferAction action) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "OFFER_RESPONDED");
        payload.put("offerId", result.getOfferId());
        payload.put("parentOfferId", original.getOfferId());
        payload.put("action", action.name());
        payload.put("status", result.getStatus().name());
        payload.put("price", result.getPrice());
        if (result.getOrderDeadline() != null) {
            payload.put("orderDeadline", result.getOrderDeadline());
        }
        payload.put("timestamp", Instant.now(clock));
        sendAfterCommit(original.getProposerId(), payload);
    }

    public void notifyOrderCreated(Order order) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_CREATED");
        payload.put("orderId", order.getOrderId());
        payload.put("offerId", order.getOfferId());
        payload.put("listingId", order.getListingId());
        payload.put("buyerId", order.getBuyerId());
        payload.put("sellerId", order.getSellerId());
        payload.put("totalAmount", order.getTotalAmount());
        payload.put("timestamp", Instant.now(clock));
        sendAfterCommit(order.getSellerId(), payload);
    }

    public void notifyOrderEscrowed(Order order, HandoverType handoverType) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_ESCROWED");
        payload.put("orderId", order.getOrderId());
        payload.put("handoverType", handoverType.name());
        payload.put("sellerDeadline", order.getSellerDeadline());
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyPickupReady(Order order, String hubId, String pickupCode) {
        Map<String, Object> buyerPayload = new LinkedHashMap<>();
        buyerPayload.put("event", "PICKUP_READY");
        buyerPayload.put("orderId", order.getOrderId());
        buyerPayload.put("hubId", hubId);
        buyerPayload.put("pickupCode", pickupCode);
        buyerPayload.put("buyerDeadline", order.getBuyerDeadline());
        buyerPayload.put("timestamp", Instant.now(clock));
        sendAfterCommit(order.getBuyerId(), buyerPayload);

        // Người bán chỉ cần biết hàng đã nhập kho; mã nhận hàng chỉ dành cho người mua.
        Map<String, Object> sellerPayload = new LinkedHashMap<>(buyerPayload);
        sellerPayload.remove("pickupCode");
        sendAfterCommit(order.getSellerId(), sellerPayload);
    }

    public void notifyOrderInspecting(Order order) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_INSPECTING");
        payload.put("orderId", order.getOrderId());
        payload.put("inspectionDeadline", order.getInspectionDeadline());
        payload.put("warningAtMinute", 10);
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyOrderHolding(Order order) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_HOLDING");
        payload.put("orderId", order.getOrderId());
        payload.put("holdUntil", order.getHoldUntil());
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyOrderCompleted(Order order, long releasedAmount, int creditDelta) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_COMPLETED");
        payload.put("orderId", order.getOrderId());
        payload.put("releasedAmount", releasedAmount);
        payload.put("creditDelta", creditDelta);
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyOrderCancelled(Order order, String reason, long refundedAmount, long storageFee, int creditDelta) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_CANCELLED");
        payload.put("orderId", order.getOrderId());
        payload.put("reason", reason);
        payload.put("refundedAmount", refundedAmount);
        payload.put("storageFee", storageFee);
        payload.put("creditDelta", creditDelta);
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyOrderReturning(Order order) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_RETURNING");
        payload.put("orderId", order.getOrderId());
        payload.put("returnDeadline", order.getReturnDeadline());
        payload.put("buyerCreditDelta", -20);
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyOrderDisputed(Order order, Dispute dispute) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_DISPUTED");
        payload.put("orderId", order.getOrderId());
        payload.put("disputeId", dispute.getDisputeId());
        payload.put("disputeStatus", dispute.getStatus().name());
        if (order.getEvidenceReturnDeadline() != null) {
            payload.put("evidenceReturnDeadline", order.getEvidenceReturnDeadline());
        }
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyOrderRefunded(Order order, String disputeId, long refundedAmount) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "ORDER_REFUNDED");
        payload.put("orderId", order.getOrderId());
        if (disputeId != null) {
            payload.put("disputeId", disputeId);
        }
        payload.put("refundedAmount", refundedAmount);
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyDisputeDecided(Order order, Dispute dispute, int creditDelta) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "DISPUTE_DECIDED");
        payload.put("orderId", order.getOrderId());
        payload.put("disputeId", dispute.getDisputeId());
        DisputeDecision decision = dispute.getDecision();
        payload.put("decision", decision != null ? decision.name() : null);
        payload.put("status", dispute.getStatus() == DisputeStatus.CLOSED ? "CLOSED" : "DECIDED");
        if (dispute.getRefundAmount() != null) {
            payload.put("refundAmount", dispute.getRefundAmount());
        }
        if (dispute.getAppealUntil() != null) {
            payload.put("appealUntil", dispute.getAppealUntil());
        }
        payload.put("creditDelta", creditDelta);
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    public void notifyDisputeAppealed(Order order, Dispute dispute) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "DISPUTE_APPEALED");
        payload.put("orderId", order.getOrderId());
        payload.put("disputeId", dispute.getDisputeId());
        payload.put("appealedBy", dispute.getAppealedBy());
        payload.put("timestamp", Instant.now(clock));
        sendToParties(order, payload);
    }

    private void sendToParties(Order order, Map<String, Object> payload) {
        List<String> recipients = new ArrayList<>(2);
        recipients.add(order.getBuyerId());
        recipients.add(order.getSellerId());
        sendAfterCommit(recipients, payload);
    }

    /**
     * Chỉ gửi sau khi transaction commit: người nhận sự kiện rồi gọi lại REST phải thấy trạng thái mới.
     * Nếu không có transaction (ví dụ job không mở transaction) thì gửi ngay.
     */
    private void sendAfterCommit(String userId, Map<String, Object> payload) {
        if (userId != null) {
            sendAfterCommit(List.of(userId), payload);
        }
    }

    private void sendAfterCommit(List<String> userIds, Map<String, Object> payload) {
        Runnable send = () -> userIds.stream()
            .filter(id -> id != null)
            .forEach(id -> messagingTemplate.convertAndSendToUser(id, USER_ORDERS_DEST, payload));
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    send.run();
                }
            });
        } else {
            send.run();
        }
    }
}
