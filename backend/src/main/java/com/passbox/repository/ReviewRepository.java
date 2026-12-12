package com.passbox.repository;

import com.passbox.domain.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReviewRepository extends JpaRepository<Review, String> {

    boolean existsByOrderIdAndReviewerId(String orderId, String reviewerId);
}
