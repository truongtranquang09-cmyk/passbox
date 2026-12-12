package com.passbox.scheduler;

import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Offer;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.Payment;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.PaymentMethod;
import com.passbox.domain.enums.PaymentPurpose;
import com.passbox.domain.enums.PaymentStatus;
import com.passbox.domain.enums.PenalizedParty;
import com.passbox.domain.statemachine.DisputeStateMachine;
import com.passbox.domain.statemachine.OfferStateMachine;
import com.passbox.domain.statemachine.OrderStateMachine;
import com.passbox.integration.payment.PaymentGateway;
import com.passbox.repository.DisputeRepository;
import com.passbox.repository.HandoverRepository;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OfferRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.PaymentRepository;
import com.passbox.service.CreditScoreService;
import com.passbox.service.DisputeService;
import com.passbox.service.EscrowService;
import com.passbox.websocket.OrderNotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class TimerService {

    private static final Logger log = LoggerFactory.getLogger(TimerService.class);

    private final OrderRepository orderRepository;
    private final OfferRepository offerRepository;
    private final PaymentRepository paymentRepository;
    private final HandoverRepository handoverRepository;
    private final ListingRepository listingRepository;
    private final DisputeRepository disputeRepository;
    private final EscrowService escrowService;
    private final DisputeService disputeService;
    private final CreditScoreService creditScoreService;
    private final PaymentGateway paymentGateway;
    private final OrderStateMachine orderStateMachine;
    private final OfferStateMachine offerStateMachine;
    private final DisputeStateMachine disputeStateMachine;
    private final OrderNotificationService notificationService;
    private final Clock clock;

    public TimerService(
        OrderRepository orderRepository,
        OfferRepository offerRepository,
        PaymentRepository paymentRepository,
        HandoverRepository handoverRepository,
        ListingRepository listingRepository,
        DisputeRepository disputeRepository,
        EscrowService escrowService,
        DisputeService disputeService,
        CreditScoreService creditScoreService,
        PaymentGateway paymentGateway,
        OrderStateMachine orderStateMachine,
        OfferStateMachine offerStateMachine,
        DisputeStateMachine disputeStateMachine,
        OrderNotificationService notificationService,
        Clock clock
    ) {
        this.orderRepository = orderRepository;
        this.offerRepository = offerRepository;
        this.paymentRepository = paymentRepository;
        this.handoverRepository = handoverRepository;
        this.listingRepository = listingRepository;
        this.disputeRepository = disputeRepository;
        this.escrowService = escrowService;
        this.disputeService = disputeService;
        this.creditScoreService = creditScoreService;
        this.paymentGateway = paymentGateway;
        this.orderStateMachine = orderStateMachine;
        this.offerStateMachine = offerStateMachine;
        this.disputeStateMachine = disputeStateMachine;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${passbox.timer.scan-interval-ms:60000}")
    public void runAllTimers() {
        Instant now = Instant.now(clock);
        processPaymentExpiries(now);          // TMR-01
        processPendingQrReconciliation(now);  // TMR-02
        processExpiredOffers(now);            // TMR-03 & TMR-04
        processSellerAndP2pTimeouts(now);     // TMR-05 & TMR-06
        processBuyerPickupTimeouts(now);      // TMR-07
        processInspectionTimeouts(now);       // TMR-08
        processWarrantyHoldCompletions(now);  // TMR-09
        processEvidenceReturnTimeouts(now);   // TMR-10
        processReturnReclaimTimeouts(now);    // TMR-11
        processDisputeAppealExpiries(now);    // TMR-12
    }

    /** TMR-01: PENDING_PAYMENT > paymentExpiresAt -> CANCELLED. */
    @Transactional
    public int processPaymentExpiries(Instant now) {
        List<Order> expired = orderRepository.findByStatusAndPaymentExpiresAtBefore(OrderStatus.PENDING_PAYMENT, now);
        for (Order order : expired) {
            try {
                orderStateMachine.assertTransition(order.getStatus(), OrderStatus.CANCELLED);
                order.setStatus(OrderStatus.CANCELLED);
                orderRepository.save(order);
                notificationService.notifyOrderCancelled(order, "PAYMENT_EXPIRED", 0L, 0L, 0);
            } catch (Exception ex) {
                log.warn("TMR-01 failed for order {}: {}", order.getOrderId(), ex.getMessage());
            }
        }
        return expired.size();
    }

    /** TMR-02: QR PENDING > 2m while order still valid -> queryStatus -> lockEscrow or creditUnmatchedPayment. */
    @Transactional
    public int processPendingQrReconciliation(Instant now) {
        Instant cutoff = now.minus(2, ChronoUnit.MINUTES);
        List<Payment> pendingPayments = paymentRepository.findByMethodAndStatusAndCreatedAtBefore(
            PaymentMethod.QR, PaymentStatus.PENDING, cutoff
        );
        int reconciled = 0;
        for (Payment payment : pendingPayments) {
            if (payment.getTransactionRef() == null) {
                continue;
            }
            try {
                PaymentGateway.GatewayPaymentStatus gw = paymentGateway.queryStatus(payment.getTransactionRef());
                if ("PAID".equalsIgnoreCase(gw.status())) {
                    if (payment.getPurpose() == PaymentPurpose.TOPUP) {
                        escrowService.creditTopup(payment.getPaymentId(), payment.getUserId(), gw.amountVnd(), payment.getTransactionRef());
                        reconciled++;
                    } else if (payment.getOrderId() != null) {
                        Order order = orderRepository.findById(payment.getOrderId()).orElse(null);
                        if (order != null && order.getStatus() == OrderStatus.PENDING_PAYMENT
                            && !now.isAfter(order.getPaymentExpiresAt())
                            && gw.amountVnd() == order.getTotalAmount()) {
                            escrowService.lockEscrow(order.getOrderId(), payment.getTransactionRef());
                        } else if (order != null) {
                            escrowService.creditUnmatchedPayment(order.getBuyerId(), gw.amountVnd(), payment.getTransactionRef(), payment.getPaymentId());
                        }
                        reconciled++;
                    }
                } else if ("EXPIRED".equalsIgnoreCase(gw.status()) || "FAILED".equalsIgnoreCase(gw.status())) {
                    payment.setStatus("EXPIRED".equalsIgnoreCase(gw.status()) ? PaymentStatus.EXPIRED : PaymentStatus.FAILED);
                    paymentRepository.save(payment);
                }
            } catch (Exception ex) {
                log.warn("TMR-02 failed for payment {}: {}", payment.getPaymentId(), ex.getMessage());
            }
        }
        return reconciled;
    }

    /** TMR-03 (PENDING > expiresAt) & TMR-04 (ACCEPTED > orderDeadline with no Order). */
    @Transactional
    public int processExpiredOffers(Instant now) {
        int count = 0;
        for (Offer offer : offerRepository.findByStatusAndExpiresAtBefore(OfferStatus.PENDING, now)) {
            offerStateMachine.assertTransition(offer.getStatus(), OfferStatus.EXPIRED);
            offer.setStatus(OfferStatus.EXPIRED);
            offerRepository.save(offer);
            count++;
        }
        for (Offer offer : offerRepository.findByStatusAndOrderDeadlineBefore(OfferStatus.ACCEPTED, now)) {
            if (orderRepository.findByOfferId(offer.getOfferId()).isEmpty()) {
                offerStateMachine.assertTransition(offer.getStatus(), OfferStatus.EXPIRED);
                offer.setStatus(OfferStatus.EXPIRED);
                offerRepository.save(offer);
                count++;
            }
        }
        return count;
    }

    /** TMR-05 (HUB seller 24h timeout -> -20 seller) & TMR-06 (P2P 48h timeout -> 0 credit delta). */
    public int processSellerAndP2pTimeouts(Instant now) {
        List<Order> overdue = orderRepository.findByStatusAndSellerDeadlineBefore(OrderStatus.ESCROWED, now);
        int processed = 0;
        for (Order order : overdue) {
            try {
                Handover handover = handoverRepository.findByOrderId(order.getOrderId()).orElse(null);
                if (handover == null) continue;
                if (handover.getType() == HandoverType.HUB) {
                    escrowService.refundBuyer(
                        order.getOrderId(),
                        order.getTotalAmount(),
                        OrderStatus.CANCELLED,
                        PenalizedParty.SELLER,
                        CreditScoreService.DELTA_COMMITMENT_VIOLATION,
                        0,
                        "Người bán quá hạn 24 giờ không gửi hàng ra Hub"
                    );
                } else {
                    escrowService.refundBuyer(
                        order.getOrderId(),
                        order.getTotalAmount(),
                        OrderStatus.CANCELLED,
                        PenalizedParty.NONE,
                        0,
                        0,
                        "Quá hạn 48 giờ bàn giao trực tiếp P2P"
                    );
                }
                processed++;
            } catch (Exception ex) {
                log.warn("TMR-05/06 failed for order {}: {}", order.getOrderId(), ex.getMessage());
            }
        }
        return processed;
    }

    /** TMR-07: STORED > buyerDeadline (48h) -> RETURNING, returnDeadline = now + 3d, BUYER -20. */
    @Transactional
    public int processBuyerPickupTimeouts(Instant now) {
        List<Order> overdue = orderRepository.findByStatusAndBuyerDeadlineBefore(OrderStatus.STORED, now);
        int processed = 0;
        for (Order order : overdue) {
            try {
                orderStateMachine.assertTransition(order.getStatus(), OrderStatus.RETURNING);
                order.setStatus(OrderStatus.RETURNING);
                order.setReturnDeadline(now.plus(3, ChronoUnit.DAYS));
                orderRepository.save(order);

                creditScoreService.applyDelta(
                    order.getBuyerId(),
                    order.getOrderId(),
                    CreditScoreService.DELTA_COMMITMENT_VIOLATION,
                    "Quá hạn 48 giờ không đến Hub nhận hàng"
                );
                notificationService.notifyOrderReturning(order);
                processed++;
            } catch (Exception ex) {
                log.warn("TMR-07 failed for order {}: {}", order.getOrderId(), ex.getMessage());
            }
        }
        return processed;
    }

    /** TMR-08: INSPECTING > inspectionDeadline (20m) -> auto-accept (HOLDING if electronic HUB, else COMPLETED). */
    public int processInspectionTimeouts(Instant now) {
        List<Order> overdue = orderRepository.findByStatusAndInspectionDeadlineBefore(OrderStatus.INSPECTING, now);
        int processed = 0;
        for (Order order : overdue) {
            try {
                Handover handover = handoverRepository.findByOrderId(order.getOrderId()).orElse(null);
                Listing listing = listingRepository.findById(order.getListingId()).orElse(null);
                if (handover != null && listing != null && handover.getType() == HandoverType.HUB && listing.getCategory().isElectronic()) {
                    escrowService.holdForWarranty(order.getOrderId());
                } else {
                    escrowService.releaseToSeller(order.getOrderId());
                }
                processed++;
            } catch (Exception ex) {
                log.warn("TMR-08 failed for order {}: {}", order.getOrderId(), ex.getMessage());
            }
        }
        return processed;
    }

    /** TMR-09: HOLDING > holdUntil (24h) -> releaseToSeller (+5/+5). */
    public int processWarrantyHoldCompletions(Instant now) {
        List<Order> ready = orderRepository.findByStatusAndHoldUntilBefore(OrderStatus.HOLDING, now);
        int processed = 0;
        for (Order order : ready) {
            try {
                if (disputeRepository.findByOrderId(order.getOrderId()).isEmpty()) {
                    escrowService.releaseToSeller(order.getOrderId());
                    processed++;
                }
            } catch (Exception ex) {
                log.warn("TMR-09 failed for order {}: {}", order.getOrderId(), ex.getMessage());
            }
        }
        return processed;
    }

    /** TMR-10: DISPUTED + AWAITING_RETURN > evidenceReturnDeadline (24h) -> close dispute & releaseToSeller (0 credit delta). */
    @Transactional
    public int processEvidenceReturnTimeouts(Instant now) {
        List<Order> overdue = orderRepository.findByStatusAndEvidenceReturnDeadlineBefore(OrderStatus.DISPUTED, now);
        int processed = 0;
        for (Order order : overdue) {
            try {
                Dispute dispute = disputeRepository.findByOrderId(order.getOrderId()).orElse(null);
                if (dispute != null && dispute.getStatus() == DisputeStatus.AWAITING_RETURN) {
                    disputeStateMachine.assertTransition(dispute.getStatus(), DisputeStatus.CLOSED);
                    dispute.setStatus(DisputeStatus.CLOSED);
                    dispute.setDecisionReason("Quá hạn 24 giờ không đưa hàng lỗi ẩn về Hub");
                    disputeRepository.save(dispute);
                    escrowService.releaseToSellerWithoutCreditBonus(order.getOrderId());
                    processed++;
                }
            } catch (Exception ex) {
                log.warn("TMR-10 failed for order {}: {}", order.getOrderId(), ex.getMessage());
            }
        }
        return processed;
    }

    /** TMR-11: RETURNING > returnDeadline (3 days) -> settleReturn(expired=true), SELLER -20. */
    public int processReturnReclaimTimeouts(Instant now) {
        List<Order> overdue = orderRepository.findByStatusAndReturnDeadlineBefore(OrderStatus.RETURNING, now);
        int processed = 0;
        for (Order order : overdue) {
            try {
                escrowService.settleReturn(order.getOrderId(), true);
                processed++;
            } catch (Exception ex) {
                log.warn("TMR-11 failed for order {}: {}", order.getOrderId(), ex.getMessage());
            }
        }
        return processed;
    }

    /** TMR-12: Dispute DECIDED > appealUntil (48h) -> finalize dispute & execute money/credit. */
    public int processDisputeAppealExpiries(Instant now) {
        List<Dispute> ready = disputeRepository.findByStatusAndAppealUntilBefore(DisputeStatus.DECIDED, now);
        int processed = 0;
        for (Dispute dispute : ready) {
            try {
                disputeService.finalizeDecidedDispute(dispute.getDisputeId());
                processed++;
            } catch (Exception ex) {
                log.warn("TMR-12 failed for dispute {}: {}", dispute.getDisputeId(), ex.getMessage());
            }
        }
        return processed;
    }
}
