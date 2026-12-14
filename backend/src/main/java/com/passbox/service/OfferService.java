package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.common.PageResponse;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Offer;
import com.passbox.domain.entity.User;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.OfferAction;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.statemachine.OfferStateMachine;
import com.passbox.dto.OrderDisputeDtos.CreateOfferRequest;
import com.passbox.dto.OrderDisputeDtos.OfferDto;
import com.passbox.dto.OrderDisputeDtos.RespondOfferRequest;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OfferRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.UserRepository;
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

@Service
public class OfferService {

    private static final int MAX_ROUNDS_PER_SIDE = 3;
    private static final EnumSet<OrderStatus> TERMINAL_ORDER_STATUSES =
        EnumSet.of(OrderStatus.COMPLETED, OrderStatus.REFUNDED, OrderStatus.CANCELLED);

    private final OfferRepository offerRepository;
    private final ListingRepository listingRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final OfferStateMachine offerStateMachine;
    private final OrderNotificationService notificationService;
    private final Clock clock;

    public OfferService(
        OfferRepository offerRepository,
        ListingRepository listingRepository,
        OrderRepository orderRepository,
        UserRepository userRepository,
        OfferStateMachine offerStateMachine,
        OrderNotificationService notificationService,
        Clock clock
    ) {
        this.offerRepository = offerRepository;
        this.listingRepository = listingRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.offerStateMachine = offerStateMachine;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    /**
     * Hộp thư đề xuất của chính người gọi. `role=BUYER` lọc theo buyerId, `role=SELLER` theo sellerId;
     * không có cách nào xem đề xuất của người khác.
     */
    public PageResponse<OfferDto> listMyOffers(
        String userId,
        String role,
        OfferStatus status,
        int page,
        int size
    ) {
        Pageable pageable = PageRequest.of(
            Math.max(page, 0),
            Math.min(Math.max(size, 1), 100),
            Sort.by(Sort.Direction.DESC, "createdAt")
        );
        Page<Offer> result;
        if ("BUYER".equalsIgnoreCase(role)) {
            result = status == null
                ? offerRepository.findByBuyerId(userId, pageable)
                : offerRepository.findByBuyerIdAndStatus(userId, status, pageable);
        } else if ("SELLER".equalsIgnoreCase(role)) {
            result = status == null
                ? offerRepository.findBySellerId(userId, pageable)
                : offerRepository.findBySellerIdAndStatus(userId, status, pageable);
        } else {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "role phải là BUYER hoặc SELLER");
        }
        return PageResponse.from(result, OfferDto::from);
    }

    @Transactional
    public OfferDto createOffer(String buyerId, String listingId, CreateOfferRequest req) {
        User buyer = userRepository.findById(buyerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        SecurityUtils.requireVerifiedKyc(buyer);

        Listing listing = listingRepository.findById(listingId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));
        if (listing.getSellerId().equals(buyerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Không thể tự trả giá cho tin đăng của chính mình");
        }
        if (listing.getStatus() == ListingStatus.RESERVED
            || orderRepository.existsByListingIdAndStatusNotIn(listingId, TERMINAL_ORDER_STATUSES)) {
            throw new ApiException(ErrorCode.LISTING_RESERVED, "Tin đăng đã có đơn hàng đang xử lý");
        }
        if (listing.getStatus() != ListingStatus.OPEN) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Tin đăng không ở trạng thái OPEN");
        }

        Instant now = Instant.now(clock);
        Offer offer = new Offer();
        offer.setOfferId(IdGenerator.nextId("OFR"));
        offer.setListingId(listingId);
        offer.setWantedRequestId(null);
        offer.setBuyerId(buyerId);
        offer.setSellerId(listing.getSellerId());
        offer.setProposerId(buyerId);
        offer.setResponderId(listing.getSellerId());
        offer.setParentOfferId(null);
        offer.setPrice(req.price());
        offer.setRound(1);
        offer.setBuyerRoundCount(1);
        offer.setSellerRoundCount(0);
        offer.setStatus(OfferStatus.PENDING);
        offer.setCreatedAt(now);
        offer.setExpiresAt(now.plus(24, ChronoUnit.HOURS));
        offerRepository.save(offer);
        notificationService.notifyOfferReceived(offer);

        return OfferDto.from(offer);
    }

