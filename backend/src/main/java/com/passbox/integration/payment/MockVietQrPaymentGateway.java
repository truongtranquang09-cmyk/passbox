package com.passbox.integration.payment;

import com.passbox.config.PassBoxProperties;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class MockVietQrPaymentGateway implements PaymentGateway {

    private final PassBoxProperties properties;
    private final Clock clock;
    private final Map<String, GatewayPaymentStatus> statusStore = new ConcurrentHashMap<>();
    private final Map<String, QrInfo> idempotentQrStore = new ConcurrentHashMap<>();
    private volatile boolean simulatePayoutFailure = false;

    public MockVietQrPaymentGateway(PassBoxProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    @Override
    public QrInfo createQr(long amountVnd, String referenceId, String idempotencyKey) {
        if (idempotencyKey != null && idempotentQrStore.containsKey(idempotencyKey)) {
            return idempotentQrStore.get(idempotencyKey);
        }
        String txRef = "TXN-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
        Instant expiresAt = Instant.now(clock).plus(15, ChronoUnit.MINUTES);
        String qrContent = "00020101021238570010A000000727012700069704360112PASSBOX000010208QRIBFTTA5303704540"
            + amountVnd + "5802VN62180814" + referenceId + "6304MOCK";
        QrInfo info = new QrInfo(txRef, qrContent, expiresAt);
        statusStore.put(txRef, new GatewayPaymentStatus(txRef, "PENDING", amountVnd, null));
        if (idempotencyKey != null) {
            idempotentQrStore.put(idempotencyKey, info);
        }
        return info;
    }

    @Override
    public GatewayPaymentStatus queryStatus(String transactionRef) {
        return statusStore.getOrDefault(
            transactionRef,
            new GatewayPaymentStatus(transactionRef, "PENDING", 0L, null)
        );
    }

    @Override
    public PayoutResult payout(PayoutCommand command) {
        if (simulatePayoutFailure || "FAIL_GATEWAY".equalsIgnoreCase(command.bankCode())) {
            return new PayoutResult(false, null, "Mock gateway payout error");
        }
        String ref = "PO-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
        return new PayoutResult(true, ref, null);
    }

    @Override
    public boolean verifySignature(String rawBody, String signatureHeader) {
        if (rawBody == null || signatureHeader == null || !signatureHeader.startsWith("sha256=")) {
            return false;
        }
        String expected = "sha256=" + hmacSha256Hex(properties.getWebhook().getSecret(), rawBody);
        return MessageDigest.isEqual(
            expected.getBytes(StandardCharsets.UTF_8),
            signatureHeader.getBytes(StandardCharsets.UTF_8)
        );
    }

    public static String hmacSha256Hex(String secret, String rawBody) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec keySpec = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(keySpec);
            byte[] digest = mac.doFinal(rawBody.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to compute HMAC-SHA256", ex);
        }
    }

    public void setMockStatus(String transactionRef, String status, long amountVnd, Instant paidAt) {
        statusStore.put(transactionRef, new GatewayPaymentStatus(transactionRef, status, amountVnd, paidAt));
    }

    public void setSimulatePayoutFailure(boolean simulatePayoutFailure) {
        this.simulatePayoutFailure = simulatePayoutFailure;
    }
}
