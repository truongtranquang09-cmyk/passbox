package com.passbox.websocket;

import com.passbox.domain.entity.Order;
import com.passbox.domain.enums.HandoverType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class OrderNotificationServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-14T08:00:00Z");

    private final SimpMessagingTemplate messagingTemplate = mock(SimpMessagingTemplate.class);
    private final OrderNotificationService service =
        new OrderNotificationService(messagingTemplate, Clock.fixed(NOW, ZoneOffset.UTC));

    @AfterEach
    void clearSynchronization() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void doesNotSendBeforeCommit() {
        TransactionSynchronizationManager.initSynchronization();
        service.notifyOrderEscrowed(order(), HandoverType.HUB);

        verifyNoInteractions(messagingTemplate);

        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
        verify(messagingTemplate).convertAndSendToUser(eq("USR-BUYER"), eq("/queue/orders"), any());
        verify(messagingTemplate).convertAndSendToUser(eq("USR-SELLER"), eq("/queue/orders"), any());
    }

    @Test
    void sendsImmediatelyWithoutTransaction() {
        service.notifyOrderEscrowed(order(), HandoverType.HUB);
        verify(messagingTemplate).convertAndSendToUser(eq("USR-BUYER"), eq("/queue/orders"), any());
        verify(messagingTemplate).convertAndSendToUser(eq("USR-SELLER"), eq("/queue/orders"), any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void pickupCodeOnlyGoesToBuyer() {
        TransactionSynchronizationManager.initSynchronization();
        service.notifyPickupReady(order(), "HUB-0007", "482913");
        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);

        ArgumentCaptor<Map<String, Object>> buyerPayload = ArgumentCaptor.forClass(Map.class);
        ArgumentCaptor<Map<String, Object>> sellerPayload = ArgumentCaptor.forClass(Map.class);
        verify(messagingTemplate).convertAndSendToUser(eq("USR-BUYER"), eq("/queue/orders"), buyerPayload.capture());
        verify(messagingTemplate).convertAndSendToUser(eq("USR-SELLER"), eq("/queue/orders"), sellerPayload.capture());

        assertThat(buyerPayload.getValue()).containsEntry("pickupCode", "482913");
        assertThat(sellerPayload.getValue()).doesNotContainKey("pickupCode");
        assertThat(sellerPayload.getValue()).containsEntry("event", "PICKUP_READY");
    }

    @Test
    void doesNotSendWhenTransactionRollsBack() {
        TransactionSynchronizationManager.initSynchronization();
        service.notifyOrderEscrowed(order(), HandoverType.HUB);
        // Không gọi afterCommit; mô phỏng rollback.
        TransactionSynchronizationManager.getSynchronizations()
            .forEach(s -> s.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));
        verify(messagingTemplate, never()).convertAndSendToUser(any(), any(), any());
    }

    private Order order() {
        Order order = new Order();
        order.setOrderId("ORD-TEST-1");
        order.setBuyerId("USR-BUYER");
        order.setSellerId("USR-SELLER");
        order.setSellerDeadline(NOW.plusSeconds(86400));
        order.setBuyerDeadline(NOW.plusSeconds(172800));
        return order;
    }
}
