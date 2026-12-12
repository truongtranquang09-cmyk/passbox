package com.passbox.domain.entity;

import com.passbox.domain.enums.ListingCategory;
import com.passbox.domain.enums.ListingSize;
import com.passbox.domain.enums.ListingStatus;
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
@Table(name = "listings")
public class Listing {

    @Id
    @Column(name = "listing_id", length = 64, nullable = false)
    private String listingId;

    @Column(name = "seller_id", length = 64, nullable = false)
    private String sellerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 32, nullable = false)
    private ListingCategory category;

    @Column(name = "title", length = 255, nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "price", nullable = false)
    private long price;

    @Column(name = "wear_percent", nullable = false)
    private int wearPercent;

    @Column(name = "serial_or_imei", length = 128)
    private String serialOrImei;

    @Column(name = "accessories", columnDefinition = "TEXT", nullable = false)
    private String accessories;

    @Enumerated(EnumType.STRING)
    @Column(name = "size_class", length = 4, nullable = false)
    private ListingSize sizeClass;

    @Column(name = "video_url", columnDefinition = "TEXT", nullable = false)
    private String videoUrl;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "image_urls", nullable = false)
    private List<String> imageUrls = new ArrayList<>();

    @Column(name = "location", columnDefinition = "geography(Point,4326)", nullable = false)
    @ColumnTransformer(read = "ST_AsText(location)", write = "ST_GeogFromText(?)")
    private String locationWkt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private ListingStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public String getListingId() { return listingId; }
    public void setListingId(String listingId) { this.listingId = listingId; }
    public String getSellerId() { return sellerId; }
    public void setSellerId(String sellerId) { this.sellerId = sellerId; }
    public ListingCategory getCategory() { return category; }
    public void setCategory(ListingCategory category) { this.category = category; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public long getPrice() { return price; }
    public void setPrice(long price) { this.price = price; }
    public int getWearPercent() { return wearPercent; }
    public void setWearPercent(int wearPercent) { this.wearPercent = wearPercent; }
    public String getSerialOrImei() { return serialOrImei; }
    public void setSerialOrImei(String serialOrImei) { this.serialOrImei = serialOrImei; }
    public String getAccessories() { return accessories; }
    public void setAccessories(String accessories) { this.accessories = accessories; }
    public ListingSize getSizeClass() { return sizeClass; }
    public void setSizeClass(ListingSize sizeClass) { this.sizeClass = sizeClass; }
    public String getVideoUrl() { return videoUrl; }
    public void setVideoUrl(String videoUrl) { this.videoUrl = videoUrl; }
    public List<String> getImageUrls() { return imageUrls; }
    public void setImageUrls(List<String> imageUrls) { this.imageUrls = imageUrls; }
    public String getLocationWkt() { return locationWkt; }
    public void setLocationWkt(String locationWkt) { this.locationWkt = locationWkt; }
    public ListingStatus getStatus() { return status; }
    public void setStatus(ListingStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
