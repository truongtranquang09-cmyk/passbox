package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.common.IdGenerator;
import com.passbox.domain.entity.Hub;
import com.passbox.domain.entity.HubPartner;
import com.passbox.domain.entity.User;
import com.passbox.domain.entity.Wallet;
import com.passbox.domain.enums.EkycStatus;
import com.passbox.domain.enums.UserRole;
import com.passbox.domain.enums.WalletOwnerType;
import com.passbox.dto.HubPartnerDtos.CreateStaffRequest;
import com.passbox.dto.IdentityWalletDtos.UserProfile;
import com.passbox.repository.HubPartnerRepository;
import com.passbox.repository.HubRepository;
import com.passbox.repository.UserRepository;
import com.passbox.repository.WalletRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;

@Service
public class StaffAdminService {

    private final UserRepository userRepository;
    private final WalletRepository walletRepository;
    private final HubRepository hubRepository;
    private final HubPartnerRepository hubPartnerRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public StaffAdminService(
        UserRepository userRepository,
        WalletRepository walletRepository,
        HubRepository hubRepository,
        HubPartnerRepository hubPartnerRepository,
        PasswordEncoder passwordEncoder,
        Clock clock
    ) {
        this.userRepository = userRepository;
        this.walletRepository = walletRepository;
        this.hubRepository = hubRepository;
        this.hubPartnerRepository = hubPartnerRepository;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    @Transactional
    public UserProfile createHubStaff(String partnerUserId, String hubId, CreateStaffRequest req) {
        assertPartnerOwnsHub(partnerUserId, hubId);
        if (userRepository.existsByPhone(req.phone().trim())) {
            throw new ApiException(ErrorCode.DUPLICATE, "Số điện thoại đã được đăng ký");
        }
        User staff = createStaffAccount(req, UserRole.HUB_STAFF, hubId);
        return UserProfile.from(staff);
    }

    @Transactional
    public UserProfile deactivateHubStaff(String partnerUserId, String hubId, String staffUserId) {
        assertPartnerOwnsHub(partnerUserId, hubId);
        User staff = userRepository.findById(staffUserId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy nhân viên Hub"));
        if (staff.getRole() != UserRole.HUB_STAFF || !Objects.equals(staff.getHubId(), hubId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Nhân viên không thuộc Trạm Hub này");
        }
        staff.setActive(false);
        staff.setUpdatedAt(Instant.now(clock));
        userRepository.save(staff);
        return UserProfile.from(staff);
    }

    @Transactional
    public UserProfile createArbitrator(CreateStaffRequest req) {
        if (userRepository.existsByPhone(req.phone().trim())) {
            throw new ApiException(ErrorCode.DUPLICATE, "Số điện thoại đã được đăng ký");
        }
        User arbitrator = createStaffAccount(req, UserRole.ARBITRATOR, null);
        return UserProfile.from(arbitrator);
    }

    @Transactional
    public UserProfile deactivateArbitrator(String arbitratorUserId) {
        User arbitrator = userRepository.findById(arbitratorUserId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy Trọng tài viên"));
        if (arbitrator.getRole() != UserRole.ARBITRATOR) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Tài khoản không phải Trọng tài viên");
        }
        arbitrator.setActive(false);
        arbitrator.setUpdatedAt(Instant.now(clock));
        userRepository.save(arbitrator);
        return UserProfile.from(arbitrator);
    }

    private void assertPartnerOwnsHub(String partnerUserId, String hubId) {
        Hub hub = hubRepository.findById(hubId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy Trạm Hub"));
        HubPartner partner = hubPartnerRepository.findById(hub.getPartnerId())
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đối tác"));
        if (!partner.getOwnerUserId().equals(partnerUserId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Bạn không phải chủ sở hữu Trạm Hub này");
        }
    }

    private User createStaffAccount(CreateStaffRequest req, UserRole role, String hubId) {
        Instant now = Instant.now(clock);
        User user = new User();
        user.setUserId(IdGenerator.nextId("USR"));
        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setEkycStatus(EkycStatus.VERIFIED);
        user.setRole(role);
        user.setHubId(hubId);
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

        return user;
    }
}
