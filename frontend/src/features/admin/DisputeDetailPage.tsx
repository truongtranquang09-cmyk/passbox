import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { formatVnd } from '@/shared/lib/money';
import { formatDateTime } from '@/shared/lib/time';
import { Button } from '@/shared/ui/Button';
import { Countdown } from '@/shared/ui/Countdown';
import { ConfirmDialog } from '@/shared/ui/Dialog';
import { Input, Select, Textarea } from '@/shared/ui/Field';
import { MoneyBreakdown } from '@/shared/ui/MoneyBreakdown';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { DECISION_LABEL, DISPUTE_STATUS_LABEL, PENALIZED_LABEL } from '@/features/disputes/labels';
import { Note } from '@/features/orders/OrderBlocks';
import { EvidenceViewer } from './EvidenceViewer';
import {
  useAdminDispute,
  useDecideDispute,
  useRequestEvidence,
  type DisputeDecision,
  type PenalizedParty,
} from './hooks';

function errMsg(e: unknown): string | null {
  return e instanceof ApiError ? e.userMessage : e ? 'Có lỗi xảy ra, vui lòng thử lại.' : null;
}

function RequestEvidenceForm({ id }: { id: string }) {
  const req = useRequestEvidence(id);
  const [note, setNote] = useState('');
  const ok = note.trim().length >= 5;
  return (
    <form
      aria-label="Yêu cầu bổ sung bằng chứng"
      className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) req.mutate(note.trim(), { onSuccess: () => setNote('') });
      }}
    >
      <h3 className="font-semibold">Yêu cầu bổ sung bằng chứng</h3>
      <Textarea
        label="Nội dung yêu cầu"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={note.length > 0 && !ok ? 'Nhập ít nhất 5 ký tự' : undefined}
      />
      {errMsg(req.error) && (
        <p role="alert" className="text-sm text-red-700">
          {errMsg(req.error)}
        </p>
      )}
      {req.isSuccess && <p className="text-sm text-emerald-700">Đã gửi yêu cầu cho hai bên.</p>}
      <Button type="submit" variant="secondary" disabled={!ok} loading={req.isPending}>
        Gửi yêu cầu
      </Button>
    </form>
  );
}

const DECISIONS: DisputeDecision[] = ['REFUND_BUYER', 'RELEASE_SELLER', 'PARTIAL_REFUND'];
const PENALTIES: PenalizedParty[] = ['NONE', 'SELLER', 'BUYER', 'HUB'];

/** Hậu quả của từng phán quyết theo QT16/QT10, chỉ để người ra quyết định đọc trước khi xác nhận. */
function consequence(d: DisputeDecision): string {
  switch (d) {
    case 'REFUND_BUYER':
      return 'Hoàn toàn bộ tiền đã ký quỹ cho người mua; đơn chuyển sang Đã hoàn tiền.';
    case 'RELEASE_SELLER':
      return 'Giải ngân cho người bán (phí sàn và VAT được giữ); đơn chuyển sang Hoàn tất.';
    case 'PARTIAL_REFUND':
      return 'Hoàn một phần giá thỏa thuận cho người mua, phần còn lại giải ngân cho người bán; phí sàn và VAT được giữ.';
  }
}

function DecisionForm({ id, agreedPrice }: { id: string; agreedPrice: number }) {
  const decide = useDecideDispute(id);
  const [decision, setDecision] = useState<DisputeDecision>('RELEASE_SELLER');
  const [party, setParty] = useState<PenalizedParty>('NONE');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(false);

  const partial = decision === 'PARTIAL_REFUND';
  const amountNum = Number(amount);
  // Chỉ kiểm tra khoảng hợp lệ để báo sớm (0 < số tiền hoàn < giá thỏa thuận); server vẫn quyết định.
  const amountOk =
    !partial || (Number.isInteger(amountNum) && amountNum > 0 && amountNum < agreedPrice);
  const reasonOk = reason.trim().length >= 5;
  const canSubmit = amountOk && reasonOk && (!partial || amount !== '');
  const result = decide.data;

  if (result) {
    return (
      <section
        aria-label="Kết quả phán quyết"
        className="flex flex-col gap-1 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm"
      >
        <h3 className="font-semibold">Đã ghi nhận phán quyết</h3>
        <p>
          Trạng thái hồ sơ: <b>{DISPUTE_STATUS_LABEL[result.status] ?? result.status}</b>
        </p>
        <p>
          Điểm tín nhiệm thay đổi:{' '}
          <b>{result.creditDelta > 0 ? `+${result.creditDelta}` : result.creditDelta}</b>
        </p>
        {result.appealUntil && <Countdown deadline={result.appealUntil} label="Hạn kháng nghị" />}
      </section>
    );
  }

  return (
    <form
      aria-label="Phán quyết"
      className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) setConfirm(true);
      }}
    >
      <h3 className="font-semibold">Ra phán quyết</h3>
      <Select
        label="Phán quyết"
        value={decision}
        onChange={(e) => setDecision(e.target.value as DisputeDecision)}
        options={DECISIONS.map((d) => ({ value: d, label: DECISION_LABEL[d] ?? d }))}
      />
      {partial && (
        <Input
          label="Số tiền hoàn cho người mua (VNĐ)"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
          error={
            !amountOk
              ? `Phải lớn hơn 0 và nhỏ hơn giá thỏa thuận (${formatVnd(agreedPrice)})`
              : undefined
          }
        />
      )}
      <Select
        label="Bên bị xử phạt điểm"
        value={party}
        onChange={(e) => setParty(e.target.value as PenalizedParty)}
        options={PENALTIES.map((p) => ({ value: p, label: PENALIZED_LABEL[p] ?? p }))}
      />
      <Textarea
        label="Lý do phán quyết"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={reason.length > 0 && !reasonOk ? 'Nhập ít nhất 5 ký tự' : undefined}
      />
      {errMsg(decide.error) && (
        <p role="alert" className="text-sm text-red-700">
          {errMsg(decide.error)}
        </p>
      )}
      <Button type="submit" disabled={!canSubmit}>
        Xem lại và xác nhận
      </Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        danger
        title="Xác nhận phán quyết"
        description={`${DECISION_LABEL[decision]}${partial ? ` (${formatVnd(amountNum)})` : ''}. ${consequence(decision)} Bên bị phạt điểm: ${PENALIZED_LABEL[party]}. Số tiền và điểm thực tế do hệ thống tính và hiện sau khi gửi.`}
        confirmLabel="Ra phán quyết"
        loading={decide.isPending}
        onConfirm={() =>
          decide.mutate(
            {
              decision,
              reason: reason.trim(),
              penalizedParty: party,
              ...(partial ? { refundAmount: amountNum } : {}),
            },
            { onSettled: () => setConfirm(false) },
          )
        }
      />
    </form>
  );
}

