package com.passbox.domain.entity;

import com.passbox.domain.enums.WalletOwnerType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "wallets")
public class Wallet {

    @Id
    @Column(name = "wallet_id", length = 64, nullable = false)
    private String walletId;

    @Column(name = "user_id", length = 64, unique = true)
    private String userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "owner_type", length = 32, nullable = false)
    private WalletOwnerType ownerType;

    @Column(name = "available_balance", nullable = false)
    private long availableBalance;

    @Column(name = "holding_balance", nullable = false)
    private long holdingBalance;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public String getWalletId() { return walletId; }
    public void setWalletId(String walletId) { this.walletId = walletId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public WalletOwnerType getOwnerType() { return ownerType; }
    public void setOwnerType(WalletOwnerType ownerType) { this.ownerType = ownerType; }
    public long getAvailableBalance() { return availableBalance; }
    public void setAvailableBalance(long availableBalance) { this.availableBalance = availableBalance; }
    public long getHoldingBalance() { return holdingBalance; }
    public void setHoldingBalance(long holdingBalance) { this.holdingBalance = holdingBalance; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
