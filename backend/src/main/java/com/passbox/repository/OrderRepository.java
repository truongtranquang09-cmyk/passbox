package com.passbox.repository;

import com.passbox.domain.entity.Order;
import com.passbox.domain.enums.OrderStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.orderId = :orderId")
    Optional<Order> findByIdForUpdate(@Param("orderId") String orderId);

    Optional<Order> findByIdempotencyKey(String idempotencyKey);

    Optional<Order> findByOfferId(String offerId);

    boolean existsByListingIdAndStatusNotIn(String listingId, Collection<OrderStatus> terminalStatuses);

    List<Order> findByStatusAndPaymentExpiresAtBefore(OrderStatus status, Instant now);

    List<Order> findByStatusAndSellerDeadlineBefore(OrderStatus status, Instant now);

    List<Order> findByStatusAndBuyerDeadlineBefore(OrderStatus status, Instant now);

    List<Order> findByStatusAndInspectionDeadlineBefore(OrderStatus status, Instant now);

    List<Order> findByStatusAndHoldUntilBefore(OrderStatus status, Instant now);

    List<Order> findByStatusAndReturnDeadlineBefore(OrderStatus status, Instant now);

    List<Order> findByStatusAndEvidenceReturnDeadlineBefore(OrderStatus status, Instant now);
}
