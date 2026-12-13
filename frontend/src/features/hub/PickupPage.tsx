import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { Countdown } from '@/shared/ui/Countdown';
import { QrScanner } from '@/shared/ui/QrScanner';
import { useToast } from '@/shared/ui/toast';
import { useVerifyPickup, useSealLabel } from './hooks';
import { HubOrderCard } from './HubOrderCard';
import { rememberHubOrder } from './recent';
import type { Order } from '@/features/orders/hooks';

const POLL_MS = 4000;

/** /hub/pickup (UC15): xác thực mã nhận hàng 6 số, rồi theo dõi kết quả kiểm tra của người mua. */
export function PickupPage() {
  const session = useSession();
  const { notify } = useToast();
  const verify = useVerifyPickup();
  const [orderId, setOrderId] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const err = verify.error instanceof ApiError ? verify.error : null;

  function submit(raw: string) {
    const code = raw.trim();
    if (!/^[0-9]{6}$/.test(code)) {
      setCodeError('Mã nhận hàng gồm đúng 6 chữ số');
      return;
    }
    setCodeError(null);
    verify.mutate(code, {
      onSuccess: (order) => {
        setOrderId(order.orderId);
        if (session) rememberHubOrder(session.user.userId, order.orderId);
        notify('Đã xác thực mã nhận hàng.', 'success');
      },
    });
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Giao hàng cho người mua</h1>
      {!orderId && (
        <>
          <QrScanner manualLabel="Mã nhận hàng 6 số" onResult={submit} />
          {codeError && (
            <p role="alert" className="text-sm text-red-600">
              {codeError}
            </p>
          )}
          {err && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {err.userMessage}
            </p>
          )}
        </>
      )}
      {orderId && (
        <HubOrderCard orderId={orderId} pollMs={POLL_MS}>
          {(o) => (
            <PickupResult
              order={o}
              onAnother={() => {
                setOrderId(null);
                verify.reset();
              }}
            />
          )}
        </HubOrderCard>
      )}
    </div>
  );
}

function PickupResult({ order, onAnother }: { order: Order; onAnother: () => void }) {
  const label = useSealLabel(order.orderId, order.status === 'INSPECTING');
  return (
    <section aria-label="Kết quả giao hàng" className="flex flex-col gap-3">
      {order.status === 'INSPECTING' && (
        <>
          {label.data && (
            <p className="rounded-lg bg-sky-50 p-3 text-base">
              Lấy hàng ở ngăn <b>{label.data.slotCode}</b>, phá tem và đưa ra bàn thử.
            </p>
          )}
          <Countdown deadline={order.inspectionDeadline} label="Người mua kiểm tra, còn" />
          <p className="text-sm text-slate-600">
            15 phút kiểm tra và 5 phút quyết định. Hết giờ hệ thống tự coi là đồng ý nhận hàng.
            Trang tự cập nhật khi người mua trả lời.
          </p>
        </>
      )}
      {(order.status === 'HOLDING' || order.status === 'COMPLETED') && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 font-medium text-emerald-800">
          Người mua đã đồng ý nhận hàng.{' '}
          {order.status === 'HOLDING' ? 'Đơn vào giai đoạn bảo đảm 24 giờ.' : 'Đơn đã hoàn tất.'}
        </p>
      )}
      {order.status === 'DISPUTED' && (
        <div role="alert" className="flex flex-col gap-2 rounded-lg bg-red-50 p-3 text-red-800">
          <p className="font-medium">
            Người mua từ chối nhận hàng. Hãy nhận lại hàng và lập biên bản.
          </p>
          <Link
            to={`/hub/incidents/${order.orderId}?type=BUYER_REJECT_INSPECTION`}
            className="inline-flex min-h-14 items-center justify-center rounded-xl bg-red-600 px-4 font-semibold text-white"
          >
            Lập biên bản từ chối
          </Link>
        </div>
      )}
      <button type="button" onClick={onAnother} className="min-h-11 text-sm underline">
        Giao đơn khác
      </button>
    </section>
  );
}
