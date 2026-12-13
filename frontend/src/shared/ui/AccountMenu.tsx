import { Link } from 'react-router-dom';
import { logout } from '@/features/auth/useAuth';
import { useSession } from '@/shared/api/session';
import { Button } from './Button';

export function AccountMenu() {
  const session = useSession();
  if (!session) {
    return (
      <Link
        to="/login"
        className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-emerald-700"
      >
        Đăng nhập
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-sm text-slate-600 sm:inline">{session.user.fullName}</span>
      <Button variant="ghost" onClick={logout}>
        Đăng xuất
      </Button>
    </div>
  );
}
