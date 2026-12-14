package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.GeoUtils;
import com.passbox.common.IdGenerator;
import com.passbox.common.PageResponse;
import com.passbox.domain.entity.FeePolicy;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.User;
import com.passbox.domain.enums.ListingCategory;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.statemachine.ListingStateMachine;
import com.passbox.dto.ListingRequestDtos.CreateListingRequest;
import com.passbox.dto.ListingRequestDtos.ListingDto;
import com.passbox.dto.ListingRequestDtos.UpdateListingRequest;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.UserRepository;
import com.passbox.security.SecurityUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ListingService {

    private static final EnumSet<OrderStatus> TERMINAL_ORDER_STATUSES =
        EnumSet.of(OrderStatus.COMPLETED, OrderStatus.REFUNDED, OrderStatus.CANCELLED);

    private final ListingRepository listingRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final PolicyService policyService;
    private final CreditScoreService creditScoreService;
    private final ListingStateMachine listingStateMachine;
    private final Clock clock;

    public ListingService(
        ListingRepository listingRepository,
        UserRepository userRepository,
        OrderRepository orderRepository,
        PolicyService policyService,
        CreditScoreService creditScoreService,
        ListingStateMachine listingStateMachine,
        Clock clock
    ) {
        this.listingRepository = listingRepository;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
        this.policyService = policyService;
        this.creditScoreService = creditScoreService;
        this.listingStateMachine = listingStateMachine;
        this.clock = clock;
    }

    @Transactional
    public ListingDto createListing(String sellerId, CreateListingRequest req) {
        User seller = userRepository.findById(sellerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        SecurityUtils.requireVerifiedKyc(seller);

        if (req.category().isElectronic() && (req.serialOrImei() == null || req.serialOrImei().isBlank())) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Đồ điện tử bắt buộc nhập Serial hoặc IMEI (QT02)");
        }

        FeePolicy policy = policyService.getCurrentPolicyEntity();
        creditScoreService.validateHighValueListing(seller, req.price(), policy);

        Instant now = Instant.now(clock);
        Listing listing = new Listing();
        listing.setListingId(IdGenerator.nextId("LST"));
        listing.setSellerId(sellerId);
        listing.setCategory(req.category());
        listing.setTitle(req.title().trim());
        listing.setDescription(req.description());
        listing.setPrice(req.price());
        listing.setWearPercent(req.wearPercent());
        listing.setSerialOrImei(req.serialOrImei());
        listing.setAccessories(req.accessories().trim());
        listing.setSizeClass(req.sizeClass());
        listing.setVideoUrl(req.videoUrl().trim());
        listing.setImageUrls(req.imageUrls() != null ? List.copyOf(req.imageUrls()) : List.of());
        listing.setLocationWkt(req.location().toEwkt());
        listing.setStatus(ListingStatus.OPEN);
        listing.setCreatedAt(now);
        listing.setUpdatedAt(now);
        listingRepository.save(listing);

        return ListingDto.from(listing, null);
    }

    public PageResponse<ListingDto> searchListings(
        double lat,
        double lng,
        double radiusKm,
        ListingCategory category,
        String q,
        int page,
        int size
    ) {
        if (radiusKm < 0.1 || radiusKm > 5.0) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Bán kính tìm kiếm phải từ 0.1 đến 5 km");
        }
        int clampedSize = Math.min(100, Math.max(1, size));
        int safePage = Math.max(0, page);
        String pointWkt = GeoUtils.toEwkt(lat, lng);
        double radiusMeters = radiusKm * 1000.0;
        String categoryStr = category != null ? category.name() : "";
        String kwLike = (q == null || q.isBlank()) ? "" : "%" + q.trim().toLowerCase() + "%";

        Page<ListingRepository.ListingSearchRow> rows = listingRepository.searchOpenListingsNear(
            pointWkt, radiusMeters, categoryStr, kwLike, PageRequest.of(safePage, clampedSize)
        );

        List<String> ids = rows.getContent().stream().map(ListingRepository.ListingSearchRow::getListingId).toList();
        Map<String, Listing> byId = listingRepository.findAllById(ids).stream()
            .collect(Collectors.toMap(Listing::getListingId, Function.identity()));

        List<ListingDto> items = rows.getContent().stream()
            .map(row -> ListingDto.from(byId.get(row.getListingId()), row.getDistanceMeters()))
            .toList();

        return new PageResponse<>(items, rows.getNumber(), rows.getSize(), rows.getTotalElements(), rows.getTotalPages());
    }

    /** Tin đăng của chính người bán đang đăng nhập. */
    public PageResponse<ListingDto> listMyListings(
        String sellerId,
        ListingStatus status,
        int page,
        int size
    ) {
        Pageable pageable = PageRequest.of(
            Math.max(page, 0),
            Math.min(Math.max(size, 1), 100),
            Sort.by(Sort.Direction.DESC, "createdAt")
        );
        Page<Listing> result = status == null
            ? listingRepository.findBySellerId(sellerId, pageable)
            : listingRepository.findBySellerIdAndStatus(sellerId, status, pageable);
        return PageResponse.from(result, listing -> ListingDto.from(listing, null));
    }

    public ListingDto getListing(String listingId) {
        Listing listing = listingRepository.findById(listingId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        return ListingDto.from(listing, null);
    }

    @Transactional
    public ListingDto updateListing(String sellerId, String listingId, UpdateListingRequest req) {
        Listing listing = listingRepository.findByIdForUpdate(listingId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        if (!listing.getSellerId().equals(sellerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ chủ tin mới được chỉnh sửa");
        }
        if (listing.getStatus() == ListingStatus.RESERVED
            || orderRepository.existsByListingIdAndStatusNotIn(listingId, TERMINAL_ORDER_STATUSES)) {
            throw new ApiException(ErrorCode.LISTING_RESERVED, "Tin đăng đang có đơn xử lý, không thể sửa");
        }
        if (listing.getStatus() != ListingStatus.OPEN) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Chỉ sửa được tin ở trạng thái OPEN");
        }

        User seller = userRepository.findById(sellerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        FeePolicy policy = policyService.getCurrentPolicyEntity();

        if (req.title() != null) listing.setTitle(req.title().trim());
        if (req.description() != null) listing.setDescription(req.description());
        if (req.price() != null) {
            creditScoreService.validateHighValueListing(seller, req.price(), policy);
            listing.setPrice(req.price());
        }
        if (req.wearPercent() != null) listing.setWearPercent(req.wearPercent());
        if (req.serialOrImei() != null) listing.setSerialOrImei(req.serialOrImei());
        if (req.accessories() != null) listing.setAccessories(req.accessories().trim());
        if (req.sizeClass() != null) listing.setSizeClass(req.sizeClass());
        if (req.videoUrl() != null) listing.setVideoUrl(req.videoUrl().trim());
        if (req.imageUrls() != null) listing.setImageUrls(List.copyOf(req.imageUrls()));

        if (listing.getCategory().isElectronic()
            && (listing.getSerialOrImei() == null || listing.getSerialOrImei().isBlank())) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Đồ điện tử bắt buộc có Serial/IMEI (QT02)");
        }

        listing.setUpdatedAt(Instant.now(clock));
        listingRepository.save(listing);
        return ListingDto.from(listing, null);
    }

    @Transactional
    public ListingDto closeListing(String sellerId, String listingId) {
        Listing listing = listingRepository.findByIdForUpdate(listingId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        if (!listing.getSellerId().equals(sellerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ chủ tin mới được đóng tin");
        }
        if (listing.getStatus() == ListingStatus.RESERVED
            || orderRepository.existsByListingIdAndStatusNotIn(listingId, TERMINAL_ORDER_STATUSES)) {
            throw new ApiException(ErrorCode.LISTING_RESERVED, "Tin đăng đang có đơn xử lý, không thể đóng");
        }
        listingStateMachine.assertTransition(listing.getStatus(), ListingStatus.CLOSED);
        listing.setStatus(ListingStatus.CLOSED);
        listing.setUpdatedAt(Instant.now(clock));
        listingRepository.save(listing);
        return ListingDto.from(listing, null);
    }
}
