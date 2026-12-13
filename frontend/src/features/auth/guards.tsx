import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSession, type Role } from '@/shared/api/session';
import { homeForRole, kycPathForRole } from './routing';

/** Chặn route theo đăng nhập và vai trò (chỉ để ẩn giao diện; server vẫn kiểm tra lại). */
export function RequireRole({ roles }: { roles: readonly Role[] }) {
  const session = useSession();
  const location = useLocation();
  if (!session) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (!roles.includes(session.user.role)) {
    return <Navigate to={homeForRole(session.user.role)} replace />;
  }
  return <Outlet />;
}

/** Thao tác tiền, đăng tin, đặt hàng cần eKYC (QT01): chưa VERIFIED thì dẫn tới màn eKYC của cổng mình. */
export function RequireKyc() {
  const session = useSession();
  if (session && session.user.ekycStatus !== 'VERIFIED') {
    return <Navigate to={kycPathForRole(session.user.role)} replace />;
  }
  return <Outlet />;
}
