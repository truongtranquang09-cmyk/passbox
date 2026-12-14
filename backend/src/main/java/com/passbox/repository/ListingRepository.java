package com.passbox.repository;

import com.passbox.domain.entity.Listing;
import com.passbox.domain.enums.ListingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ListingRepository extends JpaRepository<Listing, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT l FROM Listing l WHERE l.listingId = :listingId")
    Optional<Listing> findByIdForUpdate(@Param("listingId") String listingId);

    Page<Listing> findBySellerId(String sellerId, Pageable pageable);

    Page<Listing> findBySellerIdAndStatus(String sellerId, ListingStatus status, Pageable pageable);

    @Query(
        value = """
            SELECT l.listing_id AS listingId,
                   ST_Distance(l.location, ST_GeogFromText(:pointWkt)) AS distanceMeters
            FROM listings l
            WHERE l.status = 'OPEN'
              AND ST_DWithin(l.location, ST_GeogFromText(:pointWkt), :radiusMeters)
              AND (:category = '' OR l.category = :category)
              AND (:kw = '' OR LOWER(l.title) LIKE :kw OR LOWER(COALESCE(l.description, '')) LIKE :kw)
            ORDER BY distanceMeters ASC, l.created_at DESC
            """,
        countQuery = """
            SELECT COUNT(*)
            FROM listings l
            WHERE l.status = 'OPEN'
              AND ST_DWithin(l.location, ST_GeogFromText(:pointWkt), :radiusMeters)
              AND (:category = '' OR l.category = :category)
              AND (:kw = '' OR LOWER(l.title) LIKE :kw OR LOWER(COALESCE(l.description, '')) LIKE :kw)
            """,
        nativeQuery = true
    )
    Page<ListingSearchRow> searchOpenListingsNear(
        @Param("pointWkt") String pointWkt,
        @Param("radiusMeters") double radiusMeters,
        @Param("category") String category,
        @Param("kw") String keywordLike,
        Pageable pageable
    );

    interface ListingSearchRow {
        String getListingId();
        Double getDistanceMeters();
    }
}
