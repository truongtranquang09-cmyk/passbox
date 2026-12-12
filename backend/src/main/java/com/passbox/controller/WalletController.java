package com.passbox.controller;

import com.passbox.common.PageResponse;
import com.passbox.dto.IdentityWalletDtos.PaymentInitResponse;
import com.passbox.dto.IdentityWalletDtos.TopupRequest;
import com.passbox.dto.IdentityWalletDtos.WalletSummary;
import com.passbox.dto.IdentityWalletDtos.WalletTransactionItem;
import com.passbox.dto.IdentityWalletDtos.WithdrawRequest;
import com.passbox.security.SecurityUtils;
import com.passbox.service.WalletService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/v1/wallet")
public class WalletController {

    private final WalletService walletService;

    public WalletController(WalletService walletService) {
        this.walletService = walletService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('USER', 'PARTNER')")
    public ResponseEntity<WalletSummary> getWallet() {
        return ResponseEntity.ok(walletService.getWallet(SecurityUtils.currentUserId()));
    }

    @PostMapping("/topups")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<PaymentInitResponse> createWalletTopup(
        @RequestHeader("Idempotency-Key") @Size(min = 8, max = 128) String idempotencyKey,
        @Valid @RequestBody TopupRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(walletService.createTopup(SecurityUtils.currentUserId(), request, idempotencyKey));
    }

    @PostMapping("/withdrawals")
    @PreAuthorize("hasAnyRole('USER', 'PARTNER')")
    public ResponseEntity<WalletTransactionItem> createWalletWithdrawal(@Valid @RequestBody WithdrawRequest request) {
        return ResponseEntity.ok(walletService.withdraw(SecurityUtils.currentUserId(), request));
    }

    @GetMapping("/transactions")
    @PreAuthorize("hasAnyRole('USER', 'PARTNER')")
    public ResponseEntity<PageResponse<WalletTransactionItem>> listWalletTransactions(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(walletService.listTransactions(SecurityUtils.currentUserId(), page, size));
    }
}
