package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.common.PageResponse;
import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.Evidence;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.Listing;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.StorageSlot;
import com.passbox.domain.enums.DisputeDecision;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.EvidenceType;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.IncidentType;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.PenalizedParty;
import com.passbox.domain.enums.SlotStatus;
import com.passbox.domain.enums.UserRole;
import com.passbox.domain.statemachine.DisputeStateMachine;
import com.passbox.domain.statemachine.OrderStateMachine;
import com.passbox.dto.OrderDisputeDtos.AddEvidenceRequest;
import com.passbox.dto.OrderDisputeDtos.AppealDisputeRequest;
import com.passbox.dto.OrderDisputeDtos.CreateDisputeRequest;
import com.passbox.dto.OrderDisputeDtos.DisputeDecisionRequest;
import com.passbox.dto.OrderDisputeDtos.DisputeDecisionResponse;
import com.passbox.dto.OrderDisputeDtos.DisputeDetailDto;
import com.passbox.dto.OrderDisputeDtos.DisputeDto;
import com.passbox.dto.OrderDisputeDtos.EvidenceDto;
import com.passbox.dto.OrderDisputeDtos.HubIncidentReportRequest;
import com.passbox.dto.OrderDisputeDtos.OrderDto;
import com.passbox.dto.OrderDisputeDtos.RequestEvidenceDto;
import com.passbox.repository.DisputeRepository;
import com.passbox.repository.EvidenceRepository;
import com.passbox.repository.HandoverRepository;
import com.passbox.repository.ListingRepository;
import com.passbox.repository.OrderRepository;
import com.passbox.repository.StorageSlotRepository;
import com.passbox.security.AuthenticatedUser;
import com.passbox.websocket.OrderNotificationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;

@Service
public class DisputeService {

    private final DisputeRepository disputeRepository;
    private final OrderRepository orderRepository;
    private final HandoverRepository handoverRepository;
    private final ListingRepository listingRepository;
    private final StorageSlotRepository storageSlotRepository;
    private final EvidenceRepository evidenceRepository;
    private final OrderStateMachine orderStateMachine;
    private final DisputeStateMachine disputeStateMachine;
    private final EscrowService escrowService;
    private final OrderNotificationService notificationService;
    private final Clock clock;

    public DisputeService(
        DisputeRepository disputeRepository,
        OrderRepository orderRepository,
        HandoverRepository handoverRepository,
        ListingRepository listingRepository,
        StorageSlotRepository storageSlotRepository,
        EvidenceRepository evidenceRepository,
        OrderStateMachine orderStateMachine,
        DisputeStateMachine disputeStateMachine,
        EscrowService escrowService,
        OrderNotificationService notificationService,
        Clock clock
    ) {
        this.disputeRepository = disputeRepository;
        this.orderRepository = orderRepository;
        this.handoverRepository = handoverRepository;
        this.listingRepository = listingRepository;
        this.storageSlotRepository = storageSlotRepository;
        this.evidenceRepository = evidenceRepository;
        this.orderStateMachine = orderStateMachine;
        this.disputeStateMachine = disputeStateMachine;
        this.escrowService = escrowService;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    @Transactional
    public DisputeDto createHubIncidentReport(AuthenticatedUser staff, String orderId, HubIncidentReportRequest req) {
        Order order = orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));

