package com.passbox.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "fee_policies")
public class FeePolicy {

    @Id
    @Column(name = "policy_id", length = 64, nullable = false)
    private String policyId;

    @Column(name = "fee_rate", precision = 6, scale = 4, nullable = false)
    private BigDecimal feeRate;

    @Column(name = "vat_rate", precision = 6, scale = 4, nullable = false)
    private BigDecimal vatRate;

    @Column(name = "hub_share_rate", precision = 6, scale = 4, nullable = false)
    private BigDecimal hubShareRate;

    @Column(name = "storage_fee_per_day", nullable = false)
    private long storageFeePerDay;

    @Column(name = "storage_fee_cap_rate", precision = 6, scale = 4, nullable = false)
    private BigDecimal storageFeeCapRate;

    @Column(name = "min_score", nullable = false)
    private int minScore;

    @Column(name = "high_value_limit", nullable = false)
    private long highValueLimit;

    @Column(name = "valid_from", nullable = false)
    private Instant validFrom;

    @Column(name = "created_by", length = 64)
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getPolicyId() { return policyId; }
    public void setPolicyId(String policyId) { this.policyId = policyId; }
    public BigDecimal getFeeRate() { return feeRate; }
    public void setFeeRate(BigDecimal feeRate) { this.feeRate = feeRate; }
    public BigDecimal getVatRate() { return vatRate; }
    public void setVatRate(BigDecimal vatRate) { this.vatRate = vatRate; }
    public BigDecimal getHubShareRate() { return hubShareRate; }
    public void setHubShareRate(BigDecimal hubShareRate) { this.hubShareRate = hubShareRate; }
    public long getStorageFeePerDay() { return storageFeePerDay; }
    public void setStorageFeePerDay(long storageFeePerDay) { this.storageFeePerDay = storageFeePerDay; }
    public BigDecimal getStorageFeeCapRate() { return storageFeeCapRate; }
    public void setStorageFeeCapRate(BigDecimal storageFeeCapRate) { this.storageFeeCapRate = storageFeeCapRate; }
    public int getMinScore() { return minScore; }
    public void setMinScore(int minScore) { this.minScore = minScore; }
    public long getHighValueLimit() { return highValueLimit; }
    public void setHighValueLimit(long highValueLimit) { this.highValueLimit = highValueLimit; }
    public Instant getValidFrom() { return validFrom; }
    public void setValidFrom(Instant validFrom) { this.validFrom = validFrom; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
