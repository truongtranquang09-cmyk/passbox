package com.passbox.domain.enums;

public enum OrderStatus {
    PENDING_PAYMENT,
    ESCROWED,
    STORED,
    INSPECTING,
    HOLDING,
    DISPUTED,
    RETURNING,
    COMPLETED,
    REFUNDED,
    CANCELLED;

    public boolean isTerminal() {
        return this == COMPLETED || this == REFUNDED || this == CANCELLED;
    }
}
