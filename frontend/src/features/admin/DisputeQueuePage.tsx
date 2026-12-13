import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTime } from '@/shared/lib/time';
import { Select } from '@/shared/ui/Field';
import { Pager } from '@/shared/ui/Pager';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/States';
import { DISPUTE_STATUS_LABEL } from '@/features/disputes/labels';
import { useAdminDisputes, type DisputeStatus } from './hooks';

/** Hạn xử lý dự kiến = ngày tạo + 3 ngày làm việc (QT16), chỉ bỏ thứ Bảy/Chủ nhật, không biết ngày lễ. */
export function slaDeadline(createdAt: string, businessDays = 3): Date {
  const d = new Date(createdAt);
  let left = businessDays;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return d;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  ...Object.entries(DISPUTE_STATUS_LABEL).map(([value, label]) => ({ value, label })),
];

/** /admin/disputes: hàng đợi hồ sơ, hồ sơ cũ nhất (gần hạn xử lý nhất) lên đầu trong mỗi trang. */
export function DisputeQueuePage() {
  const [status, setStatus] = useState<DisputeStatus | ''>('');
  const [page, setPage] = useState(0);
  const q = useAdminDisputes(status, page);

  const items = [...(q.data?.items ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Hàng đợi tranh chấp</h1>
      <Select
        label="Lọc theo trạng thái"
        value={status}
        onChange={(e) => {
          setStatus(e.target.value as DisputeStatus | '');
          setPage(0);
        }}
        options={STATUS_OPTIONS}
      />
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="Không có hồ sơ nào" />
      ) : (
        <>
          <ul aria-label="Danh sách hồ sơ" className="flex flex-col gap-2">
            {items.map((d) => (
              <li key={d.disputeId}>
                <Link
                  to={`/admin/disputes/${d.disputeId}`}
                  className="flex min-h-11 flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium">{d.disputeId}</span>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium whitespace-nowrap">
                      {DISPUTE_STATUS_LABEL[d.status] ?? d.status}
                    </span>
                  </div>
                  <p className="truncate text-slate-600">
                    Đơn {d.orderId} · {d.reason}
                  </p>
                  <p className="text-xs text-slate-500">
                    Mở lúc {formatDateTime(d.createdAt)} · Hạn xử lý dự kiến{' '}
                    {formatDateTime(slaDeadline(d.createdAt).toISOString())}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          <Pager
            page={q.data.page}
            totalPages={q.data.totalPages}
            totalElements={q.data.totalElements}
            unit="hồ sơ"
            onChange={setPage}
          />
          <p className="text-xs text-slate-500">
            Hạn xử lý dự kiến tính 3 ngày làm việc, chỉ bỏ cuối tuần (chưa tính ngày lễ).
          </p>
        </>
      )}
    </div>
  );
}
