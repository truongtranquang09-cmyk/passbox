package com.passbox.dto;

import com.passbox.domain.entity.FeePolicy;
import com.passbox.domain.entity.User;
import com.passbox.domain.entity.Wallet;
import com.passbox.domain.entity.WalletTransaction;
import com.passbox.domain.enums.EkycStatus;
import com.passbox.domain.enums.PaymentStatus;
import com.passbox.domain.enums.UserRole;
import com.passbox.domain.enums.WalletOwnerType;
import com.passbox.domain.enums.WalletTxDirection;
import com.passbox.domain.enums.WalletTxType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public final class IdentityWalletDtos {

    private IdentityWalletDtos() {
    }

    public record RegisterRequest(
        @NotBlank @Size(min = 2, max = 255) String fullName,
        @NotBlank @Pattern(regexp = "^0[0-9]{9,10}$", message = "Số điện thoại phải gồm 10-11 chữ số bắt đầu bằng 0") String phone,
        @NotBlank @Size(min = 8, message = "Mật khẩu tối thiểu 8 ký tự") String password,
        UserRole role
    ) {}

    public record LoginRequest(
        @NotBlank String phone,
        @NotBlank String password
    ) {}

    public record RefreshTokenRequest(
        @NotBlank String refreshToken
    ) {}

    public record UserProfile(
        String userId,
        String fullName,
        String phone,
        EkycStatus ekycStatus,
        UserRole role,
        String hubId,
        int creditScore,
        boolean isActive
    ) {
        public static UserProfile from(User u) {
            return new UserProfile(
                u.getUserId(),
                u.getFullName(),
                u.getPhone(),
                u.getEkycStatus(),
                u.getRole(),
                u.getHubId(),
                u.getCreditScore(),
                u.isActive()
            );
        }
    }

    public record AuthResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresInSeconds,
        UserProfile user
    ) {}

    public record KycVerifyRequest(
        @NotBlank @Pattern(regexp = "^[0-9]{12}$", message = "CCCD phải gồm đúng 12 chữ số") String cccdNumber,
        @NotBlank String phone,
        String frontImageUrl,
        String selfieImageUrl
    ) {}

    public record WalletSummary(
        String walletId,
        WalletOwnerType ownerType,
        long availableBalance,
        long holdingBalance,
        Instant updatedAt
    ) {
        public static WalletSummary from(Wallet w) {
            return new WalletSummary(
                w.getWalletId(),
                w.getOwnerType(),
                w.getAvailableBalance(),
                w.getHoldingBalance(),
                w.getUpdatedAt()
            );
        }
    }

    public record TopupRequest(
        @Min(value = 10000, message = "Số tiền nạp tối thiểu 10.000 VNĐ") long amount
    ) {}

    public record WithdrawRequest(
        @Min(value = 10000, message = "Số tiền rút tối thiểu 10.000 VNĐ") long amount,
        @NotBlank String bankCode,
        @NotBlank String bankAccountNumber,
        @NotBlank String bankAccountName
    ) {}

    public record WalletTransactionItem(
        String txId,
        WalletTxType type,
        long amount,
        WalletTxDirection direction,
        String ref,
        String note,
        Instant createdAt
    ) {
        public static WalletTransactionItem from(WalletTransaction tx) {
            return new WalletTransactionItem(
                tx.getTxId(),
                tx.getType(),
                tx.getAmount(),
                tx.getDirection(),
                tx.getRef(),
                tx.getNote(),
                tx.getCreatedAt()
            );
        }
    }

    public record PaymentInitResponse(
        String paymentId,
        PaymentStatus status,
        long amount,
        String qrContent,
        Instant expiresAt
    ) {}

    public record FeePolicyDto(
        String policyId,
        double feeRate,
        double vatRate,
        double hubShareRate,
        long storageFeePerDay,
        double storageFeeCapRate,
        int minScore,
        long highValueLimit,
        Instant validFrom
    ) {
        public static FeePolicyDto from(FeePolicy p) {
            return new FeePolicyDto(
                p.getPolicyId(),
                p.getFeeRate().doubleValue(),
                p.getVatRate().doubleValue(),
                p.getHubShareRate().doubleValue(),
                p.getStorageFeePerDay(),
                p.getStorageFeeCapRate().doubleValue(),
                p.getMinScore(),
                p.getHighValueLimit(),
                p.getValidFrom()
            );
        }
    }

    public record UpdateFeePolicyRequest(
        @NotNull @DecimalMin("0") @DecimalMax("1") BigDecimal feeRate,
        @NotNull @DecimalMin("0") @DecimalMax("1") BigDecimal vatRate,
        @NotNull @DecimalMin("0") @DecimalMax("1") BigDecimal hubShareRate,
        @Min(0) long storageFeePerDay,
        @NotNull @DecimalMin("0") @DecimalMax("1") BigDecimal storageFeeCapRate,
        @Min(0) int minScore,
        @Min(0) long highValueLimit
    ) {}
}
