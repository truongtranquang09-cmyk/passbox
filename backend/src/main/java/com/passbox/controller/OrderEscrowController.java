package com.passbox.controller;

import com.passbox.common.PageResponse;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.PaymentMethod;
import com.passbox.dto.IdentityWalletDtos.PaymentInitResponse;
import com.passbox.dto.OrderDisputeDtos.*;
import com.passbox.security.SecurityUtils;
import com.passbox.service.OfferService;
import com.passbox.service.OrderService;
import com.passbox.service.PaymentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@RestController
@Validated
@RequestMapping("/v1")
public class OrderEscrowController {

    private final OfferService offerService;
    private final OrderService orderService;
    private final PaymentService paymentService;

    public OrderEscrowController(
        OfferService offerService,
        OrderService orderService,
        PaymentService paymentService
    ) {
        this.offerService = offerService;
        this.orderService = orderService;
        this.paymentService = paymentService;
    }

    @PostMapping("/listings/{id}/offers")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OfferDto> createOffer(
        @PathVariable String id,
        @Valid @RequestBody CreateOfferRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(offerService.createOffer(SecurityUtils.currentUserId(), id, body));
    }

    @GetMapping("/offers")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<PageResponse<OfferDto>> listMyOffers(
        @RequestParam(defaultValue = "BUYER") String role,
        @RequestParam(required = false) OfferStatus status,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(offerService.listMyOffers(
            SecurityUtils.currentUserId(), role, status, page, size
        ));
    }

    @PostMapping("/offers/{id}/respond")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OfferDto> respondToOffer(
        @PathVariable String id,
        @Valid @RequestBody RespondOfferRequest body
    ) {
        return ResponseEntity.ok(offerService.respondToOffer(SecurityUtils.currentUserId(), id, body));
    }

    @PostMapping("/orders")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<CreateOrderResponse> createOrder(
        @RequestHeader("Idempotency-Key") @Size(min = 8, max = 128) String idempotencyKey,
        @Valid @RequestBody CreateOrderRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(orderService.createOrder(SecurityUtils.currentUserId(), body, idempotencyKey));
    }

    @GetMapping("/orders")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<PageResponse<OrderDto>> listMyOrders(
        @RequestParam(defaultValue = "BUYER") String role,
        @RequestParam(required = false) OrderStatus status,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(orderService.listMyOrders(
            SecurityUtils.currentUserId(), role, status, page, size
        ));
    }

    @GetMapping("/orders/{id}")
    @PreAuthorize("hasAnyRole('USER', 'HUB_STAFF', 'ARBITRATOR', 'ADMIN')")
    public ResponseEntity<OrderDto> getOrder(@PathVariable String id) {
        return ResponseEntity.ok(orderService.getOrder(SecurityUtils.currentUser(), id));
    }

    @PostMapping("/orders/{id}/payments")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<PaymentInitResponse> createOrderPayment(
        @PathVariable String id,
        @RequestHeader("Idempotency-Key") @Size(min = 8, max = 128) String idempotencyKey,
        @Valid @RequestBody OrderPaymentRequest body
    ) {
        PaymentInitResponse response = paymentService.createOrderPayment(
            SecurityUtils.currentUserId(), id, body, idempotencyKey
        );
        HttpStatus status = body.method() == PaymentMethod.WALLET ? HttpStatus.OK : HttpStatus.CREATED;
        return ResponseEntity.status(status).body(response);
    }

    @PostMapping("/orders/{id}/cancel")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OrderDto> cancelOrder(@PathVariable String id) {
        return ResponseEntity.ok(orderService.cancelOrder(SecurityUtils.currentUserId(), id));
    }

    @PostMapping("/payments/webhook")
    public ResponseEntity<WebhookAckResponse> handlePaymentWebhook(
        @RequestHeader(value = "X-Signature", required = false) String signatureHeader,
        @RequestBody String rawBody
    ) {
        return ResponseEntity.ok(paymentService.handleWebhook(rawBody, signatureHeader));
    }
}
