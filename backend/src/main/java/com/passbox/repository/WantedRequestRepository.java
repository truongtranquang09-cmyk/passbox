package com.passbox.repository;

import com.passbox.domain.entity.WantedRequest;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WantedRequestRepository extends JpaRepository<WantedRequest, String> {
}
