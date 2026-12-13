import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { formatVnd } from '@/shared/lib/money';
import { useCountdown } from '@/shared/lib/countdown';
import { Button } from '@/shared/ui/Button';
import { Countdown } from '@/shared/ui/Countdown';
import { Input, Select, Textarea } from '@/shared/ui/Field';
import { FileUploader } from '@/shared/ui/FileUploader';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { getStoredDispute, mergeStoredDispute, type StoredDispute } from '@/shared/ws/events';
import { useOrder, type Order } from '@/features/orders/hooks';
import { roleOf } from '@/features/orders/panelMap';
import { Note } from '@/features/orders/OrderBlocks';
import { useAddEvidence, useAppeal, useCreateDispute, type EvidenceType } from './hooks';
import { DECISION_LABEL, DISPUTE_STATUS_LABEL, EVIDENCE_LABEL } from './labels';

function msg(e: unknown): string | null {
  return e instanceof ApiError ? e.userMessage : e ? 'Có lỗi xảy ra, vui lòng thử lại.' : null;
}

function Err({ error }: { error: unknown }) {
  const m = msg(error);
  return m ? (
    <p role="alert" className="text-sm text-red-700">
      {m}
    </p>
  ) : null;
}

/** Biểu mẫu khiếu nại lỗi ẩn: chỉ người mua, khi đơn HOLDING. */
function OpenDisputeForm({ order }: { order: Order }) {
  const create = useCreateDispute(order.orderId);
  const [reason, setReason] = useState('');
  const [urls, setUrls] = useState<string[]>([]);
  const ok = reason.trim().length >= 5;
  return (
    <form
      aria-label="Khiếu nại lỗi ẩn"
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) create.mutate({ reason: reason.trim(), evidenceUrls: urls });
      }}
    >
      <Note tone="warn">
        <p>
          Sau khi gửi khiếu nại, bạn phải đưa hàng về Hub trong 24 giờ để làm bằng chứng. Quá hạn mà
          chưa đưa hàng về, hồ sơ bị đóng và tiền được giải ngân cho người bán.
        </p>
      </Note>
      <Textarea
        label="Mô tả lỗi phát hiện"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={reason.length > 0 && !ok ? 'Nhập ít nhất 5 ký tự' : undefined}
      />
      <FileUploader
        label="Ảnh hoặc video bằng chứng"
        kind="media"
        max={5}
        value={urls}
        onChange={setUrls}
      />
      <Err error={create.error} />
      <Button type="submit" disabled={!ok} loading={create.isPending}>
        Gửi khiếu nại
      </Button>
    </form>
  );
}

const EVIDENCE_CHOICES: EvidenceType[] = ['PHOTO', 'BUYER_VIDEO', 'CHAT_LOG'];

