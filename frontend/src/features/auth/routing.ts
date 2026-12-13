import type { Role } from '@/shared/api/session';

/** Trang chủ của từng vai trò sau khi đăng nhập. Chỉ để điều hướng, quyền thật do server quyết định. */
export function homeForRole(role: Role): string {
  switch (role) {
    case 'USER':
      return '/';
    case 'PARTNER':
      return '/hub/partner';
    case 'HUB_STAFF':
      return '/hub';
    case 'ADMIN':
    case 'ARBITRATOR':
      return '/admin';
  }
}

/** Đường dẫn màn eKYC theo cổng của vai trò (đối tác dùng cổng Hub). */
export function kycPathForRole(role: Role): string {
  return role === 'PARTNER' ? '/hub/partner/kyc' : '/kyc';
}
