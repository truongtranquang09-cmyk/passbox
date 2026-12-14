import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { formatVnd } from '@/shared/lib/money';
import { formatDateTime } from '@/shared/lib/time';
import { Button } from '@/shared/ui/Button';
import { Countdown } from '@/shared/ui/Countdown';
import { ConfirmDialog, Dialog } from '@/shared/ui/Dialog';
import { FileUploader } from '@/shared/ui/FileUploader';
import { Textarea } from '@/shared/ui/Field';
import { MoneyBreakdown } from '@/shared/ui/MoneyBreakdown';
import { QrDisplay } from '@/shared/ui/QrDisplay';
import { QrScanner } from '@/shared/ui/QrScanner';
import { getStoredResult } from '@/shared/ws/events';
import {
  useAcceptOrder,
  useOrderHub,
  useP2pQr,
  usePickupCode,
  useRejectOrder,
  useScanP2p,
  type Order,
} from './hooks';
import type { OrderRole } from './panelMap';

export function Note({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warn' | 'error';
  children: React.ReactNode;
}) {
  const cls = {
    info: 'bg-sky-50 text-sky-900',
    warn: 'bg-amber-50 text-amber-900',
    error: 'bg-red-50 text-red-800',
  }[tone];
  return <div className={`flex flex-col gap-1 rounded-lg p-3 text-sm ${cls}`}>{children}</div>;
}

function errorText(e: unknown): string | null {
  return e instanceof ApiError ? e.userMessage : e ? 'Có lỗi xảy ra, vui lòng thử lại.' : null;
}

/** Thông tin Hub của đơn: tên, địa chỉ, giờ mở cửa, chỉ đường. */
export function HubInfoBlock({ order }: { order: Order }) {
  const { hub, isPending } = useOrderHub(order);
  if (!order.hubId) return null;
  return (
    <section
      aria-label="Thông tin Hub"
      className="flex flex-col gap-1 rounded-xl border border-slate-200 p-3 text-sm"
    >
      <h3 className="font-semibold">Hub nhận hàng</h3>
      {hub ? (
        <>
          <p className="font-medium">{hub.name}</p>
          <p>{hub.address}</p>
          <p className="text-slate-600">Giờ mở cửa: {hub.openingHours}</p>
          <a
            className="min-h-11 py-2 text-emerald-700 underline"
            target="_blank"
            rel="noreferrer"
            href={`https://www.google.com/maps/dir/?api=1&destination=${hub.location.lat},${hub.location.lng}`}
          >
            Chỉ đường
          </a>
        </>
      ) : (
        <p className="text-slate-600">
          {isPending ? 'Đang tải thông tin Hub…' : `Mã Hub: ${order.hubId}. Chưa tải được địa chỉ.`}
        </p>
      )}
    </section>
  );
}

/** Mã nhận hàng 6 số + QR, đọc từ GET /orders/{id}/pickup-code nên không mất khi đăng xuất hay đổi máy. */
export function PickupCodeBlock({ order }: { order: Order }) {
  const code = usePickupCode(order.orderId, true);
  return (
    <section
      aria-label="Mã nhận hàng"
      className="flex flex-col items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
    >
      {code.isPending ? (
        <p role="status" className="text-sm text-slate-600">
          Đang tải mã nhận hàng…
        </p>
      ) : code.data ? (
        <>
          <p className="text-sm text-slate-700">Đưa mã này cho nhân viên Hub</p>
          <p className="font-mono text-4xl font-bold tracking-[0.3em] text-emerald-900">
            {code.data.pickupCode}
          </p>
          <QrDisplay value={order.orderId} size={160} caption={`Mã đơn ${order.orderId}`} />
        </>
      ) : (
        <Note tone="warn">
          <p>Chưa tải được mã nhận hàng. Kiểm tra kết nối rồi thử lại.</p>
          <Button variant="secondary" onClick={() => void code.refetch()}>
            Thử lại
          </Button>
        </Note>
      )}
    </section>
  );
}

export function StorageWarning({ order }: { order: Order }) {
  return (
    <Note tone="warn">
      <p>
        Quá hạn nhận hàng, đơn chuyển sang thu hồi: bạn bị trừ điểm tín nhiệm và phát sinh phí lưu
        kho theo chính sách hiện hành.
      </p>
      {order.storageFee > 0 && <p>Phí lưu kho hiện tại: {formatVnd(order.storageFee)}.</p>}
    </Note>
  );
}

