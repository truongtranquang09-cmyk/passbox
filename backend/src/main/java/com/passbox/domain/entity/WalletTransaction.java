package com.passbox.domain.entity;

import com.passbox.domain.enums.WalletTxDirection;
import com.passbox.domain.enums.WalletTxType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Immutable;

import java.time.Instant;

@Entity
@Immutable
@Table(name = "wallet_transactions")
public class WalletTransaction {

    @Id
    @Column(name = "tx_id", length = 64, nullable = false)
    private String txId;

    @Column(name = "wallet_id", length = 64, nullable = false)
    private String walletId;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", length = 32, nullable = false)
    private WalletTxType type;

    @Column(name = "amount", nullable = false)
    private long amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "direction", length = 16, nullable = false)
    private WalletTxDirection direction;

    @Column(name = "ref", length = 128, nullable = false)
    private String ref;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getTxId() { return txId; }
    public void setTxId(String txId) { this.txId = txId; }
    public String getWalletId() { return walletId; }
    public void setWalletId(String walletId) { this.walletId = walletId; }
    public WalletTxType getType() { return type; }
    public void setType(WalletTxType type) { this.type = type; }
    public long getAmount() { return amount; }
    public void setAmount(long amount) { this.amount = amount; }
    public WalletTxDirection getDirection() { return direction; }
    public void setDirection(WalletTxDirection direction) { this.direction = direction; }
    public String getRef() { return ref; }
    public void setRef(String ref) { this.ref = ref; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
