package com.passbox.dto;

import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.SwapRequest;
import com.passbox.domain.entity.WantedRequest;
import com.passbox.domain.enums.ListingCategory;
import com.passbox.domain.enums.ListingSize;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.SwapRequestStatus;
import com.passbox.domain.enums.WantedRequestStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class ListingRequestDtos {

    private ListingRequestDtos() {
    }

    public record CreateListingRequest(
        @NotNull ListingCategory category,
        @NotBlank @Size(min = 5, max = 255) String title,
        String description,
        @Min(1000) long price,
        @Min(0) @Max(100) int wearPercent,
        String serialOrImei,
        @NotBlank String accessories,
        @NotNull ListingSize sizeClass,
        @NotBlank String videoUrl,
        List<String> imageUrls,
        @NotNull @Valid LatLngDto location
    ) {}

    public record UpdateListingRequest(
        @Size(min = 5, max = 255) String title,
        String description,
        @Min(1000) Long price,
        @Min(0) @Max(100) Integer wearPercent,
        String serialOrImei,
        String accessories,
        ListingSize sizeClass,
        String videoUrl,
        List<String> imageUrls
    ) {}

    public record ListingDto(
        String listingId,
        String sellerId,
        ListingCategory category,
        String title,
        String description,
        long price,
        int wearPercent,
        String serialOrImei,
        String accessories,
        ListingSize sizeClass,
        String videoUrl,
        List<String> imageUrls,
        LatLngDto location,
        Double distanceMeters,
        ListingStatus status,
        Instant createdAt
    ) {
        public static ListingDto from(Listing l, Double distanceMeters) {
            return new ListingDto(
                l.getListingId(),
                l.getSellerId(),
                l.getCategory(),
                l.getTitle(),
                l.getDescription(),
                l.getPrice(),
                l.getWearPercent(),
                l.getSerialOrImei(),
                l.getAccessories(),
                l.getSizeClass(),
                l.getVideoUrl(),
                l.getImageUrls(),
                LatLngDto.fromWkt(l.getLocationWkt()),
                distanceMeters,
                l.getStatus(),
                l.getCreatedAt()
            );
        }
    }

    public record CreateWantedRequestDto(
        @NotNull ListingCategory category,
        @NotBlank String title,
        @NotBlank String specs,
        @Min(1000) long budget,
        @Valid LatLngDto location
    ) {}

    public record WantedRequestDto(
        String requestId,
        String buyerId,
        ListingCategory category,
        String title,
        String specs,
        long budget,
        WantedRequestStatus status,
        Instant createdAt
    ) {
        public static WantedRequestDto from(WantedRequest w) {
            return new WantedRequestDto(
                w.getRequestId(),
                w.getBuyerId(),
                w.getCategory(),
                w.getTitle(),
                w.getSpecs(),
                w.getBudget(),
                w.getStatus(),
                w.getCreatedAt()
            );
        }
    }

    public record QuoteWantedRequest(
        @NotBlank String listingId,
        @Min(1000) long price
    ) {}

    public record CreateSwapRequest(
        @NotBlank String offeredListingId,
        @NotBlank String targetListingId,
        @Min(0) long topUpAmount
    ) {}

    public record SwapRequestDto(
        String swapId,
        String proposerId,
        String offeredListingId,
        String targetListingId,
        long topUpAmount,
        SwapRequestStatus status,
        Instant createdAt
    ) {
        public static SwapRequestDto from(SwapRequest s) {
            return new SwapRequestDto(
                s.getSwapId(),
                s.getProposerId(),
                s.getOfferedListingId(),
                s.getTargetListingId(),
                s.getTopUpAmount(),
                s.getStatus(),
                s.getCreatedAt()
            );
        }
    }
}