/** Người bán P2P: lấy QR một lần; hết hiệu lực thì bấm tạo lại. */
export function P2pQrBlock({ order }: { order: Order }) {
  const qr = useP2pQr(order.orderId);
  const [expired, setExpired] = useState(false);
  const err = errorText(qr.error);
  return (
    <section
      aria-label="Mã QR bàn giao"
      className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 p-4"
    >
      {qr.data && !expired ? (
        <>
          <QrDisplay value={qr.data.qrToken} caption="Cho người mua quét mã này" />
          <Countdown
            deadline={qr.data.expiresAt}
            label="Mã hết hiệu lực sau"
            onExpire={() => setExpired(true)}
          />
          <p className="text-center text-xs text-slate-500">
            Mã chỉ dùng một lần. Không gửi ảnh mã cho người lạ.
          </p>
        </>
      ) : (
        <>
          {expired && <Note tone="warn">Mã QR đã hết hiệu lực. Hãy tạo mã mới.</Note>}
          <Button
            loading={qr.isPending}
            onClick={() => {
              setExpired(false);
              qr.mutate();
            }}
          >
            {expired ? 'Tạo lại mã QR' : 'Lấy mã QR'}
          </Button>
        </>
      )}
      {err && (
        <p role="alert" className="text-sm text-red-700">
          {err}
        </p>
      )}
    </section>
  );
}

/** Người mua P2P: cảnh báo trước khi quét vì sau đó không còn hoàn tiền. */
export function P2pScanBlock({ order }: { order: Order }) {
  const scan = useScanP2p(order.orderId);
  const [warn, setWarn] = useState(false);
  const [scanning, setScanning] = useState(false);
  const err = errorText(scan.error);
  return (
    <section
      aria-label="Quét mã QR người bán"
      className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4"
    >
      {scanning ? (
        <>
          <QrScanner manualLabel="Nhập mã QR của người bán" onResult={(t) => scan.mutate(t)} />
          {scan.isPending && <p className="text-sm text-slate-600">Đang xác nhận…</p>}
          <Button variant="secondary" onClick={() => setScanning(false)}>
            Hủy quét
          </Button>
        </>
      ) : (
        <Button onClick={() => setWarn(true)}>Quét mã QR của người bán</Button>
      )}
      {err && (
        <p role="alert" className="text-sm text-red-700">
          {err}
        </p>
      )}
      <ConfirmDialog
        open={warn}
        onOpenChange={setWarn}
        title="Trước khi quét"
        description="Sau khi quét, tiền được giải ngân cho người bán ngay và bạn không thể khiếu nại hoàn tiền. Hãy chắc chắn đã kiểm tra hàng."
        confirmLabel="Tôi đã kiểm tra, tiếp tục quét"
        onConfirm={() => {
          setWarn(false);
          setScanning(true);
        }}
      />
    </section>
  );
}

/** Quyết định sau khi kiểm tra tại Hub: đồng ý (giải ngân hoặc giữ 24 giờ do server quyết) hoặc từ chối có lý do + bằng chứng. */
export function InspectBlock({ order }: { order: Order }) {
  const accept = useAcceptOrder(order.orderId);
  const reject = useRejectOrder(order.orderId);
  const [confirmAccept, setConfirmAccept] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [urls, setUrls] = useState<string[]>([]);
  const reasonOk = reason.trim().length >= 5;
  const result = accept.data;

  return (
    <section
      aria-label="Quyết định nhận hàng"
      className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4"
    >
      {result ? (
        <Note tone="info">
          {result.status === 'HOLDING' ? (
            <p>
              Bạn đã đồng ý nhận hàng. Tiền được giữ thêm
              {result.holdUntil ? ` đến ${formatDateTime(result.holdUntil)}` : ''} để bảo đảm lỗi
              ẩn.
            </p>
          ) : (
            <p>
              Bạn đã đồng ý nhận hàng.
              {result.releasedAmount != null
                ? ` Đã giải ngân ${formatVnd(result.releasedAmount)} cho người bán.`
                : ''}
            </p>
          )}
        </Note>
      ) : (
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => setConfirmAccept(true)}>
            Đồng ý nhận hàng
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => setRejecting(true)}>
            Từ chối
          </Button>
        </div>
      )}
      {errorText(accept.error) && (
        <p role="alert" className="text-sm text-red-700">
          {errorText(accept.error)}
        </p>
      )}

      <ConfirmDialog
        open={confirmAccept}
        onOpenChange={setConfirmAccept}
        title="Đồng ý nhận hàng?"
        description="Sau khi đồng ý, đơn hoàn tất hoặc được giữ thêm thời gian bảo đảm lỗi ẩn tùy loại hàng. Bạn không thể đổi ý."
        confirmLabel="Đồng ý nhận hàng"
        loading={accept.isPending}
        onConfirm={() => accept.mutate(undefined, { onSettled: () => setConfirmAccept(false) })}
      />

      <Dialog
        open={rejecting}
        onOpenChange={setRejecting}
        title="Từ chối nhận hàng"
        description="Hàng ở lại Hub và đơn chuyển sang tranh chấp để trọng tài xem xét. Tiền vẫn được giữ."
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!reasonOk) return;
            reject.mutate(
              { reason: reason.trim(), evidenceUrls: urls },
              { onSuccess: () => setRejecting(false) },
            );
          }}
        >
          <Textarea
            label="Lý do từ chối"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={reason.length > 0 && !reasonOk ? 'Nhập ít nhất 5 ký tự' : undefined}
          />
          <FileUploader
            label="Ảnh bằng chứng (không bắt buộc)"
            kind="image"
            max={5}
            value={urls}
            onChange={setUrls}
          />
          {errorText(reject.error) && (
            <p role="alert" className="text-sm text-red-700">
              {errorText(reject.error)}
            </p>
          )}
          <Button type="submit" variant="danger" disabled={!reasonOk} loading={reject.isPending}>
            Gửi từ chối
          </Button>
        </form>
      </Dialog>
    </section>
  );
}

