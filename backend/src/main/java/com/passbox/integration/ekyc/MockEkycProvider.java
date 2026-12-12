package com.passbox.integration.ekyc;

import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class MockEkycProvider implements EkycProvider {

    @Override
    public KycResult verify(String cccdNumber, String phone, String frontImageUrl, String selfieImageUrl) {
        String ref = "KYC-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
        if (cccdNumber == null || !cccdNumber.matches("^[0-9]{12}$")) {
            return new KycResult(false, ref, null, "CCCD phải gồm 12 chữ số");
        }
        if ("000000000000".equals(cccdNumber)) {
            return new KycResult(false, ref, null, "CCCD không khớp dữ liệu định danh");
        }
        return new KycResult(true, ref, "VERIFIED_CITIZEN", null);
    }
}
