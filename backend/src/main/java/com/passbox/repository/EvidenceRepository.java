package com.passbox.repository;

import com.passbox.domain.entity.Evidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EvidenceRepository extends JpaRepository<Evidence, String> {

    List<Evidence> findByOrderIdOrderByCreatedAtAsc(String orderId);

    List<Evidence> findByDisputeIdOrderByCreatedAtAsc(String disputeId);
}
