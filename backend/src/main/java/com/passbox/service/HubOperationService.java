package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.Evidence;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.StorageSlot;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.EvidenceType;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.SlotStatus;
import com.passbox.domain.statemachine.DisputeStateMachine;
import com.passbox.domain.statemachine.OrderStateMachine;
import com.passbox.dto.OrderDisputeDtos.DisputeDto;
import com.passbox.dto.OrderDisputeDtos.HubCheckInRequest;
import com.passbox.dto.OrderDisputeDtos.HubCheckInResponse;
import com.passbox.dto.OrderDisputeDtos.HubRejectCheckInRequest;
import com.passbox.dto.OrderDisputeDtos.OrderDto;
import com.passbox.dto.OrderDisputeDtos.SealLabelResponse;
import com.passbox.dto.OrderDisputeDtos.VerifyPickupRequest;
import com.passbox.repository.DisputeRepository;
import com.passbox.repository.EvidenceRepository;
import com.passbox.repository.HandoverRepository;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.StorageSlotRepository;
import com.passbox.security.AuthenticatedUser;
import com.passbox.websocket.OrderNotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;

@Service
public class HubOperationService {

    private final OrderRepository orderRepository;
    private final HandoverRepository handoverRepository;
    private final ListingRepository listingRepository;
    private final StorageSlotRepository storageSlotRepository;
    private final DisputeRepository disputeRepository;
    private final EvidenceRepository evidenceRepository;
    private final OrderStateMachine orderStateMachine;
    private final DisputeStateMachine disputeStateMachine;
    private final EscrowService escrowService;
    private final OrderNotificationService notificationService;
    private final Clock clock;

    public HubOperationService(
        OrderRepository orderRepository,
        HandoverRepository handoverRepository,
        ListingRepository listingRepository,
        StorageSlotRepository storageSlotRepository,
        DisputeRepository disputeRepository,
        EvidenceRepository evidenceRepository,
        OrderStateMachine orderStateMachine,
        DisputeStateMachine disputeStateMachine,
        EscrowService escrowService,
        OrderNotificationService notificationService,
        Clock clock
    ) {
        this.orderRepository = orderRepository;
        this.handoverRepository = handoverRepository;
        this.listingRepository = listingRepository;
        this.storageSlotRepository = storageSlotRepository;
        this.disputeRepository = disputeRepository;
        this.evidenceRepository = evidenceRepository;
        this.orderStateMachine = orderStateMachine;
        this.disputeStateMachine = disputeStateMachine;
        this.escrowService = escrowService;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    @Transactional
    public HubCheckInResponse checkIn(AuthenticatedUser staff, String orderId, HubCheckInRequest req) {
        Order order = orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));

