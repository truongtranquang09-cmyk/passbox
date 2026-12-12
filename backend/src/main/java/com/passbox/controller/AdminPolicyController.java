package com.passbox.controller;

import com.passbox.dto.IdentityWalletDtos.FeePolicyDto;
import com.passbox.dto.IdentityWalletDtos.UpdateFeePolicyRequest;
import com.passbox.security.SecurityUtils;
import com.passbox.service.PolicyService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/admin/policies")
public class AdminPolicyController {

    private final PolicyService policyService;

    public AdminPolicyController(PolicyService policyService) {
        this.policyService = policyService;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<FeePolicyDto> getPolicies() {
        return ResponseEntity.ok(policyService.getCurrentPolicy());
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<FeePolicyDto> updatePolicies(@Valid @RequestBody UpdateFeePolicyRequest request) {
        return ResponseEntity.ok(policyService.updatePolicy(SecurityUtils.currentUserId(), request));
    }
}
