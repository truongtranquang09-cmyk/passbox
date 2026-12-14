package com.passbox.dto;

import com.passbox.domain.entity.Dispute;
import com.passbox.domain.entity.Evidence;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.Offer;
import com.passbox.domain.entity.Order;
import com.passbox.domain.entity.Review;
import com.passbox.domain.enums.DisputeDecision;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.EvidenceType;
import com.passbox.domain.enums.HandoverType;
import com.passbox.domain.enums.IncidentType;
import com.passbox.domain.enums.OfferAction;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.PaymentMethod;
import com.passbox.domain.enums.PenalizedParty;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class OrderDisputeDtos {

    private OrderDisputeDtos() {
    }

    public record CreateOfferRequest(
        @Min(1000) long price
    ) {}

    public record RespondOfferRequest(
        @NotNull OfferAction action,
        @Min(1000) Long counterPrice
    ) {}

    public record OfferDto(
        String offerId,
        String listingId,
        String wantedRequestId,
        String buyerId,
        String sellerId,
        String proposerId,
        String responderId,
        long price,
        int round,
        int buyerRoundCount,
        int sellerRoundCount,
        OfferStatus status,
        Instant createdAt,
        Instant expiresAt,
        Instant orderDeadline
    ) {
        public static OfferDto from(Offer o) {
            return new OfferDto(
                o.getOfferId(),
                o.getListingId(),
                o.getWantedRequestId(),
                o.getBuyerId(),
                o.getSellerId(),
                o.getProposerId(),
                o.getResponderId(),
                o.getPrice(),
                o.getRound(),
                o.getBuyerRoundCount(),
                o.getSellerRoundCount(),
                o.getStatus(),
                o.getCreatedAt(),
                o.getExpiresAt(),
                o.getOrderDeadline()
            );
        }
    }

    public record CreateOrderRequest(
        @NotBlank String offerId,
        @NotNull HandoverType handoverType,
        String hubId
    ) {}

    public record CreateOrderResponse(
        String orderId,
        OrderStatus status,
        long agreedPrice,
        long platformFee,
        long vat,
        long totalAmount,
        Instant paymentExpiresAt
    ) {
        public static CreateOrderResponse from(Order o) {
            return new CreateOrderResponse(
                o.getOrderId(),
                o.getStatus(),
                o.getAgreedPrice(),
                o.getPlatformFee(),
                o.getVat(),
                o.getTotalAmount(),
                o.getPaymentExpiresAt()
            );
        }
    }

    public record OrderDto(
        String orderId,
        String offerId,
        String listingId,
        String buyerId,
        String sellerId,
        HandoverType handoverType,
        String hubId,
        long agreedPrice,
        long platformFee,
        long vat,
        long totalAmount,
        long storageFee,
        OrderStatus status,
        Instant createdAt,
        Instant paymentExpiresAt,
        Instant sellerDeadline,
        Instant buyerDeadline,
        Instant inspectionDeadline,
        Instant holdUntil,
        Instant returnDeadline,
        Instant evidenceReturnDeadline
    ) {
        public static OrderDto from(Order o, Handover h) {
            return new OrderDto(
                o.getOrderId(),
                o.getOfferId(),
                o.getListingId(),
                o.getBuyerId(),
                o.getSellerId(),
                h.getType(),
                h.getHubId(),
                o.getAgreedPrice(),
                o.getPlatformFee(),
                o.getVat(),
                o.getTotalAmount(),
                o.getStorageFee(),
                o.getStatus(),
                o.getCreatedAt(),
                o.getPaymentExpiresAt(),
                o.getSellerDeadline(),
                o.getBuyerDeadline(),
                o.getInspectionDeadline(),
                o.getHoldUntil(),
                o.getReturnDeadline(),
                o.getEvidenceReturnDeadline()
            );
        }
    }

    public record PickupCodeResponse(
        String orderId,
        String pickupCode,
        Instant buyerDeadline
    ) {}

    public record OrderPaymentRequest(
        @NotNull PaymentMethod method
    ) {}

    public record PaymentWebhookPayload(
        @NotBlank String paymentId,
        @NotBlank String status,
        Long amount,
        @NotBlank String transactionRef
    ) {}

    public record WebhookAckResponse(
        boolean received,
        Boolean duplicate,
        String credited
    ) {}

    public record HubCheckInRequest(
        @NotBlank String hubId,
        @NotBlank String slotId,
        @NotEmpty List<@NotBlank String> photos
    ) {}

    public record HubCheckInResponse(
        String orderId,
        OrderStatus status,
        String sealCode,
        Instant pickupDeadline
    ) {}

    public record SealLabelResponse(
        String orderId,
        String sealCode,
        String hubId,
        String slotCode,
        String barcodeValue,
        String printableHtml
    ) {}

    public record HubRejectCheckInRequest(
        @NotBlank @Size(min = 5) String reason,
        @NotEmpty List<@NotBlank String> photos
    ) {}

    public record VerifyPickupRequest(
        @NotBlank String pickupCode
    ) {}

    public record AcceptOrderResponse(
        String orderId,
        OrderStatus status,
        Instant holdUntil,
        Long releasedAmount
    ) {}

    public record RejectOrderRequest(
        @NotBlank @Size(min = 5) String reason,
        List<String> evidenceUrls
    ) {}

    public record P2pQrResponse(
        String orderId,
        String qrToken,
        Instant expiresAt
    ) {}

    public record ScanP2pQrRequest(
        @NotBlank String qrToken
    ) {}

    public record HubIncidentReportRequest(
        @NotNull IncidentType incidentType,
        @NotBlank @Size(min = 5) String reason,
        @NotEmpty List<@NotBlank String> photos
    ) {}

    public record CreateDisputeRequest(
        @NotBlank @Size(min = 5) String reason,
        List<String> evidenceUrls
    ) {}

    public record AddEvidenceRequest(
        @NotNull EvidenceType type,
        @NotBlank String url,
        String note
    ) {}

    public record EvidenceDto(
        String evidenceId,
        String disputeId,
        String orderId,
        String uploadedBy,
        EvidenceType type,
        String url,
        String note,
        Instant createdAt
    ) {
        public static EvidenceDto from(Evidence e) {
            return new EvidenceDto(
                e.getEvidenceId(),
                e.getDisputeId(),
                e.getOrderId(),
                e.getUploadedBy(),
                e.getType(),
                e.getUrl(),
                e.getNote(),
                e.getCreatedAt()
            );
        }
    }

    public record DisputeDto(
        String disputeId,
        String orderId,
        String openedBy,
        String reason,
        DisputeStatus status,
        boolean itemAtHub,
        DisputeDecision decision,
        Long refundAmount,
        PenalizedParty penalizedParty,
        Instant decidedAt,
        Instant appealUntil,
        Instant createdAt
    ) {
        public static DisputeDto from(Dispute d) {
            return new DisputeDto(
                d.getDisputeId(),
                d.getOrderId(),
                d.getOpenedBy(),
                d.getReason(),
                d.getStatus(),
                d.isItemAtHub(),
                d.getDecision(),
                d.getRefundAmount(),
                d.getPenalizedParty(),
                d.getDecidedAt(),
                d.getAppealUntil(),
                d.getCreatedAt()
            );
        }
    }

    public record DisputeDetailDto(
        DisputeDto dispute,
        OrderDto order,
        List<EvidenceDto> evidences
    ) {}

    public record RequestEvidenceDto(
        @NotBlank @Size(min = 5) String note
    ) {}

    public record DisputeDecisionRequest(
        @NotNull DisputeDecision decision,
        @Min(1) Long refundAmount,
        @NotBlank @Size(min = 5) String reason,
        @NotNull PenalizedParty penalizedParty
    ) {}

    public record DisputeDecisionResponse(
        String disputeId,
        DisputeStatus status,
        Instant appealUntil,
        int creditDelta
    ) {}

    public record AppealDisputeRequest(
        @NotBlank @Size(min = 10) String reason
    ) {}

    public record CreateReviewRequest(
        @Min(1) @Max(5) int stars,
        String comment
    ) {}

    public record ReviewDto(
        String reviewId,
        String orderId,
        String reviewerId,
        String revieweeId,
        int stars,
        String comment,
        Instant createdAt
    ) {
        public static ReviewDto from(Review r) {
            return new ReviewDto(
                r.getReviewId(),
                r.getOrderId(),
                r.getReviewerId(),
                r.getRevieweeId(),
                r.getStars(),
                r.getComment(),
                r.getCreatedAt()
            );
        }
    }
}
