package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.SwapRequest;
import com.passbox.domain.entity.User;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.SwapRequestStatus;
import com.passbox.dto.ListingRequestDtos.CreateSwapRequest;
import com.passbox.dto.ListingRequestDtos.SwapRequestDto;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.SwapRequestRepository;
import com.passbox.repository.UserRepository;
import com.passbox.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

@Service
public class SwapService {

    private final SwapRequestRepository swapRequestRepository;
    private final ListingRepository listingRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public SwapService(
        SwapRequestRepository swapRequestRepository,
        ListingRepository listingRepository,
        UserRepository userRepository,
        Clock clock
    ) {
        this.swapRequestRepository = swapRequestRepository;
        this.listingRepository = listingRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional
    public SwapRequestDto createSwapRequest(String proposerId, CreateSwapRequest req) {
        User proposer = userRepository.findById(proposerId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy người dùng"));
        SecurityUtils.requireVerifiedKyc(proposer);

        if (req.offeredListingId().equals(req.targetListingId())) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Hai sản phẩm trao đổi phải khác nhau");
        }
        Listing offered = listingRepository.findById(req.offeredListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy sản phẩm đề nghị đổi"));
        Listing target = listingRepository.findById(req.targetListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy sản phẩm mục tiêu"));

        if (!offered.getSellerId().equals(proposerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ được dùng tin đăng của chính bạn để trao đổi");
        }
        if (offered.getStatus() != ListingStatus.OPEN || target.getStatus() != ListingStatus.OPEN) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Cả hai sản phẩm phải ở trạng thái OPEN");
        }
        if (target.getSellerId().equals(proposerId)) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Không thể trao đổi với chính mình");
        }

        SwapRequest swap = new SwapRequest();
        swap.setSwapId(IdGenerator.nextId("SWP"));
        swap.setProposerId(proposerId);
        swap.setOfferedListingId(offered.getListingId());
        swap.setTargetListingId(target.getListingId());
        swap.setTopUpAmount(req.topUpAmount());
        swap.setStatus(SwapRequestStatus.PENDING);
        swap.setCreatedAt(Instant.now(clock));
        swapRequestRepository.save(swap);
        return SwapRequestDto.from(swap);
    }
}