const REASON_TEXT: Record<string, string> = {
  PAYMENT_EXPIRED: 'Quá hạn thanh toán.',
  PAYMENT_TIMEOUT: 'Quá hạn thanh toán.',
  BUYER_CANCEL: 'Người mua đã hủy đơn.',
  SELLER_SHIP_EXPIRED: 'Người bán không gửi hàng tới Hub đúng hạn.',
  P2P_HANDOVER_EXPIRED: 'Hai bên không bàn giao trực tiếp đúng hạn.',
  RETURN_EXPIRED: 'Hết hạn thu hồi hàng.',
  RETURNED_TO_SELLER: 'Hàng đã được trả lại cho người bán.',
};

export function describeCancelReason(reason: string | undefined): string | null {
  if (!reason) return null;
  const known = REASON_TEXT[reason];
  if (known) return known;
  return /^[A-Z0-9_]+$/.test(reason) ? `Mã lý do: ${reason}.` : reason;
}

/** Kết quả tiền/điểm. Số liệu lấy từ OrderDto và sự kiện WS đã lưu, không tự tính. */
export function ResultBlock({ order, role }: { order: Order; role: OrderRole }) {
  const r = getStoredResult(order.orderId);
  const reason = describeCancelReason(r?.reason);
  const delta = r?.creditDelta ?? (order.status === 'RETURNING' ? r?.buyerCreditDelta : undefined);
  return (
    <section aria-label="Kết quả đơn hàng" className="flex flex-col gap-2 text-sm">
      {order.status === 'COMPLETED' && r?.releasedAmount != null && (
        <p>
          {role === 'SELLER' ? 'Đã giải ngân cho bạn' : 'Đã giải ngân cho người bán'}:{' '}
          <b>{formatVnd(r.releasedAmount)}</b>
        </p>
      )}
      {(order.status === 'REFUNDED' || order.status === 'CANCELLED') &&
        r?.refundedAmount != null && (
          <p>
            Số tiền hoàn lại cho người mua: <b>{formatVnd(r.refundedAmount)}</b>
          </p>
        )}
      {order.status === 'CANCELLED' && reason && <p>Lý do: {reason}</p>}
      {(order.storageFee > 0 || (r?.storageFee ?? 0) > 0) && (
        <p>
          Phí lưu kho đã trừ: <b>{formatVnd(order.storageFee || (r?.storageFee ?? 0))}</b>
        </p>
      )}
      {delta != null && delta !== 0 && (
        <p>
          Điểm tín nhiệm: <b>{delta > 0 ? `+${delta}` : delta}</b>
        </p>
      )}
      <MoneyBreakdown
        agreedPrice={order.agreedPrice}
        platformFee={order.platformFee}
        vat={order.vat}
        totalAmount={order.totalAmount}
      />
    </section>
  );
}

export function DisputeLinks({ order, mode }: { order: Order; mode: 'open' | 'view' }) {
  return (
    <Link
      to={`/orders/${order.orderId}/dispute`}
      className="inline-flex min-h-11 items-center text-sm text-emerald-700 underline"
    >
      {mode === 'open' ? 'Khiếu nại lỗi ẩn' : 'Xem hồ sơ tranh chấp'}
    </Link>
  );
}
