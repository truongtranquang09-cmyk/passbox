package com.passbox.domain.entity;

import com.passbox.domain.enums.HubStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.ColumnTransformer;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "hubs")
public class Hub {

    @Id
    @Column(name = "hub_id", length = 64, nullable = false)
    private String hubId;

    @Column(name = "partner_id", length = 64, nullable = false)
    private String partnerId;

    @Column(name = "name", length = 255, nullable = false)
    private String name;

    @Column(name = "address", columnDefinition = "TEXT", nullable = false)
    private String address;

    @Column(name = "location", columnDefinition = "geography(Point,4326)", nullable = false)
    @ColumnTransformer(read = "ST_AsText(location)", write = "ST_GeogFromText(?)")
    private String locationWkt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "facilities", nullable = false)
    private List<String> facilities = new ArrayList<>();

    @Column(name = "opening_hours", length = 128, nullable = false)
    private String openingHours;

    @Column(name = "total_slots", nullable = false)
    private int totalSlots;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private HubStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getHubId() { return hubId; }
    public void setHubId(String hubId) { this.hubId = hubId; }
    public String getPartnerId() { return partnerId; }
    public void setPartnerId(String partnerId) { this.partnerId = partnerId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getLocationWkt() { return locationWkt; }
    public void setLocationWkt(String locationWkt) { this.locationWkt = locationWkt; }
    public List<String> getFacilities() { return facilities; }
    public void setFacilities(List<String> facilities) { this.facilities = facilities; }
    public String getOpeningHours() { return openingHours; }
    public void setOpeningHours(String openingHours) { this.openingHours = openingHours; }
    public int getTotalSlots() { return totalSlots; }
    public void setTotalSlots(int totalSlots) { this.totalSlots = totalSlots; }
    public HubStatus getStatus() { return status; }
    public void setStatus(HubStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
