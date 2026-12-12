package com.passbox;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.passbox.common.GeoUtils;
import com.passbox.common.IdGenerator;
import com.passbox.config.PassBoxProperties;
import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.FeePolicy;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Offer;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.Payment;
import com.passbox.domain.entity.User;
import com.passbox.domain.entity.Wallet;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.ListingCategory;
import com.passbox.domain.enums.ListingSize;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.PaymentMethod;
import com.passbox.domain.enums.PaymentPurpose;
import com.passbox.domain.enums.PaymentStatus;
import com.passbox.domain.enums.PenalizedParty;
import com.passbox.domain.enums.WalletOwnerType;
import com.passbox.dto.OrderDisputeDtos.WebhookAckResponse;
import com.passbox.integration.payment.MockVietQrPaymentGateway;
import com.passbox.repository.DisputeRepository;
import com.passbox.repository.FeePolicyRepository;
import com.passbox.repository.HandoverRepository;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OfferRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.PaymentRepository;
import com.passbox.repository.UserRepository;
import com.passbox.repository.WalletRepository;
import com.passbox.repository.WalletTransactionRepository;
import com.passbox.scheduler.TimerService;
import com.passbox.service.CreditScoreService;
import com.passbox.service.EscrowService;
import com.passbox.service.FeeService;
import com.passbox.service.PaymentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class MoneyTestVectorsTest {

    @Autowired private ObjectMapper objectMapper;
    @Autowired private FeeService feeService;
    @Autowired private EscrowService escrowService;
    @Autowired private PaymentService paymentService;
    @Autowired private TimerService timerService;
    @Autowired private PassBoxProperties properties;
    @Autowired private FeePolicyRepository feePolicyRepository;
    @Autowired private ListingRepository listingRepository;
    @Autowired private OfferRepository offerRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private HandoverRepository handoverRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private DisputeRepository disputeRepository;
    @Autowired private WalletRepository walletRepository;
    @Autowired private WalletTransactionRepository walletTransactionRepository;
    @Autowired private UserRepository userRepository;

    @Test
    void all17ContractMoneyTestVectorsPass() throws Exception {
        Path vectorsPath = Path.of("..", "contracts", "domain", "money-test-vectors.json");
        JsonNode root = objectMapper.readTree(Files.readString(vectorsPath));
        JsonNode vectors = root.get("vectors");
        assertThat(vectors).hasSize(17);

        FeePolicy policy = feePolicyRepository.findById("POL-DEFAULT-001").orElseThrow();

        for (JsonNode v : vectors) {
            String id = v.get("id").asText();
            JsonNode input = v.get("input");
            JsonNode expected = v.get("expected");

            switch (id) {
                case "TV-01", "TV-02", "TV-11" -> verifyCompletedVector(id, input, expected, policy);
                case "TV-03" -> verifyPaymentExpiredVector(id, input, expected, policy);
                case "TV-04", "TV-05" -> verifyEscrowedTimeoutVector(id, input, expected, policy);
                case "TV-06", "TV-12" -> verifyReturnSettlementVector(id, input, expected, policy);
                case "TV-07", "TV-08", "TV-09", "TV-10", "TV-13" -> verifyDisputeVector(id, input, expected, policy);
                case "TV-14" -> verifyWebhookIdempotencyVector(input, expected, policy);
                case "TV-15", "TV-16" -> verifyWebhookUnmatchedVector(id, input, expected, policy);
                case "TV-17" -> verifyHiddenDefectReturnExpiredVector(input, expected, policy);
                default -> throw new AssertionError("Unhandled test vector: " + id);
            }
        }
    }

    private void verifyCompletedVector(String id, JsonNode input, JsonNode expected, FeePolicy policy) {
        long agreedPrice = input.get("agreedPrice").asLong();
        HandoverType type = HandoverType.valueOf(input.get("handoverType").asText());
        boolean isElectronic = input.path("isElectronic").asBoolean(false);

        FeeService.FeeBreakdown fees = feeService.calculateOrderFees(agreedPrice, policy);
        assertFees(id, fees, expected);

        WalletSnapshot before = snapshotWallets();
        int buyerScoreBefore = score("USR-BUYER-01");
        int sellerScoreBefore = score("USR-SELLER-01");

        Order order = createEscrowedOrder(agreedPrice, type, isElectronic, policy);
        order.setStatus(type == HandoverType.P2P ? OrderStatus.ESCROWED : OrderStatus.HOLDING);
        orderRepository.save(order);

        escrowService.releaseToSeller(order.getOrderId());

        WalletSnapshot after = snapshotWallets();
        assertThat(after.sellerAvail - before.sellerAvail).as(id + " sellerReceive").isEqualTo(expected.get("sellerReceive").asLong());
        assertThat(after.hubAvail - before.hubAvail).as(id + " hubShare").isEqualTo(expected.get("hubShare").asLong());
        assertThat(after.platformAvail - before.platformAvail).as(id + " platformKeep").isEqualTo(expected.get("platformKeep").asLong());
        assertThat(score("USR-BUYER-01") - buyerScoreBefore).as(id + " buyerCredit").isEqualTo(expected.get("creditDelta").get("buyer").asInt());
        assertThat(score("USR-SELLER-01") - sellerScoreBefore).as(id + " sellerCredit").isEqualTo(expected.get("creditDelta").get("seller").asInt());
    }

    private void verifyPaymentExpiredVector(String id, JsonNode input, JsonNode expected, FeePolicy policy) {
        long agreedPrice = input.get("agreedPrice").asLong();
        FeeService.FeeBreakdown fees = feeService.calculateOrderFees(agreedPrice, policy);
        assertFees(id, fees, expected);

        Order order = createPendingOrder(agreedPrice, HandoverType.HUB, false, policy);
        order.setPaymentExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        orderRepository.save(order);

        timerService.processPaymentExpiries(Instant.now());
        Order reloaded = orderRepository.findById(order.getOrderId()).orElseThrow();
        assertThat(reloaded.getStatus()).as(id).isEqualTo(OrderStatus.CANCELLED);
    }

    private void verifyEscrowedTimeoutVector(String id, JsonNode input, JsonNode expected, FeePolicy policy) {
        long agreedPrice = input.get("agreedPrice").asLong();
        HandoverType type = HandoverType.valueOf(input.get("handoverType").asText());
        FeeService.FeeBreakdown fees = feeService.calculateOrderFees(agreedPrice, policy);
        assertFees(id, fees, expected);

        WalletSnapshot before = snapshotWallets();
        int buyerScoreBefore = score("USR-BUYER-01");
        int sellerScoreBefore = score("USR-SELLER-01");

        Order order = createEscrowedOrder(agreedPrice, type, false, policy);
        order.setSellerDeadline(Instant.now().minus(1, ChronoUnit.MINUTES));
        orderRepository.save(order);

        timerService.processSellerAndP2pTimeouts(Instant.now());

        WalletSnapshot after = snapshotWallets();
        assertThat(after.buyerAvail - before.buyerAvail).as(id + " buyerRefund").isEqualTo(expected.get("buyerRefund").asLong());
        assertThat(after.sellerAvail - before.sellerAvail).as(id + " sellerReceive").isEqualTo(expected.get("sellerReceive").asLong());
        assertThat(after.platformAvail - before.platformAvail).as(id + " platformKeep").isEqualTo(expected.get("platformKeep").asLong());
        assertThat(after.hubAvail - before.hubAvail).as(id + " hubShare").isEqualTo(expected.get("hubShare").asLong());
        assertThat(score("USR-BUYER-01") - buyerScoreBefore).as(id + " buyerCredit").isEqualTo(expected.get("creditDelta").get("buyer").asInt());
        assertThat(score("USR-SELLER-01") - sellerScoreBefore).as(id + " sellerCredit").isEqualTo(expected.get("creditDelta").get("seller").asInt());
    }

    private void verifyReturnSettlementVector(String id, JsonNode input, JsonNode expected, FeePolicy policy) {
        long agreedPrice = input.get("agreedPrice").asLong();
        int overdueDays = input.get("overdueDays").asInt();
        boolean sellerPickedUp = input.get("sellerPickedUpReturn").asBoolean();

        FeeService.FeeBreakdown fees = feeService.calculateOrderFees(agreedPrice, policy);
        assertFees(id, fees, expected);

        FeeService.ReturnSettlement calc = feeService.calculateReturnSettlement(
            agreedPrice, fees.platformFee(), fees.vat(), overdueDays, policy
        );
        assertThat(calc.storageFee()).as(id + " storageFee").isEqualTo(expected.get("storageFee").asLong());
        assertThat(calc.buyerRefund()).as(id + " buyerRefund").isEqualTo(expected.get("buyerRefund").asLong());
        assertThat(calc.hubShare()).as(id + " hubShare").isEqualTo(expected.get("hubShare").asLong());
        assertThat(calc.platformKeep()).as(id + " platformKeep").isEqualTo(expected.get("platformKeep").asLong());

        WalletSnapshot before = snapshotWallets();
        int buyerScoreBefore = score("USR-BUYER-01");
        int sellerScoreBefore = score("USR-SELLER-01");

        Order order = createEscrowedOrder(agreedPrice, HandoverType.HUB, false, policy);
        order.setStatus(OrderStatus.STORED);
        order.setBuyerDeadline(Instant.now().minus(overdueDays, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        orderRepository.save(order);

        // TMR-07 transitions STORED -> RETURNING and deducts -20 from buyer
        timerService.processBuyerPickupTimeouts(Instant.now());

        if (sellerPickedUp) {
            Order returning = orderRepository.findById(order.getOrderId()).orElseThrow();
            returning.setBuyerDeadline(Instant.now().minus(overdueDays * 24L - 1, ChronoUnit.HOURS));
            orderRepository.save(returning);
            escrowService.settleReturn(order.getOrderId(), false);
        } else {
            Order returning = orderRepository.findById(order.getOrderId()).orElseThrow();
            returning.setReturnDeadline(Instant.now().minus(1, ChronoUnit.MINUTES));
            orderRepository.save(returning);
            timerService.processReturnReclaimTimeouts(Instant.now());
        }

        WalletSnapshot after = snapshotWallets();
        assertThat(after.buyerAvail - before.buyerAvail).as(id + " buyerRefund").isEqualTo(expected.get("buyerRefund").asLong());
        assertThat(after.hubAvail - before.hubAvail).as(id + " hubTotal")
            .isEqualTo(expected.get("hubShare").asLong() + expected.get("hubStorageFee").asLong());
        assertThat(after.platformAvail - before.platformAvail).as(id + " platformKeep").isEqualTo(expected.get("platformKeep").asLong());
        assertThat(score("USR-BUYER-01") - buyerScoreBefore).as(id + " buyerCredit").isEqualTo(expected.get("creditDelta").get("buyer").asInt());
        assertThat(score("USR-SELLER-01") - sellerScoreBefore).as(id + " sellerCredit").isEqualTo(expected.get("creditDelta").get("seller").asInt());
    }

    private void verifyDisputeVector(String id, JsonNode input, JsonNode expected, FeePolicy policy) {
        long agreedPrice = input.get("agreedPrice").asLong();
        HandoverType type = HandoverType.valueOf(input.get("handoverType").asText());
        String decision = input.get("decision").asText();
        PenalizedParty party = PenalizedParty.valueOf(input.get("penalizedParty").asText());

        FeeService.FeeBreakdown fees = feeService.calculateOrderFees(agreedPrice, policy);
        assertFees(id, fees, expected);

        WalletSnapshot before = snapshotWallets();
        int buyerScoreBefore = score("USR-BUYER-01");
        int sellerScoreBefore = score("USR-SELLER-01");

        Order order = createEscrowedOrder(agreedPrice, type, false, policy);
        order.setStatus(OrderStatus.DISPUTED);
        orderRepository.save(order);

        if ("REFUND_BUYER".equals(decision)) {
            int sellerDelta = party == PenalizedParty.SELLER
                ? (input.path("fraud").asBoolean(true) ? CreditScoreService.DELTA_QUALITY_FRAUD : CreditScoreService.DELTA_COMMITMENT_VIOLATION)
                : 0;
            escrowService.refundBuyer(order.getOrderId(), order.getTotalAmount(), OrderStatus.REFUNDED, party, sellerDelta, 0, id);
        } else if ("RELEASE_SELLER".equals(decision)) {
            escrowService.releaseToSellerFromDispute(order.getOrderId(), party);
        } else if ("PARTIAL_REFUND".equals(decision)) {
            long refundAmount = input.get("refundAmount").asLong();
            int sellerDelta = party == PenalizedParty.SELLER ? CreditScoreService.DELTA_COMMITMENT_VIOLATION : 0;
            int buyerDelta = party == PenalizedParty.BUYER ? CreditScoreService.DELTA_COMMITMENT_VIOLATION : 0;
            escrowService.refundBuyer(order.getOrderId(), refundAmount, OrderStatus.COMPLETED, party, sellerDelta, buyerDelta, id);
        }

        WalletSnapshot after = snapshotWallets();
        assertThat(after.buyerAvail - before.buyerAvail).as(id + " buyerRefund").isEqualTo(expected.get("buyerRefund").asLong());
        assertThat(after.sellerAvail - before.sellerAvail).as(id + " sellerReceive").isEqualTo(expected.get("sellerReceive").asLong());
        assertThat(after.platformAvail - before.platformAvail).as(id + " platformKeep").isEqualTo(expected.get("platformKeep").asLong());
        if (party != PenalizedParty.HUB) {
            assertThat(after.hubAvail - before.hubAvail).as(id + " hubShare").isEqualTo(expected.get("hubShare").asLong());
        }
        assertThat(score("USR-BUYER-01") - buyerScoreBefore).as(id + " buyerCredit").isEqualTo(expected.get("creditDelta").get("buyer").asInt());
        assertThat(score("USR-SELLER-01") - sellerScoreBefore).as(id + " sellerCredit").isEqualTo(expected.get("creditDelta").get("seller").asInt());
    }

    private void verifyWebhookIdempotencyVector(JsonNode input, JsonNode expected, FeePolicy policy) {
        Order order = createPendingOrder(300000L, HandoverType.HUB, false, policy);
        String paymentId = "PAY-TV14-" + IdGenerator.nextId("P");
        String txRef = "TXN-TV14-" + IdGenerator.nextId("T");
        createPendingQrPayment(paymentId, order.getOrderId(), order.getBuyerId(), order.getTotalAmount(), txRef);

        long txCountBefore = walletTransactionRepository.count();
        WalletSnapshot before = snapshotWallets();

        String raw = "{\"paymentId\":\"" + paymentId + "\",\"status\":\"PAID\",\"amount\":316200,\"transactionRef\":\"" + txRef + "\"}";
        String sig = "sha256=" + MockVietQrPaymentGateway.hmacSha256Hex(properties.getWebhook().getSecret(), raw);

        WebhookAckResponse first = paymentService.handleWebhook(raw, sig);
        WebhookAckResponse second = paymentService.handleWebhook(raw, sig);

        assertThat(first.received()).isTrue();
        assertThat(first.duplicate()).isNull();
        assertThat(second.received()).isTrue();
        assertThat(second.duplicate()).isTrue();
        assertThat(orderRepository.findById(order.getOrderId()).orElseThrow().getStatus()).isEqualTo(OrderStatus.ESCROWED);
        WalletSnapshot after = snapshotWallets();
        assertThat(after.buyerAvail - before.buyerAvail).isEqualTo(expected.get("buyerAvailableBalanceDelta").asLong());
        assertThat(after.buyerHolding - before.buyerHolding).isEqualTo(expected.get("buyerHoldingBalanceDelta").asLong());
        assertThat(walletTransactionRepository.count() - txCountBefore).isEqualTo(expected.get("walletTxCountCreated").asLong());
    }

    private void verifyWebhookUnmatchedVector(String id, JsonNode input, JsonNode expected, FeePolicy policy) {
        OrderStatus beforeStatus = OrderStatus.valueOf(input.get("orderStatusBefore").asText());
        long webhookAmount = input.get("webhook").get("amount").asLong();

        Order order = createPendingOrder(300000L, HandoverType.HUB, false, policy);
        order.setStatus(beforeStatus);
        orderRepository.save(order);

        String paymentId = "PAY-" + id + "-" + IdGenerator.nextId("P");
        String txRef = "TXN-" + id + "-" + IdGenerator.nextId("T");
        createPendingQrPayment(paymentId, order.getOrderId(), order.getBuyerId(), order.getTotalAmount(), txRef);

        WalletSnapshot before = snapshotWallets();
        String raw = "{\"paymentId\":\"" + paymentId + "\",\"status\":\"PAID\",\"amount\":" + webhookAmount + ",\"transactionRef\":\"" + txRef + "\"}";
        String sig = "sha256=" + MockVietQrPaymentGateway.hmacSha256Hex(properties.getWebhook().getSecret(), raw);

        WebhookAckResponse ack = paymentService.handleWebhook(raw, sig);
        assertThat(ack.received()).isTrue();
        assertThat(ack.credited()).isEqualTo("WALLET");
        assertThat(orderRepository.findById(order.getOrderId()).orElseThrow().getStatus())
            .isEqualTo(OrderStatus.valueOf(expected.get("orderStatusAfter").asText()));

        WalletSnapshot after = snapshotWallets();
        assertThat(after.buyerAvail - before.buyerAvail).as(id + " buyerAvailDelta").isEqualTo(expected.get("buyerAvailableBalanceDelta").asLong());
        assertThat(after.buyerHolding - before.buyerHolding).as(id + " buyerHoldingDelta").isEqualTo(expected.get("buyerHoldingBalanceDelta").asLong());
    }

    private void verifyHiddenDefectReturnExpiredVector(JsonNode input, JsonNode expected, FeePolicy policy) {
        long agreedPrice = input.get("agreedPrice").asLong();
        WalletSnapshot before = snapshotWallets();
        int buyerScoreBefore = score("USR-BUYER-01");
        int sellerScoreBefore = score("USR-SELLER-01");

        Order order = createEscrowedOrder(agreedPrice, HandoverType.HUB, true, policy);
        order.setStatus(OrderStatus.DISPUTED);
        order.setEvidenceReturnDeadline(Instant.now().minus(1, ChronoUnit.MINUTES));
        orderRepository.save(order);

        Dispute dispute = new Dispute();
        dispute.setDisputeId(IdGenerator.nextId("DSP"));
        dispute.setOrderId(order.getOrderId());
        dispute.setOpenedBy(order.getBuyerId());
        dispute.setReason("Hidden defect test");
        dispute.setStatus(DisputeStatus.AWAITING_RETURN);
        dispute.setItemAtHub(false);
        dispute.setCreatedAt(Instant.now());
        disputeRepository.save(dispute);

        timerService.processEvidenceReturnTimeouts(Instant.now());

        WalletSnapshot after = snapshotWallets();
        assertThat(orderRepository.findById(order.getOrderId()).orElseThrow().getStatus()).isEqualTo(OrderStatus.COMPLETED);
        assertThat(after.sellerAvail - before.sellerAvail).isEqualTo(expected.get("sellerReceive").asLong());
        assertThat(after.hubAvail - before.hubAvail).isEqualTo(expected.get("hubShare").asLong());
        assertThat(after.platformAvail - before.platformAvail).isEqualTo(expected.get("platformKeep").asLong());
        assertThat(score("USR-BUYER-01") - buyerScoreBefore).isEqualTo(expected.get("creditDelta").get("buyer").asInt());
        assertThat(score("USR-SELLER-01") - sellerScoreBefore).isEqualTo(expected.get("creditDelta").get("seller").asInt());
    }

    private void assertFees(String id, FeeService.FeeBreakdown fees, JsonNode expected) {
        assertThat(fees.platformFee()).as(id + " platformFee").isEqualTo(expected.get("platformFee").asLong());
        assertThat(fees.vat()).as(id + " vat").isEqualTo(expected.get("vat").asLong());
        assertThat(fees.totalAmount()).as(id + " totalAmount").isEqualTo(expected.get("totalAmount").asLong());
    }

    private Order createPendingOrder(long agreedPrice, HandoverType type, boolean isElectronic, FeePolicy policy) {
        Instant now = Instant.now();
        Listing listing = new Listing();
        listing.setListingId(IdGenerator.nextId("LST"));
        listing.setSellerId("USR-SELLER-01");
        listing.setCategory(isElectronic ? ListingCategory.ELECTRONICS : ListingCategory.HOME_APPLIANCES);
        listing.setTitle("Test Item " + agreedPrice);
        listing.setPrice(agreedPrice);
        listing.setWearPercent(10);
        listing.setSerialOrImei(isElectronic ? "SN-TEST-01" : null);
        listing.setAccessories("Box");
        listing.setSizeClass(ListingSize.M);
        listing.setVideoUrl("https://minio.local/v.mp4");
        listing.setImageUrls(List.of("https://minio.local/i.jpg"));
        listing.setLocationWkt(GeoUtils.toEwkt(21.0045, 105.8431));
        listing.setStatus(ListingStatus.OPEN);
        listing.setCreatedAt(now);
        listing.setUpdatedAt(now);
        listingRepository.save(listing);

        Offer offer = new Offer();
        offer.setOfferId(IdGenerator.nextId("OFR"));
        offer.setListingId(listing.getListingId());
        offer.setBuyerId("USR-BUYER-01");
        offer.setSellerId("USR-SELLER-01");
        offer.setProposerId("USR-BUYER-01");
        offer.setResponderId("USR-SELLER-01");
        offer.setPrice(agreedPrice);
        offer.setRound(1);
        offer.setBuyerRoundCount(1);
        offer.setSellerRoundCount(0);
        offer.setStatus(OfferStatus.ACCEPTED);
        offer.setCreatedAt(now);
        offer.setExpiresAt(now.plus(24, ChronoUnit.HOURS));
        offer.setOrderDeadline(now.plus(2, ChronoUnit.HOURS));
        offerRepository.save(offer);

        FeeService.FeeBreakdown fees = feeService.calculateOrderFees(agreedPrice, policy);
        Order order = new Order();
        order.setOrderId(IdGenerator.nextId("ORD"));
        order.setOfferId(offer.getOfferId());
        order.setListingId(listing.getListingId());
        order.setBuyerId("USR-BUYER-01");
        order.setSellerId("USR-SELLER-01");
        order.setFeePolicyId(policy.getPolicyId());
        order.setAgreedPrice(fees.agreedPrice());
        order.setPlatformFee(fees.platformFee());
        order.setVat(fees.vat());
        order.setTotalAmount(fees.totalAmount());
        order.setStorageFee(0L);
        order.setStatus(OrderStatus.PENDING_PAYMENT);
        order.setCreatedAt(now);
        order.setPaymentExpiresAt(now.plus(15, ChronoUnit.MINUTES));
        orderRepository.save(order);

        Handover handover = new Handover();
        handover.setHandoverId(IdGenerator.nextId("HND"));
        handover.setOrderId(order.getOrderId());
        handover.setType(type);
        handover.setHubId(type == HandoverType.HUB ? "HUB-0007" : null);
        handoverRepository.save(handover);
        return order;
    }

    private Order createEscrowedOrder(long agreedPrice, HandoverType type, boolean isElectronic, FeePolicy policy) {
        Order order = createPendingOrder(agreedPrice, type, isElectronic, policy);
        String txRef = IdGenerator.nextId("TXN");
        createPendingQrPayment(IdGenerator.nextId("PAY"), order.getOrderId(), order.getBuyerId(), order.getTotalAmount(), txRef);
        return escrowService.lockEscrow(order.getOrderId(), txRef);
    }

    private void createPendingQrPayment(String paymentId, String orderId, String userId, long amount, String txRef) {
        Payment payment = new Payment();
        payment.setPaymentId(paymentId);
        payment.setPurpose(PaymentPurpose.ORDER_ESCROW);
        payment.setOrderId(orderId);
        payment.setUserId(userId);
        payment.setMethod(PaymentMethod.QR);
        payment.setAmount(amount);
        payment.setStatus(PaymentStatus.PENDING);
        payment.setTransactionRef(txRef);
        payment.setCreatedAt(Instant.now());
        payment.setExpiresAt(Instant.now().plus(15, ChronoUnit.MINUTES));
        paymentRepository.save(payment);
    }

    private int score(String userId) {
        return userRepository.findById(userId).map(User::getCreditScore).orElseThrow();
    }

    private WalletSnapshot snapshotWallets() {
        Wallet buyer = walletRepository.findByUserId("USR-BUYER-01").orElseThrow();
        Wallet seller = walletRepository.findByUserId("USR-SELLER-01").orElseThrow();
        Wallet hub = walletRepository.findByUserId("USR-PARTNER-01").orElseThrow();
        Wallet platform = walletRepository.findByOwnerType(WalletOwnerType.PLATFORM).orElseThrow();
        return new WalletSnapshot(
            buyer.getAvailableBalance(),
            buyer.getHoldingBalance(),
            seller.getAvailableBalance(),
            hub.getAvailableBalance(),
            platform.getAvailableBalance()
        );
    }

    private record WalletSnapshot(long buyerAvail, long buyerHolding, long sellerAvail, long hubAvail, long platformAvail) {
    }
}
