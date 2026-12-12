package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.FeePolicy;
import com.passbox.dto.IdentityWalletDtos.FeePolicyDto;
import com.passbox.dto.IdentityWalletDtos.UpdateFeePolicyRequest;
import com.passbox.repository.FeePolicyRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

@Service
public class PolicyService {

    private final FeePolicyRepository feePolicyRepository;
    private final Clock clock;

    public PolicyService(FeePolicyRepository feePolicyRepository, Clock clock) {
        this.feePolicyRepository = feePolicyRepository;
        this.clock = clock;
    }

    public FeePolicy getCurrentPolicyEntity() {
        return feePolicyRepository.findTopByOrderByValidFromDescCreatedAtDesc()
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Chưa có cấu hình FeePolicy"));
    }

    public FeePolicyDto getCurrentPolicy() {
        return FeePolicyDto.from(getCurrentPolicyEntity());
    }

    @Transactional
    public FeePolicyDto updatePolicy(String adminUserId, UpdateFeePolicyRequest req) {
        Instant now = Instant.now(clock);
        FeePolicy policy = new FeePolicy();
        policy.setPolicyId(IdGenerator.nextId("POL"));
        policy.setFeeRate(req.feeRate());
        policy.setVatRate(req.vatRate());
        policy.setHubShareRate(req.hubShareRate());
        policy.setStorageFeePerDay(req.storageFeePerDay());
        policy.setStorageFeeCapRate(req.storageFeeCapRate());
        policy.setMinScore(req.minScore());
        policy.setHighValueLimit(req.highValueLimit());
        policy.setValidFrom(now);
        policy.setCreatedBy(adminUserId);
        policy.setCreatedAt(now);
        feePolicyRepository.save(policy);
        return FeePolicyDto.from(policy);
    }
}
