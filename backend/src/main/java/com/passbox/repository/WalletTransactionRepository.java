package com.passbox.repository;

import com.passbox.domain.entity.WalletTransaction;
import com.passbox.domain.enums.WalletTxType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;

public interface WalletTransactionRepository extends JpaRepository<WalletTransaction, String> {

    Page<WalletTransaction> findByWalletIdOrderByCreatedAtDesc(String walletId, Pageable pageable);

    boolean existsByTypeAndRef(WalletTxType type, String ref);

    @Query("""
        SELECT COALESCE(SUM(t.amount), 0)
        FROM WalletTransaction t
        WHERE t.walletId = :walletId AND t.type = :type AND t.createdAt >= :since
        """)
    long sumAmountByWalletIdAndTypeSince(
        @Param("walletId") String walletId,
        @Param("type") WalletTxType type,
        @Param("since") Instant since
    );
}
