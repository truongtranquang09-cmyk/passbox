package com.passbox.dto;

import com.passbox.domain.entity.Hub;
import com.passbox.domain.entity.HubPartner;
import com.passbox.domain.entity.StorageSlot;
import com.passbox.domain.enums.ApprovalStatus;
import com.passbox.domain.enums.HubDecisionAction;
import com.passbox.domain.enums.HubStatus;
import com.passbox.domain.enums.ListingSize;
import com.passbox.domain.enums.SlotStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class HubPartnerDtos {

    private HubPartnerDtos() {
    }

    public record StorageSlotDto(
        String slotId,
        String code,
        ListingSize size,
        SlotStatus status
    ) {
        public static StorageSlotDto from(StorageSlot s) {
            return new StorageSlotDto(s.getSlotId(), s.getCode(), s.getSize(), s.getStatus());
        }
    }

    public record HubDto(
        String hubId,
        String name,
        String address,
        LatLngDto location,
        List<String> facilities,
        String openingHours,
        int totalSlots,
        int freeSlots,
        List<StorageSlotDto> slots,
        Double distanceMeters,
        HubStatus status
    ) {
        public static HubDto from(Hub h, List<StorageSlot> slots, int freeSlots, Double distanceMeters) {
            return new HubDto(
                h.getHubId(),
                h.getName(),
                h.getAddress(),
                LatLngDto.fromWkt(h.getLocationWkt()),
                h.getFacilities(),
                h.getOpeningHours(),
                h.getTotalSlots(),
                freeSlots,
                slots.stream().map(StorageSlotDto::from).toList(),
                distanceMeters,
                h.getStatus()
            );
        }
    }

    public record HubSlotSpec(
        @NotNull ListingSize size,
        @Min(1) int count
    ) {}

    public record HubApplicationRequest(
        @NotBlank String organizationName,
        @NotBlank String hubName,
        @NotBlank String address,
        @NotNull @Valid LatLngDto location,
        @NotEmpty List<@NotBlank String> facilities,
        @NotBlank String openingHours,
        @NotEmpty List<@NotBlank String> photos,
        @NotEmpty List<@Valid HubSlotSpec> slotSpecs
    ) {}

    public record HubApplicationDto(
        String partnerId,
        String ownerUserId,
        String organizationName,
        ApprovalStatus approvalStatus,
        String rejectReason,
        String hubId,
        Instant createdAt
    ) {
        public static HubApplicationDto from(HubPartner p, String hubId) {
            return new HubApplicationDto(
                p.getPartnerId(),
                p.getOwnerUserId(),
                p.getOrganizationName(),
                p.getApprovalStatus(),
                p.getRejectReason(),
                hubId,
                p.getCreatedAt()
            );
        }
    }

    public record HubApplicationDecisionRequest(
        @NotNull HubDecisionAction decision,
        String rejectReason
    ) {}

    public record CreateStaffRequest(
        @NotBlank String fullName,
        @NotBlank @Pattern(regexp = "^0[0-9]{9,10}$") String phone,
        @NotBlank @Size(min = 8) String password
    ) {}
}
