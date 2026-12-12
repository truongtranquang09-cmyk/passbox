package com.passbox.repository;

import com.passbox.domain.entity.Hub;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface HubRepository extends JpaRepository<Hub, String> {

    Optional<Hub> findByPartnerId(String partnerId);

    @Query(
        value = """
            SELECT h.hub_id AS hubId,
                   ST_Distance(h.location, ST_GeogFromText(:pointWkt)) AS distanceMeters
            FROM hubs h
            WHERE h.status = 'ACTIVE'
              AND ST_DWithin(h.location, ST_GeogFromText(:pointWkt), :radiusMeters)
              AND (:sizeClass = '' OR EXISTS (
                    SELECT 1 FROM storage_slots s
                    WHERE s.hub_id = h.hub_id AND s.status = 'FREE' AND s.size = :sizeClass
              ))
            ORDER BY distanceMeters ASC, h.created_at ASC
            """,
        countQuery = """
            SELECT COUNT(*)
            FROM hubs h
            WHERE h.status = 'ACTIVE'
              AND ST_DWithin(h.location, ST_GeogFromText(:pointWkt), :radiusMeters)
              AND (:sizeClass = '' OR EXISTS (
                    SELECT 1 FROM storage_slots s
                    WHERE s.hub_id = h.hub_id AND s.status = 'FREE' AND s.size = :sizeClass
              ))
            """,
        nativeQuery = true
    )
    Page<HubSearchRow> searchActiveHubsNear(
        @Param("pointWkt") String pointWkt,
        @Param("radiusMeters") double radiusMeters,
        @Param("sizeClass") String sizeClass,
        Pageable pageable
    );

    interface HubSearchRow {
        String getHubId();
        Double getDistanceMeters();
    }
}
