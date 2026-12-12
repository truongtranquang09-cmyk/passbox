package com.passbox.domain.statemachine;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.enums.DisputeStatus;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

@Component
public class DisputeStateMachine {

    private static final Map<DisputeStatus, Set<DisputeStatus>> ALLOWED = new EnumMap<>(DisputeStatus.class);

    static {
        ALLOWED.put(DisputeStatus.OPEN, EnumSet.of(DisputeStatus.AWAITING_EVIDENCE, DisputeStatus.DECIDED));
        ALLOWED.put(DisputeStatus.AWAITING_RETURN, EnumSet.of(DisputeStatus.OPEN, DisputeStatus.CLOSED));
        ALLOWED.put(DisputeStatus.AWAITING_EVIDENCE, EnumSet.of(DisputeStatus.OPEN, DisputeStatus.DECIDED));
        ALLOWED.put(DisputeStatus.DECIDED, EnumSet.of(DisputeStatus.APPEALED, DisputeStatus.CLOSED));
        ALLOWED.put(DisputeStatus.APPEALED, EnumSet.of(DisputeStatus.CLOSED));
        ALLOWED.put(DisputeStatus.CLOSED, EnumSet.noneOf(DisputeStatus.class));
    }

    public boolean canTransition(DisputeStatus from, DisputeStatus to) {
        if (from == null) {
            return to == DisputeStatus.OPEN || to == DisputeStatus.AWAITING_RETURN;
        }
        return ALLOWED.getOrDefault(from, Set.of()).contains(to);
    }

    public void assertTransition(DisputeStatus from, DisputeStatus to) {
        if (!canTransition(from, to)) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, from + " -> " + to + " không hợp lệ");
        }
    }
}
