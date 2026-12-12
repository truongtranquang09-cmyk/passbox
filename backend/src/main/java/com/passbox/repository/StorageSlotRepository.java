package com.passbox.repository;

import com.passbox.domain.entity.StorageSlot;
import com.passbox.domain.enums.ListingSize;
import com.passbox.domain.enums.SlotStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface StorageSlotRepository extends JpaRepository<StorageSlot, String> {

    List<StorageSlot> findByHubIdOrderByCodeAsc(String hubId);

    int countByHubIdAndStatus(String hubId, SlotStatus status);

    boolean existsByHubIdAndSizeAndStatus(String hubId, ListingSize size, SlotStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM StorageSlot s WHERE s.hubId = :hubId AND (s.slotId = :slotRef OR s.code = :slotRef)")
    Optional<StorageSlot> findByHubIdAndSlotIdOrCodeForUpdate(
        @Param("hubId") String hubId,
        @Param("slotRef") String slotRef
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM StorageSlot s WHERE s.slotId = :slotId")
    Optional<StorageSlot> findByIdForUpdate(@Param("slotId") String slotId);

    Optional<StorageSlot> findByCurrentOrderId(String currentOrderId);
}
