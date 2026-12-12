package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.FeePolicy;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.Hub;
import com.passbox.domain.entity.HubPartner;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.Payment;
import com.passbox.domain.entity.StorageSlot;
import com.passbox.domain.entity.User;
import com.passbox.domain.entity.Wallet;
import com.passbox.domain.entity.WalletTransaction;
import com.passbox.domain.enums.DisputeDecision;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.EkycStatus;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.PaymentMethod;
import com.passbox.domain.enums.PaymentPurpose;
import com.passbox.domain.enums.PaymentStatus;
import com.passbox.domain.enums.PenalizedParty;
import com.passbox.domain.enums.SlotStatus;
import com.passbox.domain.enums.WalletOwnerType;
import com.passbox.domain.enums.WalletTxDirection;
import com.passbox.domain.enums.WalletTxType;
import com.passbox.domain.statemachine.ListingStateMachine;
import com.passbox.domain.statemachine.OrderStateMachine;
import com.passbox.integration.payment.PaymentGateway;
import com.passbox.repository.DisputeRepository;
import com.passbox.repository.FeePolicyRepository;
import com.passbox.repository.HandoverRepository;
import com.passbox.repository.HubPartnerRepository;
import com.passbox.repository.HubRepository;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.PaymentRepository;
import com.passbox.repository.StorageSlotRepository;
import com.passbox.repository.UserRepository;
import com.passbox.repository.WalletRepository;
import com.passbox.repository.WalletTransactionRepository;
import com.passbox.websocket.OrderNotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class EscrowService {

    private static final Logger log = LoggerFactory.getLogger(EscrowService.class);

    private final OrderRepository orderRepository;
    private final ListingRepository listingRepository;
    private final HandoverRepository handoverRepository;
    private final PaymentRepository paymentRepository;
    private final WalletRepository walletRepository;
    private final WalletTransactionRepository walletTransactionRepository;
    private final FeePolicyRepository feePolicyRepository;
    private final HubRepository hubRepository;
    private final HubPartnerRepository hubPartnerRepository;
    private final StorageSlotRepository storageSlotRepository;
    private final DisputeRepository disputeRepository;
    private final UserRepository userRepository;
    private final FeeService feeService;
    private final CreditScoreService creditScoreService;
    private final OrderStateMachine orderStateMachine;
    private final ListingStateMachine listingStateMachine;
    private final OrderNotificationService notificationService;
    private final PaymentGateway paymentGateway;
    private final Clock clock;

    public EscrowService(
        OrderRepository orderRepository,
        ListingRepository listingRepository,
        HandoverRepository handoverRepository,
        PaymentRepository paymentRepository,
        WalletRepository walletRepository,
        WalletTransactionRepository walletTransactionRepository,
        FeePolicyRepository feePolicyRepository,
        HubRepository hubRepository,
        HubPartnerRepository hubPartnerRepository,
        StorageSlotRepository storageSlotRepository,
        DisputeRepository disputeRepository,
        UserRepository userRepository,
        FeeService feeService,
        CreditScoreService creditScoreService,
        OrderStateMachine orderStateMachine,
        ListingStateMachine listingStateMachine,
        OrderNotificationService notificationService,
        PaymentGateway paymentGateway,
        Clock clock
    ) {
        this.orderRepository = orderRepository;
        this.listingRepository = listingRepository;
        this.handoverRepository = handoverRepository;
        this.paymentRepository = paymentRepository;
        this.walletRepository = walletRepository;
        this.walletTransactionRepository = walletTransactionRepository;
        this.feePolicyRepository = feePolicyRepository;
        this.hubRepository = hubRepository;
        this.hubPartnerRepository = hubPartnerRepository;
        this.storageSlotRepository = storageSlotRepository;
        this.disputeRepository = disputeRepository;
        this.userRepository = userRepository;
        this.feeService = feeService;
        this.creditScoreService = creditScoreService;
        this.orderStateMachine = orderStateMachine;
        this.listingStateMachine = listingStateMachine;
        this.notificationService = notificationService;
        this.paymentGateway = paymentGateway;
        this.clock = clock;
    }

    /**
     * 2.1 lockEscrow(orderId, transactionRef): PAID webhook / TMR-02 reconciliation.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Order lockEscrow(String orderId, String transactionRef) {
        Instant now = Instant.now(clock);
        Order order = loadOrderForUpdate(orderId);
        Payment payment = paymentRepository.findByTransactionRef(transactionRef)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy giao dịch thanh toán: " + transactionRef));

        if (payment.getStatus() == PaymentStatus.PAID) {
            return order;
        }
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.ESCROWED);
        if (now.isAfter(order.getPaymentExpiresAt())) {
            throw new ApiException(ErrorCode.DEADLINE_PASSED, "Đơn hàng đã quá hạn thanh toán 15 phút");
        }
        if (payment.getAmount() != order.getTotalAmount()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Số tiền thanh toán không khớp tổng đơn hàng");
        }

        Listing listing = listingRepository.findByIdForUpdate(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        listingStateMachine.assertTransition(listing.getStatus(), ListingStatus.RESERVED);

        Handover handover = loadHandover(orderId);
        Wallet buyerWallet = walletRepository.findByUserId(order.getBuyerId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy ví người mua"));
        buyerWallet = lockWalletsAscending(List.of(buyerWallet.getWalletId())).get(buyerWallet.getWalletId());

        payment.setStatus(PaymentStatus.PAID);
        payment.setPaidAt(now);
        paymentRepository.save(payment);

        buyerWallet.setHoldingBalance(buyerWallet.getHoldingBalance() + order.getTotalAmount());
        buyerWallet.setUpdatedAt(now);
        walletRepository.save(buyerWallet);

        recordWalletTx(
            buyerWallet.getWalletId(),
            WalletTxType.HOLD,
            order.getTotalAmount(),
            WalletTxDirection.HOLD_LOCK,
            order.getOrderId(),
            "Escrow locked via QR payment " + transactionRef,
            now
        );

        order.setStatus(OrderStatus.ESCROWED);
        order.setSellerDeadline(computeSellerDeadline(now, handover.getType()));
        orderRepository.save(order);

        listing.setStatus(ListingStatus.RESERVED);
        listing.setUpdatedAt(now);
        listingRepository.save(listing);

        notificationService.notifyOrderEscrowed(order, handover.getType());
        return order;
    }

    /**
     * 2.2 payFromWallet(orderId): Instant payment from buyer availableBalance -> holdingBalance.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PayFromWalletResult payFromWallet(String orderId, String callerUserId, String idempotencyKey) {
        Instant now = Instant.now(clock);
        if (idempotencyKey != null) {
            Payment existing = paymentRepository.findByIdempotencyKey(idempotencyKey).orElse(null);
            if (existing != null) {
                Order existingOrder = loadOrderForUpdate(orderId);
                return new PayFromWalletResult(existingOrder, existing);
            }
        }

        Order order = loadOrderForUpdate(orderId);
        if (!order.getBuyerId().equals(callerUserId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua của đơn hàng mới được thanh toán");
        }
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.ESCROWED);
        if (now.isAfter(order.getPaymentExpiresAt())) {
            throw new ApiException(ErrorCode.DEADLINE_PASSED, "Đơn hàng đã quá hạn thanh toán 15 phút");
        }

        Listing listing = listingRepository.findByIdForUpdate(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        listingStateMachine.assertTransition(listing.getStatus(), ListingStatus.RESERVED);

        Handover handover = loadHandover(orderId);
        Wallet buyerWalletMeta = walletRepository.findByUserId(order.getBuyerId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy ví người mua"));
        Wallet buyerWallet = lockWalletsAscending(List.of(buyerWalletMeta.getWalletId())).get(buyerWalletMeta.getWalletId());

        if (buyerWallet.getAvailableBalance() < order.getTotalAmount()) {
            throw new ApiException(ErrorCode.INSUFFICIENT_BALANCE, "Số dư khả dụng không đủ");
        }

        buyerWallet.setAvailableBalance(buyerWallet.getAvailableBalance() - order.getTotalAmount());
        buyerWallet.setHoldingBalance(buyerWallet.getHoldingBalance() + order.getTotalAmount());
        buyerWallet.setUpdatedAt(now);
        walletRepository.save(buyerWallet);

        Payment payment = new Payment();
        payment.setPaymentId(IdGenerator.nextId("PAY"));
        payment.setPurpose(PaymentPurpose.ORDER_ESCROW);
        payment.setOrderId(order.getOrderId());
        payment.setUserId(order.getBuyerId());
        payment.setMethod(PaymentMethod.WALLET);
        payment.setAmount(order.getTotalAmount());
        payment.setStatus(PaymentStatus.PAID);
        payment.setTransactionRef("WLT-" + IdGenerator.nextId("TXN"));
        payment.setIdempotencyKey(idempotencyKey);
        payment.setCreatedAt(now);
        payment.setPaidAt(now);
        paymentRepository.save(payment);

        recordWalletTx(
            buyerWallet.getWalletId(),
            WalletTxType.HOLD,
            order.getTotalAmount(),
            WalletTxDirection.HOLD_LOCK,
            order.getOrderId(),
            "Move available to holding for escrow",
            now
        );

        order.setStatus(OrderStatus.ESCROWED);
        order.setSellerDeadline(computeSellerDeadline(now, handover.getType()));
        orderRepository.save(order);

        listing.setStatus(ListingStatus.RESERVED);
        listing.setUpdatedAt(now);
        listingRepository.save(listing);

        notificationService.notifyOrderEscrowed(order, handover.getType());
        return new PayFromWalletResult(order, payment);
    }

    /**
     * 2.3 releaseToSeller(orderId): Normal completion (+5/+5 credit) or dispute release.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Order releaseToSeller(String orderId) {
        return releaseToSellerInternal(orderId, true, null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Order releaseToSellerWithoutCreditBonus(String orderId) {
        return releaseToSellerInternal(orderId, false, null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Order releaseToSellerFromDispute(String orderId, PenalizedParty penalizedParty) {
        return releaseToSellerInternal(orderId, false, penalizedParty);
    }

    private Order releaseToSellerInternal(String orderId, boolean awardCompletionBonus, PenalizedParty disputePenalizedParty) {
        Instant now = Instant.now(clock);
        Order order = loadOrderForUpdate(orderId);
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.COMPLETED);

        Handover handover = loadHandover(orderId);
        Listing listing = listingRepository.findByIdForUpdate(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        FeePolicy policy = feePolicyRepository.findById(order.getFeePolicyId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy chính sách phí"));

        long sellerReceive = order.getAgreedPrice();
        long hubShare = feeService.calculateHubShare(order.getPlatformFee(), handover.getType(), policy);
        long platformKeep = feeService.calculatePlatformKeep(order.getPlatformFee(), order.getVat(), hubShare);

        if (sellerReceive + hubShare + platformKeep != order.getTotalAmount()) {
            throw new IllegalStateException("Release settlement invariant mismatch");
        }

        Wallet buyerWalletMeta = requireUserWallet(order.getBuyerId());
        Wallet sellerWalletMeta = requireUserWallet(order.getSellerId());
        Wallet platformWalletMeta = requirePlatformWallet();
        Wallet hubPartnerWalletMeta = (hubShare > 0) ? resolveHubPartnerWallet(handover.getHubId()) : null;

        List<String> walletIds = new ArrayList<>();
        walletIds.add(buyerWalletMeta.getWalletId());
        walletIds.add(sellerWalletMeta.getWalletId());
        walletIds.add(platformWalletMeta.getWalletId());
        if (hubPartnerWalletMeta != null) {
            walletIds.add(hubPartnerWalletMeta.getWalletId());
        }
        Map<String, Wallet> locked = lockWalletsAscending(walletIds);

        Wallet buyerWallet = locked.get(buyerWalletMeta.getWalletId());
        Wallet sellerWallet = locked.get(sellerWalletMeta.getWalletId());
        Wallet platformWallet = locked.get(platformWalletMeta.getWalletId());
        Wallet hubWallet = hubPartnerWalletMeta != null ? locked.get(hubPartnerWalletMeta.getWalletId()) : null;

        if (buyerWallet.getHoldingBalance() < order.getTotalAmount()) {
            throw new ApiException(ErrorCode.INSUFFICIENT_BALANCE, "Số dư tạm giữ không đủ để giải ngân");
        }

        buyerWallet.setHoldingBalance(buyerWallet.getHoldingBalance() - order.getTotalAmount());
        buyerWallet.setUpdatedAt(now);
        walletRepository.save(buyerWallet);
        recordWalletTx(buyerWallet.getWalletId(), WalletTxType.RELEASE, order.getTotalAmount(),
            WalletTxDirection.HOLD_RELEASE, order.getOrderId(), "Release escrow for completed order", now);

        sellerWallet.setAvailableBalance(sellerWallet.getAvailableBalance() + sellerReceive);
        sellerWallet.setUpdatedAt(now);
        walletRepository.save(sellerWallet);
        recordWalletTx(sellerWallet.getWalletId(), WalletTxType.RELEASE, sellerReceive,
            WalletTxDirection.CREDIT, order.getOrderId(), "Seller proceeds released", now);

        if (hubShare > 0 && hubWallet != null) {
            hubWallet.setAvailableBalance(hubWallet.getAvailableBalance() + hubShare);
            hubWallet.setUpdatedAt(now);
            walletRepository.save(hubWallet);
            recordWalletTx(hubWallet.getWalletId(), WalletTxType.HUB_SHARE, hubShare,
                WalletTxDirection.CREDIT, order.getOrderId(), "Hub 40% share of platform fee", now);
        }

        if (platformKeep > 0) {
            platformWallet.setAvailableBalance(platformWallet.getAvailableBalance() + platformKeep);
            platformWallet.setUpdatedAt(now);
            walletRepository.save(platformWallet);
            recordWalletTx(platformWallet.getWalletId(), WalletTxType.FEE, platformKeep,
                WalletTxDirection.CREDIT, order.getOrderId(), "Platform net fee + VAT", now);
        }

        order.setStatus(OrderStatus.COMPLETED);
        orderRepository.save(order);

        if (listing.getStatus() == ListingStatus.RESERVED) {
            listingStateMachine.assertTransition(listing.getStatus(), ListingStatus.SOLD);
            listing.setStatus(ListingStatus.SOLD);
            listing.setUpdatedAt(now);
            listingRepository.save(listing);
        }

        int creditDelta = 0;
        if (awardCompletionBonus) {
            creditScoreService.applyDelta(order.getBuyerId(), orderId, CreditScoreService.DELTA_SUCCESS, "Hoàn tất đơn hàng");
            creditScoreService.applyDelta(order.getSellerId(), orderId, CreditScoreService.DELTA_SUCCESS, "Hoàn tất đơn hàng");
            creditDelta = CreditScoreService.DELTA_SUCCESS;
        } else if (disputePenalizedParty == PenalizedParty.BUYER) {
            creditScoreService.applyDelta(order.getBuyerId(), orderId, CreditScoreService.DELTA_COMMITMENT_VIOLATION, "Khiếu nại không đúng sự thật");
            creditDelta = CreditScoreService.DELTA_COMMITMENT_VIOLATION;
        } else if (disputePenalizedParty == PenalizedParty.SELLER) {
            creditScoreService.applyDelta(order.getSellerId(), orderId, CreditScoreService.DELTA_COMMITMENT_VIOLATION, "Vi phạm cam kết đơn hàng");
            creditDelta = CreditScoreService.DELTA_COMMITMENT_VIOLATION;
        }

        notificationService.notifyOrderCompleted(order, sellerReceive, creditDelta);
        return order;
    }

    /**
     * 2.4 holdForWarranty(orderId): Electronic item via Hub moves INSPECTING -> HOLDING (+24h).
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Order holdForWarranty(String orderId) {
        Instant now = Instant.now(clock);
        Order order = loadOrderForUpdate(orderId);
        Handover handover = loadHandover(orderId);
        Listing listing = listingRepository.findById(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));

        if (handover.getType() != HandoverType.HUB || !listing.getCategory().isElectronic()) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Chỉ áp dụng giữ bảo đảm 24h cho đồ điện tử qua Hub");
        }
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.HOLDING);

        order.setStatus(OrderStatus.HOLDING);
        order.setHoldUntil(now.plus(24, ChronoUnit.HOURS));
        orderRepository.save(order);

        notificationService.notifyOrderHolding(order);
        return order;
    }

    /**
     * 2.5 refundBuyer(orderId, amount): Full 100% refund or partial refund.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Order refundBuyer(
        String orderId,
        long amount,
        OrderStatus targetOrderStatus,
        PenalizedParty penalizedParty,
        int sellerCreditDelta,
        int buyerCreditDelta,
        String reason
    ) {
        Instant now = Instant.now(clock);
        Order order = loadOrderForUpdate(orderId);
        Listing listing = listingRepository.findByIdForUpdate(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        Handover handover = loadHandover(orderId);
        FeePolicy policy = feePolicyRepository.findById(order.getFeePolicyId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy chính sách phí"));

        if (amount == order.getTotalAmount()) {
            return executeFullRefund(order, listing, handover, targetOrderStatus, penalizedParty, sellerCreditDelta, buyerCreditDelta, reason, now);
        }
        return executePartialRefund(order, listing, handover, policy, amount, sellerCreditDelta, buyerCreditDelta, reason, now);
    }

    private Order executeFullRefund(
        Order order,
        Listing listing,
        Handover handover,
        OrderStatus targetOrderStatus,
        PenalizedParty penalizedParty,
        int sellerCreditDelta,
        int buyerCreditDelta,
        String reason,
        Instant now
    ) {
        if (targetOrderStatus != OrderStatus.CANCELLED && targetOrderStatus != OrderStatus.REFUNDED) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Trạng thái hoàn tiền toàn bộ không hợp lệ");
        }
        orderStateMachine.assertTransition(order.getStatus(), targetOrderStatus);

        if (order.getStatus() == OrderStatus.DISPUTED) {
            Dispute dispute = disputeRepository.findByOrderId(order.getOrderId()).orElse(null);
            if (dispute != null && dispute.getStatus() == DisputeStatus.AWAITING_RETURN) {
                throw new ApiException(ErrorCode.ITEM_NOT_AT_HUB, "Chưa thể hoàn tiền vì hàng chưa ở Hub");
            }
        }

        Wallet buyerWalletMeta = requireUserWallet(order.getBuyerId());
        List<String> walletIds = new ArrayList<>();
        walletIds.add(buyerWalletMeta.getWalletId());
        Wallet hubWalletMeta = (penalizedParty == PenalizedParty.HUB && handover.getHubId() != null)
            ? resolveHubPartnerWallet(handover.getHubId())
            : null;
        if (hubWalletMeta != null) {
            walletIds.add(hubWalletMeta.getWalletId());
        }
        Map<String, Wallet> locked = lockWalletsAscending(walletIds);

        Wallet buyerWallet = locked.get(buyerWalletMeta.getWalletId());
        if (buyerWallet.getHoldingBalance() < order.getTotalAmount()) {
            throw new ApiException(ErrorCode.INSUFFICIENT_BALANCE, "Số dư tạm giữ không đủ để hoàn tiền");
        }

        buyerWallet.setHoldingBalance(buyerWallet.getHoldingBalance() - order.getTotalAmount());
        buyerWallet.setAvailableBalance(buyerWallet.getAvailableBalance() + order.getTotalAmount());
        buyerWallet.setUpdatedAt(now);
        walletRepository.save(buyerWallet);

        recordWalletTx(buyerWallet.getWalletId(), WalletTxType.REFUND, order.getTotalAmount(),
            WalletTxDirection.HOLD_RELEASE, order.getOrderId(), "Release holding for full refund", now);
        recordWalletTx(buyerWallet.getWalletId(), WalletTxType.REFUND, order.getTotalAmount(),
            WalletTxDirection.CREDIT, order.getOrderId(), reason != null ? reason : "Full refund to buyer", now);

        if (hubWalletMeta != null) {
            Wallet hubWallet = locked.get(hubWalletMeta.getWalletId());
            long liabilityMax = order.getAgreedPrice();
            long deductNow = Math.min(hubWallet.getAvailableBalance(), liabilityMax);
            if (deductNow > 0) {
                hubWallet.setAvailableBalance(hubWallet.getAvailableBalance() - deductNow);
                hubWallet.setUpdatedAt(now);
                walletRepository.save(hubWallet);
                recordWalletTx(hubWallet.getWalletId(), WalletTxType.PENALTY, deductNow,
                    WalletTxDirection.DEBIT, order.getOrderId(),
                    "Hub liability deduction (max " + liabilityMax + " VND)", now);
            }
            if (deductNow < liabilityMax) {
                log.warn("Hub partner {} owes remaining liability {} VND for order {} (contract reconciliation per QT15)",
                    hubWallet.getWalletId(), liabilityMax - deductNow, order.getOrderId());
            }
        }

        order.setStatus(targetOrderStatus);
        orderRepository.save(order);

        if (listing.getStatus() == ListingStatus.RESERVED) {
            listingStateMachine.assertTransition(listing.getStatus(), ListingStatus.OPEN);
            listing.setStatus(ListingStatus.OPEN);
            listing.setUpdatedAt(now);
            listingRepository.save(listing);
        }

        if (sellerCreditDelta != 0) {
            creditScoreService.applyDelta(order.getSellerId(), order.getOrderId(), sellerCreditDelta, reason);
        }
        if (buyerCreditDelta != 0) {
            creditScoreService.applyDelta(order.getBuyerId(), order.getOrderId(), buyerCreditDelta, reason);
        }

        if (targetOrderStatus == OrderStatus.CANCELLED) {
            notificationService.notifyOrderCancelled(order, reason != null ? reason : "CANCELLED",
                order.getTotalAmount(), 0L, sellerCreditDelta != 0 ? sellerCreditDelta : buyerCreditDelta);
        } else {
            Dispute dispute = disputeRepository.findByOrderId(order.getOrderId()).orElse(null);
            notificationService.notifyOrderRefunded(order, dispute != null ? dispute.getDisputeId() : null, order.getTotalAmount());
        }
        return order;
    }

    private Order executePartialRefund(
        Order order,
        Listing listing,
        Handover handover,
        FeePolicy policy,
        long refundAmount,
        int sellerCreditDelta,
        int buyerCreditDelta,
        String reason,
        Instant now
    ) {
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.COMPLETED);
        FeeService.PartialRefundSettlement settlement = feeService.calculatePartialRefundSettlement(
            order.getAgreedPrice(), order.getPlatformFee(), order.getVat(), refundAmount, handover.getType(), policy
        );

        Wallet buyerWalletMeta = requireUserWallet(order.getBuyerId());
        Wallet sellerWalletMeta = requireUserWallet(order.getSellerId());
        Wallet platformWalletMeta = requirePlatformWallet();
        Wallet hubWalletMeta = (settlement.hubShare() > 0) ? resolveHubPartnerWallet(handover.getHubId()) : null;

        List<String> walletIds = new ArrayList<>();
        walletIds.add(buyerWalletMeta.getWalletId());
        walletIds.add(sellerWalletMeta.getWalletId());
        walletIds.add(platformWalletMeta.getWalletId());
        if (hubWalletMeta != null) {
            walletIds.add(hubWalletMeta.getWalletId());
        }
        Map<String, Wallet> locked = lockWalletsAscending(walletIds);

        Wallet buyerWallet = locked.get(buyerWalletMeta.getWalletId());
        Wallet sellerWallet = locked.get(sellerWalletMeta.getWalletId());
        Wallet platformWallet = locked.get(platformWalletMeta.getWalletId());
        Wallet hubWallet = hubWalletMeta != null ? locked.get(hubWalletMeta.getWalletId()) : null;

        if (buyerWallet.getHoldingBalance() < order.getTotalAmount()) {
            throw new ApiException(ErrorCode.INSUFFICIENT_BALANCE, "Số dư tạm giữ không đủ để hoàn một phần");
        }

        buyerWallet.setHoldingBalance(buyerWallet.getHoldingBalance() - order.getTotalAmount());
        buyerWallet.setAvailableBalance(buyerWallet.getAvailableBalance() + settlement.buyerRefund());
        buyerWallet.setUpdatedAt(now);
        walletRepository.save(buyerWallet);
        recordWalletTx(buyerWallet.getWalletId(), WalletTxType.REFUND, order.getTotalAmount(),
            WalletTxDirection.HOLD_RELEASE, order.getOrderId(), "Release holding for partial refund", now);
        recordWalletTx(buyerWallet.getWalletId(), WalletTxType.REFUND, settlement.buyerRefund(),
            WalletTxDirection.CREDIT, order.getOrderId(), "Partial refund to buyer", now);

        sellerWallet.setAvailableBalance(sellerWallet.getAvailableBalance() + settlement.sellerReceive());
        sellerWallet.setUpdatedAt(now);
        walletRepository.save(sellerWallet);
        recordWalletTx(sellerWallet.getWalletId(), WalletTxType.RELEASE, settlement.sellerReceive(),
            WalletTxDirection.CREDIT, order.getOrderId(), "Remaining seller proceeds after partial refund", now);

        if (settlement.hubShare() > 0 && hubWallet != null) {
            hubWallet.setAvailableBalance(hubWallet.getAvailableBalance() + settlement.hubShare());
            hubWallet.setUpdatedAt(now);
            walletRepository.save(hubWallet);
            recordWalletTx(hubWallet.getWalletId(), WalletTxType.HUB_SHARE, settlement.hubShare(),
                WalletTxDirection.CREDIT, order.getOrderId(), "Hub share on partial refund", now);
        }

        if (settlement.platformKeep() > 0) {
            platformWallet.setAvailableBalance(platformWallet.getAvailableBalance() + settlement.platformKeep());
            platformWallet.setUpdatedAt(now);
            walletRepository.save(platformWallet);
            recordWalletTx(platformWallet.getWalletId(), WalletTxType.FEE, settlement.platformKeep(),
                WalletTxDirection.CREDIT, order.getOrderId(), "Platform net fee + VAT on partial refund", now);
        }

        order.setStatus(OrderStatus.COMPLETED);
        orderRepository.save(order);

        if (listing.getStatus() == ListingStatus.RESERVED) {
            listingStateMachine.assertTransition(listing.getStatus(), ListingStatus.SOLD);
            listing.setStatus(ListingStatus.SOLD);
            listing.setUpdatedAt(now);
            listingRepository.save(listing);
        }

        if (sellerCreditDelta != 0) {
            creditScoreService.applyDelta(order.getSellerId(), order.getOrderId(), sellerCreditDelta, reason);
        }
        if (buyerCreditDelta != 0) {
            creditScoreService.applyDelta(order.getBuyerId(), order.getOrderId(), buyerCreditDelta, reason);
        }

        notificationService.notifyOrderCompleted(order, settlement.sellerReceive(),
            sellerCreditDelta != 0 ? sellerCreditDelta : buyerCreditDelta);
        return order;
    }

    /**
     * 2.6 settleReturn(orderId): Buyer failed to pick up within 48h -> RETURNING -> CANCELLED.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Order settleReturn(String orderId, boolean expiredWithoutSellerPickup) {
        Instant now = Instant.now(clock);
        Order order = loadOrderForUpdate(orderId);
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.CANCELLED);

        Handover handover = loadHandover(orderId);
        Listing listing = listingRepository.findByIdForUpdate(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        FeePolicy policy = feePolicyRepository.findById(order.getFeePolicyId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy chính sách phí"));

        int overdueDays = expiredWithoutSellerPickup
            ? FeeService.DEFAULT_STORAGE_FEE_MAX_DAYS
            : feeService.calculateOverdueDays(order.getBuyerDeadline(), now, order.getReturnDeadline());

        FeeService.ReturnSettlement settlement = feeService.calculateReturnSettlement(
            order.getAgreedPrice(), order.getPlatformFee(), order.getVat(), overdueDays, policy
        );

        Wallet buyerWalletMeta = requireUserWallet(order.getBuyerId());
        Wallet hubWalletMeta = resolveHubPartnerWallet(handover.getHubId());
        Wallet platformWalletMeta = requirePlatformWallet();

        Map<String, Wallet> locked = lockWalletsAscending(List.of(
            buyerWalletMeta.getWalletId(),
            hubWalletMeta.getWalletId(),
            platformWalletMeta.getWalletId()
        ));

        Wallet buyerWallet = locked.get(buyerWalletMeta.getWalletId());
        Wallet hubWallet = locked.get(hubWalletMeta.getWalletId());
        Wallet platformWallet = locked.get(platformWalletMeta.getWalletId());

        if (buyerWallet.getHoldingBalance() < order.getTotalAmount()) {
            throw new ApiException(ErrorCode.INSUFFICIENT_BALANCE, "Số dư tạm giữ không đủ để tất toán hoàn trả");
        }

        buyerWallet.setHoldingBalance(buyerWallet.getHoldingBalance() - order.getTotalAmount());
        buyerWallet.setAvailableBalance(buyerWallet.getAvailableBalance() + settlement.buyerRefund());
        buyerWallet.setUpdatedAt(now);
        walletRepository.save(buyerWallet);

        recordWalletTx(buyerWallet.getWalletId(), WalletTxType.REFUND, order.getTotalAmount(),
            WalletTxDirection.HOLD_RELEASE, order.getOrderId(), "Release holding on return settlement", now);
        if (settlement.buyerRefund() > 0) {
            recordWalletTx(buyerWallet.getWalletId(), WalletTxType.REFUND, settlement.buyerRefund(),
                WalletTxDirection.CREDIT, order.getOrderId(), "Refund after deducting storage fee, platform fee and VAT", now);
        }

        long hubCredit = settlement.storageFee() + settlement.hubShare();
        if (hubCredit > 0) {
            hubWallet.setAvailableBalance(hubWallet.getAvailableBalance() + hubCredit);
            hubWallet.setUpdatedAt(now);
            walletRepository.save(hubWallet);
            if (settlement.storageFee() > 0) {
                recordWalletTx(hubWallet.getWalletId(), WalletTxType.STORAGE_FEE, settlement.storageFee(),
                    WalletTxDirection.CREDIT, order.getOrderId(), "Hub storage fee (" + overdueDays + " days)", now);
            }
            if (settlement.hubShare() > 0) {
                recordWalletTx(hubWallet.getWalletId(), WalletTxType.HUB_SHARE, settlement.hubShare(),
                    WalletTxDirection.CREDIT, order.getOrderId(), "Hub share of platform fee", now);
            }
        }

        if (settlement.platformKeep() > 0) {
            platformWallet.setAvailableBalance(platformWallet.getAvailableBalance() + settlement.platformKeep());
            platformWallet.setUpdatedAt(now);
            walletRepository.save(platformWallet);
            recordWalletTx(platformWallet.getWalletId(), WalletTxType.FEE, settlement.platformKeep(),
                WalletTxDirection.CREDIT, order.getOrderId(), "Platform net fee + VAT", now);
        }

        if (handover.getSlotId() != null) {
            StorageSlot slot = storageSlotRepository.findByIdForUpdate(handover.getSlotId()).orElse(null);
            if (slot != null && Objects.equals(slot.getCurrentOrderId(), order.getOrderId())) {
                slot.setStatus(SlotStatus.FREE);
                slot.setCurrentOrderId(null);
                storageSlotRepository.save(slot);
            }
        }

        order.setStorageFee(settlement.storageFee());
        order.setStatus(OrderStatus.CANCELLED);
        orderRepository.save(order);

        if (listing.getStatus() == ListingStatus.RESERVED) {
            listingStateMachine.assertTransition(listing.getStatus(), ListingStatus.OPEN);
            listing.setStatus(ListingStatus.OPEN);
            listing.setUpdatedAt(now);
            listingRepository.save(listing);
        }

        int sellerDelta = 0;
        if (expiredWithoutSellerPickup) {
            sellerDelta = creditScoreService.applyDelta(
                order.getSellerId(),
                order.getOrderId(),
                CreditScoreService.DELTA_COMMITMENT_VIOLATION,
                "Quá hạn 3 ngày không thu hồi hàng tại Hub"
            );
        }

        notificationService.notifyOrderCancelled(
            order,
            expiredWithoutSellerPickup ? "RETURN_EXPIRED" : "SELLER_RETURN_PICKUP",
            settlement.buyerRefund(),
            settlement.storageFee(),
            sellerDelta
        );
        return order;
    }

    /**
     * 2.7 creditUnmatchedPayment: Late webhook on cancelled order or mismatched amount -> credit user availableBalance.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean creditUnmatchedPayment(String userId, long amount, String transactionRef, String paymentId) {
        if (amount <= 0) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Số tiền nạp phải lớn hơn 0");
        }
        if (walletTransactionRepository.existsByTypeAndRef(WalletTxType.TOPUP, transactionRef)) {
            return true; // idempotent duplicate
        }

        Instant now = Instant.now(clock);
        Wallet walletMeta = requireUserWallet(userId);
        Wallet wallet = lockWalletsAscending(List.of(walletMeta.getWalletId())).get(walletMeta.getWalletId());

        wallet.setAvailableBalance(wallet.getAvailableBalance() + amount);
        wallet.setUpdatedAt(now);
        walletRepository.save(wallet);

        recordWalletTx(
            wallet.getWalletId(),
            WalletTxType.TOPUP,
            amount,
            WalletTxDirection.CREDIT,
            transactionRef,
            "Unmatched/late payment credited to available balance",
            now
        );

        if (paymentId != null) {
            paymentRepository.findByIdForUpdate(paymentId).ifPresent(p -> {
                if (p.getStatus() == PaymentStatus.PENDING) {
                    p.setStatus(PaymentStatus.FAILED);
                    paymentRepository.save(p);
                }
            });
        }
        return false;
    }

    /**
     * 3.1 creditTopup(userId, amount, transactionRef): Confirmed TOPUP webhook -> credit availableBalance.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean creditTopup(String paymentId, String userId, long amount, String transactionRef) {
        if (amount <= 0) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Số tiền nạp phải lớn hơn 0");
        }
        if (walletTransactionRepository.existsByTypeAndRef(WalletTxType.TOPUP, transactionRef)) {
            return true;
        }
        Instant now = Instant.now(clock);
        if (paymentId != null) {
            Payment payment = paymentRepository.findByIdForUpdate(paymentId).orElse(null);
            if (payment != null) {
                if (payment.getStatus() == PaymentStatus.PAID) {
                    return true;
                }
                payment.setStatus(PaymentStatus.PAID);
                payment.setPaidAt(now);
                payment.setTransactionRef(transactionRef);
                paymentRepository.save(payment);
            }
        }

        Wallet walletMeta = requireUserWallet(userId);
        Wallet wallet = lockWalletsAscending(List.of(walletMeta.getWalletId())).get(walletMeta.getWalletId());
        wallet.setAvailableBalance(wallet.getAvailableBalance() + amount);
        wallet.setUpdatedAt(now);
        walletRepository.save(wallet);

        recordWalletTx(
            wallet.getWalletId(),
            WalletTxType.TOPUP,
            amount,
            WalletTxDirection.CREDIT,
            transactionRef,
            "VietQR wallet top-up",
            now
        );
        return false;
    }

    /**
     * 3.2 withdrawAvailable: Verify eKYC + daily limit + lock wallet + deduct + call PaymentGateway.payout.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public WalletTransaction withdrawAvailable(
        String userId,
        long amount,
        String bankCode,
        String bankAccountNumber,
        String bankAccountName,
        long dailyWithdrawLimitVnd
    ) {
        if (amount < 10_000L) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Số tiền rút tối thiểu là 10.000 VNĐ");
        }
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        if (user.getEkycStatus() != EkycStatus.VERIFIED) {
            throw new ApiException(ErrorCode.KYC_REQUIRED, "Cần xác thực eKYC trước khi rút tiền");
        }

        Instant now = Instant.now(clock);
        Wallet walletMeta = requireUserWallet(userId);
        Wallet wallet = lockWalletsAscending(List.of(walletMeta.getWalletId())).get(walletMeta.getWalletId());

        Instant startOfDay = now.truncatedTo(ChronoUnit.DAYS);
        long withdrawnToday = walletTransactionRepository.sumAmountByWalletIdAndTypeSince(
            wallet.getWalletId(), WalletTxType.WITHDRAW, startOfDay
        );
        if (withdrawnToday + amount > dailyWithdrawLimitVnd) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Vượt hạn mức rút tiền trong ngày (QT18)");
        }

        if (wallet.getAvailableBalance() < amount) {
            throw new ApiException(ErrorCode.INSUFFICIENT_BALANCE, "Số dư khả dụng không đủ");
        }

        wallet.setAvailableBalance(wallet.getAvailableBalance() - amount);
        wallet.setUpdatedAt(now);
        walletRepository.save(wallet);

        String payoutRef = IdGenerator.nextId("POUT");
        WalletTransaction tx = recordWalletTx(
            wallet.getWalletId(),
            WalletTxType.WITHDRAW,
            amount,
            WalletTxDirection.DEBIT,
            payoutRef,
            "Withdraw to " + bankCode + " " + bankAccountNumber,
            now
        );

        PaymentGateway.PayoutResult result = paymentGateway.payout(
            new PaymentGateway.PayoutCommand(payoutRef, bankCode, bankAccountNumber, bankAccountName, amount)
        );
        if (!result.success()) {
            throw new ApiException(ErrorCode.GATEWAY_ERROR, "Lỗi cổng thanh toán khi chi hộ: " + result.failureReason());
        }
        return tx;
    }

    private Instant computeSellerDeadline(Instant now, HandoverType handoverType) {
        return handoverType == HandoverType.HUB
            ? now.plus(24, ChronoUnit.HOURS)
            : now.plus(48, ChronoUnit.HOURS);
    }

    private Order loadOrderForUpdate(String orderId) {
        return orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng: " + orderId));
    }

    private Handover loadHandover(String orderId) {
        return handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận của đơn: " + orderId));
    }

    private Wallet requireUserWallet(String userId) {
        return walletRepository.findByUserId(userId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy ví người dùng: " + userId));
    }

    private Wallet requirePlatformWallet() {
        return walletRepository.findByOwnerType(WalletOwnerType.PLATFORM)
            .orElseThrow(() -> new ApiException(ErrorCode.INTERNAL_ERROR, "Thiếu ví hệ thống PLATFORM"));
    }

    private Wallet resolveHubPartnerWallet(String hubId) {
        if (hubId == null) {
            throw new ApiException(ErrorCode.NOT_FOUND, "Thiếu mã Trạm Hub");
        }
        Hub hub = hubRepository.findById(hubId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy Trạm Hub: " + hubId));
        HubPartner partner = hubPartnerRepository.findById(hub.getPartnerId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đối tác Hub: " + hub.getPartnerId()));
        return requireUserWallet(partner.getOwnerUserId());
    }

    private Map<String, Wallet> lockWalletsAscending(List<String> walletIds) {
        List<String> sortedDistinct = walletIds.stream()
            .distinct()
            .sorted(Comparator.naturalOrder())
            .toList();
        return walletRepository.findAllByWalletIdInOrderByWalletIdAscForUpdate(sortedDistinct).stream()
            .collect(Collectors.toMap(Wallet::getWalletId, Function.identity()));
    }

    private WalletTransaction recordWalletTx(
        String walletId,
        WalletTxType type,
        long amount,
        WalletTxDirection direction,
        String ref,
        String note,
        Instant createdAt
    ) {
        WalletTransaction tx = new WalletTransaction();
        tx.setTxId(IdGenerator.nextId("WTX"));
        tx.setWalletId(walletId);
        tx.setType(type);
        tx.setAmount(amount);
        tx.setDirection(direction);
        tx.setRef(ref);
        tx.setNote(note);
        tx.setCreatedAt(createdAt);
        return walletTransactionRepository.save(tx);
    }

    public record PayFromWalletResult(Order order, Payment payment) {
    }
}
