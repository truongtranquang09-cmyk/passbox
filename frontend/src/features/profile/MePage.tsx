import { Link } from 'react-router-dom';
import { logout } from '@/features/auth/useAuth';
import { useSession } from '@/shared/api/session';
import { Button } from '@/shared/ui/Button';
import { CreditScoreCard } from './CreditScoreCard';
import { kycPathForRole } from '@/features/auth/routing';

const EKYC_LABEL = {
  UNVERIFIED: 'Chưa xác thực',
  PENDING: 'Đang xác minh',
  VERIFIED: 'Đã xác thực',
  REJECTED: 'Bị từ chối',
} as const;

const ROLE_LABEL = {
  USER: 'Người dùng',
  PARTNER: 'Đối tác Hub',
  HUB_STAFF: 'Nhân viên Hub',
  ADMIN: 'Quản trị viên',
  ARBITRATOR: 'Trọng tài viên',
} as const;

export function MePage() {
  const session = useSession();
  if (!session) return null;
  const { user } = session;
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Tài khoản</h1>
      <dl className="divide-y divide-slate-200 rounded-xl border border-slate-200 text-sm">
        <Row label="Họ và tên" value={user.fullName} />
        <Row label="Số điện thoại" value={user.phone} />
        <Row label="Vai trò" value={ROLE_LABEL[user.role]} />
        <Row label="Xác thực eKYC" value={EKYC_LABEL[user.ekycStatus]} />
      </dl>
      {user.ekycStatus !== 'VERIFIED' && (
        <Link
          to={kycPathForRole(user.role)}
          className="text-sm font-medium text-emerald-700 underline"
        >
          Xác thực eKYC
        </Link>
      )}
      <CreditScoreCard score={user.creditScore} />
      {user.role === 'USER' && (
        <nav
          aria-label="Tiện ích"
          className="flex flex-col divide-y divide-slate-200 rounded-xl border border-slate-200 text-sm"
        >
          <Link to="/wanted" className="flex min-h-11 items-center px-3 font-medium">
            Tin tìm mua
          </Link>
          <Link to="/swap" className="flex min-h-11 items-center px-3 font-medium">
            Trao đổi bù trừ (thử nghiệm)
          </Link>
        </nav>
      )}
      <Button variant="secondary" onClick={logout}>
        Đăng xuất
      </Button>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-3 py-2.5">
      <dt className="text-slate-600">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}
