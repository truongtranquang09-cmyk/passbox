package com.passbox.domain.entity;

import com.passbox.domain.enums.DisputeDecision;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.PenalizedParty;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "disputes")
public class Dispute {

    @Id
    @Column(name = "dispute_id", length = 64, nullable = false)
    private String disputeId;

    @Column(name = "order_id", length = 64, nullable = false, unique = true)
    private String orderId;

    @Column(name = "opened_by", length = 64, nullable = false)
    private String openedBy;

    @Column(name = "reason", columnDefinition = "TEXT", nullable = false)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private DisputeStatus status;

    @Column(name = "item_at_hub", nullable = false)
    private boolean itemAtHub;

    @Enumerated(EnumType.STRING)
    @Column(name = "decision", length = 32)
    private DisputeDecision decision;

    @Column(name = "decision_reason", columnDefinition = "TEXT")
    private String decisionReason;

    @Column(name = "refund_amount")
    private Long refundAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "penalized_party", length = 16)
    private PenalizedParty penalizedParty;

    @Column(name = "decided_by", length = 64)
    private String decidedBy;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "appeal_until")
    private Instant appealUntil;

    @Column(name = "appealed_by", length = 64)
    private String appealedBy;

    @Column(name = "appeal_reason", columnDefinition = "TEXT")
    private String appealReason;

    @Column(name = "appealed_at")
    private Instant appealedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getDisputeId() { return disputeId; }
    public void setDisputeId(String disputeId) { this.disputeId = disputeId; }
    public String getOrderId() { return orderId; }
    public void setOrderId(String orderId) { this.orderId = orderId; }
    public String getOpenedBy() { return openedBy; }
    public void setOpenedBy(String openedBy) { this.openedBy = openedBy; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public DisputeStatus getStatus() { return status; }
    public void setStatus(DisputeStatus status) { this.status = status; }
    public boolean isItemAtHub() { return itemAtHub; }
    public void setItemAtHub(boolean itemAtHub) { this.itemAtHub = itemAtHub; }
    public DisputeDecision getDecision() { return decision; }
    public void setDecision(DisputeDecision decision) { this.decision = decision; }
    public String getDecisionReason() { return decisionReason; }
    public void setDecisionReason(String decisionReason) { this.decisionReason = decisionReason; }
    public Long getRefundAmount() { return refundAmount; }
    public void setRefundAmount(Long refundAmount) { this.refundAmount = refundAmount; }
    public PenalizedParty getPenalizedParty() { return penalizedParty; }
    public void setPenalizedParty(PenalizedParty penalizedParty) { this.penalizedParty = penalizedParty; }
    public String getDecidedBy() { return decidedBy; }
    public void setDecidedBy(String decidedBy) { this.decidedBy = decidedBy; }
    public Instant getDecidedAt() { return decidedAt; }
    public void setDecidedAt(Instant decidedAt) { this.decidedAt = decidedAt; }
    public Instant getAppealUntil() { return appealUntil; }
    public void setAppealUntil(Instant appealUntil) { this.appealUntil = appealUntil; }
    public String getAppealedBy() { return appealedBy; }
    public void setAppealedBy(String appealedBy) { this.appealedBy = appealedBy; }
    public String getAppealReason() { return appealReason; }
    public void setAppealReason(String appealReason) { this.appealReason = appealReason; }
    public Instant getAppealedAt() { return appealedAt; }
    public void setAppealedAt(Instant appealedAt) { this.appealedAt = appealedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
