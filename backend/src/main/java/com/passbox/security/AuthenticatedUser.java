package com.passbox.security;

import com.passbox.domain.entity.User;
import com.passbox.domain.enums.EkycStatus;
import com.passbox.domain.enums.UserRole;

public record AuthenticatedUser(
    String userId,
    String phone,
    UserRole role,
    String hubId,
    EkycStatus ekycStatus,
    int creditScore,
    boolean active
) {
    public static AuthenticatedUser from(User u) {
        return new AuthenticatedUser(
            u.getUserId(),
            u.getPhone(),
            u.getRole(),
            u.getHubId(),
            u.getEkycStatus(),
            u.getCreditScore(),
            u.isActive()
        );
    }
}
