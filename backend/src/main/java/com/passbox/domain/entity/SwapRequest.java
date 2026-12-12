package com.passbox.domain.entity;

import com.passbox.domain.enums.SwapRequestStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "swap_requests")
public class SwapRequest {

    @Id
    @Column(name = "swap_id", length = 64, nullable = false)
    private String swapId;

    @Column(name = "proposer_id", length = 64, nullable = false)
    private String proposerId;

    @Column(name = "offered_listing_id", length = 64, nullable = false)
    private String offeredListingId;

    @Column(name = "target_listing_id", length = 64, nullable = false)
    private String targetListingId;

    @Column(name = "top_up_amount", nullable = false)
    private long topUpAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private SwapRequestStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getSwapId() { return swapId; }
    public void setSwapId(String swapId) { this.swapId = swapId; }
    public String getProposerId() { return proposerId; }
    public void setProposerId(String proposerId) { this.proposerId = proposerId; }
    public String getOfferedListingId() { return offeredListingId; }
    public void setOfferedListingId(String offeredListingId) { this.offeredListingId = offeredListingId; }
    public String getTargetListingId() { return targetListingId; }
    public void setTargetListingId(String targetListingId) { this.targetListingId = targetListingId; }
    public long getTopUpAmount() { return topUpAmount; }
    public void setTopUpAmount(long topUpAmount) { this.topUpAmount = topUpAmount; }
    public SwapRequestStatus getStatus() { return status; }
    public void setStatus(SwapRequestStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
