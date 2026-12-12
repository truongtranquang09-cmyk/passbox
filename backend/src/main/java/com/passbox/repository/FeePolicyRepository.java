package com.passbox.repository;

import com.passbox.domain.entity.FeePolicy;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface FeePolicyRepository extends JpaRepository<FeePolicy, String> {

    Optional<FeePolicy> findTopByOrderByValidFromDescCreatedAtDesc();
}
