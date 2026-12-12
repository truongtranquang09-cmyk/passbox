package com.passbox.domain.entity;

import com.passbox.domain.enums.ApprovalStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Entity
@Table(name = "hub_partners")
public class HubPartner {

    @Id
    @Column(name = "partner_id", length = 64, nullable = false)
    private String partnerId;

    @Column(name = "owner_user_id", length = 64, nullable = false, unique = true)
    private String ownerUserId;

    @Column(name = "organization_name", length = 255, nullable = false)
    private String organizationName;

    @Enumerated(EnumType.STRING)
    @Column(name = "approval_status", length = 32, nullable = false)
    private ApprovalStatus approvalStatus;

    @Column(name = "reject_reason", columnDefinition = "TEXT")
    private String rejectReason;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "submitted_payload", nullable = false)
    private Map<String, Object> submittedPayload = new HashMap<>();

    @Column(name = "reviewed_by", length = 64)
    private String reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getPartnerId() { return partnerId; }
    public void setPartnerId(String partnerId) { this.partnerId = partnerId; }
    public String getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; }
    public String getOrganizationName() { return organizationName; }
    public void setOrganizationName(String organizationName) { this.organizationName = organizationName; }
    public ApprovalStatus getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(ApprovalStatus approvalStatus) { this.approvalStatus = approvalStatus; }
    public String getRejectReason() { return rejectReason; }
    public void setRejectReason(String rejectReason) { this.rejectReason = rejectReason; }
    public Map<String, Object> getSubmittedPayload() { return submittedPayload; }
    public void setSubmittedPayload(Map<String, Object> submittedPayload) { this.submittedPayload = submittedPayload; }
    public String getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(String reviewedBy) { this.reviewedBy = reviewedBy; }
    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
