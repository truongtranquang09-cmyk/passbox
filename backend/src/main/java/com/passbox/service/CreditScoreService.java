package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.CreditEvent;
import com.passbox.domain.entity.FeePolicy;
import com.passbox.domain.entity.User;
import com.passbox.repository.CreditEventRepository;
import com.passbox.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

@Service
public class CreditScoreService {

    public static final int DELTA_SUCCESS = 5;
    public static final int DELTA_COMMITMENT_VIOLATION = -20;
    public static final int DELTA_QUALITY_FRAUD = -50;

    private final UserRepository userRepository;
    private final CreditEventRepository creditEventRepository;
    private final Clock clock;

    public CreditScoreService(
        UserRepository userRepository,
        CreditEventRepository creditEventRepository,
        Clock clock
    ) {
        this.userRepository = userRepository;
        this.creditEventRepository = creditEventRepository;
        this.clock = clock;
    }

    @Transactional
    public int applyDelta(String userId, String orderId, int delta, String reason) {
        if (delta == 0) {
            return 0;
        }
        User user = userRepository.findByIdForUpdate(userId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng: " + userId));
        user.setCreditScore(user.getCreditScore() + delta);
        user.setUpdatedAt(Instant.now(clock));
        userRepository.save(user);

        CreditEvent event = new CreditEvent();
        event.setEventId(IdGenerator.nextId("CEV"));
        event.setUserId(userId);
        event.setOrderId(orderId);
        event.setDelta(delta);
        event.setReason(reason);
        event.setCreatedAt(Instant.now(clock));
        creditEventRepository.save(event);

        return delta;
    }

    public void validateHighValueListing(User seller, long price, FeePolicy policy) {
        if (seller.getCreditScore() < policy.getMinScore() && price > policy.getHighValueLimit()) {
            throw new ApiException(
                ErrorCode.HIGH_VALUE_RESTRICTED,
                "Tài khoản dưới " + policy.getMinScore() + " điểm không được đăng bán sản phẩm trên "
                    + policy.getHighValueLimit() + " VNĐ"
            );
        }
    }

    public void validateP2pAllowed(User buyer, User seller, FeePolicy policy) {
        if (buyer.getCreditScore() < policy.getMinScore() || seller.getCreditScore() < policy.getMinScore()) {
            throw new ApiException(
                ErrorCode.P2P_NOT_ALLOWED,
                "Một trong hai bên có điểm tín nhiệm dưới " + policy.getMinScore() + " nên không được giao dịch P2P"
            );
        }
    }
}
