package com.passbox.repository;

import com.passbox.domain.entity.HubPartner;
import com.passbox.domain.enums.ApprovalStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface HubPartnerRepository extends JpaRepository<HubPartner, String> {

    Optional<HubPartner> findByOwnerUserId(String ownerUserId);

    boolean existsByOwnerUserId(String ownerUserId);

    Page<HubPartner> findByApprovalStatus(ApprovalStatus status, Pageable pageable);
}
