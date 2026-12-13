import { Link } from 'react-router-dom';
import { useSession } from '@/shared/api/session';
import { formatDateTime } from '@/shared/lib/time';
import { Note } from '@/features/orders/OrderBlocks';
import { APPROVAL_LABEL } from '@/features/admin/HubApplicationsPage';
import { useStoredApplication } from './application';

/** /hub/partner: hồ sơ Trạm đã nộp trên thiết bị này. */
export function PartnerHomePage() {
  const session = useSession();
  const app = useStoredApplication(session?.user.userId ?? '');
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Hồ sơ Trạm</h1>
      {app ? (
        <section
          aria-label="Hồ sơ đã nộp"
          className="flex flex-col gap-1 rounded-xl border border-slate-200 p-3 text-sm"
        >
          <p className="font-medium">{app.organizationName}</p>
          <p>
            Trạng thái lúc nộp: <b>{APPROVAL_LABEL[app.approvalStatus]}</b>
          </p>
          <p className="text-slate-600">Nộp lúc {formatDateTime(app.createdAt)}</p>
          {app.hubId && <p>Mã Hub: {app.hubId}</p>}
          {app.rejectReason && <p className="text-red-700">Lý do từ chối: {app.rejectReason}</p>}
        </section>
      ) : (
        <Note tone="info">
          <p>Bạn chưa nộp hồ sơ Trạm trên thiết bị này.</p>
        </Note>
      )}
      <Note tone="warn">
        <p>
          Hệ thống chưa có API xem hồ sơ của chính bạn, nên trạng thái ở đây là lúc nộp. Khi Admin
          duyệt hoặc từ chối, hãy liên hệ Admin để biết kết quả.
        </p>
      </Note>
      <Link
        to="/hub/partner/apply"
        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white"
      >
        {app ? 'Nộp hồ sơ mới' : 'Nộp hồ sơ Trạm'}
      </Link>
    </div>
  );
}
