package com.passbox.repository;

import com.passbox.domain.entity.Dispute;
import com.passbox.domain.enums.DisputeStatus;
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

public interface DisputeRepository extends JpaRepository<Dispute, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM Dispute d WHERE d.disputeId = :disputeId")
    Optional<Dispute> findByIdForUpdate(@Param("disputeId") String disputeId);

    Optional<Dispute> findByOrderId(String orderId);

    Page<Dispute> findByStatusOrderByCreatedAtDesc(DisputeStatus status, Pageable pageable);

    Page<Dispute> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<Dispute> findByStatusAndAppealUntilBefore(DisputeStatus status, Instant now);
}
