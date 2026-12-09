package com.passbox.integration.payment;

import java.time.Instant;

/**
 * PaymentGateway adapter contract (Bảng 4.7, NFR07, UC22).
 * Refunds go to PassBox internal Wallet availableBalance; no gateway refund method is required.
 */
public interface PaymentGateway {

    QrInfo createQr(long amountVnd, String referenceId, String idempotencyKey);

    GatewayPaymentStatus queryStatus(String transactionRef);

    PayoutResult payout(PayoutCommand command);

    boolean verifySignature(String rawBody, String signatureHeader);

    record QrInfo(
        String transactionRef,
        String qrContent,
        Instant expiresAt
    ) {}

    record GatewayPaymentStatus(
        String transactionRef,
        String status, // PAID | PENDING | FAILED | EXPIRED
        long amountVnd,
        Instant paidAt
    ) {}

    record PayoutCommand(
        String payoutRef,
        String bankCode,
        String bankAccountNumber,
        String bankAccountName,
        long amountVnd
    ) {}

    record PayoutResult(
        boolean success,
        String gatewayPayoutRef,
        String failureReason
    ) {}
}
