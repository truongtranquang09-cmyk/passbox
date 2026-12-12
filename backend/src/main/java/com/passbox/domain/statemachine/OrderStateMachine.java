package com.passbox.domain.statemachine;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.enums.OrderStatus;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

@Component
public class OrderStateMachine {

    private static final Map<OrderStatus, Set<OrderStatus>> ALLOWED = new EnumMap<>(OrderStatus.class);

    static {
        ALLOWED.put(OrderStatus.PENDING_PAYMENT, EnumSet.of(OrderStatus.ESCROWED, OrderStatus.CANCELLED));
        ALLOWED.put(OrderStatus.ESCROWED, EnumSet.of(
            OrderStatus.STORED,
            OrderStatus.DISPUTED,
            OrderStatus.COMPLETED,
            OrderStatus.CANCELLED
        ));
        ALLOWED.put(OrderStatus.STORED, EnumSet.of(
            OrderStatus.INSPECTING,
            OrderStatus.RETURNING,
            OrderStatus.DISPUTED
        ));
        ALLOWED.put(OrderStatus.INSPECTING, EnumSet.of(
            OrderStatus.COMPLETED,
            OrderStatus.HOLDING,
            OrderStatus.DISPUTED
        ));
        ALLOWED.put(OrderStatus.HOLDING, EnumSet.of(
            OrderStatus.COMPLETED,
            OrderStatus.DISPUTED
        ));
        ALLOWED.put(OrderStatus.DISPUTED, EnumSet.of(
            OrderStatus.COMPLETED,
            OrderStatus.REFUNDED
        ));
        ALLOWED.put(OrderStatus.RETURNING, EnumSet.of(
            OrderStatus.CANCELLED,
            OrderStatus.DISPUTED
        ));
        ALLOWED.put(OrderStatus.COMPLETED, EnumSet.noneOf(OrderStatus.class));
        ALLOWED.put(OrderStatus.REFUNDED, EnumSet.noneOf(OrderStatus.class));
        ALLOWED.put(OrderStatus.CANCELLED, EnumSet.noneOf(OrderStatus.class));
    }

    public boolean canTransition(OrderStatus from, OrderStatus to) {
        if (from == null) {
            return to == OrderStatus.PENDING_PAYMENT;
        }
        return ALLOWED.getOrDefault(from, Set.of()).contains(to);
    }

    public void assertTransition(OrderStatus from, OrderStatus to) {
        if (!canTransition(from, to)) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, from + " -> " + to + " không hợp lệ");
        }
    }
}
