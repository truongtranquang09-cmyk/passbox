package com.passbox.repository;

import com.passbox.domain.entity.Wallet;
import com.passbox.domain.enums.WalletOwnerType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface WalletRepository extends JpaRepository<Wallet, String> {

    Optional<Wallet> findByUserId(String userId);

    Optional<Wallet> findByOwnerType(WalletOwnerType ownerType);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM Wallet w WHERE w.walletId IN :walletIds ORDER BY w.walletId ASC")
    List<Wallet> findAllByWalletIdInOrderByWalletIdAscForUpdate(@Param("walletIds") Collection<String> walletIds);
}
