package com.passbox.controller;

import com.passbox.common.PageResponse;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.dto.OrderDisputeDtos.*;
import com.passbox.security.SecurityUtils;
import com.passbox.service.DisputeService;
import com.passbox.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1")
public class DisputeReviewController {

    private final DisputeService disputeService;
    private final ReviewService reviewService;

    public DisputeReviewController(DisputeService disputeService, ReviewService reviewService) {
        this.disputeService = disputeService;
        this.reviewService = reviewService;
    }

    @PostMapping("/hub/orders/{id}/incident-report")
    @PreAuthorize("hasRole('HUB_STAFF')")
    public ResponseEntity<DisputeDto> createHubIncidentReport(
        @PathVariable String id,
        @Valid @RequestBody HubIncidentReportRequest body
    ) {
        return ResponseEntity.ok(disputeService.createHubIncidentReport(SecurityUtils.currentUser(), id, body));
    }

    @PostMapping("/orders/{id}/disputes")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<DisputeDto> createDispute(
        @PathVariable String id,
        @Valid @RequestBody CreateDisputeRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(disputeService.createHiddenDefectDispute(SecurityUtils.currentUserId(), id, body));
    }

    @PostMapping("/disputes/{id}/evidence")
    @PreAuthorize("hasAnyRole('USER', 'HUB_STAFF')")
    public ResponseEntity<EvidenceDto> addDisputeEvidence(
        @PathVariable String id,
        @Valid @RequestBody AddEvidenceRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(disputeService.addEvidence(SecurityUtils.currentUser(), id, body));
    }

    @GetMapping("/admin/disputes")
    @PreAuthorize("hasAnyRole('ARBITRATOR', 'ADMIN')")
    public ResponseEntity<PageResponse<DisputeDto>> listDisputes(
        @RequestParam(required = false) DisputeStatus status,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(disputeService.listDisputes(status, page, size));
    }

    @GetMapping("/admin/disputes/{id}")
    @PreAuthorize("hasAnyRole('ARBITRATOR', 'ADMIN')")
    public ResponseEntity<DisputeDetailDto> getDispute(@PathVariable String id) {
        return ResponseEntity.ok(disputeService.getDisputeDetail(id));
    }

    @PostMapping("/admin/disputes/{id}/request-evidence")
    @PreAuthorize("hasAnyRole('ARBITRATOR', 'ADMIN')")
    public ResponseEntity<DisputeDto> requestDisputeEvidence(
        @PathVariable String id,
        @Valid @RequestBody RequestEvidenceDto body
    ) {
        return ResponseEntity.ok(disputeService.requestEvidence(id, body));
    }

    @PostMapping("/admin/disputes/{id}/decision")
    @PreAuthorize("hasAnyRole('ARBITRATOR', 'ADMIN')")
    public ResponseEntity<DisputeDecisionResponse> decideDispute(
        @PathVariable String id,
        @Valid @RequestBody DisputeDecisionRequest body
    ) {
        return ResponseEntity.ok(disputeService.decideDispute(SecurityUtils.currentUser(), id, body));
    }

    @PostMapping("/disputes/{id}/appeal")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<DisputeDto> appealDispute(
        @PathVariable String id,
        @Valid @RequestBody AppealDisputeRequest body
    ) {
        return ResponseEntity.ok(disputeService.appealDispute(SecurityUtils.currentUserId(), id, body));
    }

    @PostMapping("/orders/{id}/reviews")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<ReviewDto> createReview(
        @PathVariable String id,
        @Valid @RequestBody CreateReviewRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(reviewService.createReview(SecurityUtils.currentUserId(), id, body));
    }
}
