package com.passbox.websocket;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.entity.User;
import com.passbox.domain.enums.UserRole;
import com.passbox.repository.UserRepository;
import com.passbox.security.JwtService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.messaging.support.MessageHeaderAccessor;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WebSocketConfigTest {

    private final JwtService jwtService = mock(JwtService.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final MessageChannel channel = mock(MessageChannel.class);
    private ChannelInterceptor interceptor;

    @BeforeEach
    void setUp() {
        WebSocketConfig config = new WebSocketConfig(jwtService, userRepository);
        org.springframework.messaging.simp.config.ChannelRegistration registration =
            mock(org.springframework.messaging.simp.config.ChannelRegistration.class);
        config.configureClientInboundChannel(registration);
        ArgumentCaptor<ChannelInterceptor[]> captor = ArgumentCaptor.forClass(ChannelInterceptor[].class);
        verify(registration).interceptors(captor.capture());
        interceptor = captor.getValue()[0];
    }

    @Test
    void rejectsConnectWithoutToken() {
        StompHeaderAccessor accessor = connectAccessor(null);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
        assertThatThrownBy(() -> interceptor.preSend(message, channel))
            .isInstanceOf(MessagingException.class)
            .hasMessageContaining("Bearer");
    }

    @Test
    void rejectsConnectWithExpiredOrInvalidToken() {
        when(jwtService.parseAndValidate(any(), any()))
            .thenThrow(new ApiException(ErrorCode.UNAUTHORIZED, "Token JWT không hợp lệ hoặc đã hết hạn"));
        StompHeaderAccessor accessor = connectAccessor("Bearer expired-token");
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThatThrownBy(() -> interceptor.preSend(message, channel))
            .isInstanceOf(MessagingException.class)
            .hasMessageContaining("hết hạn");
    }

    @Test
    void acceptsConnectWithValidTokenAndSetsPrincipal() {
        Claims claims = Jwts.claims().subject("USR-BUYER-01").build();
        when(jwtService.parseAndValidate("valid-token", JwtService.TOKEN_TYPE_ACCESS)).thenReturn(claims);
        User user = new User();
        user.setUserId("USR-BUYER-01");
        user.setRole(UserRole.USER);
        user.setActive(true);
        when(userRepository.findById("USR-BUYER-01")).thenReturn(Optional.of(user));

        StompHeaderAccessor accessor = connectAccessor("Bearer valid-token");
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
        Message<?> result = interceptor.preSend(message, channel);

        StompHeaderAccessor resultAccessor =
            MessageHeaderAccessor.getAccessor(result, StompHeaderAccessor.class);
        assertThat(resultAccessor).isNotNull();
        assertThat(resultAccessor.getUser()).isNotNull();
        assertThat(resultAccessor.getUser().getName()).isEqualTo("USR-BUYER-01");
    }

    private StompHeaderAccessor connectAccessor(String authorization) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        if (authorization != null) {
            accessor.setNativeHeader("Authorization", authorization);
        }
        accessor.setLeaveMutable(true);
        return accessor;
    }
}
