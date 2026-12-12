package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.Evidence;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Order;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.EvidenceType;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.statemachine.DisputeStateMachine;
import com.passbox.domain.statemachine.OrderStateMachine;
import com.passbox.dto.OrderDisputeDtos.AcceptOrderResponse;
import com.passbox.dto.OrderDisputeDtos.DisputeDto;
import com.passbox.dto.OrderDisputeDtos.OrderDto;
import com.passbox.dto.OrderDisputeDtos.P2pQrResponse;
import com.passbox.dto.OrderDisputeDtos.RejectOrderRequest;
import com.passbox.dto.OrderDisputeDtos.ScanP2pQrRequest;
import com.passbox.repository.DisputeRepository;
import com.passbox.repository.EvidenceRepository;
import com.passbox.repository.HandoverRepository;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.websocket.OrderNotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;

@Service
public class HandoverService {

    private final OrderRepository orderRepository;
    private final HandoverRepository handoverRepository;
    private final ListingRepository listingRepository;
    private final DisputeRepository disputeRepository;
    private final EvidenceRepository evidenceRepository;
    private final OrderStateMachine orderStateMachine;
    private final DisputeStateMachine disputeStateMachine;
    private final EscrowService escrowService;
    private final OrderNotificationService notificationService;
    private final Clock clock;

    public HandoverService(
        OrderRepository orderRepository,
        HandoverRepository handoverRepository,
        ListingRepository listingRepository,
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
        this.disputeRepository = disputeRepository;
        this.evidenceRepository = evidenceRepository;
        this.orderStateMachine = orderStateMachine;
        this.disputeStateMachine = disputeStateMachine;
        this.escrowService = escrowService;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    @Transactional
    public AcceptOrderResponse acceptOrder(String buyerId, String orderId) {
        Order order = orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        if (!order.getBuyerId().equals(buyerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua của đơn hàng mới được nghiệm thu");
        }
        if (order.getStatus() != OrderStatus.INSPECTING) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, order.getStatus() + " -> COMPLETED/HOLDING không hợp lệ");
        }

        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        Listing listing = listingRepository.findById(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));

        if (handover.getType() == HandoverType.HUB && listing.getCategory().isElectronic()) {
            Order holdingOrder = escrowService.holdForWarranty(orderId);
            return new AcceptOrderResponse(holdingOrder.getOrderId(), holdingOrder.getStatus(), holdingOrder.getHoldUntil(), null);
        }

        Order completedOrder = escrowService.releaseToSeller(orderId);
        return new AcceptOrderResponse(completedOrder.getOrderId(), completedOrder.getStatus(), null, completedOrder.getAgreedPrice());
    }

    @Transactional
    public DisputeDto rejectOrder(String buyerId, String orderId, RejectOrderRequest req) {
        Order order = orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        if (!order.getBuyerId().equals(buyerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua của đơn hàng mới được từ chối nhận hàng");
        }
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.DISPUTED);

        Instant now = Instant.now(clock);
        order.setStatus(OrderStatus.DISPUTED);
        orderRepository.save(order);

        disputeStateMachine.assertTransition(null, DisputeStatus.OPEN);
        Dispute dispute = new Dispute();
        dispute.setDisputeId(IdGenerator.nextId("DSP"));
        dispute.setOrderId(order.getOrderId());
        dispute.setOpenedBy(buyerId);
        dispute.setReason(req.reason().trim());
        dispute.setStatus(DisputeStatus.OPEN);
        dispute.setItemAtHub(true);
        dispute.setCreatedAt(now);
        disputeRepository.save(dispute);

        if (req.evidenceUrls() != null) {
            for (String url : req.evidenceUrls()) {
                Evidence ev = new Evidence();
                ev.setEvidenceId(IdGenerator.nextId("EVD"));
                ev.setDisputeId(dispute.getDisputeId());
                ev.setOrderId(order.getOrderId());
                ev.setUploadedBy(buyerId);
                ev.setType(EvidenceType.PHOTO);
                ev.setUrl(url);
                ev.setNote("Buyer reject inspection evidence");
                ev.setCreatedAt(now);
                evidenceRepository.save(ev);
            }
        }

        notificationService.notifyOrderDisputed(order, dispute);
        return DisputeDto.from(dispute);
    }

    public P2pQrResponse getP2pQr(String sellerId, String orderId) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        if (!order.getSellerId().equals(sellerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người bán mới được lấy mã QR bàn giao P2P");
        }
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        if (handover.getType() != HandoverType.P2P || order.getStatus() != OrderStatus.ESCROWED) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Đơn hàng không ở trạng thái bàn giao P2P");
        }
        if (handover.getQrConsumedAt() != null) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Mã QR P2P đã được sử dụng");
        }
        return new P2pQrResponse(order.getOrderId(), handover.getQrToken(), order.getSellerDeadline());
    }

    @Transactional
    public OrderDto scanP2pQr(String buyerId, String orderId, ScanP2pQrRequest req) {
        Order order = orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        if (!order.getBuyerId().equals(buyerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua mới được quét mã QR nhận hàng");
        }
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        if (handover.getType() != HandoverType.P2P) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Đơn hàng không phải hình thức bàn giao P2P");
        }
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.COMPLETED);

        Instant now = Instant.now(clock);
        if (order.getSellerDeadline() != null && now.isAfter(order.getSellerDeadline())) {
            throw new ApiException(ErrorCode.DEADLINE_PASSED, "Đã quá hạn 48 giờ bàn giao P2P");
        }
        if (handover.getQrConsumedAt() != null) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Mã QR bàn giao P2P chỉ được dùng một lần");
        }
        if (!Objects.equals(handover.getQrToken(), req.qrToken())) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Mã QR bàn giao P2P không khớp");
        }

        handover.setQrConsumedAt(now);
        handover.setPickedUpAt(now);
        handoverRepository.save(handover);

        Order completed = escrowService.releaseToSeller(orderId);
        return OrderDto.from(completed, handover);
    }
}
