package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.Review;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.dto.OrderDisputeDtos.CreateReviewRequest;
import com.passbox.dto.OrderDisputeDtos.ReviewDto;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.ReviewRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final OrderRepository orderRepository;
    private final Clock clock;

    public ReviewService(ReviewRepository reviewRepository, OrderRepository orderRepository, Clock clock) {
        this.reviewRepository = reviewRepository;
        this.orderRepository = orderRepository;
        this.clock = clock;
    }

    @Transactional
    public ReviewDto createReview(String reviewerId, String orderId, CreateReviewRequest req) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        boolean isBuyer = order.getBuyerId().equals(reviewerId);
        boolean isSeller = order.getSellerId().equals(reviewerId);
        if (!isBuyer && !isSeller) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua hoặc người bán của đơn hàng mới được đánh giá");
        }
        if (order.getStatus() != OrderStatus.COMPLETED) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Chỉ được đánh giá sau khi đơn hàng COMPLETED");
        }
        if (reviewRepository.existsByOrderIdAndReviewerId(orderId, reviewerId)) {
            throw new ApiException(ErrorCode.DUPLICATE, "Bạn đã đánh giá đơn hàng này rồi");
        }

        String revieweeId = isBuyer ? order.getSellerId() : order.getBuyerId();
        Review review = new Review();
        review.setReviewId(IdGenerator.nextId("REV"));
        review.setOrderId(orderId);
        review.setReviewerId(reviewerId);
        review.setRevieweeId(revieweeId);
        review.setStars(req.stars());
        review.setComment(req.comment());
        review.setCreatedAt(Instant.now(clock));
        reviewRepository.save(review);

        return ReviewDto.from(review);
    }
}
