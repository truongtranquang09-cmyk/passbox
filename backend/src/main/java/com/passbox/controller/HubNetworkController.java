package com.passbox.controller;

import com.passbox.common.PageResponse;
import com.passbox.domain.enums.ApprovalStatus;
import com.passbox.domain.enums.ListingSize;
import com.passbox.dto.HubPartnerDtos.*;
import com.passbox.dto.IdentityWalletDtos.UserProfile;
import com.passbox.security.SecurityUtils;
import com.passbox.service.HubService;
import com.passbox.service.StaffAdminService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1")
public class HubNetworkController {

    private final HubService hubService;
    private final StaffAdminService staffAdminService;

    public HubNetworkController(HubService hubService, StaffAdminService staffAdminService) {
        this.hubService = hubService;
        this.staffAdminService = staffAdminService;
    }

    @GetMapping("/hubs")
    public ResponseEntity<PageResponse<HubDto>> listHubs(
        @RequestParam double lat,
        @RequestParam double lng,
        @RequestParam(defaultValue = "3") double radiusKm,
        @RequestParam(required = false) ListingSize sizeClass,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(hubService.listNearbyActiveHubs(lat, lng, radiusKm, sizeClass, page, size));
    }

    @PostMapping("/hub-applications")
    @PreAuthorize("hasRole('PARTNER')")
    public ResponseEntity<HubApplicationDto> submitHubApplication(@Valid @RequestBody HubApplicationRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(hubService.submitApplication(SecurityUtils.currentUserId(), body));
    }

    @GetMapping("/admin/hub-applications")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PageResponse<HubApplicationDto>> listHubApplications(
        @RequestParam(required = false) ApprovalStatus status,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(hubService.listApplications(status, page, size));
    }

    @PostMapping("/admin/hub-applications/{id}/decision")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<HubApplicationDto> decideHubApplication(
        @PathVariable String id,
        @Valid @RequestBody HubApplicationDecisionRequest body
    ) {
        return ResponseEntity.ok(hubService.decideApplication(SecurityUtils.currentUserId(), id, body));
    }

    @PostMapping("/partner/hubs/{id}/staff")
    @PreAuthorize("hasRole('PARTNER')")
    public ResponseEntity<UserProfile> createHubStaff(
        @PathVariable String id,
        @Valid @RequestBody CreateStaffRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(staffAdminService.createHubStaff(SecurityUtils.currentUserId(), id, body));
    }

    @DeleteMapping("/partner/hubs/{id}/staff")
    @PreAuthorize("hasRole('PARTNER')")
    public ResponseEntity<UserProfile> deactivateHubStaff(
        @PathVariable String id,
        @RequestParam String userId
    ) {
        return ResponseEntity.ok(staffAdminService.deactivateHubStaff(SecurityUtils.currentUserId(), id, userId));
    }

    @PostMapping("/admin/arbitrators")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserProfile> createArbitrator(@Valid @RequestBody CreateStaffRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(staffAdminService.createArbitrator(body));
    }

    @DeleteMapping("/admin/arbitrators")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserProfile> deactivateArbitrator(@RequestParam String userId) {
        return ResponseEntity.ok(staffAdminService.deactivateArbitrator(userId));
    }
}
