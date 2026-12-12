package com.passbox.domain.statemachine;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.enums.PaymentStatus;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

@Component
public class PaymentStateMachine {

    private static final Map<PaymentStatus, Set<PaymentStatus>> ALLOWED = new EnumMap<>(PaymentStatus.class);

    static {
        ALLOWED.put(PaymentStatus.PENDING, EnumSet.of(PaymentStatus.PAID, PaymentStatus.EXPIRED, PaymentStatus.FAILED));
        ALLOWED.put(PaymentStatus.PAID, EnumSet.noneOf(PaymentStatus.class));
        ALLOWED.put(PaymentStatus.EXPIRED, EnumSet.noneOf(PaymentStatus.class));
        ALLOWED.put(PaymentStatus.FAILED, EnumSet.noneOf(PaymentStatus.class));
    }

    public boolean canTransition(PaymentStatus from, PaymentStatus to) {
        if (from == null) {
            return to == PaymentStatus.PENDING || to == PaymentStatus.PAID;
        }
        return ALLOWED.getOrDefault(from, Set.of()).contains(to);
    }

    public void assertTransition(PaymentStatus from, PaymentStatus to) {
        if (!canTransition(from, to)) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, from + " -> " + to + " không hợp lệ");
        }
    }
}
