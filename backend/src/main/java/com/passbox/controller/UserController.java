package com.passbox.controller;

import com.passbox.common.PageResponse;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.dto.ListingRequestDtos.ListingDto;
import com.passbox.security.SecurityUtils;
import com.passbox.service.ListingService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/users")
public class UserController {

    private final ListingService listingService;

    public UserController(ListingService listingService) {
        this.listingService = listingService;
    }

    @GetMapping("/me/listings")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<PageResponse<ListingDto>> listMyListings(
        @RequestParam(required = false) ListingStatus status,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(listingService.listMyListings(
            SecurityUtils.currentUserId(), status, page, size
        ));
    }
}
