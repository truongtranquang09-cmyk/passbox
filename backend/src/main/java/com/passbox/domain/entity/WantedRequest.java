package com.passbox.domain.entity;

import com.passbox.domain.enums.ListingCategory;
import com.passbox.domain.enums.WantedRequestStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.ColumnTransformer;

import java.time.Instant;

@Entity
@Table(name = "wanted_requests")
public class WantedRequest {

    @Id
    @Column(name = "request_id", length = 64, nullable = false)
    private String requestId;

    @Column(name = "buyer_id", length = 64, nullable = false)
    private String buyerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 32, nullable = false)
    private ListingCategory category;

    @Column(name = "title", length = 255, nullable = false)
    private String title;

    @Column(name = "specs", columnDefinition = "TEXT", nullable = false)
    private String specs;

    @Column(name = "budget", nullable = false)
    private long budget;

    @Column(name = "location", columnDefinition = "geography(Point,4326)")
    @ColumnTransformer(read = "ST_AsText(location)", write = "ST_GeogFromText(?)")
    private String locationWkt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private WantedRequestStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }
    public String getBuyerId() { return buyerId; }
    public void setBuyerId(String buyerId) { this.buyerId = buyerId; }
    public ListingCategory getCategory() { return category; }
    public void setCategory(ListingCategory category) { this.category = category; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSpecs() { return specs; }
    public void setSpecs(String specs) { this.specs = specs; }
    public long getBudget() { return budget; }
    public void setBudget(long budget) { this.budget = budget; }
    public String getLocationWkt() { return locationWkt; }
    public void setLocationWkt(String locationWkt) { this.locationWkt = locationWkt; }
    public WantedRequestStatus getStatus() { return status; }
    public void setStatus(WantedRequestStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
