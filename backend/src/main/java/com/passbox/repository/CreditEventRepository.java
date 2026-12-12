package com.passbox.repository;

import com.passbox.domain.entity.CreditEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CreditEventRepository extends JpaRepository<CreditEvent, String> {
}