function EvidenceForm({ disputeId }: { disputeId: string }) {
  const add = useAddEvidence(disputeId);
  const [type, setType] = useState<EvidenceType>('PHOTO');
  const [urls, setUrls] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState<{ type: EvidenceType; url: string }[]>([]);

  async function submit() {
    for (const url of urls) {
      const res = await add.mutateAsync({
        type,
        url,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setSent((s) => [...s, { type: res.type, url: res.url }]);
    }
    setUrls([]);
    setNote('');
  }

  return (
    <section
      aria-label="Bổ sung bằng chứng"
      className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3"
    >
      <h3 className="font-semibold">Bổ sung bằng chứng</h3>
      <Select
        label="Loại"
        value={type}
        onChange={(e) => setType(e.target.value as EvidenceType)}
        options={EVIDENCE_CHOICES.map((t) => ({ value: t, label: EVIDENCE_LABEL[t] }))}
      />
      <FileUploader label="Tệp bằng chứng" kind="media" max={5} value={urls} onChange={setUrls} />
      <Input
        label="Ghi chú (không bắt buộc)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <Err error={add.error} />
      <Button
        disabled={urls.length === 0}
        loading={add.isPending}
        onClick={() => void submit().catch(() => undefined)}
      >
        Gửi bằng chứng
      </Button>
      {sent.length > 0 && (
        <ul aria-label="Bằng chứng đã gửi" className="text-sm text-slate-700">
          {sent.map((s) => (
            <li key={s.url} className="truncate">
              ✓ {EVIDENCE_LABEL[s.type]}: {s.url}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-slate-500">
        Hệ thống chưa cho người mua/bán xem lại danh sách bằng chứng đã gửi; chỉ trọng tài xem được.
      </p>
    </section>
  );
}

function AppealForm({ orderId, disputeId }: { orderId: string; disputeId: string }) {
  const appeal = useAppeal(orderId, disputeId);
  const [reason, setReason] = useState('');
  const ok = reason.trim().length >= 10;
  return (
    <form
      aria-label="Kháng nghị"
      className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) appeal.mutate(reason.trim());
      }}
    >
      <h3 className="font-semibold">Kháng nghị phán quyết</h3>
      <p className="text-sm text-amber-900">
        Bạn chỉ được kháng nghị một lần. Admin hoặc trọng tài khác sẽ xem xét lại.
      </p>
      <Textarea
        label="Lý do kháng nghị"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={reason.length > 0 && !ok ? 'Nhập ít nhất 10 ký tự' : undefined}
      />
      <Err error={appeal.error} />
      <Button type="submit" disabled={!ok} loading={appeal.isPending}>
        Gửi kháng nghị
      </Button>
    </form>
  );
}

function DisputeView({ order, dispute }: { order: Order; dispute: StoredDispute }) {
  const status = dispute.status ?? 'OPEN';
  const appealClock = useCountdown(dispute.appealUntil);
  // Kháng nghị chỉ khi còn hạn và chưa dùng lần nào (APPEALED nghĩa là đã dùng).
  const appealable = status === 'DECIDED' && !!dispute.appealUntil && !appealClock.expired;
  const closed = status === 'CLOSED';
  const deadline = dispute.evidenceReturnDeadline ?? order.evidenceReturnDeadline;
  return (
    <div className="flex flex-col gap-3">
      <section
        aria-label="Hồ sơ tranh chấp"
        className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 text-sm"
      >
        <p>
          Mã hồ sơ: <code>{dispute.disputeId}</code>
        </p>
        <p>
          Trạng thái: <b>{DISPUTE_STATUS_LABEL[status] ?? status}</b>
        </p>
        {status === 'AWAITING_RETURN' && deadline && (
          <>
            <Countdown deadline={deadline} label="Đưa hàng về Hub trước" />
            <p className="text-slate-600">
              Đưa hàng về Hub trong 24 giờ để làm bằng chứng. Quá hạn, hồ sơ bị đóng và tiền giải
              ngân cho người bán.
            </p>
          </>
        )}
        {dispute.decision && (
          <div className="rounded-lg bg-slate-50 p-2">
            <p>
              Phán quyết: <b>{DECISION_LABEL[dispute.decision] ?? dispute.decision}</b>
            </p>
            {dispute.refundAmount != null && <p>Số tiền hoàn: {formatVnd(dispute.refundAmount)}</p>}
            {dispute.creditDelta != null && dispute.creditDelta !== 0 && (
              <p>
                Điểm tín nhiệm:{' '}
                {dispute.creditDelta > 0 ? `+${dispute.creditDelta}` : dispute.creditDelta}
              </p>
            )}
          </div>
        )}
        {status === 'DECIDED' && dispute.appealUntil && (
          <Countdown deadline={dispute.appealUntil} label="Còn quyền kháng nghị" />
        )}
      </section>
      {!closed && <EvidenceForm disputeId={dispute.disputeId} />}
      {appealable && <AppealForm orderId={order.orderId} disputeId={dispute.disputeId} />}
      {status === 'APPEALED' && (
        <Note tone="info">Kháng nghị đã được gửi. Phán quyết cuối sẽ được thông báo khi có.</Note>
      )}
    </div>
  );
}

/** Nhập tay mã hồ sơ khi thiết bị này chưa có (hồ sơ mở ở thiết bị khác). */
function AttachDispute({ orderId, onAttached }: { orderId: string; onAttached: () => void }) {
  const qc = useQueryClient();
  const [id, setId] = useState('');
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!id.trim()) return;
        mergeStoredDispute(orderId, { disputeId: id.trim() });
        void qc.invalidateQueries({ queryKey: ['order', orderId] });
        setId('');
        onAttached();
      }}
    >
      <Note tone="warn">
        <p>
          Thiết bị này chưa có mã hồ sơ tranh chấp. Mã được gửi qua thông báo khi hồ sơ được mở, nên
          có thể nằm trên thiết bị khác. Nếu biết mã hồ sơ (DSP-…), hãy nhập vào đây.
        </p>
      </Note>
      <Input label="Mã hồ sơ" value={id} onChange={(e) => setId(e.target.value)} />
      <Button type="submit" variant="secondary" disabled={!id.trim()}>
        Dùng mã này
      </Button>
    </form>
  );
}

/** /orders/:id/dispute */
export function DisputePage() {
  const { id = '' } = useParams();
  const session = useSession();
  const order = useOrder(id);
  const [, force] = useState(0);
  const o = order.data;
  const role = o ? roleOf(o, session?.user.userId ?? '') : null;
  const stored = getStoredDispute(id);

  let body: React.ReactNode;
  if (order.isPending) body = <LoadingState />;
  else if (order.isError)
    body = <ErrorState error={order.error} onRetry={() => void order.refetch()} />;
  else if (!o || !role)
    body = <Note tone="error">Bạn không phải người mua hay người bán của đơn này.</Note>;
  else if (stored?.disputeId) {
    body = <DisputeView order={o} dispute={stored} />;
  } else if (o.status === 'HOLDING' && role === 'BUYER') body = <OpenDisputeForm order={o} />;
  else if (o.status === 'DISPUTED') {
    body = <AttachDispute orderId={id} onAttached={() => force((n) => n + 1)} />;
  } else {
    body = (
      <Note tone="info">
        <p>
          Đơn này hiện không thể khiếu nại. Khiếu nại lỗi ẩn chỉ dành cho người mua trong thời gian
          bảo đảm.
        </p>
      </Note>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <Link to={`/orders/${id}`} className="min-h-11 py-2 text-sm text-slate-600 underline">
        ← Về đơn hàng
      </Link>
      <h1 className="text-xl font-semibold">Khiếu nại và tranh chấp</h1>
      {body}
    </div>
  );
}
