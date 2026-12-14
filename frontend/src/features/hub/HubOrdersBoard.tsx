import { Link } from 'react-router-dom';
import { formatVnd } from '@/shared/lib/money';
import { useListing } from '@/features/listings/hooks';
import { useHubOrders, type Order, type OrderStatus } from '@/features/orders/hooks';

interface Section {
  status: OrderStatus;
  title: string;
  hint: string;
  action: (orderId: string) => { to: string; label: string };
}

const SECTIONS: Section[] = [
  {
    status: 'ESCROWED',
    title: 'Chờ nhập kho',
    hint: 'Người bán đã ký quỹ và đang mang hàng tới.',
    action: (id) => ({ to: `/hub/check-in/${id}`, label: 'Nhập kho' }),
  },
  {
    status: 'STORED',
    title: 'Đang giữ tại Hub',
    hint: 'Hàng đã vào kho, chờ người mua tới kiểm tra và nhận.',
    action: (id) => ({ to: `/hub?order=${encodeURIComponent(id)}`, label: 'Mở đơn' }),
  },
  {
    status: 'RETURNING',
    title: 'Chờ trả người bán',
    hint: 'Đơn hoàn trả, cần bàn giao lại hàng cho người bán.',
    action: (id) => ({ to: `/hub/returns?order=${encodeURIComponent(id)}`, label: 'Trả hàng' }),
  },
];

function HubOrderRow({ order, action }: { order: Order; action: Section['action'] }) {
  const listing = useListing(order.listingId, { silent: true });
  const a = action(order.orderId);
  return (
    <li className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium">{listing.data?.title ?? order.orderId}</span>
        <span className="tabular-nums text-slate-600">{formatVnd(order.totalAmount)}</span>
      </div>
      <p className="text-xs text-slate-500">
        Mã đơn <code>{order.orderId}</code>
        {order.hubId ? ` · Hub ${order.hubId}` : ''}
      </p>
      <Link to={a.to} className="inline-flex min-h-11 items-center font-medium text-sky-700 underline">
        {a.label}
      </Link>
    </li>
  );
}

function HubOrderSection({ section }: { section: Section }) {
  const orders = useHubOrders(section.status);
  const items = orders.data?.items ?? [];
  return (
    <section aria-label={section.title} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">
          {section.title}{' '}
          <span className="text-sm font-normal text-slate-500">({items.length})</span>
        </h2>
      </div>
      <p className="text-xs text-slate-500">{section.hint}</p>
      {orders.isPending ? (
        <p aria-busy="true" className="h-16 animate-pulse rounded-xl bg-slate-100" />
      ) : orders.isError ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          Không tải được danh sách. Danh sách sẽ tự thử lại.
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Không có đơn nào.</p>
      ) : (
        <ul aria-label={`Danh sách ${section.title.toLowerCase()}`} className="flex flex-col gap-2">
          {items.map((o) => (
            <HubOrderRow key={o.orderId} order={o} action={section.action} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Ba nhóm đơn Hub cần xử lý, tự làm mới mỗi 4 giây (GET /hub/orders theo trạng thái). */
export function HubOrdersBoard() {
  return (
    <div className="flex flex-col gap-6">
      {SECTIONS.map((s) => (
        <HubOrderSection key={s.status} section={s} />
      ))}
    </div>
  );
}
