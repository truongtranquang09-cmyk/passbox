package com.passbox.common;

public record ErrorResponse(
    ErrorCode code,
    String message,
    Object details
) {
    public ErrorResponse(ErrorCode code, String message) {
        this(code, message, null);
    }
}