/** /admin/disputes/:id */
export function DisputeDetailPage() {
  const { id = '' } = useParams();
  const q = useAdminDispute(id);
  if (q.isPending) return <LoadingState />;
  if (q.isError) {
    return (
      <div className="p-4">
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </div>
    );
  }
  const { dispute, order, evidences } = q.data;
  const decidable = dispute.status !== 'CLOSED' && dispute.status !== 'DECIDED';

  return (
    <div className="flex flex-col gap-4 p-4">
      <Link to="/admin/disputes" className="min-h-11 py-2 text-sm text-slate-600 underline">
        ← Hàng đợi tranh chấp
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Hồ sơ {dispute.disputeId}</h1>
        <p className="text-sm text-slate-600">
          Đơn {order.orderId} · {order.handoverType === 'HUB' ? 'Qua Hub' : 'P2P'} · Mở bởi{' '}
          {dispute.openedBy} lúc {formatDateTime(dispute.createdAt)}
        </p>
        <p className="text-sm">
          Trạng thái: <b>{DISPUTE_STATUS_LABEL[dispute.status] ?? dispute.status}</b>
          {dispute.itemAtHub ? ' · Hàng đang ở Hub' : ' · Hàng chưa ở Hub'}
        </p>
      </header>

      <section
        aria-label="Lý do khiếu nại"
        className="rounded-xl border border-slate-200 p-3 text-sm"
      >
        <h2 className="mb-1 font-semibold">Lý do</h2>
        <p>{dispute.reason}</p>
        {dispute.decision && (
          <p className="mt-2 rounded bg-slate-50 p-2">
            Phán quyết hiện tại: <b>{DECISION_LABEL[dispute.decision] ?? dispute.decision}</b>
            {dispute.refundAmount != null ? ` · Hoàn ${formatVnd(dispute.refundAmount)}` : ''}
            {dispute.penalizedParty ? ` · Phạt: ${PENALIZED_LABEL[dispute.penalizedParty]}` : ''}
          </p>
        )}
        {dispute.status === 'DECIDED' && dispute.appealUntil && (
          <div className="mt-2">
            <Countdown deadline={dispute.appealUntil} label="Còn quyền kháng nghị" />
          </div>
        )}
      </section>

      <section aria-label="Thông tin đơn" className="flex flex-col gap-2">
        <h2 className="font-semibold">Thông tin đơn và ba thành phần giá</h2>
        <MoneyBreakdown
          agreedPrice={order.agreedPrice}
          platformFee={order.platformFee}
          vat={order.vat}
          totalAmount={order.totalAmount}
        />
      </section>

      <section aria-label="Bằng chứng và trao đổi" className="flex flex-col gap-2">
        <h2 className="font-semibold">Bằng chứng, biên bản Hub và lịch sử trao đổi</h2>
        <EvidenceViewer evidences={evidences} />
      </section>

      {decidable ? (
        <>
          <RequestEvidenceForm id={dispute.disputeId} />
          <DecisionForm id={dispute.disputeId} agreedPrice={order.agreedPrice} />
        </>
      ) : (
        <Note tone="info">
          {dispute.status === 'CLOSED'
            ? 'Hồ sơ đã đóng, không thể thao tác thêm.'
            : 'Đã có phán quyết. Hồ sơ chỉ được phán quyết lại khi người dùng kháng nghị.'}
        </Note>
      )}
    </div>
  );
}
