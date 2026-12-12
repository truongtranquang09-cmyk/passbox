package com.passbox.common;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

public final class IdGenerator {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter ORDER_DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private IdGenerator() {
    }

    public static String nextId(String prefix) {
        String shortHex = UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
        return prefix + "-" + shortHex;
    }

    public static String nextOrderId(Clock clock) {
        String datePart = LocalDate.now(clock).format(ORDER_DATE_FMT);
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return "ORD-" + datePart + "-" + suffix;
    }

    public static String nextPickupCode() {
        int code = RANDOM.nextInt(1_000_000);
        return String.format("%06d", code);
    }

    public static String nextSealCode() {
        return "SEAL-" + String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    public static String nextQrToken() {
        return "QR-" + UUID.randomUUID().toString().replace("-", "");
    }
}