    @Transactional
    public OfferDto respondToOffer(String actorUserId, String offerId, RespondOfferRequest req) {
        Offer offer = offerRepository.findByIdForUpdate(offerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy Offer"));

        if (!offer.getResponderId().equals(actorUserId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ bên nhận Offer mới được phản hồi");
        }
        if (offer.getStatus() == OfferStatus.EXPIRED) {
            throw new ApiException(ErrorCode.OFFER_EXPIRED, "Offer đã hết hạn");
        }
        if (offer.getStatus() != OfferStatus.PENDING) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Offer không thể chuyển trạng thái");
        }

        Instant now = Instant.now(clock);
        if (now.isAfter(offer.getExpiresAt())) {
            offerStateMachine.assertTransition(offer.getStatus(), OfferStatus.EXPIRED);
            offer.setStatus(OfferStatus.EXPIRED);
            offerRepository.save(offer);
            throw new ApiException(ErrorCode.OFFER_EXPIRED, "Offer đã hết hạn 24 giờ");
        }

        if (req.action() == OfferAction.ACCEPT) {
            if (offerRepository.existsByListingIdAndStatus(offer.getListingId(), OfferStatus.ACCEPTED)) {
                throw new ApiException(ErrorCode.INVALID_TRANSITION, "Tin đăng đã có Offer ACCEPTED còn hạn khác");
            }
            offerStateMachine.assertTransition(offer.getStatus(), OfferStatus.ACCEPTED);
            offer.setStatus(OfferStatus.ACCEPTED);
            offer.setOrderDeadline(now.plus(2, ChronoUnit.HOURS));
            offerRepository.save(offer);
            notificationService.notifyOfferResponded(offer, offer, OfferAction.ACCEPT);
            return OfferDto.from(offer);
        }

        if (req.action() == OfferAction.DECLINE) {
            offerStateMachine.assertTransition(offer.getStatus(), OfferStatus.DECLINED);
            offer.setStatus(OfferStatus.DECLINED);
            offerRepository.save(offer);
            notificationService.notifyOfferResponded(offer, offer, OfferAction.DECLINE);
            return OfferDto.from(offer);
        }

        // COUNTER
        if (req.counterPrice() == null || req.counterPrice() < 1000) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Cần nhập giá đề xuất mới hợp lệ (>= 1.000 VNĐ)");
        }
        boolean responderIsBuyer = actorUserId.equals(offer.getBuyerId());
        int nextBuyerRounds = responderIsBuyer ? offer.getBuyerRoundCount() + 1 : offer.getBuyerRoundCount();
        int nextSellerRounds = responderIsBuyer ? offer.getSellerRoundCount() : offer.getSellerRoundCount() + 1;
        if (nextBuyerRounds > MAX_ROUNDS_PER_SIDE || nextSellerRounds > MAX_ROUNDS_PER_SIDE) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Mỗi bên chỉ được đề xuất giá tối đa 3 lượt (QT05)");
        }

        offerStateMachine.assertTransition(offer.getStatus(), OfferStatus.COUNTERED);
        offer.setStatus(OfferStatus.COUNTERED);
        offerRepository.save(offer);

        Offer child = new Offer();
        child.setOfferId(IdGenerator.nextId("OFR"));
        child.setListingId(offer.getListingId());
        child.setWantedRequestId(offer.getWantedRequestId());
        child.setBuyerId(offer.getBuyerId());
        child.setSellerId(offer.getSellerId());
        child.setProposerId(actorUserId);
        child.setResponderId(offer.getProposerId());
        child.setParentOfferId(offer.getOfferId());
        child.setPrice(req.counterPrice());
        child.setRound(offer.getRound() + 1);
        child.setBuyerRoundCount(nextBuyerRounds);
        child.setSellerRoundCount(nextSellerRounds);
        child.setStatus(OfferStatus.PENDING);
        child.setCreatedAt(now);
        child.setExpiresAt(now.plus(24, ChronoUnit.HOURS));
        offerRepository.save(child);
        notificationService.notifyOfferResponded(offer, child, OfferAction.COUNTER);

        return OfferDto.from(child);
    }
}
