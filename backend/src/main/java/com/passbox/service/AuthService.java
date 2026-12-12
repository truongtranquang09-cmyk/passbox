package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.config.PassBoxProperties;
import com.passbox.domain.entity.User;
import com.passbox.domain.entity.Wallet;
import com.passbox.domain.enums.EkycStatus;
import com.passbox.domain.enums.UserRole;
import com.passbox.domain.enums.WalletOwnerType;
import com.passbox.dto.IdentityWalletDtos.AuthResponse;
import com.passbox.dto.IdentityWalletDtos.LoginRequest;
import com.passbox.dto.IdentityWalletDtos.RefreshTokenRequest;
import com.passbox.dto.IdentityWalletDtos.RegisterRequest;
import com.passbox.dto.IdentityWalletDtos.UserProfile;
import com.passbox.repository.UserRepository;
import com.passbox.repository.WalletRepository;
import com.passbox.security.JwtService;
import io.jsonwebtoken.Claims;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final WalletRepository walletRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final PassBoxProperties properties;
    private final Clock clock;

    public AuthService(
        UserRepository userRepository,
        WalletRepository walletRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        PassBoxProperties properties,
        Clock clock
    ) {
        this.userRepository = userRepository;
        this.walletRepository = walletRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByPhone(req.phone())) {
            throw new ApiException(ErrorCode.DUPLICATE, "Số điện thoại đã được đăng ký");
        }
        UserRole role = req.role() == null ? UserRole.USER : req.role();
        if (role != UserRole.USER && role != UserRole.PARTNER) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Chỉ được đăng ký vai trò USER hoặc PARTNER");
        }

        Instant now = Instant.now(clock);
        User user = new User();
        user.setUserId(IdGenerator.nextId("USR"));
        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setEkycStatus(EkycStatus.UNVERIFIED);
        user.setRole(role);
        user.setCreditScore(80);
        user.setActive(true);
        user.setCreatedAt(now);
        user.setUpdatedAt(now);
        userRepository.save(user);

        Wallet wallet = new Wallet();
        wallet.setWalletId(IdGenerator.nextId("WLT"));
        wallet.setUserId(user.getUserId());
        wallet.setOwnerType(WalletOwnerType.USER);
        wallet.setAvailableBalance(0L);
        wallet.setHoldingBalance(0L);
        wallet.setUpdatedAt(now);
        walletRepository.save(wallet);

        return issueTokens(user);
    }

    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByPhone(req.phone().trim())
            .orElseThrow(() -> new ApiException(ErrorCode.UNAUTHORIZED, "Sai số điện thoại hoặc mật khẩu"));
        if (!user.isActive()) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Tài khoản đã bị khóa");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(ErrorCode.UNAUTHORIZED, "Sai số điện thoại hoặc mật khẩu");
        }
        return issueTokens(user);
    }

    public AuthResponse refresh(RefreshTokenRequest req) {
        Claims claims = jwtService.parseAndValidate(req.refreshToken(), JwtService.TOKEN_TYPE_REFRESH);
        User user = userRepository.findById(claims.getSubject())
            .orElseThrow(() -> new ApiException(ErrorCode.UNAUTHORIZED, "Người dùng không tồn tại"));
        if (!user.isActive()) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Tài khoản đã bị khóa");
        }
        return issueTokens(user);
    }

    private AuthResponse issueTokens(User user) {
        return new AuthResponse(
            jwtService.generateAccessToken(user),
            jwtService.generateRefreshToken(user),
            "Bearer",
            properties.getJwt().getAccessExpirationSeconds(),
            UserProfile.from(user)
        );
    }
}
