package com.passbox.repository;

import com.passbox.domain.entity.SwapRequest;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SwapRequestRepository extends JpaRepository<SwapRequest, String> {
}
