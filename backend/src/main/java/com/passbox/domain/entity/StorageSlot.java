package com.passbox.domain.entity;

import com.passbox.domain.enums.ListingSize;
import com.passbox.domain.enums.SlotStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "storage_slots")
public class StorageSlot {

    @Id
    @Column(name = "slot_id", length = 64, nullable = false)
    private String slotId;

    @Column(name = "hub_id", length = 64, nullable = false)
    private String hubId;

    @Column(name = "code", length = 32, nullable = false)
    private String code;

    @Enumerated(EnumType.STRING)
    @Column(name = "size", length = 4, nullable = false)
    private ListingSize size;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 16, nullable = false)
    private SlotStatus status;

    @Column(name = "current_order_id", length = 64, unique = true)
    private String currentOrderId;

    public String getSlotId() { return slotId; }
    public void setSlotId(String slotId) { this.slotId = slotId; }
    public String getHubId() { return hubId; }
    public void setHubId(String hubId) { this.hubId = hubId; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public ListingSize getSize() { return size; }
    public void setSize(ListingSize size) { this.size = size; }
    public SlotStatus getStatus() { return status; }
    public void setStatus(SlotStatus status) { this.status = status; }
    public String getCurrentOrderId() { return currentOrderId; }
    public void setCurrentOrderId(String currentOrderId) { this.currentOrderId = currentOrderId; }
}
