import type { ReactNode } from 'react';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { ORDER_STATUS_LABEL } from '@/shared/lib/orderStatus';
import { Countdown } from '@/shared/ui/Countdown';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { useListing } from '@/features/listings/hooks';
import { useOrder, type Order } from '@/features/orders/hooks';
import { formatDateTime } from '@/shared/lib/time';

/**
 * Tóm tắt đơn cho nhân viên Hub (GET /orders/{id} cho phép HUB_STAFF). Chỉ cho thao tác khi đơn thuộc Hub của
 * nhân viên; kiểm tra này chỉ để ẩn giao diện, server vẫn trả FORBIDDEN nếu sai.
 */
export function HubOrderCard({
  orderId,
  pollMs = false,
  children,
}: {
  orderId: string;
  pollMs?: number | false;
  children?: (order: Order) => ReactNode;
}) {
  const session = useSession();
  const order = useOrder(orderId, pollMs);
  const listing = useListing(order.data?.listingId, { silent: true });

  if (order.isPending) return <LoadingState />;
  if (order.isError) {
    const forbidden = order.error instanceof ApiError && order.error.code === 'FORBIDDEN';
    return (
      <div className="flex flex-col gap-2">
        <ErrorState error={order.error} onRetry={() => void order.refetch()} />
        {forbidden && <p className="text-sm text-slate-600">Đơn này không thuộc Hub của bạn.</p>}
      </div>
    );
  }
  const o = order.data;
  const myHub = session?.user.hubId;
  const foreign = !!myHub && !!o.hubId && o.hubId !== myHub;

  return (
    <div className="flex flex-col gap-3">
      <section
        aria-label="Tóm tắt đơn"
        className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-lg font-semibold">{o.orderId}</p>
          <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-800">
            {ORDER_STATUS_LABEL[o.status]}
          </span>
        </div>
        {listing.data && (
          <>
            <p className="font-medium">{listing.data.title}</p>
            {listing.data.imageUrls && listing.data.imageUrls.length > 0 && (
              <ul aria-label="Ảnh đăng bán" className="flex gap-2 overflow-x-auto">
                {listing.data.imageUrls.map((u) => (
                  <li
                    key={u}
                    className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100"
                  >
                    <img src={u} alt="Ảnh đăng bán" className="h-full w-full object-cover" />
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-slate-600">
              Cỡ {listing.data.sizeClass} · Hao mòn {listing.data.wearPercent}% · Phụ kiện:{' '}
              {listing.data.accessories}
            </p>
          </>
        )}
        {o.status === 'ESCROWED' && o.sellerDeadline && (
          <Countdown deadline={o.sellerDeadline} label="Hạn người bán gửi hàng" />
        )}
        {o.status === 'STORED' && o.buyerDeadline && (
          <p className="text-sm text-slate-600">
            Hạn người mua nhận hàng: {formatDateTime(o.buyerDeadline)}
          </p>
        )}
      </section>
      {foreign ? (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          Đơn này thuộc Hub khác ({o.hubId}), bạn không thao tác được.
        </p>
      ) : (
        children?.(o)
      )}
    </div>
  );
}
