package com.passbox.controller;

import com.passbox.dto.IdentityWalletDtos.KycVerifyRequest;
import com.passbox.dto.IdentityWalletDtos.UserProfile;
import com.passbox.security.SecurityUtils;
import com.passbox.service.KycService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/kyc")
public class KycController {

    private final KycService kycService;

    public KycController(KycService kycService) {
        this.kycService = kycService;
    }

    @PostMapping("/verify")
    @PreAuthorize("hasAnyRole('USER', 'PARTNER')")
    public ResponseEntity<UserProfile> verifyKyc(@Valid @RequestBody KycVerifyRequest request) {
        return ResponseEntity.ok(kycService.verifyKyc(SecurityUtils.currentUserId(), request));
    }
}
