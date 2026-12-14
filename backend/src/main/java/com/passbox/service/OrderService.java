package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.common.PageResponse;
import com.passbox.domain.entity.FeePolicy;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.Hub;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Offer;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.User;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.HubStatus;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.SlotStatus;
import com.passbox.domain.enums.UserRole;
import com.passbox.domain.enums.WantedRequestStatus;
import com.passbox.domain.statemachine.OfferStateMachine;
import com.passbox.domain.statemachine.OrderStateMachine;
import com.passbox.dto.OrderDisputeDtos.CreateOrderRequest;
import com.passbox.dto.OrderDisputeDtos.CreateOrderResponse;
import com.passbox.dto.OrderDisputeDtos.OrderDto;
import com.passbox.dto.OrderDisputeDtos.PickupCodeResponse;
import com.passbox.repository.HandoverRepository;
import com.passbox.repository.HubRepository;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OfferRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.StorageSlotRepository;
import com.passbox.repository.UserRepository;
import com.passbox.repository.WantedRequestRepository;
import com.passbox.security.AuthenticatedUser;
import com.passbox.security.SecurityUtils;
import com.passbox.websocket.OrderNotificationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.EnumSet;
import java.util.Objects;

@Service
public class OrderService {

    private static final EnumSet<OrderStatus> TERMINAL_ORDER_STATUSES =
        EnumSet.of(OrderStatus.COMPLETED, OrderStatus.REFUNDED, OrderStatus.CANCELLED);

    private final OrderRepository orderRepository;
    private final OfferRepository offerRepository;
    private final ListingRepository listingRepository;
    private final HandoverRepository handoverRepository;
    private final HubRepository hubRepository;
    private final StorageSlotRepository storageSlotRepository;
    private final UserRepository userRepository;
    private final WantedRequestRepository wantedRequestRepository;
    private final PolicyService policyService;
    private final FeeService feeService;
    private final CreditScoreService creditScoreService;
    private final OrderStateMachine orderStateMachine;
    private final OfferStateMachine offerStateMachine;
    private final OrderNotificationService notificationService;
    private final Clock clock;

