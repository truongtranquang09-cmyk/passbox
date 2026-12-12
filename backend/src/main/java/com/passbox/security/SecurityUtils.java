package com.passbox.security;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.domain.entity.User;
import com.passbox.domain.enums.EkycStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static AuthenticatedUser currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AuthenticatedUser user)) {
            throw new ApiException(ErrorCode.UNAUTHORIZED, "Chưa xác thực hoặc token hết hạn");
        }
        return user;
    }

    public static String currentUserId() {
        return currentUser().userId();
    }

    public static void requireVerifiedKyc(User user) {
        if (user.getEkycStatus() != EkycStatus.VERIFIED) {
            throw new ApiException(ErrorCode.KYC_REQUIRED, "Cần xác thực eKYC trước khi thực hiện thao tác này");
        }
    }
}
