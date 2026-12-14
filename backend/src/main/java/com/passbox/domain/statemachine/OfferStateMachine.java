package com.passbox.domain.statemachine;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.enums.OfferStatus;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

@Component
public class OfferStateMachine {

    private static final Map<OfferStatus, Set<OfferStatus>> ALLOWED = new EnumMap<>(OfferStatus.class);

    static {
        ALLOWED.put(OfferStatus.PENDING, EnumSet.of(
            OfferStatus.ACCEPTED,
            OfferStatus.DECLINED,
            OfferStatus.COUNTERED,
            OfferStatus.EXPIRED
        ));
        ALLOWED.put(OfferStatus.ACCEPTED, EnumSet.of(OfferStatus.EXPIRED, OfferStatus.CONSUMED));
        ALLOWED.put(OfferStatus.DECLINED, EnumSet.noneOf(OfferStatus.class));
        ALLOWED.put(OfferStatus.COUNTERED, EnumSet.noneOf(OfferStatus.class));
        ALLOWED.put(OfferStatus.EXPIRED, EnumSet.noneOf(OfferStatus.class));
        ALLOWED.put(OfferStatus.CONSUMED, EnumSet.noneOf(OfferStatus.class));
    }

    public boolean canTransition(OfferStatus from, OfferStatus to) {
        if (from == null) {
            return to == OfferStatus.PENDING;
        }
        return ALLOWED.getOrDefault(from, Set.of()).contains(to);
    }

    public void assertTransition(OfferStatus from, OfferStatus to) {
        if (!canTransition(from, to)) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, from + " -> " + to + " không hợp lệ");
        }
    }
}
