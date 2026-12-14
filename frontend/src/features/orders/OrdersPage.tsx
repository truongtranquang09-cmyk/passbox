import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '@/shared/api/session';
import { formatVnd } from '@/shared/lib/money';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/States';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { useListing } from '@/features/listings/hooks';
import { useMyOrders, type Order, type OrderRole } from './hooks';
import { tabOf, type OrderTab } from './panelMap';

const ROLES: { key: OrderRole; label: string }[] = [
  { key: 'BUYER', label: 'Tôi mua' },
  { key: 'SELLER', label: 'Tôi bán' },
];

const TABS: { key: OrderTab; label: string }[] = [
  { key: 'ACTIVE', label: 'Đang xử lý' },
  { key: 'DONE', label: 'Hoàn tất' },
  { key: 'CLOSED', label: 'Đã hủy / hoàn tiền' },
];

function OrderRow({ order, role }: { order: Order; role: OrderRole }) {
  const listing = useListing(order.listingId, { silent: true });
  return (
    <li>
      <Link
        to={`/orders/${order.orderId}`}
        className="flex min-h-11 flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="font-medium">{listing.data?.title ?? order.orderId}</span>
          <StatusBadge status={order.status} />
        </div>
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${role === 'BUYER' ? 'bg-sky-50 text-sky-800' : 'bg-violet-50 text-violet-800'}`}
          >
            {role === 'BUYER' ? 'Mua' : 'Bán'}
          </span>
          <span className="tabular-nums">
            {formatVnd(role === 'BUYER' ? order.totalAmount : order.agreedPrice)}
          </span>
        </div>
      </Link>
    </li>
  );
}

/**
 * /orders: danh sách đơn của chính người gọi từ GET /orders. Người mua thấy tổng phải trả, người bán thấy
 * giá thỏa thuận; tab chỉ lọc theo trạng thái server trả về.
 */
export function OrdersPage() {
  const session = useSession();
  const userId = session?.user.userId ?? '';
  const [role, setRole] = useState<OrderRole>('BUYER');
  const [tab, setTab] = useState<OrderTab>('ACTIVE');
  const orders = useMyOrders(role);
  const rows = (orders.data?.items ?? [])
    .filter((o) => (role === 'BUYER' ? o.buyerId === userId : o.sellerId === userId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const shown = rows.filter((o) => tabOf(o.status) === tab);

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Đơn hàng của tôi</h1>

      <div role="tablist" aria-label="Vai trò" className="flex gap-1">
        {ROLES.map((r) => (
          <button
            key={r.key}
            role="tab"
            aria-selected={role === r.key}
            onClick={() => setRole(r.key)}
            className={`min-h-11 flex-1 rounded-full px-4 text-sm font-medium ${role === r.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div role="tablist" aria-label="Lọc đơn" className="flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-medium ${tab === t.key ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {t.label} ({rows.filter((o) => tabOf(o.status) === t.key).length})
          </button>
        ))}
      </div>

      {orders.isPending ? (
        <LoadingState />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState
          title={
            rows.length === 0
              ? role === 'BUYER'
                ? 'Bạn chưa có đơn mua nào'
                : 'Bạn chưa có đơn bán nào'
              : 'Không có đơn trong mục này'
          }
        />
      ) : (
        <ul aria-label="Danh sách đơn" className="flex flex-col gap-2">
          {shown.map((o) => (
            <OrderRow key={o.orderId} order={o} role={role} />
          ))}
        </ul>
      )}
    </div>
  );
}
