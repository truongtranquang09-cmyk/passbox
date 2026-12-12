package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.GeoUtils;
import com.passbox.common.IdGenerator;
import com.passbox.common.PageResponse;
import com.passbox.domain.entity.Hub;
import com.passbox.domain.entity.HubPartner;
import com.passbox.domain.entity.StorageSlot;
import com.passbox.domain.enums.ApprovalStatus;
import com.passbox.domain.enums.HubDecisionAction;
import com.passbox.domain.enums.HubStatus;
import com.passbox.domain.enums.ListingSize;
import com.passbox.domain.enums.SlotStatus;
import com.passbox.dto.HubPartnerDtos.HubApplicationDecisionRequest;
import com.passbox.dto.HubPartnerDtos.HubApplicationDto;
import com.passbox.dto.HubPartnerDtos.HubApplicationRequest;
import com.passbox.dto.HubPartnerDtos.HubDto;
import com.passbox.dto.HubPartnerDtos.HubSlotSpec;
import com.passbox.repository.HubPartnerRepository;
import com.passbox.repository.HubRepository;
import com.passbox.repository.StorageSlotRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class HubService {

    private final HubRepository hubRepository;
    private final HubPartnerRepository hubPartnerRepository;
    private final StorageSlotRepository storageSlotRepository;
    private final Clock clock;

    public HubService(
        HubRepository hubRepository,
        HubPartnerRepository hubPartnerRepository,
        StorageSlotRepository storageSlotRepository,
        Clock clock
    ) {
        this.hubRepository = hubRepository;
        this.hubPartnerRepository = hubPartnerRepository;
        this.storageSlotRepository = storageSlotRepository;
        this.clock = clock;
    }

    public PageResponse<HubDto> listNearbyActiveHubs(
        double lat,
        double lng,
        double radiusKm,
        ListingSize sizeClass,
        int page,
        int size
    ) {
        if (radiusKm < 0.1 || radiusKm > 5.0) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Bán kính tìm kiếm Hub tối đa 5 km");
        }
        int clampedSize = Math.min(100, Math.max(1, size));
        String pointWkt = GeoUtils.toEwkt(lat, lng);
        String sizeStr = sizeClass != null ? sizeClass.name() : "";

        Page<HubRepository.HubSearchRow> rows = hubRepository.searchActiveHubsNear(
            pointWkt, radiusKm * 1000.0, sizeStr, PageRequest.of(Math.max(0, page), clampedSize)
        );

        List<String> hubIds = rows.getContent().stream().map(HubRepository.HubSearchRow::getHubId).toList();
        Map<String, Hub> byId = hubRepository.findAllById(hubIds).stream()
            .collect(Collectors.toMap(Hub::getHubId, Function.identity()));

        List<HubDto> items = rows.getContent().stream()
            .map(row -> {
                Hub hub = byId.get(row.getHubId());
                List<StorageSlot> slots = storageSlotRepository.findByHubIdOrderByCodeAsc(hub.getHubId());
                int freeCount = (int) slots.stream().filter(s -> s.getStatus() == SlotStatus.FREE).count();
                return HubDto.from(hub, slots, freeCount, row.getDistanceMeters());
            })
            .toList();

        return new PageResponse<>(items, rows.getNumber(), rows.getSize(), rows.getTotalElements(), rows.getTotalPages());
    }

    @Transactional
    public HubApplicationDto submitApplication(String partnerUserId, HubApplicationRequest req) {
        if (hubPartnerRepository.existsByOwnerUserId(partnerUserId)) {
            throw new ApiException(ErrorCode.DUPLICATE, "Tài khoản đối tác đã nộp hồ sơ đăng ký Hub");
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("hubName", req.hubName().trim());
        payload.put("address", req.address().trim());
        payload.put("lat", req.location().lat());
        payload.put("lng", req.location().lng());
        payload.put("facilities", req.facilities());
        payload.put("openingHours", req.openingHours().trim());
        payload.put("photos", req.photos());
        payload.put("slotSpecs", req.slotSpecs().stream()
            .map(s -> Map.of("size", s.size().name(), "count", s.count()))
            .toList());

        HubPartner partner = new HubPartner();
        partner.setPartnerId(IdGenerator.nextId("PTR"));
        partner.setOwnerUserId(partnerUserId);
        partner.setOrganizationName(req.organizationName().trim());
        partner.setApprovalStatus(ApprovalStatus.PENDING);
        partner.setSubmittedPayload(payload);
        partner.setCreatedAt(Instant.now(clock));
        hubPartnerRepository.save(partner);

        return HubApplicationDto.from(partner, null);
    }

    public PageResponse<HubApplicationDto> listApplications(ApprovalStatus status, int page, int size) {
        int clampedSize = Math.min(100, Math.max(1, size));
        PageRequest pageable = PageRequest.of(Math.max(0, page), clampedSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<HubPartner> p = status != null
            ? hubPartnerRepository.findByApprovalStatus(status, pageable)
            : hubPartnerRepository.findAll(pageable);

        return PageResponse.from(p, partner -> {
            String hubId = hubRepository.findByPartnerId(partner.getPartnerId()).map(Hub::getHubId).orElse(null);
            return HubApplicationDto.from(partner, hubId);
        });
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public HubApplicationDto decideApplication(String adminUserId, String partnerId, HubApplicationDecisionRequest req) {
        HubPartner partner = hubPartnerRepository.findById(partnerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy hồ sơ Trạm Hub"));
        if (partner.getApprovalStatus() != ApprovalStatus.PENDING) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Hồ sơ đã được thẩm định trước đó");
        }

        Instant now = Instant.now(clock);
        partner.setReviewedBy(adminUserId);
        partner.setReviewedAt(now);

        if (req.decision() == HubDecisionAction.REJECT) {
            if (req.rejectReason() == null || req.rejectReason().isBlank()) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "Cần cung cấp lý do từ chối");
            }
            partner.setApprovalStatus(ApprovalStatus.REJECTED);
            partner.setRejectReason(req.rejectReason().trim());
            hubPartnerRepository.save(partner);
            return HubApplicationDto.from(partner, null);
        }

        partner.setApprovalStatus(ApprovalStatus.APPROVED);
        hubPartnerRepository.save(partner);

        Map<String, Object> payload = partner.getSubmittedPayload();
        String hubName = String.valueOf(payload.getOrDefault("hubName", partner.getOrganizationName()));
        String address = String.valueOf(payload.getOrDefault("address", ""));
        double lat = ((Number) payload.get("lat")).doubleValue();
        double lng = ((Number) payload.get("lng")).doubleValue();
        List<String> facilities = (List<String>) payload.getOrDefault("facilities", List.of());
        String openingHours = String.valueOf(payload.getOrDefault("openingHours", "07:00-22:00"));
        List<Map<String, Object>> rawSpecs = (List<Map<String, Object>>) payload.getOrDefault("slotSpecs", List.of());

        List<HubSlotSpec> specs = rawSpecs.stream()
            .map(m -> new HubSlotSpec(
                ListingSize.valueOf(String.valueOf(m.get("size"))),
                ((Number) m.get("count")).intValue()
            ))
            .toList();
        int totalSlots = specs.stream().mapToInt(HubSlotSpec::count).sum();

        Hub hub = new Hub();
        hub.setHubId(IdGenerator.nextId("HUB"));
        hub.setPartnerId(partner.getPartnerId());
        hub.setName(hubName);
        hub.setAddress(address);
        hub.setLocationWkt(GeoUtils.toEwkt(lat, lng));
        hub.setFacilities(new ArrayList<>(facilities));
        hub.setOpeningHours(openingHours);
        hub.setTotalSlots(totalSlots);
        hub.setStatus(HubStatus.ACTIVE);
        hub.setCreatedAt(now);
        hubRepository.save(hub);

        List<StorageSlot> slots = new ArrayList<>();
        for (HubSlotSpec spec : specs) {
            for (int i = 1; i <= spec.count(); i++) {
                StorageSlot slot = new StorageSlot();
                slot.setSlotId(IdGenerator.nextId("SLT"));
                slot.setHubId(hub.getHubId());
                slot.setCode(spec.size().name() + "-" + String.format("%02d", i));
                slot.setSize(spec.size());
                slot.setStatus(SlotStatus.FREE);
                slot.setCurrentOrderId(null);
                slots.add(slot);
            }
        }
        storageSlotRepository.saveAll(slots);

        return HubApplicationDto.from(partner, hub.getHubId());
    }
}
