package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.common.PageResponse;
import com.passbox.config.PassBoxProperties;
import com.passbox.domain.entity.Payment;
import com.passbox.domain.entity.User;
import com.passbox.domain.entity.Wallet;
import com.passbox.domain.entity.WalletTransaction;
import com.passbox.domain.enums.PaymentMethod;
import com.passbox.domain.enums.PaymentPurpose;
import com.passbox.domain.enums.PaymentStatus;
import com.passbox.domain.enums.WalletTxType;
import com.passbox.dto.IdentityWalletDtos.PaymentInitResponse;
import com.passbox.dto.IdentityWalletDtos.TopupRequest;
import com.passbox.dto.IdentityWalletDtos.WalletSummary;
import com.passbox.dto.IdentityWalletDtos.WalletTransactionItem;
import com.passbox.dto.IdentityWalletDtos.WithdrawRequest;
import com.passbox.integration.payment.PaymentGateway;
import com.passbox.repository.PaymentRepository;
import com.passbox.repository.UserRepository;
import com.passbox.repository.WalletRepository;
import com.passbox.repository.WalletTransactionRepository;
import com.passbox.security.SecurityUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class WalletService {

    private final WalletRepository walletRepository;
    private final WalletTransactionRepository walletTransactionRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final PaymentGateway paymentGateway;
    private final EscrowService escrowService;
    private final PassBoxProperties properties;
    private final Clock clock;

    public WalletService(
        WalletRepository walletRepository,
        WalletTransactionRepository walletTransactionRepository,
        PaymentRepository paymentRepository,
        UserRepository userRepository,
        PaymentGateway paymentGateway,
        EscrowService escrowService,
        PassBoxProperties properties,
        Clock clock
    ) {
        this.walletRepository = walletRepository;
        this.walletTransactionRepository = walletTransactionRepository;
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.paymentGateway = paymentGateway;
        this.escrowService = escrowService;
        this.properties = properties;
        this.clock = clock;
    }

    public WalletSummary getWallet(String userId) {
        Wallet wallet = walletRepository.findByUserId(userId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy ví người dùng"));
        return WalletSummary.from(wallet);
    }

    @Transactional
    public PaymentInitResponse createTopup(String userId, TopupRequest req, String idempotencyKey) {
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

        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        SecurityUtils.requireVerifiedKyc(user);

        Wallet wallet = walletRepository.findByUserId(userId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy ví người dùng"));
        Instant now = Instant.now(clock);
        long topupToday = walletTransactionRepository.sumAmountByWalletIdAndTypeSince(
            wallet.getWalletId(), WalletTxType.TOPUP, now.truncatedTo(ChronoUnit.DAYS)
        );
        if (topupToday + req.amount() > properties.getWallet().getDailyTopupLimitVnd()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Vượt hạn mức nạp ví trong ngày (QT18)");
        }

        String paymentId = IdGenerator.nextId("PAY");
        PaymentGateway.QrInfo qr;
        try {
            qr = paymentGateway.createQr(req.amount(), paymentId, idempotencyKey);
        } catch (RuntimeException ex) {
            throw new ApiException(ErrorCode.GATEWAY_ERROR, "Không tạo được mã VietQR từ cổng thanh toán");
        }

        Payment payment = new Payment();
        payment.setPaymentId(paymentId);
        payment.setPurpose(PaymentPurpose.TOPUP);
        payment.setOrderId(null);
        payment.setUserId(userId);
        payment.setMethod(PaymentMethod.QR);
        payment.setAmount(req.amount());
        payment.setStatus(PaymentStatus.PENDING);
        payment.setTransactionRef(qr.transactionRef());
        payment.setQrContent(qr.qrContent());
        payment.setIdempotencyKey(idempotencyKey);
        payment.setExpiresAt(qr.expiresAt());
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

    public WalletTransactionItem withdraw(String userId, WithdrawRequest req) {
        WalletTransaction tx = escrowService.withdrawAvailable(
            userId,
            req.amount(),
            req.bankCode(),
            req.bankAccountNumber(),
            req.bankAccountName(),
            properties.getWallet().getDailyWithdrawLimitVnd()
        );
        return WalletTransactionItem.from(tx);
    }

    public PageResponse<WalletTransactionItem> listTransactions(String userId, int page, int size) {
        Wallet wallet = walletRepository.findByUserId(userId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy ví người dùng"));
        int clampedSize = Math.min(100, Math.max(1, size));
        Page<WalletTransaction> p = walletTransactionRepository.findByWalletIdOrderByCreatedAtDesc(
            wallet.getWalletId(), PageRequest.of(Math.max(0, page), clampedSize)
        );
        return PageResponse.from(p, WalletTransactionItem::from);
    }
}
