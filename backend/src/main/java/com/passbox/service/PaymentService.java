package com.passbox.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.Payment;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.PaymentMethod;
import com.passbox.domain.enums.PaymentPurpose;
import com.passbox.domain.enums.PaymentStatus;
import com.passbox.dto.IdentityWalletDtos.PaymentInitResponse;
import com.passbox.dto.OrderDisputeDtos.OrderPaymentRequest;
import com.passbox.dto.OrderDisputeDtos.PaymentWebhookPayload;
import com.passbox.dto.OrderDisputeDtos.WebhookAckResponse;
import com.passbox.integration.payment.PaymentGateway;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.PaymentRepository;
import jakarta.validation.Validator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

@Service
public class PaymentService {

    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final PaymentGateway paymentGateway;
    private final EscrowService escrowService;
    private final ObjectMapper objectMapper;
    private final Validator validator;
    private final Clock clock;

    public PaymentService(
        OrderRepository orderRepository,
        PaymentRepository paymentRepository,
        PaymentGateway paymentGateway,
        EscrowService escrowService,
        ObjectMapper objectMapper,
        Validator validator,
        Clock clock
    ) {
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.paymentGateway = paymentGateway;
        this.escrowService = escrowService;
        this.objectMapper = objectMapper;
        this.validator = validator;
        this.clock = clock;
    }

    @Transactional
    public PaymentInitResponse createOrderPayment(
        String buyerId,
        String orderId,
        OrderPaymentRequest req,
        String idempotencyKey
    ) {
        if (req.method() == PaymentMethod.WALLET) {
            EscrowService.PayFromWalletResult result = escrowService.payFromWallet(orderId, buyerId, idempotencyKey);
            return new PaymentInitResponse(
                result.payment().getPaymentId(),
                result.payment().getStatus(),
                result.payment().getAmount(),
                null,
                null
            );
        }

        if (idempotencyKey != null) {
            Payment existing = paymentRepository.findByIdempotencyKey(idempotencyKey).orElse(null);
            if (existing != null) {
                return new PaymentInitResponse(
                    existing.getPaymentId(),
                    existing.getStatus(),
                    existing.getAmount(),
                    existing.getQrContent(),
                    existing.getExpiresAt()
                );
            }
        }

        Instant now = Instant.now(clock);
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        if (!order.getBuyerId().equals(buyerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua của đơn hàng mới được thanh toán");
        }
        if (order.getStatus() != OrderStatus.PENDING_PAYMENT) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Đơn hàng không ở trạng thái PENDING_PAYMENT");
        }
        if (now.isAfter(order.getPaymentExpiresAt())) {
            throw new ApiException(ErrorCode.DEADLINE_PASSED, "Đơn hàng đã quá hạn thanh toán 15 phút");
        }

        String paymentId = IdGenerator.nextId("PAY");
        PaymentGateway.QrInfo qr;
        try {
            qr = paymentGateway.createQr(order.getTotalAmount(), order.getOrderId(), idempotencyKey);
        } catch (RuntimeException ex) {
            throw new ApiException(ErrorCode.GATEWAY_ERROR, "Lỗi tạo mã VietQR");
        }

        Instant expiresAt = qr.expiresAt().isBefore(order.getPaymentExpiresAt())
            ? qr.expiresAt()
            : order.getPaymentExpiresAt();

        Payment payment = new Payment();
        payment.setPaymentId(paymentId);
        payment.setPurpose(PaymentPurpose.ORDER_ESCROW);
        payment.setOrderId(order.getOrderId());
        payment.setUserId(buyerId);
        payment.setMethod(PaymentMethod.QR);
        payment.setAmount(order.getTotalAmount());
        payment.setStatus(PaymentStatus.PENDING);
        payment.setTransactionRef(qr.transactionRef());
        payment.setQrContent(qr.qrContent());
        payment.setIdempotencyKey(idempotencyKey);
        payment.setExpiresAt(expiresAt);
        payment.setCreatedAt(now);
        paymentRepository.save(payment);

        return new PaymentInitResponse(
            payment.getPaymentId(),
            payment.getStatus(),
            payment.getAmount(),
            payment.getQrContent(),
            payment.getExpiresAt()
        );
    }

    @Transactional
    public WebhookAckResponse handleWebhook(String rawBody, String signatureHeader) {
        if (!paymentGateway.verifySignature(rawBody, signatureHeader)) {
            throw new ApiException(ErrorCode.INVALID_SIGNATURE, "Sai chữ ký");
        }

        PaymentWebhookPayload payload;
        try {
            payload = objectMapper.readValue(rawBody, PaymentWebhookPayload.class);
        } catch (Exception ex) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Payload webhook không hợp lệ");
        }
        var violations = validator.validate(payload);
        if (!violations.isEmpty()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Thiếu trường bắt buộc trong payload webhook");
        }

        Payment payment = paymentRepository.findByIdForUpdate(payload.paymentId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy payment: " + payload.paymentId()));

        if ("FAILED".equalsIgnoreCase(payload.status()) || "EXPIRED".equalsIgnoreCase(payload.status())) {
            if (payment.getStatus() == PaymentStatus.PENDING) {
                payment.setStatus("EXPIRED".equalsIgnoreCase(payload.status()) ? PaymentStatus.EXPIRED : PaymentStatus.FAILED);
                payment.setTransactionRef(payload.transactionRef());
                paymentRepository.save(payment);
            }
            return new WebhookAckResponse(true, null, null);
        }

        if (!"PAID".equalsIgnoreCase(payload.status())) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Trạng thái webhook không hợp lệ: " + payload.status());
        }

        if (payment.getStatus() == PaymentStatus.PAID) {
            return new WebhookAckResponse(true, true, null);
        }

        long paidAmount = payload.amount() != null ? payload.amount() : payment.getAmount();

        if (payment.getPurpose() == PaymentPurpose.TOPUP) {
            boolean duplicate = escrowService.creditTopup(
                payment.getPaymentId(),
                payment.getUserId(),
                paidAmount,
                payload.transactionRef()
            );
            return new WebhookAckResponse(true, duplicate ? true : null, null);
        }

        Order order = orderRepository.findByIdForUpdate(payment.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));

        Instant now = Instant.now(clock);
        boolean orderPendingAndInTime = order.getStatus() == OrderStatus.PENDING_PAYMENT
            && !now.isAfter(order.getPaymentExpiresAt());
        boolean amountMatched = paidAmount == order.getTotalAmount();

        if (orderPendingAndInTime && amountMatched) {
            payment.setTransactionRef(payload.transactionRef());
            paymentRepository.save(payment);
            escrowService.lockEscrow(order.getOrderId(), payload.transactionRef());
            return new WebhookAckResponse(true, null, null);
        }

        boolean duplicate = escrowService.creditUnmatchedPayment(
            order.getBuyerId(),
            paidAmount,
            payload.transactionRef(),
            payment.getPaymentId()
        );
        if (duplicate) {
            return new WebhookAckResponse(true, true, null);
        }
        return new WebhookAckResponse(true, null, "WALLET");
    }
}