        if (handover.getType() != HandoverType.HUB) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Đơn hàng không phải hình thức giao qua Hub");
        }
        assertStaffBelongsToHub(staff, handover.getHubId());
        if (!Objects.equals(req.hubId(), handover.getHubId())) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Mã Hub không khớp với đơn hàng");
        }

        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.STORED);
        Instant now = Instant.now(clock);
        if (order.getSellerDeadline() != null && now.isAfter(order.getSellerDeadline())) {
            throw new ApiException(ErrorCode.DEADLINE_PASSED, "Quá 24 giờ, đơn đã quá hạn gửi hàng");
        }

        Listing listing = listingRepository.findById(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));

        StorageSlot slot = storageSlotRepository.findByHubIdAndSlotIdOrCodeForUpdate(handover.getHubId(), req.slotId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy ngăn tủ: " + req.slotId()));
        if (slot.getStatus() != SlotStatus.FREE) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Ngăn tủ đã có đơn khác sử dụng");
        }
        if (slot.getSize() != listing.getSizeClass()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Kích thước ngăn tủ không khớp với sản phẩm (" + listing.getSizeClass() + ")");
        }

        slot.setStatus(SlotStatus.OCCUPIED);
        slot.setCurrentOrderId(order.getOrderId());
        storageSlotRepository.save(slot);

        String sealCode = IdGenerator.nextSealCode();
        String pickupCode = IdGenerator.nextPickupCode();
        handover.setSlotId(slot.getSlotId());
        handover.setSealCode(sealCode);
        handover.setPickupCode(pickupCode);
        handover.setCheckedInAt(now);
        handoverRepository.save(handover);

        for (String photoUrl : req.photos()) {
            Evidence ev = new Evidence();
            ev.setEvidenceId(IdGenerator.nextId("EVD"));
            ev.setDisputeId(null);
            ev.setOrderId(order.getOrderId());
            ev.setUploadedBy(staff.userId());
            ev.setType(EvidenceType.CHECKIN_PHOTO);
            ev.setUrl(photoUrl);
            ev.setNote("Hub check-in photo");
            ev.setCreatedAt(now);
            evidenceRepository.save(ev);
        }

        order.setStatus(OrderStatus.STORED);
        order.setBuyerDeadline(now.plus(48, ChronoUnit.HOURS));
        orderRepository.save(order);

        notificationService.notifyPickupReady(order, handover.getHubId(), pickupCode);
        return new HubCheckInResponse(order.getOrderId(), order.getStatus(), sealCode, order.getBuyerDeadline());
    }

    public SealLabelResponse getSealLabel(AuthenticatedUser staff, String orderId) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        assertStaffBelongsToHub(staff, handover.getHubId());

        if (handover.getSealCode() == null || handover.getSlotId() == null) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Đơn hàng chưa được check-in tại Hub");
        }
        StorageSlot slot = storageSlotRepository.findById(handover.getSlotId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy ngăn tủ"));

        String barcodeValue = order.getOrderId() + "|" + handover.getSealCode() + "|" + slot.getCode();
        String html = """
            <!DOCTYPE html>
            <html><head><meta charset="utf-8"><title>PassBox Seal %s</title></head>
            <body style="font-family:monospace;width:280px;padding:8px;border:1px dashed #000">
              <h3 style="margin:0">PASSBOX SEAL LABEL</h3>
              <div>Order: <b>%s</b></div>
              <div>Hub: %s | Slot: <b>%s</b></div>
              <div>Seal: <b>%s</b></div>
              <div>Barcode: %s</div>
            </body></html>
            """.formatted(
            handover.getSealCode(), order.getOrderId(), handover.getHubId(),
            slot.getCode(), handover.getSealCode(), barcodeValue
        );

        return new SealLabelResponse(
            order.getOrderId(),
            handover.getSealCode(),
            handover.getHubId(),
            slot.getCode(),
            barcodeValue,
            html
        );
    }

    @Transactional
    public DisputeDto rejectCheckIn(AuthenticatedUser staff, String orderId, HubRejectCheckInRequest req) {
        Order order = orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));

        if (handover.getType() != HandoverType.HUB) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Đơn hàng không phải giao qua Hub");
        }
        assertStaffBelongsToHub(staff, handover.getHubId());
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.DISPUTED);

        Instant now = Instant.now(clock);
        order.setStatus(OrderStatus.DISPUTED);
        orderRepository.save(order);

        disputeStateMachine.assertTransition(null, DisputeStatus.OPEN);
        Dispute dispute = new Dispute();
        dispute.setDisputeId(IdGenerator.nextId("DSP"));
        dispute.setOrderId(order.getOrderId());
        dispute.setOpenedBy(staff.userId());
        dispute.setReason(req.reason().trim());
        dispute.setStatus(DisputeStatus.OPEN);
        dispute.setItemAtHub(true); // x-decision: D-13 (seller still keeps item, not delivered to buyer)
        dispute.setCreatedAt(now);
        disputeRepository.save(dispute);

        for (String url : req.photos()) {
            Evidence ev = new Evidence();
            ev.setEvidenceId(IdGenerator.nextId("EVD"));
            ev.setDisputeId(dispute.getDisputeId());
            ev.setOrderId(order.getOrderId());
            ev.setUploadedBy(staff.userId());
            ev.setType(EvidenceType.HUB_REPORT);
            ev.setUrl(url);
            ev.setNote("Hub reject check-in: " + req.reason().trim());
            ev.setCreatedAt(now);
            evidenceRepository.save(ev);
        }

        notificationService.notifyOrderDisputed(order, dispute);
        return DisputeDto.from(dispute);
    }

    @Transactional
    public OrderDto verifyPickup(AuthenticatedUser staff, VerifyPickupRequest req) {
        if (staff.hubId() == null) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Tài khoản không gắn với Trạm Hub nào");
        }
        Handover handover = handoverRepository.findByHubIdAndPickupCode(staff.hubId(), req.pickupCode().trim())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy mã nhận hàng hợp lệ tại Hub"));

        Order order = orderRepository.findByIdForUpdate(handover.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.INSPECTING);

        Instant now = Instant.now(clock);
        if (order.getBuyerDeadline() != null && now.isAfter(order.getBuyerDeadline())) {
            throw new ApiException(ErrorCode.DEADLINE_PASSED, "Đã quá hạn 48 giờ nhận hàng tại Hub");
        }

        if (handover.getSlotId() != null) {
            StorageSlot slot = storageSlotRepository.findByIdForUpdate(handover.getSlotId()).orElse(null);
            if (slot != null && Objects.equals(slot.getCurrentOrderId(), order.getOrderId())) {
                slot.setStatus(SlotStatus.FREE);
                slot.setCurrentOrderId(null);
                storageSlotRepository.save(slot);
            }
        }

        handover.setPickedUpAt(now);
        handoverRepository.save(handover);

        order.setStatus(OrderStatus.INSPECTING);
        order.setInspectionDeadline(now.plus(20, ChronoUnit.MINUTES));
        orderRepository.save(order);

        notificationService.notifyOrderInspecting(order);
        return OrderDto.from(order, handover);
    }

    @Transactional
    public OrderDto returnToSeller(AuthenticatedUser staff, String orderId) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        assertStaffBelongsToHub(staff, handover.getHubId());

        if (order.getStatus() != OrderStatus.RETURNING) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, order.getStatus() + " -> CANCELLED không hợp lệ");
        }
        boolean expired = order.getReturnDeadline() != null && Instant.now(clock).isAfter(order.getReturnDeadline());
        Order settled = escrowService.settleReturn(orderId, expired);
        return OrderDto.from(settled, handover);
    }

    private void assertStaffBelongsToHub(AuthenticatedUser staff, String hubId) {
        if (staff.hubId() == null || !Objects.equals(staff.hubId(), hubId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Nhân viên không thuộc Trạm Hub của đơn hàng này");
        }
    }
}
