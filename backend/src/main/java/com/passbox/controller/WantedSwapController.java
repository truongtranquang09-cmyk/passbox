package com.passbox.controller;

import com.passbox.dto.ListingRequestDtos.*;
import com.passbox.dto.OrderDisputeDtos.OfferDto;
import com.passbox.security.SecurityUtils;
import com.passbox.service.SwapService;
import com.passbox.service.WantedRequestService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1")
public class WantedSwapController {

    private final WantedRequestService wantedRequestService;
    private final SwapService swapService;

    public WantedSwapController(WantedRequestService wantedRequestService, SwapService swapService) {
        this.wantedRequestService = wantedRequestService;
        this.swapService = swapService;
    }

    @PostMapping("/wanted-requests")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<WantedRequestDto> createWantedRequest(@Valid @RequestBody CreateWantedRequestDto body) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(wantedRequestService.createWantedRequest(SecurityUtils.currentUserId(), body));
    }

    @PostMapping("/wanted-requests/{id}/quotes")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OfferDto> quoteWantedRequest(
        @PathVariable String id,
        @Valid @RequestBody QuoteWantedRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(wantedRequestService.quoteWantedRequest(SecurityUtils.currentUserId(), id, body));
    }

    @PostMapping("/swaps")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<SwapRequestDto> createSwapRequest(@Valid @RequestBody CreateSwapRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(swapService.createSwapRequest(SecurityUtils.currentUserId(), body));
    }
}
