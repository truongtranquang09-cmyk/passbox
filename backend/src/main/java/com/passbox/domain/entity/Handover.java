package com.passbox.domain.entity;

import com.passbox.domain.enums.HandoverType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "handovers")
public class Handover {

    @Id
    @Column(name = "handover_id", length = 64, nullable = false)
    private String handoverId;

    @Column(name = "order_id", length = 64, nullable = false, unique = true)
    private String orderId;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", length = 16, nullable = false)
    private HandoverType type;

    @Column(name = "hub_id", length = 64)
    private String hubId;

    @Column(name = "slot_id", length = 64)
    private String slotId;

    @Column(name = "pickup_code", length = 32)
    private String pickupCode;

    @Column(name = "seal_code", length = 64)
    private String sealCode;

    @Column(name = "qr_token", length = 128, unique = true)
    private String qrToken;

    @Column(name = "qr_consumed_at")
    private Instant qrConsumedAt;

    @Column(name = "checked_in_at")
    private Instant checkedInAt;

    @Column(name = "picked_up_at")
    private Instant pickedUpAt;

    public String getHandoverId() { return handoverId; }
    public void setHandoverId(String handoverId) { this.handoverId = handoverId; }
    public String getOrderId() { return orderId; }
    public void setOrderId(String orderId) { this.orderId = orderId; }
    public HandoverType getType() { return type; }
    public void setType(HandoverType type) { this.type = type; }
    public String getHubId() { return hubId; }
    public void setHubId(String hubId) { this.hubId = hubId; }
    public String getSlotId() { return slotId; }
    public void setSlotId(String slotId) { this.slotId = slotId; }
    public String getPickupCode() { return pickupCode; }
    public void setPickupCode(String pickupCode) { this.pickupCode = pickupCode; }
    public String getSealCode() { return sealCode; }
    public void setSealCode(String sealCode) { this.sealCode = sealCode; }
    public String getQrToken() { return qrToken; }
    public void setQrToken(String qrToken) { this.qrToken = qrToken; }
    public Instant getQrConsumedAt() { return qrConsumedAt; }
    public void setQrConsumedAt(Instant qrConsumedAt) { this.qrConsumedAt = qrConsumedAt; }
    public Instant getCheckedInAt() { return checkedInAt; }
    public void setCheckedInAt(Instant checkedInAt) { this.checkedInAt = checkedInAt; }
    public Instant getPickedUpAt() { return pickedUpAt; }
    public void setPickedUpAt(Instant pickedUpAt) { this.pickedUpAt = pickedUpAt; }
}