        if (handover.getType() != HandoverType.HUB || staff.hubId() == null || !Objects.equals(staff.hubId(), handover.getHubId())) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Nhân viên không thuộc Trạm Hub của đơn hàng này");
        }

        Instant now = Instant.now(clock);

        if (req.incidentType() == IncidentType.HIDDEN_DEFECT_RETURN_RECEIVED) {
            Dispute dispute = disputeRepository.findByOrderId(orderId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy hồ sơ khiếu nại lỗi ẩn"));
            if (order.getEvidenceReturnDeadline() != null && now.isAfter(order.getEvidenceReturnDeadline())) {
                throw new ApiException(ErrorCode.DEADLINE_PASSED, "Đã quá hạn 24 giờ đưa hàng về Hub");
            }
            disputeStateMachine.assertTransition(dispute.getStatus(), DisputeStatus.OPEN);
            dispute.setStatus(DisputeStatus.OPEN);
            dispute.setItemAtHub(true);
            disputeRepository.save(dispute);
            saveHubReportEvidences(dispute.getDisputeId(), orderId, staff.userId(), req.photos(), req.reason(), now);
            return DisputeDto.from(dispute);
        }

        if (req.incidentType() == IncidentType.HUB_LOST_OR_DAMAGED) {
            if (order.getStatus() != OrderStatus.STORED && order.getStatus() != OrderStatus.RETURNING) {
                throw new ApiException(ErrorCode.INVALID_TRANSITION, order.getStatus() + " -> DISPUTED không hợp lệ");
            }
            orderStateMachine.assertTransition(order.getStatus(), OrderStatus.DISPUTED);
            if (handover.getSlotId() != null) {
                StorageSlot slot = storageSlotRepository.findByIdForUpdate(handover.getSlotId()).orElse(null);
                if (slot != null && Objects.equals(slot.getCurrentOrderId(), orderId)) {
                    slot.setStatus(SlotStatus.FREE);
                    slot.setCurrentOrderId(null);
                    storageSlotRepository.save(slot);
                }
            }
            order.setStatus(OrderStatus.DISPUTED);
            orderRepository.save(order);

            disputeStateMachine.assertTransition(null, DisputeStatus.OPEN);
            Dispute dispute = new Dispute();
            dispute.setDisputeId(IdGenerator.nextId("DSP"));
            dispute.setOrderId(orderId);
            dispute.setOpenedBy(staff.userId());
            dispute.setReason(req.reason().trim());
            dispute.setStatus(DisputeStatus.OPEN);
            dispute.setItemAtHub(true);
            dispute.setPenalizedParty(PenalizedParty.HUB);
            dispute.setCreatedAt(now);
            disputeRepository.save(dispute);

            saveHubReportEvidences(dispute.getDisputeId(), orderId, staff.userId(), req.photos(), req.reason(), now);
            notificationService.notifyOrderDisputed(order, dispute);
            return DisputeDto.from(dispute);
        }

        // BUYER_REJECT_INSPECTION
        Dispute dispute = disputeRepository.findByOrderId(orderId).orElse(null);
        if (dispute == null) {
            orderStateMachine.assertTransition(order.getStatus(), OrderStatus.DISPUTED);
            order.setStatus(OrderStatus.DISPUTED);
            orderRepository.save(order);

            disputeStateMachine.assertTransition(null, DisputeStatus.OPEN);
            dispute = new Dispute();
            dispute.setDisputeId(IdGenerator.nextId("DSP"));
            dispute.setOrderId(orderId);
            dispute.setOpenedBy(staff.userId());
            dispute.setReason(req.reason().trim());
            dispute.setStatus(DisputeStatus.OPEN);
            dispute.setItemAtHub(true);
            dispute.setCreatedAt(now);
            disputeRepository.save(dispute);
            notificationService.notifyOrderDisputed(order, dispute);
        }
        saveHubReportEvidences(dispute.getDisputeId(), orderId, staff.userId(), req.photos(), req.reason(), now);
        return DisputeDto.from(dispute);
    }

    @Transactional
    public DisputeDto createHiddenDefectDispute(String buyerId, String orderId, CreateDisputeRequest req) {
        Order order = orderRepository.findByIdForUpdate(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        if (!order.getBuyerId().equals(buyerId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua mới được mở khiếu nại lỗi ẩn");
        }
        Handover handover = handoverRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        Listing listing = listingRepository.findById(order.getListingId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy tin đăng"));

        if (handover.getType() != HandoverType.HUB || !listing.getCategory().isElectronic()) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, "Chỉ đồ điện tử giao qua Hub mới có bảo đảm lỗi ẩn 24 giờ");
        }
        orderStateMachine.assertTransition(order.getStatus(), OrderStatus.DISPUTED);

        Instant now = Instant.now(clock);
        if (order.getHoldUntil() != null && now.isAfter(order.getHoldUntil())) {
            throw new ApiException(ErrorCode.DEADLINE_PASSED, "Đã quá thời hạn bảo đảm lỗi ẩn 24 giờ");
        }
        if (disputeRepository.findByOrderId(orderId).isPresent()) {
            throw new ApiException(ErrorCode.DUPLICATE, "Đơn hàng đã có hồ sơ tranh chấp");
        }

        order.setStatus(OrderStatus.DISPUTED);
        order.setEvidenceReturnDeadline(now.plus(24, ChronoUnit.HOURS));
        orderRepository.save(order);

        disputeStateMachine.assertTransition(null, DisputeStatus.AWAITING_RETURN);
        Dispute dispute = new Dispute();
        dispute.setDisputeId(IdGenerator.nextId("DSP"));
        dispute.setOrderId(orderId);
        dispute.setOpenedBy(buyerId);
        dispute.setReason(req.reason().trim());
        dispute.setStatus(DisputeStatus.AWAITING_RETURN);
        dispute.setItemAtHub(false);
        dispute.setCreatedAt(now);
        disputeRepository.save(dispute);

        if (req.evidenceUrls() != null) {
            for (String url : req.evidenceUrls()) {
                Evidence ev = new Evidence();
                ev.setEvidenceId(IdGenerator.nextId("EVD"));
                ev.setDisputeId(dispute.getDisputeId());
                ev.setOrderId(orderId);
                ev.setUploadedBy(buyerId);
                ev.setType(EvidenceType.BUYER_VIDEO);
                ev.setUrl(url);
                ev.setNote("Hidden defect report evidence");
                ev.setCreatedAt(now);
                evidenceRepository.save(ev);
            }
        }

        notificationService.notifyOrderDisputed(order, dispute);
        return DisputeDto.from(dispute);
    }

    @Transactional
    public EvidenceDto addEvidence(AuthenticatedUser actor, String disputeId, AddEvidenceRequest req) {
        Dispute dispute = disputeRepository.findByIdForUpdate(disputeId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy hồ sơ tranh chấp"));
        if (dispute.getStatus() == DisputeStatus.CLOSED) {
            throw new ApiException(ErrorCode.DISPUTE_CLOSED, "Hồ sơ tranh chấp đã đóng");
        }

        Order order = orderRepository.findById(dispute.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        Handover handover = handoverRepository.findByOrderId(order.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));

        boolean authorized = false;
        if (actor.role() == UserRole.USER) {
            authorized = order.getBuyerId().equals(actor.userId()) || order.getSellerId().equals(actor.userId());
        } else if (actor.role() == UserRole.HUB_STAFF) {
            authorized = handover.getType() == HandoverType.HUB && Objects.equals(actor.hubId(), handover.getHubId());
        }
        if (!authorized) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Không có quyền bổ sung bằng chứng cho hồ sơ này");
        }

        Instant now = Instant.now(clock);
        Evidence ev = new Evidence();
        ev.setEvidenceId(IdGenerator.nextId("EVD"));
        ev.setDisputeId(disputeId);
        ev.setOrderId(order.getOrderId());
        ev.setUploadedBy(actor.userId());
        ev.setType(req.type());
        ev.setUrl(req.url());
        ev.setNote(req.note());
        ev.setCreatedAt(now);
        evidenceRepository.save(ev);

        if (dispute.getStatus() == DisputeStatus.AWAITING_EVIDENCE) {
            disputeStateMachine.assertTransition(dispute.getStatus(), DisputeStatus.OPEN);
            dispute.setStatus(DisputeStatus.OPEN);
            disputeRepository.save(dispute);
        }

        return EvidenceDto.from(ev);
    }

    public PageResponse<DisputeDto> listDisputes(DisputeStatus status, int page, int size) {
        int clampedSize = Math.min(100, Math.max(1, size));
        PageRequest pageable = PageRequest.of(Math.max(0, page), clampedSize);
        Page<Dispute> p = status != null
            ? disputeRepository.findByStatusOrderByCreatedAtDesc(status, pageable)
            : disputeRepository.findAllByOrderByCreatedAtDesc(pageable);
        return PageResponse.from(p, DisputeDto::from);
    }

    public DisputeDetailDto getDisputeDetail(String disputeId) {
        Dispute dispute = disputeRepository.findById(disputeId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy hồ sơ tranh chấp"));
        Order order = orderRepository.findById(dispute.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));
        Handover handover = handoverRepository.findByOrderId(order.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy thông tin giao nhận"));
        List<EvidenceDto> evidences = evidenceRepository.findByOrderIdOrderByCreatedAtAsc(order.getOrderId())
            .stream()
            .map(EvidenceDto::from)
            .toList();

        return new DisputeDetailDto(DisputeDto.from(dispute), OrderDto.from(order, handover), evidences);
    }

    @Transactional
    public DisputeDto requestEvidence(String disputeId, RequestEvidenceDto req) {
        Dispute dispute = disputeRepository.findByIdForUpdate(disputeId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy hồ sơ tranh chấp"));
        if (dispute.getStatus() == DisputeStatus.CLOSED || dispute.getStatus() == DisputeStatus.DECIDED) {
            throw new ApiException(ErrorCode.DISPUTE_CLOSED, "Hồ sơ đã được phán quyết");
        }
        disputeStateMachine.assertTransition(dispute.getStatus(), DisputeStatus.AWAITING_EVIDENCE);
        dispute.setStatus(DisputeStatus.AWAITING_EVIDENCE);
        dispute.setDecisionReason(req.note().trim());
        disputeRepository.save(dispute);
        return DisputeDto.from(dispute);
    }

    @Transactional
    public DisputeDecisionResponse decideDispute(AuthenticatedUser actor, String disputeId, DisputeDecisionRequest req) {
        Dispute dispute = disputeRepository.findByIdForUpdate(disputeId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy hồ sơ tranh chấp"));
        Order order = orderRepository.findByIdForUpdate(dispute.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));

        if (dispute.getStatus() == DisputeStatus.CLOSED || dispute.getStatus() == DisputeStatus.DECIDED) {
            throw new ApiException(ErrorCode.DISPUTE_CLOSED, "Hồ sơ đã được phán quyết");
        }
        if (req.decision() == DisputeDecision.REFUND_BUYER && dispute.getStatus() == DisputeStatus.AWAITING_RETURN) {
            throw new ApiException(ErrorCode.ITEM_NOT_AT_HUB, "Chưa thể hoàn tiền vì hàng chưa ở Hub");
        }
        if (req.decision() == DisputeDecision.PARTIAL_REFUND) {
            if (req.refundAmount() == null || req.refundAmount() <= 0 || req.refundAmount() >= order.getAgreedPrice()) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "Số tiền hoàn một phần phải > 0 và < giá đã chốt");
            }
        }

        boolean isAppealDecision = dispute.getStatus() == DisputeStatus.APPEALED;
        if (isAppealDecision) {
            if (actor.role() == UserRole.ARBITRATOR && Objects.equals(actor.userId(), dispute.getDecidedBy())) {
                throw new ApiException(ErrorCode.FORBIDDEN, "Kháng nghị phải do Admin hoặc Trọng tài viên khác xử lý");
            }
            disputeStateMachine.assertTransition(dispute.getStatus(), DisputeStatus.CLOSED);
        } else {
            disputeStateMachine.assertTransition(dispute.getStatus(), DisputeStatus.DECIDED);
        }

        Instant now = Instant.now(clock);
        dispute.setDecision(req.decision());
        dispute.setDecisionReason(req.reason().trim());
        dispute.setRefundAmount(req.decision() == DisputeDecision.PARTIAL_REFUND ? req.refundAmount() : null);
        dispute.setPenalizedParty(req.penalizedParty());
        dispute.setDecidedBy(actor.userId());
        dispute.setDecidedAt(now);

        int previewCreditDelta = computePreviewCreditDelta(req.decision(), req.penalizedParty());

        if (!isAppealDecision) {
            dispute.setStatus(DisputeStatus.DECIDED);
            dispute.setAppealUntil(now.plus(48, ChronoUnit.HOURS));
            disputeRepository.save(dispute);
            notificationService.notifyDisputeDecided(order, dispute, previewCreditDelta);
            return new DisputeDecisionResponse(dispute.getDisputeId(), dispute.getStatus(), dispute.getAppealUntil(), previewCreditDelta);
        }

        dispute.setStatus(DisputeStatus.CLOSED);
        dispute.setAppealUntil(null);
        disputeRepository.save(dispute);
        executeSettlement(dispute, order);
        notificationService.notifyDisputeDecided(order, dispute, previewCreditDelta);
        return new DisputeDecisionResponse(dispute.getDisputeId(), dispute.getStatus(), null, previewCreditDelta);
    }

    @Transactional
    public DisputeDto appealDispute(String actorUserId, String disputeId, AppealDisputeRequest req) {
        Dispute dispute = disputeRepository.findByIdForUpdate(disputeId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy hồ sơ tranh chấp"));
        Order order = orderRepository.findById(dispute.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));

        if (!order.getBuyerId().equals(actorUserId) && !order.getSellerId().equals(actorUserId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Chỉ người mua hoặc người bán của đơn mới được kháng nghị");
        }
        if (dispute.getStatus() != DisputeStatus.DECIDED) {
            throw new ApiException(ErrorCode.INVALID_TRANSITION, dispute.getStatus() + " -> APPEALED không hợp lệ");
        }
        Instant now = Instant.now(clock);
        if (dispute.getAppealUntil() != null && now.isAfter(dispute.getAppealUntil())) {
            throw new ApiException(ErrorCode.DEADLINE_PASSED, "Đã quá hạn kháng nghị 48 giờ");
        }

        disputeStateMachine.assertTransition(dispute.getStatus(), DisputeStatus.APPEALED);
        dispute.setStatus(DisputeStatus.APPEALED);
        dispute.setAppealedBy(actorUserId);
        dispute.setAppealReason(req.reason().trim());
        dispute.setAppealedAt(now);
        disputeRepository.save(dispute);

        notificationService.notifyDisputeAppealed(order, dispute);
        return DisputeDto.from(dispute);
    }

    @Transactional
    public void finalizeDecidedDispute(String disputeId) {
        Dispute dispute = disputeRepository.findByIdForUpdate(disputeId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy hồ sơ tranh chấp"));
        if (dispute.getStatus() != DisputeStatus.DECIDED) {
            return;
        }
        Order order = orderRepository.findByIdForUpdate(dispute.getOrderId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đơn hàng"));

        disputeStateMachine.assertTransition(dispute.getStatus(), DisputeStatus.CLOSED);
        dispute.setStatus(DisputeStatus.CLOSED);
        disputeRepository.save(dispute);
        executeSettlement(dispute, order);
    }

    private void executeSettlement(Dispute dispute, Order order) {
        PenalizedParty party = dispute.getPenalizedParty() != null ? dispute.getPenalizedParty() : PenalizedParty.NONE;
        if (dispute.getDecision() == DisputeDecision.RELEASE_SELLER) {
            escrowService.releaseToSellerFromDispute(order.getOrderId(), party);
            return;
        }
        if (dispute.getDecision() == DisputeDecision.REFUND_BUYER) {
            int sellerDelta = party == PenalizedParty.SELLER ? CreditScoreService.DELTA_QUALITY_FRAUD : 0;
            int buyerDelta = party == PenalizedParty.BUYER ? CreditScoreService.DELTA_COMMITMENT_VIOLATION : 0;
            escrowService.refundBuyer(
                order.getOrderId(),
                order.getTotalAmount(),
                OrderStatus.REFUNDED,
                party,
                sellerDelta,
                buyerDelta,
                dispute.getDecisionReason()
            );
            return;
        }
        if (dispute.getDecision() == DisputeDecision.PARTIAL_REFUND) {
            int sellerDelta = party == PenalizedParty.SELLER ? CreditScoreService.DELTA_COMMITMENT_VIOLATION : 0;
            int buyerDelta = party == PenalizedParty.BUYER ? CreditScoreService.DELTA_COMMITMENT_VIOLATION : 0;
            escrowService.refundBuyer(
                order.getOrderId(),
                dispute.getRefundAmount(),
                OrderStatus.COMPLETED,
                party,
                sellerDelta,
                buyerDelta,
                dispute.getDecisionReason()
            );
        }
    }

    private int computePreviewCreditDelta(DisputeDecision decision, PenalizedParty party) {
        if (party == null || party == PenalizedParty.NONE || party == PenalizedParty.HUB) {
            return 0;
        }
        if (decision == DisputeDecision.REFUND_BUYER && party == PenalizedParty.SELLER) {
            return CreditScoreService.DELTA_QUALITY_FRAUD;
        }
        return CreditScoreService.DELTA_COMMITMENT_VIOLATION;
    }

    private void saveHubReportEvidences(
        String disputeId,
        String orderId,
        String staffUserId,
        List<String> photos,
        String note,
        Instant now
    ) {
        for (String url : photos) {
            Evidence ev = new Evidence();
            ev.setEvidenceId(IdGenerator.nextId("EVD"));
            ev.setDisputeId(disputeId);
            ev.setOrderId(orderId);
            ev.setUploadedBy(staffUserId);
            ev.setType(EvidenceType.HUB_REPORT);
            ev.setUrl(url);
            ev.setNote(note);
            ev.setCreatedAt(now);
            evidenceRepository.save(ev);
        }
    }
}
