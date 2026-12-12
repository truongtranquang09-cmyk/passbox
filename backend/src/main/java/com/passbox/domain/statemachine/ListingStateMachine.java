package com.passbox.domain.statemachine;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.enums.ListingStatus;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

@Component
public class ListingStateMachine {

    private static final Map<ListingStatus, Set<ListingStatus>> ALLOWED = new EnumMap<>(ListingStatus.class);

    static {
        ALLOWED.put(ListingStatus.OPEN, EnumSet.of(ListingStatus.RESERVED, ListingStatus.CLOSED));
        ALLOWED.put(ListingStatus.RESERVED, EnumSet.of(ListingStatus.SOLD, ListingStatus.OPEN));
        ALLOWED.put(ListingStatus.SOLD, EnumSet.noneOf(ListingStatus.class));
        ALLOWED.put(ListingStatus.CLOSED, EnumSet.noneOf(ListingStatus.class));
    }

    public boolean canTransition(ListingStatus from, ListingStatus to) {
        if (from == null) {
            return to == ListingStatus.OPEN;
        }
        return ALLOWED.getOrDefault(from, Set.of()).contains(to);
    }

    public void assertTransition(ListingStatus from, ListingStatus to) {
        if (!canTransition(from, to)) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, from + " -> " + to + " không hợp lệ");
        }
    }
}
