package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.entity.FeePolicy;
import com.passbox.domain.enums.HandoverType;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;

@Service
public class FeeService {

    public static final int DEFAULT_STORAGE_FEE_MAX_DAYS = 3;

    public FeeBreakdown calculateOrderFees(long agreedPrice, FeePolicy policy) {
        if (agreedPrice <= 0) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Giá thỏa thuận phải lớn hơn 0");
        }
        long platformFee = floorMultiply(agreedPrice, policy.getFeeRate());
        long vat = floorMultiply(platformFee, policy.getVatRate());
        long totalAmount = agreedPrice + platformFee + vat;
        return new FeeBreakdown(agreedPrice, platformFee, vat, totalAmount);
    }

    public long calculateHubShare(long platformFee, HandoverType handoverType, FeePolicy policy) {
        if (handoverType != HandoverType.HUB) {
            return 0L;
        }
        return floorMultiply(platformFee, policy.getHubShareRate());
    }

    public long calculatePlatformKeep(long platformFee, long vat, long hubShare) {
        return platformFee + vat - hubShare;
    }

    public int calculateOverdueDays(Instant buyerDeadline, Instant settledAt, Instant returnDeadline) {
        if (returnDeadline != null && settledAt.isAfter(returnDeadline)) {
            return DEFAULT_STORAGE_FEE_MAX_DAYS;
        }
        if (buyerDeadline == null || !settledAt.isAfter(buyerDeadline)) {
            return 1;
        }
        long seconds = Duration.between(buyerDeadline, settledAt).getSeconds();
        long days = (seconds + 86_399L) / 86_400L; // ceil(seconds / 86400)
        return (int) Math.min(DEFAULT_STORAGE_FEE_MAX_DAYS, Math.max(1L, days));
    }

    public long calculateStorageFee(long agreedPrice, int overdueDays, FeePolicy policy) {
        int clampedDays = Math.min(DEFAULT_STORAGE_FEE_MAX_DAYS, Math.max(1, overdueDays));
        long rawFee = clampedDays * policy.getStorageFeePerDay();
        long cap = floorMultiply(agreedPrice, policy.getStorageFeeCapRate());
        return Math.min(rawFee, cap);
    }

    public ReturnSettlement calculateReturnSettlement(
        long agreedPrice,
        long platformFee,
        long vat,
        int overdueDays,
        FeePolicy policy
    ) {
        long storageFee = calculateStorageFee(agreedPrice, overdueDays, policy);
        long buyerRefund = Math.max(0L, agreedPrice - storageFee);
        long hubShare = calculateHubShare(platformFee, HandoverType.HUB, policy);
        long platformKeep = calculatePlatformKeep(platformFee, vat, hubShare);
        long total = buyerRefund + storageFee + hubShare + platformKeep;
        if (total != agreedPrice + platformFee + vat) {
            throw new IllegalStateException("Return settlement invariant violated: " + total);
        }
        return new ReturnSettlement(storageFee, buyerRefund, hubShare, platformKeep);
    }

    public PartialRefundSettlement calculatePartialRefundSettlement(
        long agreedPrice,
        long platformFee,
        long vat,
        long refundAmount,
        HandoverType handoverType,
        FeePolicy policy
    ) {
        if (refundAmount <= 0 || refundAmount >= agreedPrice) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Số tiền hoàn một phần phải lớn hơn 0 và nhỏ hơn giá sản phẩm");
        }
        long sellerReceive = agreedPrice - refundAmount;
        long hubShare = calculateHubShare(platformFee, handoverType, policy);
        long platformKeep = calculatePlatformKeep(platformFee, vat, hubShare);
        long total = refundAmount + sellerReceive + hubShare + platformKeep;
        if (total != agreedPrice + platformFee + vat) {
            throw new IllegalStateException("Partial refund invariant violated: " + total);
        }
        return new PartialRefundSettlement(refundAmount, sellerReceive, hubShare, platformKeep);
    }

    private long floorMultiply(long baseAmount, BigDecimal rate) {
        return BigDecimal.valueOf(baseAmount)
            .multiply(rate)
            .setScale(0, RoundingMode.FLOOR)
            .longValueExact();
    }

    public record FeeBreakdown(long agreedPrice, long platformFee, long vat, long totalAmount) {
    }

    public record ReturnSettlement(long storageFee, long buyerRefund, long hubShare, long platformKeep) {
    }

    public record PartialRefundSettlement(long buyerRefund, long sellerReceive, long hubShare, long platformKeep) {
    }
}
