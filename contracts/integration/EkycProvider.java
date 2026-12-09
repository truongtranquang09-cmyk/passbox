package com.passbox.integration.ekyc;

/**
 * EkycProvider adapter contract (Bảng 4.7, NFR07, FR01, UC01).
 */
public interface EkycProvider {

    KycResult verify(String cccdNumber, String phone, String frontImageUrl, String selfieImageUrl);

    record KycResult(
        boolean verified,
        String providerRef,
        String matchedFullName,
        String rejectReason
    ) {}
}
