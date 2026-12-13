import { useState } from 'react';
import { ApiError } from '@/shared/api/errors';
import { formatDateTime } from '@/shared/lib/time';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog, Dialog } from '@/shared/ui/Dialog';
import { Select, Textarea } from '@/shared/ui/Field';
import { Pager } from '@/shared/ui/Pager';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/States';
import { Note } from '@/features/orders/OrderBlocks';
import { useDecideApplication, useHubApplications, type ApprovalStatus } from './hooks';
import type { components } from '@passbox/contracts/api-types';

type Application = components['schemas']['HubApplicationDto'];

export const APPROVAL_LABEL: Record<ApprovalStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
};

function ApplicationRow({ app }: { app: Application }) {
  // HubApplicationDto không có applicationId riêng: dùng partnerId làm định danh (xem README).
  const decide = useDecideApplication(app.partnerId);
  const [approve, setApprove] = useState(false);
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState('');
  const err = decide.error instanceof ApiError ? decide.error.userMessage : null;
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium">{app.organizationName}</span>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium whitespace-nowrap">
          {APPROVAL_LABEL[app.approvalStatus]}
        </span>
      </div>
      <p className="text-slate-600">
        Đối tác {app.partnerId} · Nộp lúc {formatDateTime(app.createdAt)}
      </p>
      {app.hubId && <p className="text-slate-600">Hub đã tạo: {app.hubId}</p>}
      {app.rejectReason && <p className="text-red-700">Lý do từ chối: {app.rejectReason}</p>}
      {err && (
        <p role="alert" className="text-red-700">
          {err}
        </p>
      )}
      {app.approvalStatus === 'PENDING' && (
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => setApprove(true)}>
            Duyệt
          </Button>
          <Button className="flex-1" variant="secondary" onClick={() => setReject(true)}>
            Từ chối
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={approve}
        onOpenChange={setApprove}
        title="Duyệt hồ sơ Trạm Hub?"
        description={`Hệ thống sẽ tạo Hub đang hoạt động và các ngăn chứa theo hồ sơ của "${app.organizationName}".`}
        confirmLabel="Duyệt hồ sơ"
        loading={decide.isPending}
        onConfirm={() =>
          decide.mutate({ decision: 'APPROVE' }, { onSettled: () => setApprove(false) })
        }
      />
      <Dialog
        open={reject}
        onOpenChange={setReject}
        title="Từ chối hồ sơ"
        description="Lý do được gửi cho đối tác."
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim().length >= 5) {
              decide.mutate(
                { decision: 'REJECT', rejectReason: reason.trim() },
                { onSettled: () => setReject(false) },
              );
            }
          }}
        >
          <Textarea
            label="Lý do từ chối"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={
              reason.length > 0 && reason.trim().length < 5 ? 'Nhập ít nhất 5 ký tự' : undefined
            }
          />
          <Button
            type="submit"
            variant="danger"
            disabled={reason.trim().length < 5}
            loading={decide.isPending}
          >
            Từ chối hồ sơ
          </Button>
        </form>
      </Dialog>
    </li>
  );
}

/** /admin/hub-applications */
export function HubApplicationsPage() {
  const [status, setStatus] = useState<ApprovalStatus | ''>('PENDING');
  const [page, setPage] = useState(0);
  const q = useHubApplications(status, page);
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Duyệt hồ sơ Trạm Hub</h1>
      <Select
        label="Lọc theo trạng thái"
        value={status}
        onChange={(e) => {
          setStatus(e.target.value as ApprovalStatus | '');
          setPage(0);
        }}
        options={[
          { value: '', label: 'Tất cả' },
          ...Object.entries(APPROVAL_LABEL).map(([value, label]) => ({ value, label })),
        ]}
      />
      <Note tone="info">
        <p>
          API hiện chỉ trả tên đơn vị và trạng thái; chưa có vị trí, ảnh, giờ mở cửa, số ngăn nên
          màn này chỉ hiện các trường đó.
        </p>
      </Note>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.items.length === 0 ? (
        <EmptyState title="Không có hồ sơ nào" />
      ) : (
        <>
          <ul aria-label="Danh sách hồ sơ Hub" className="flex flex-col gap-2">
            {q.data.items.map((a) => (
              <ApplicationRow key={a.partnerId} app={a} />
            ))}
          </ul>
          <Pager
            page={q.data.page}
            totalPages={q.data.totalPages}
            totalElements={q.data.totalElements}
            unit="hồ sơ"
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
}
