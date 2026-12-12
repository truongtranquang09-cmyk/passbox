package com.passbox.domain.entity;

import com.passbox.domain.enums.OrderStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "orders")
public class Order {

    @Id
    @Column(name = "order_id", length = 64, nullable = false)
    private String orderId;

    @Column(name = "offer_id", length = 64, nullable = false, unique = true)
    private String offerId;

    @Column(name = "listing_id", length = 64, nullable = false)
    private String listingId;

    @Column(name = "buyer_id", length = 64, nullable = false)
    private String buyerId;

    @Column(name = "seller_id", length = 64, nullable = false)
    private String sellerId;

    @Column(name = "fee_policy_id", length = 64, nullable = false)
    private String feePolicyId;

    @Column(name = "agreed_price", nullable = false)
    private long agreedPrice;

    @Column(name = "platform_fee", nullable = false)
    private long platformFee;

    @Column(name = "vat", nullable = false)
    private long vat;

    @Column(name = "total_amount", nullable = false)
    private long totalAmount;

    @Column(name = "storage_fee", nullable = false)
    private long storageFee;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private OrderStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "payment_expires_at", nullable = false)
    private Instant paymentExpiresAt;

    @Column(name = "seller_deadline")
    private Instant sellerDeadline;

    @Column(name = "buyer_deadline")
    private Instant buyerDeadline;

    @Column(name = "inspection_deadline")
    private Instant inspectionDeadline;

    @Column(name = "hold_until")
    private Instant holdUntil;

    @Column(name = "return_deadline")
    private Instant returnDeadline;

    @Column(name = "evidence_return_deadline")
    private Instant evidenceReturnDeadline;

    @Column(name = "idempotency_key", length = 128, unique = true)
    private String idempotencyKey;

    public String getOrderId() { return orderId; }
    public void setOrderId(String orderId) { this.orderId = orderId; }
    public String getOfferId() { return offerId; }
    public void setOfferId(String offerId) { this.offerId = offerId; }
    public String getListingId() { return listingId; }
    public void setListingId(String listingId) { this.listingId = listingId; }
    public String getBuyerId() { return buyerId; }
    public void setBuyerId(String buyerId) { this.buyerId = buyerId; }
    public String getSellerId() { return sellerId; }
    public void setSellerId(String sellerId) { this.sellerId = sellerId; }
    public String getFeePolicyId() { return feePolicyId; }
    public void setFeePolicyId(String feePolicyId) { this.feePolicyId = feePolicyId; }
    public long getAgreedPrice() { return agreedPrice; }
    public void setAgreedPrice(long agreedPrice) { this.agreedPrice = agreedPrice; }
    public long getPlatformFee() { return platformFee; }
    public void setPlatformFee(long platformFee) { this.platformFee = platformFee; }
    public long getVat() { return vat; }
    public void setVat(long vat) { this.vat = vat; }
    public long getTotalAmount() { return totalAmount; }
    public void setTotalAmount(long totalAmount) { this.totalAmount = totalAmount; }
    public long getStorageFee() { return storageFee; }
    public void setStorageFee(long storageFee) { this.storageFee = storageFee; }
    public OrderStatus getStatus() { return status; }
    public void setStatus(OrderStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getPaymentExpiresAt() { return paymentExpiresAt; }
    public void setPaymentExpiresAt(Instant paymentExpiresAt) { this.paymentExpiresAt = paymentExpiresAt; }
    public Instant getSellerDeadline() { return sellerDeadline; }
    public void setSellerDeadline(Instant sellerDeadline) { this.sellerDeadline = sellerDeadline; }
    public Instant getBuyerDeadline() { return buyerDeadline; }
    public void setBuyerDeadline(Instant buyerDeadline) { this.buyerDeadline = buyerDeadline; }
    public Instant getInspectionDeadline() { return inspectionDeadline; }
    public void setInspectionDeadline(Instant inspectionDeadline) { this.inspectionDeadline = inspectionDeadline; }
    public Instant getHoldUntil() { return holdUntil; }
    public void setHoldUntil(Instant holdUntil) { this.holdUntil = holdUntil; }
    public Instant getReturnDeadline() { return returnDeadline; }
    public void setReturnDeadline(Instant returnDeadline) { this.returnDeadline = returnDeadline; }
    public Instant getEvidenceReturnDeadline() { return evidenceReturnDeadline; }
    public void setEvidenceReturnDeadline(Instant evidenceReturnDeadline) { this.evidenceReturnDeadline = evidenceReturnDeadline; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
}
