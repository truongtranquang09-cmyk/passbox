package com.passbox.controller;

import com.passbox.dto.OrderDisputeDtos.*;
import com.passbox.security.SecurityUtils;
import com.passbox.service.HandoverService;
import com.passbox.service.HubOperationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1")
public class HandoverController {

    private final HubOperationService hubOperationService;
    private final HandoverService handoverService;

    public HandoverController(HubOperationService hubOperationService, HandoverService handoverService) {
        this.hubOperationService = hubOperationService;
        this.handoverService = handoverService;
    }

    @PostMapping("/hub/orders/{id}/check-in")
    @PreAuthorize("hasRole('HUB_STAFF')")
    public ResponseEntity<HubCheckInResponse> hubCheckIn(
        @PathVariable String id,
        @Valid @RequestBody HubCheckInRequest body
    ) {
        return ResponseEntity.ok(hubOperationService.checkIn(SecurityUtils.currentUser(), id, body));
    }

    @GetMapping("/hub/orders/{id}/seal-label")
    @PreAuthorize("hasRole('HUB_STAFF')")
    public ResponseEntity<SealLabelResponse> getSealLabel(@PathVariable String id) {
        return ResponseEntity.ok(hubOperationService.getSealLabel(SecurityUtils.currentUser(), id));
    }

    @PostMapping("/hub/orders/{id}/reject-checkin")
    @PreAuthorize("hasRole('HUB_STAFF')")
    public ResponseEntity<DisputeDto> hubRejectCheckIn(
        @PathVariable String id,
        @Valid @RequestBody HubRejectCheckInRequest body
    ) {
        return ResponseEntity.ok(hubOperationService.rejectCheckIn(SecurityUtils.currentUser(), id, body));
    }

    @PostMapping("/hub/pickups/verify")
    @PreAuthorize("hasRole('HUB_STAFF')")
    public ResponseEntity<OrderDto> verifyHubPickup(@Valid @RequestBody VerifyPickupRequest body) {
        return ResponseEntity.ok(hubOperationService.verifyPickup(SecurityUtils.currentUser(), body));
    }

    @PostMapping("/orders/{id}/accept")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<AcceptOrderResponse> acceptOrder(@PathVariable String id) {
        return ResponseEntity.ok(handoverService.acceptOrder(SecurityUtils.currentUserId(), id));
    }

    @PostMapping("/orders/{id}/reject")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<DisputeDto> rejectOrder(
        @PathVariable String id,
        @Valid @RequestBody RejectOrderRequest body
    ) {
        return ResponseEntity.ok(handoverService.rejectOrder(SecurityUtils.currentUserId(), id, body));
    }

    @GetMapping("/orders/{id}/handover/qr")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<P2pQrResponse> getP2pHandoverQr(@PathVariable String id) {
        return ResponseEntity.ok(handoverService.getP2pQr(SecurityUtils.currentUserId(), id));
    }

    @PostMapping("/orders/{id}/handover/scan")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OrderDto> scanP2pHandoverQr(
        @PathVariable String id,
        @Valid @RequestBody ScanP2pQrRequest body
    ) {
        return ResponseEntity.ok(handoverService.scanP2pQr(SecurityUtils.currentUserId(), id, body));
    }

    @PostMapping("/hub/orders/{id}/return-to-seller")
    @PreAuthorize("hasRole('HUB_STAFF')")
    public ResponseEntity<OrderDto> returnOrderToSeller(@PathVariable String id) {
        return ResponseEntity.ok(hubOperationService.returnToSeller(SecurityUtils.currentUser(), id));
    }
}
