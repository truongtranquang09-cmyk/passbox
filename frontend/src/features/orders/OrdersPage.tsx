import { useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, unwrap } from '@/shared/api/client';
import { useSession } from '@/shared/api/session';
import { formatVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Field';
import { EmptyState, LoadingState } from '@/shared/ui/States';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { useListing } from '@/features/listings/hooks';
import { orderKey, type Order } from './hooks';
import { roleOf, tabOf, type OrderRole, type OrderTab } from './panelMap';
import { useOrderMemory } from './store';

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
 * /orders. Contract chưa có "đơn của tôi": đọc từng đơn đã nhớ trên thiết bị này bằng GET /orders/{id}.
 * Đơn không thuộc về mình (403/404) bị bỏ qua.
 */
export function OrdersPage() {
  const session = useSession();
  const userId = session?.user.userId ?? '';
  const memory = useOrderMemory(userId);
  const navigate = useNavigate();
  const [tab, setTab] = useState<OrderTab>('ACTIVE');
  const [code, setCode] = useState('');

  const results = useQueries({
    queries: memory.ids.map((id) => ({
      queryKey: orderKey(id),
      meta: { silent: true },
      retry: false,
      queryFn: () => unwrap(api.GET('/orders/{id}', { params: { path: { id } } })),
    })),
  });

  const rows = results
    .flatMap((r) => (r.data ? [r.data] : []))
    .flatMap((o) => {
      const role = roleOf(o, userId);
      return role ? [{ order: o, role }] : [];
    })
    .sort((a, b) => b.order.createdAt.localeCompare(a.order.createdAt));
  const shown = rows.filter((r) => tabOf(r.order.status) === tab);
  const loading = results.some((r) => r.isPending);

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Đơn hàng của tôi</h1>

      <div role="tablist" aria-label="Lọc đơn" className="flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-medium ${tab === t.key ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {t.label} ({rows.filter((r) => tabOf(r.order.status) === t.key).length})
          </button>
        ))}
      </div>

      {loading && rows.length === 0 ? (
        <LoadingState />
      ) : shown.length === 0 ? (
        <EmptyState
          title={
            memory.ids.length === 0
              ? 'Chưa có đơn nào trên thiết bị này'
              : 'Không có đơn trong mục này'
          }
        />
      ) : (
        <ul aria-label="Danh sách đơn" className="flex flex-col gap-2">
          {shown.map((r) => (
            <OrderRow key={r.order.orderId} order={r.order} role={r.role} />
          ))}
        </ul>
      )}

      <details className="rounded-xl border border-slate-200 p-3 text-sm">
        <summary className="min-h-11 cursor-pointer py-2 font-medium">Mở đơn bằng mã đơn</summary>
        <p className="mb-2 text-slate-600">
          Hệ thống chưa có danh sách đơn từ máy chủ, nên đơn xuất hiện ở đây khi bạn tạo đơn, nhận
          thông báo hoặc mở đơn. Nhập mã đơn để mở đơn chưa hiện (ví dụ đơn bạn là người bán).
        </p>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = code.trim();
            if (v) void navigate(`/orders/${encodeURIComponent(v)}`);
          }}
        >
          <div className="min-w-0 flex-1">
            <Input label="Mã đơn" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <Button type="submit" disabled={!code.trim()}>
            Mở
          </Button>
        </form>
      </details>
    </div>
  );
}
