package com.passbox;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.enums.DisputeStatus;
import com.passbox.domain.enums.ListingStatus;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.OrderStatus;
import com.passbox.domain.enums.PaymentStatus;
import com.passbox.domain.statemachine.DisputeStateMachine;
import com.passbox.domain.statemachine.ListingStateMachine;
import com.passbox.domain.statemachine.OfferStateMachine;
import com.passbox.domain.statemachine.OrderStateMachine;
import com.passbox.domain.statemachine.PaymentStateMachine;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StateMachineTest {

    private final OrderStateMachine orderSm = new OrderStateMachine();
    private final OfferStateMachine offerSm = new OfferStateMachine();
    private final DisputeStateMachine disputeSm = new DisputeStateMachine();
    private final PaymentStateMachine paymentSm = new PaymentStateMachine();
    private final ListingStateMachine listingSm = new ListingStateMachine();

    @Test
    void orderStateMachineAllowsValidTransitionsAndBlocksInvalid() {
        assertThatCode(() -> orderSm.assertTransition(OrderStatus.PENDING_PAYMENT, OrderStatus.ESCROWED)).doesNotThrowAnyException();
        assertThatCode(() -> orderSm.assertTransition(OrderStatus.ESCROWED, OrderStatus.STORED)).doesNotThrowAnyException();
        assertThatCode(() -> orderSm.assertTransition(OrderStatus.STORED, OrderStatus.INSPECTING)).doesNotThrowAnyException();
        assertThatCode(() -> orderSm.assertTransition(OrderStatus.INSPECTING, OrderStatus.HOLDING)).doesNotThrowAnyException();
        assertThatCode(() -> orderSm.assertTransition(OrderStatus.HOLDING, OrderStatus.COMPLETED)).doesNotThrowAnyException();
        assertThatCode(() -> orderSm.assertTransition(OrderStatus.STORED, OrderStatus.RETURNING)).doesNotThrowAnyException();
        assertThatCode(() -> orderSm.assertTransition(OrderStatus.RETURNING, OrderStatus.CANCELLED)).doesNotThrowAnyException();

        assertThatThrownBy(() -> orderSm.assertTransition(OrderStatus.PENDING_PAYMENT, OrderStatus.STORED))
            .isInstanceOf(ApiException.class)
            .satisfies(ex -> {
                ApiException api = (ApiException) ex;
                assertThat(api.getCode()).isEqualTo(ErrorCode.INVALID_TRANSITION);
                assertThat(api.getMessage()).isEqualTo("PENDING_PAYMENT -> STORED không hợp lệ");
            });

        assertThatThrownBy(() -> orderSm.assertTransition(OrderStatus.COMPLETED, OrderStatus.REFUNDED))
            .isInstanceOf(ApiException.class)
            .extracting(e -> ((ApiException) e).getCode())
            .isEqualTo(ErrorCode.INVALID_TRANSITION);
    }

    @Test
    void offerDisputePaymentListingStateMachinesEnforceRules() {
        assertThatCode(() -> offerSm.assertTransition(OfferStatus.PENDING, OfferStatus.ACCEPTED)).doesNotThrowAnyException();
        assertThatThrownBy(() -> offerSm.assertTransition(OfferStatus.DECLINED, OfferStatus.ACCEPTED))
            .isInstanceOf(ApiException.class);

        assertThatCode(() -> disputeSm.assertTransition(DisputeStatus.AWAITING_RETURN, DisputeStatus.OPEN)).doesNotThrowAnyException();
        assertThatCode(() -> disputeSm.assertTransition(DisputeStatus.DECIDED, DisputeStatus.APPEALED)).doesNotThrowAnyException();
        assertThatThrownBy(() -> disputeSm.assertTransition(DisputeStatus.CLOSED, DisputeStatus.OPEN))
            .isInstanceOf(ApiException.class);

        assertThatCode(() -> paymentSm.assertTransition(PaymentStatus.PENDING, PaymentStatus.PAID)).doesNotThrowAnyException();
        assertThatThrownBy(() -> paymentSm.assertTransition(PaymentStatus.PAID, PaymentStatus.FAILED))
            .isInstanceOf(ApiException.class);

        assertThatCode(() -> listingSm.assertTransition(ListingStatus.RESERVED, ListingStatus.OPEN)).doesNotThrowAnyException();
        assertThatThrownBy(() -> listingSm.assertTransition(ListingStatus.SOLD, ListingStatus.OPEN))
            .isInstanceOf(ApiException.class);
    }
}
