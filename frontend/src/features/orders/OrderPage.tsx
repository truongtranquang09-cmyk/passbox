import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSession } from '@/shared/api/session';
import { useQueryClient } from '@tanstack/react-query';
import { Countdown } from '@/shared/ui/Countdown';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { useOrderEvents } from '@/shared/ws/useOrderEvents';
import { useListing } from '@/features/listings/hooks';
import { useOrder, type Order } from './hooks';
import {
  DisputeLinks,
  HubInfoBlock,
  InspectBlock,
  Note,
  P2pQrBlock,
  P2pScanBlock,
  PickupCodeBlock,
  ResultBlock,
  StorageWarning,
} from './OrderBlocks';
import { panelCell, roleOf, type OrderRole, type PanelAction } from './panelMap';
import { rememberOrder } from './store';

/** Một khối giao diện cho mỗi hành động trong bảng ánh xạ (panelMap). */
function renderAction(a: PanelAction, order: Order, role: OrderRole) {
  switch (a) {
    case 'PAY':
      return (
        <Link
          key={a}
          to={`/checkout/${order.offerId}`}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white"
        >
          Tiếp tục thanh toán
        </Link>
      );
    case 'HUB_INFO':
      return <HubInfoBlock key={a} order={order} />;
    case 'P2P_QR':
      return <P2pQrBlock key={a} order={order} />;
    case 'P2P_SCAN':
      return <P2pScanBlock key={a} order={order} />;
    case 'PICKUP_CODE':
      return <PickupCodeBlock key={a} order={order} />;
    case 'STORAGE_WARNING':
      return <StorageWarning key={a} order={order} />;
    case 'INSPECT_DECISION':
      return <InspectBlock key={a} order={order} />;
    case 'DISPUTE_OPEN':
      return <DisputeLinks key={a} order={order} mode="open" />;
    case 'DISPUTE_VIEW':
      return <DisputeLinks key={a} order={order} mode="view" />;
    case 'RESULT':
      return <ResultBlock key={a} order={order} role={role} />;
    case 'REVIEW':
      return (
        <Link
          key={a}
          to={`/orders/${order.orderId}/review`}
          className="inline-flex min-h-11 items-center text-sm text-emerald-700 underline"
        >
          Đánh giá giao dịch
        </Link>
      );
  }
}

/** Nội dung và hành động của đơn theo (trạng thái, vai trò, hình thức giao nhận): xem panelMap.ts. */
export function OrderStatusPanel({
  order,
  role,
  onExpire,
}: {
  order: Order;
  role: OrderRole;
  onExpire: () => void;
}) {
  const cell = panelCell(order.status, role, order.handoverType);
  const deadline = cell.deadline ? order[cell.deadline.field] : null;
  return (
    <section aria-label="Trạng thái đơn" className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">{cell.title}</h2>
        {cell.hint && <p className="text-sm text-slate-600">{cell.hint}</p>}
      </div>
      {cell.deadline && deadline && (
        <Countdown deadline={deadline} label={cell.deadline.label} onExpire={onExpire} />
      )}
      {cell.actions.map((a) => renderAction(a, order, role))}
    </section>
  );
}

/** /orders/:id */
export function OrderPage() {
  const { id = '' } = useParams();
  const session = useSession();
  const userId = session?.user.userId ?? '';
  const queryClient = useQueryClient();
  const order = useOrder(id);
  const listing = useListing(order.data?.listingId, { silent: true });
  const data = order.data;
  const role = data ? roleOf(data, userId) : null;

  // Làm mới đã do WsProvider lo; ở đây chỉ để trang chủ động theo dõi đơn đang xem.
  useOrderEvents(id, () => undefined);

  useEffect(() => {
    if (data && role && userId) {
      rememberOrder(userId, data.orderId, role === 'BUYER' ? data.offerId : undefined);
    }
  }, [data, role, userId]);

  if (order.isPending) return <LoadingState />;
  if (order.isError) {
    return (
      <div className="p-4">
        <ErrorState error={order.error} onRetry={() => void order.refetch()} />
      </div>
    );
  }
  if (!data || !role) {
    return (
      <div className="p-4">
        <Note tone="error">
          <p>Bạn không phải người mua hay người bán của đơn này.</p>
          <Link to="/orders" className="underline">
            Về danh sách đơn
          </Link>
        </Note>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <header className="flex flex-col gap-1">
        <Link to="/orders" className="min-h-11 py-2 text-sm text-slate-600 underline">
          ← Đơn hàng của tôi
        </Link>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-semibold">{listing.data?.title ?? `Đơn ${data.orderId}`}</h1>
          <StatusBadge status={data.status} />
        </div>
        <p className="text-sm text-slate-600">
          Mã đơn <code>{data.orderId}</code> · Bạn là {role === 'BUYER' ? 'người mua' : 'người bán'}{' '}
          · {data.handoverType === 'HUB' ? 'Giao qua Hub' : 'Giao trực tiếp (P2P)'}
        </p>
      </header>
      <OrderStatusPanel
        order={data}
        role={role}
        onExpire={() => void queryClient.invalidateQueries({ queryKey: ['order', id] })}
      />
    </div>
  );
}
