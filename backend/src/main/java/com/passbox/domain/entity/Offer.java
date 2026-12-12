package com.passbox.domain.entity;

import com.passbox.domain.enums.OfferStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "offers")
public class Offer {

    @Id
    @Column(name = "offer_id", length = 64, nullable = false)
    private String offerId;

    @Column(name = "listing_id", length = 64, nullable = false)
    private String listingId;

    @Column(name = "wanted_request_id", length = 64)
    private String wantedRequestId;

    @Column(name = "buyer_id", length = 64, nullable = false)
    private String buyerId;

    @Column(name = "seller_id", length = 64, nullable = false)
    private String sellerId;

    @Column(name = "proposer_id", length = 64, nullable = false)
    private String proposerId;

    @Column(name = "responder_id", length = 64, nullable = false)
    private String responderId;

    @Column(name = "parent_offer_id", length = 64)
    private String parentOfferId;

    @Column(name = "price", nullable = false)
    private long price;

    @Column(name = "round", nullable = false)
    private int round;

    @Column(name = "buyer_round_count", nullable = false)
    private int buyerRoundCount;

    @Column(name = "seller_round_count", nullable = false)
    private int sellerRoundCount;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private OfferStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "order_deadline")
    private Instant orderDeadline;

    public String getOfferId() { return offerId; }
    public void setOfferId(String offerId) { this.offerId = offerId; }
    public String getListingId() { return listingId; }
    public void setListingId(String listingId) { this.listingId = listingId; }
    public String getWantedRequestId() { return wantedRequestId; }
    public void setWantedRequestId(String wantedRequestId) { this.wantedRequestId = wantedRequestId; }
    public String getBuyerId() { return buyerId; }
    public void setBuyerId(String buyerId) { this.buyerId = buyerId; }
    public String getSellerId() { return sellerId; }
    public void setSellerId(String sellerId) { this.sellerId = sellerId; }
    public String getProposerId() { return proposerId; }
    public void setProposerId(String proposerId) { this.proposerId = proposerId; }
    public String getResponderId() { return responderId; }
    public void setResponderId(String responderId) { this.responderId = responderId; }
    public String getParentOfferId() { return parentOfferId; }
    public void setParentOfferId(String parentOfferId) { this.parentOfferId = parentOfferId; }
    public long getPrice() { return price; }
    public void setPrice(long price) { this.price = price; }
    public int getRound() { return round; }
    public void setRound(int round) { this.round = round; }
    public int getBuyerRoundCount() { return buyerRoundCount; }
    public void setBuyerRoundCount(int buyerRoundCount) { this.buyerRoundCount = buyerRoundCount; }
    public int getSellerRoundCount() { return sellerRoundCount; }
    public void setSellerRoundCount(int sellerRoundCount) { this.sellerRoundCount = sellerRoundCount; }
    public OfferStatus getStatus() { return status; }
    public void setStatus(OfferStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public Instant getOrderDeadline() { return orderDeadline; }
    public void setOrderDeadline(Instant orderDeadline) { this.orderDeadline = orderDeadline; }
}
