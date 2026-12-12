package com.passbox.repository;

import com.passbox.domain.entity.Handover;
import com.passbox.domain.enums.HandoverType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface HandoverRepository extends JpaRepository<Handover, String> {

    Optional<Handover> findByOrderId(String orderId);

    Optional<Handover> findByHubIdAndPickupCode(String hubId, String pickupCode);

    Optional<Handover> findByOrderIdAndType(String orderId, HandoverType type);
}