    public OrderService(
        OrderRepository orderRepository,
        OfferRepository offerRepository,
        ListingRepository listingRepository,
        HandoverRepository handoverRepository,
        HubRepository hubRepository,
        StorageSlotRepository storageSlotRepository,
        UserRepository userRepository,
        WantedRequestRepository wantedRequestRepository,
        PolicyService policyService,
        FeeService feeService,
        CreditScoreService creditScoreService,
        OrderStateMachine orderStateMachine,
        OfferStateMachine offerStateMachine,
        OrderNotificationService notificationService,
        Clock clock
    ) {
        this.orderRepository = orderRepository;
        this.offerRepository = offerRepository;
        this.listingRepository = listingRepository;
        this.handoverRepository = handoverRepository;
        this.hubRepository = hubRepository;
        this.storageSlotRepository = storageSlotRepository;
        this.userRepository = userRepository;
        this.wantedRequestRepository = wantedRequestRepository;
        this.policyService = policyService;
        this.feeService = feeService;
        this.creditScoreService = creditScoreService;
        this.orderStateMachine = orderStateMachine;
        this.offerStateMachine = offerStateMachine;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    @Transactional
    public CreateOrderResponse createOrder(String buyerId, CreateOrderRequest req, String idempotencyKey) {
        if (idempotencyKey != null) {
            Order existing = orderRepository.findByIdempotencyKey(idempotencyKey).orElse(null);
            if (existing != null) {
                return CreateOrderResponse.from(existing);
            }
        }

        User buyer = userRepository.findById(buyerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        SecurityUtils.requireVerifiedKyc(buyer);

        Offer offer = offerRepository.findByIdForUpdate(req.offerId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy Offer"));
        if (!offer.getBuyerId().equals(buyerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua của Offer mới được tạo đơn hàng");
        }

        Instant now = Instant.now(clock);
        if (offer.getStatus() == OfferStatus.EXPIRED) {
            throw new ApiException(ErrorCode.OFFER_EXPIRED, "Offer đã quá hạn đặt hàng");
        }
        if (offer.getStatus() != OfferStatus.ACCEPTED) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Offer chưa ở trạng thái ACCEPTED");
        }
        if (offer.getOrderDeadline() != null && now.isAfter(offer.getOrderDeadline())) {
            throw new ApiException(ErrorCode.OFFER_EXPIRED, "Offer đã quá hạn đặt hàng");
        }
        if (orderRepository.findByOfferId(offer.getOfferId()).isPresent()) {
            throw new ApiException(ErrorCode.DUPLICATE, "Offer này đã được tạo đơn hàng trước đó");
        }

        Listing listing = listingRepository.findByIdForUpdate(offer.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        if (listing.getStatus() == ListingStatus.RESERVED
            || orderRepository.existsByListingIdAndStatusNotIn(listing.getListingId(), TERMINAL_ORDER_STATUSES)) {
            throw new ApiException(ErrorCode.LISTING_RESERVED, "Tin đã có đơn khác");
        }
        if (listing.getStatus() != ListingStatus.OPEN) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Tin đăng không còn ở trạng thái OPEN");
        }

        User seller = userRepository.findById(offer.getSellerId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người bán"));
        FeePolicy policy = policyService.getCurrentPolicyEntity();

        if (req.handoverType() == HandoverType.P2P) {
            creditScoreService.validateP2pAllowed(buyer, seller, policy);
        } else {
            if (req.hubId() == null || req.hubId().isBlank()) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "Giao nhận qua Hub bắt buộc chọn hubId");
            }
            Hub hub = hubRepository.findById(req.hubId())
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy Trạm Hub"));
            if (hub.getStatus() != HubStatus.ACTIVE) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "Trạm Hub hiện không hoạt động");
            }
            if (!storageSlotRepository.existsByHubIdAndSizeAndStatus(hub.getHubId(), listing.getSizeClass(), SlotStatus.FREE)) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "Trạm Hub không còn ngăn trống phù hợp kích thước " + listing.getSizeClass());
            }
        }

        FeeService.FeeBreakdown fees = feeService.calculateOrderFees(offer.getPrice(), policy);
        Order order = new Order();
        order.setOrderId(IdGenerator.nextOrderId(clock));
        order.setOfferId(offer.getOfferId());
        order.setListingId(listing.getListingId());
        order.setBuyerId(buyerId);
        order.setSellerId(seller.getUserId());
        order.setFeePolicyId(policy.getPolicyId());
        order.setAgreedPrice(fees.agreedPrice());
        order.setPlatformFee(fees.platformFee());
        order.setVat(fees.vat());
        order.setTotalAmount(fees.totalAmount());
        order.setStorageFee(0L);
        order.setStatus(OrderStatus.PENDING_PAYMENT);
        order.setCreatedAt(now);
        order.setPaymentExpiresAt(now.plus(15, ChronoUnit.MINUTES));
        order.setIdempotencyKey(idempotencyKey);
        orderRepository.save(order);

        Handover handover = new Handover();
        handover.setHandoverId(IdGenerator.nextId("HND"));
        handover.setOrderId(order.getOrderId());
        handover.setType(req.handoverType());
        handover.setHubId(req.handoverType() == HandoverType.HUB ? req.hubId() : null);
        if (req.handoverType() == HandoverType.P2P) {
            handover.setQrToken(IdGenerator.nextQrToken());
        }
        handoverRepository.save(handover);

        // Offer đã sinh Order thì đóng vòng đời; index uq_offers_one_accepted_per_listing được giải phóng
        // để tin đăng có thể thương lượng lại nếu đơn này kết thúc.
        offerStateMachine.assertTransition(offer.getStatus(), OfferStatus.CONSUMED);
        offer.setStatus(OfferStatus.CONSUMED);
        offerRepository.save(offer);
        notificationService.notifyOrderCreated(order);

        if (offer.getWantedRequestId() != null) {
            wantedRequestRepository.findById(offer.getWantedRequestId()).ifPresent(wr -> {
                wr.setStatus(WantedRequestStatus.FULFILLED);
                wantedRequestRepository.save(wr);
            });
        }

        return CreateOrderResponse.from(order);
    }

    /** Danh sách đơn của chính người gọi, lọc theo vai trò mua/bán. Không lộ đơn của người khác. */
    public PageResponse<OrderDto> listMyOrders(
        String userId,
        String role,
        OrderStatus status,
        int page,
        int size
    ) {
        Pageable pageable = PageRequest.of(
            Math.max(page, 0),
            Math.min(Math.max(size, 1), 100),
            Sort.by(Sort.Direction.DESC, "createdAt")
        );
        Page<Order> result;
        if ("BUYER".equalsIgnoreCase(role)) {
            result = status == null
                ? orderRepository.findByBuyerId(userId, pageable)
                : orderRepository.findByBuyerIdAndStatus(userId, status, pageable);
        } else if ("SELLER".equalsIgnoreCase(role)) {
            result = status == null
                ? orderRepository.findBySellerId(userId, pageable)
                : orderRepository.findBySellerIdAndStatus(userId, status, pageable);
        } else {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "role phải là BUYER hoặc SELLER");
        }
        return PageResponse.from(result, this::toDto);
    }

    /** Đơn đang xử lý tại đúng Hub của nhân viên đang đăng nhập. */
    public PageResponse<OrderDto> listHubOrders(
        AuthenticatedUser actor,
        OrderStatus status,
        int page,
        int size
    ) {
        if (actor.role() != UserRole.HUB_STAFF || actor.hubId() == null) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ nhân viên Hub mới xem được danh sách đơn tại Hub");
        }
        Pageable pageable = PageRequest.of(
            Math.max(page, 0),
            Math.min(Math.max(size, 1), 100),
            Sort.by(Sort.Direction.DESC, "createdAt")
        );
        Page<Order> result = status == null
            ? orderRepository.findHubOrders(actor.hubId(), pageable)
            : orderRepository.findHubOrdersByStatus(actor.hubId(), status, pageable);
        return PageResponse.from(result, this::toDto);
    }

    /** Chỉ người mua của đơn được đọc mã nhận hàng; nhân viên Hub và người bán nhận 403. */
    public PickupCodeResponse getPickupCode(String userId, String orderId) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        if (!order.getBuyerId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua của đơn mới được xem mã nhận hàng");
        }
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        if (handover.getPickupCode() == null || handover.getPickupCode().isBlank()) {
            throw new ApiException(ErrorCode.NOT_FOUND, "Đơn chưa có mã nhận hàng");
        }
        return new PickupCodeResponse(orderId, handover.getPickupCode(), order.getBuyerDeadline());
    }

    private OrderDto toDto(Order order) {
        Handover handover = handoverRepository.findByOrderId(order.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        return OrderDto.from(order, handover);
    }

    public OrderDto getOrder(AuthenticatedUser actor, String orderId) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));

        if (actor.role() == UserRole.USER) {
            if (!order.getBuyerId().equals(actor.userId()) && !order.getSellerId().equals(actor.userId())) {
                throw new ApiException(ErrorCode.FORBIDDEN, "Không có quyền xem đơn hàng này");
            }
        } else if (actor.role() == UserRole.HUB_STAFF) {
            if (handover.getType() != HandoverType.HUB || !Objects.equals(actor.hubId(), handover.getHubId())) {
                throw new ApiException(ErrorCode.FORBIDDEN, "Đơn hàng không thuộc Trạm Hub của bạn");
            }
        } else if (actor.role() != UserRole.ADMIN && actor.role() != UserRole.ARBITRATOR) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Không có quyền xem đơn hàng");
        }

        return OrderDto.from(order, handover);
    }

    @Transactional
    public OrderDto cancelOrder(String buyerId, String orderId) {
        Order order = orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        if (!order.getBuyerId().equals(buyerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua mới được hủy đơn");
        }
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.CANCELLED);
        order.setStatus(OrderStatus.CANCELLED);
        orderRepository.save(order);

        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        notificationService.notifyOrderCancelled(order, "BUYER_CANCEL", 0L, 0L, 0);
        return OrderDto.from(order, handover);
    }
}
