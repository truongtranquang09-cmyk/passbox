package com.passbox.security;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.config.PassBoxProperties;
import com.passbox.domain.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {

    public static final String CLAIM_TOKEN_TYPE = "tokenType";
    public static final String TOKEN_TYPE_ACCESS = "ACCESS";
    public static final String TOKEN_TYPE_REFRESH = "REFRESH";
    public static final String CLAIM_ROLE = "role";
    public static final String CLAIM_HUB_ID = "hubId";

    private final PassBoxProperties properties;
    private final Clock clock;
    private final SecretKey signingKey;

    public JwtService(PassBoxProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
        byte[] keyBytes = properties.getJwt().getSecret().getBytes(StandardCharsets.UTF_8);
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateAccessToken(User user) {
        Instant now = Instant.now(clock);
        Instant exp = now.plusSeconds(properties.getJwt().getAccessExpirationSeconds());
        var builder = Jwts.builder()
            .subject(user.getUserId())
            .claim(CLAIM_TOKEN_TYPE, TOKEN_TYPE_ACCESS)
            .claim(CLAIM_ROLE, user.getRole().name())
            .issuedAt(Date.from(now))
            .expiration(Date.from(exp));
        if (user.getHubId() != null) {
            builder.claim(CLAIM_HUB_ID, user.getHubId());
        }
        return builder.signWith(signingKey).compact();
    }

    public String generateRefreshToken(User user) {
        Instant now = Instant.now(clock);
        Instant exp = now.plusSeconds(properties.getJwt().getRefreshExpirationSeconds());
        return Jwts.builder()
            .subject(user.getUserId())
            .claim(CLAIM_TOKEN_TYPE, TOKEN_TYPE_REFRESH)
            .issuedAt(Date.from(now))
            .expiration(Date.from(exp))
            .signWith(signingKey)
            .compact();
    }

    public Claims parseAndValidate(String token, String expectedType) {
        try {
            Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .clock(() -> Date.from(Instant.now(clock)))
                .build()
                .parseSignedClaims(token)
                .getPayload();
            String type = claims.get(CLAIM_TOKEN_TYPE, String.class);
            if (!expectedType.equals(type)) {
                throw new ApiException(ErrorCode.UNAUTHORIZED, "Loại JWT token không hợp lệ");
            }
            return claims;
        } catch (ApiException ex) {
            throw ex;
        } catch (JwtException | IllegalArgumentException ex) {
            throw new ApiException(ErrorCode.UNAUTHORIZED, "Token JWT không hợp lệ hoặc đã hết hạn");
        }
    }
}
