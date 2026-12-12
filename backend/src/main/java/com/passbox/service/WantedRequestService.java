package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Offer;
import com.passbox.domain.entity.User;
import com.passbox.domain.entity.WantedRequest;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.WantedRequestStatus;
import com.passbox.dto.ListingRequestDtos.CreateWantedRequestDto;
import com.passbox.dto.ListingRequestDtos.QuoteWantedRequest;
import com.passbox.dto.ListingRequestDtos.WantedRequestDto;
import com.passbox.dto.OrderDisputeDtos.OfferDto;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OfferRepository;
import com.passbox.repository.UserRepository;
import com.passbox.repository.WantedRequestRepository;
import com.passbox.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class WantedRequestService {

    private final WantedRequestRepository wantedRequestRepository;
    private final ListingRepository listingRepository;
    private final OfferRepository offerRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public WantedRequestService(
        WantedRequestRepository wantedRequestRepository,
        ListingRepository listingRepository,
        OfferRepository offerRepository,
        UserRepository userRepository,
        Clock clock
    ) {
        this.wantedRequestRepository = wantedRequestRepository;
        this.listingRepository = listingRepository;
        this.offerRepository = offerRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional
    public WantedRequestDto createWantedRequest(String buyerId, CreateWantedRequestDto req) {
        User buyer = userRepository.findById(buyerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        SecurityUtils.requireVerifiedKyc(buyer);

        WantedRequest wr = new WantedRequest();
        wr.setRequestId(IdGenerator.nextId("WRQ"));
        wr.setBuyerId(buyerId);
        wr.setCategory(req.category());
        wr.setTitle(req.title().trim());
        wr.setSpecs(req.specs().trim());
        wr.setBudget(req.budget());
        wr.setLocationWkt(req.location() != null ? req.location().toEwkt() : null);
        wr.setStatus(WantedRequestStatus.OPEN);
        wr.setCreatedAt(Instant.now(clock));
        wantedRequestRepository.save(wr);
        return WantedRequestDto.from(wr);
    }

    @Transactional
    public OfferDto quoteWantedRequest(String sellerId, String wantedRequestId, QuoteWantedRequest req) {
        User seller = userRepository.findById(sellerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        SecurityUtils.requireVerifiedKyc(seller);

        WantedRequest wr = wantedRequestRepository.findById(wantedRequestId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin tìm mua"));
        if (wr.getStatus() != WantedRequestStatus.OPEN) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Tin tìm mua đã đóng");
        }
        if (wr.getBuyerId().equals(sellerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Không thể tự chào giá cho tin tìm mua của chính mình");
        }

        Listing listing = listingRepository.findById(req.listingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng bán"));
        if (!listing.getSellerId().equals(sellerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ được chào giá bằng tin đăng của chính bạn");
        }
        if (listing.getStatus() != ListingStatus.OPEN) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Tin đăng bán không ở trạng thái OPEN");
        }

        Instant now = Instant.now(clock);
        Offer offer = new Offer();
        offer.setOfferId(IdGenerator.nextId("OFR"));
        offer.setListingId(listing.getListingId());
        offer.setWantedRequestId(wr.getRequestId());
        offer.setBuyerId(wr.getBuyerId());
        offer.setSellerId(sellerId);
        offer.setProposerId(sellerId);
        offer.setResponderId(wr.getBuyerId());
        offer.setParentOfferId(null);
        offer.setPrice(req.price());
        offer.setRound(1);
        offer.setBuyerRoundCount(0);
        offer.setSellerRoundCount(1);
        offer.setStatus(OfferStatus.PENDING);
        offer.setCreatedAt(now);
        offer.setExpiresAt(now.plus(24, ChronoUnit.HOURS));
        offerRepository.save(offer);
        return OfferDto.from(offer);
    }
}
