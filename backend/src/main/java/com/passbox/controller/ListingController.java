package com.passbox.controller;

import com.passbox.common.PageResponse;
import com.passbox.domain.enums.ListingCategory;
import com.passbox.dto.ListingRequestDtos.*;
import com.passbox.security.SecurityUtils;
import com.passbox.service.ListingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/listings")
public class ListingController {

    private final ListingService listingService;

    public ListingController(ListingService listingService) {
        this.listingService = listingService;
    }

    @PostMapping
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<ListingDto> createListing(@Valid @RequestBody CreateListingRequest body) {
        ListingDto created = listingService.createListing(SecurityUtils.currentUserId(), body);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<PageResponse<ListingDto>> searchListings(
        @RequestParam double lat,
        @RequestParam double lng,
        @RequestParam(defaultValue = "3") double radiusKm,
        @RequestParam(required = false) ListingCategory category,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(listingService.searchListings(lat, lng, radiusKm, category, q, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ListingDto> getListing(@PathVariable String id) {
        return ResponseEntity.ok(listingService.getListing(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<ListingDto> updateListing(
        @PathVariable String id,
        @Valid @RequestBody UpdateListingRequest body
    ) {
        return ResponseEntity.ok(listingService.updateListing(SecurityUtils.currentUserId(), id, body));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<ListingDto> closeListing(@PathVariable String id) {
        return ResponseEntity.ok(listingService.closeListing(SecurityUtils.currentUserId(), id));
    }
}
