package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.entity.User;
import com.passbox.domain.enums.EkycStatus;
import com.passbox.dto.IdentityWalletDtos.KycVerifyRequest;
import com.passbox.dto.IdentityWalletDtos.UserProfile;
import com.passbox.integration.ekyc.EkycProvider;
import com.passbox.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;

@Service
public class KycService {

    private final UserRepository userRepository;
    private final EkycProvider ekycProvider;
    private final Clock clock;

    public KycService(UserRepository userRepository, EkycProvider ekycProvider, Clock clock) {
        this.userRepository = userRepository;
        this.ekycProvider = ekycProvider;
        this.clock = clock;
    }

    @Transactional
    public UserProfile verifyKyc(String userId, KycVerifyRequest req) {
        User user = userRepository.findByIdForUpdate(userId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));

        EkycProvider.KycResult result;
        try {
            result = ekycProvider.verify(req.cccdNumber(), req.phone(), req.frontImageUrl(), req.selfieImageUrl());
        } catch (RuntimeException ex) {
            throw new ApiException(ErrorCode.GATEWAY_ERROR, "Lỗi kết nối hệ thống eKYC");
        }

        Instant now = Instant.now(clock);
        if (result.verified()) {
            user.setEkycStatus(EkycStatus.VERIFIED);
            user.setCccdEncrypted(Base64.getEncoder().encodeToString(req.cccdNumber().getBytes(StandardCharsets.UTF_8)));
        } else {
            user.setEkycStatus(EkycStatus.REJECTED);
        }
        user.setUpdatedAt(now);
        userRepository.save(user);
        return UserProfile.from(user);
    }
}
