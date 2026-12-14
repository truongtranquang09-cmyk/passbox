package com.passbox.repository;

import com.passbox.domain.entity.Offer;
import com.passbox.domain.enums.OfferStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface OfferRepository extends JpaRepository<Offer, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Offer o WHERE o.offerId = :offerId")
    Optional<Offer> findByIdForUpdate(@Param("offerId") String offerId);

    boolean existsByListingIdAndStatus(String listingId, OfferStatus status);

    List<Offer> findByStatusAndExpiresAtBefore(OfferStatus status, Instant now);

    List<Offer> findByStatusAndOrderDeadlineBefore(OfferStatus status, Instant now);

    Page<Offer> findByBuyerId(String buyerId, Pageable pageable);

    Page<Offer> findByBuyerIdAndStatus(String buyerId, OfferStatus status, Pageable pageable);

    Page<Offer> findBySellerId(String sellerId, Pageable pageable);

    Page<Offer> findBySellerIdAndStatus(String sellerId, OfferStatus status, Pageable pageable);
}
