package com.passbox.websocket;

import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.Order;
import com.passbox.domain.enums.DisputeDecision;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.HandoverType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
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
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", "PICKUP_READY");
        payload.put("orderId", order.getOrderId());
        payload.put("hubId", hubId);
        payload.put("pickupCode", pickupCode);
        payload.put("buyerDeadline", order.getBuyerDeadline());
        payload.put("timestamp", Instant.now(clock));
        sendToUser(order.getBuyerId(), payload);
        sendToUser(order.getSellerId(), payload);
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
        sendToUser(order.getBuyerId(), payload);
        sendToUser(order.getSellerId(), payload);
    }

    private void sendToUser(String userId, Map<String, Object> payload) {
        if (userId != null) {
            messagingTemplate.convertAndSendToUser(userId, USER_ORDERS_DEST, payload);
        }
    }
}
