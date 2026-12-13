import { useNavigate } from 'react-router-dom';
import { useSession } from '@/shared/api/session';
import { ORDER_STATUS_LABEL } from '@/shared/lib/orderStatus';
import { QrScanner } from '@/shared/ui/QrScanner';
import { useOrder } from '@/features/orders/hooks';
import { extractOrderId, rememberHubOrder, useRecentHubOrders } from './recent';

/** Quét hoặc nhập mã đơn rồi chuyển tới đường dẫn đích. Mã được lưu vào danh sách tra cứu gần đây. */
export function OrderLookup({
  onFound,
  label = 'Nhập mã đơn',
}: {
  onFound: (orderId: string) => void;
  label?: string;
}) {
  const session = useSession();
  return (
    <QrScanner
      manualLabel={label}
      onResult={(text) => {
        const id = extractOrderId(text);
        if (session) rememberHubOrder(session.user.userId, id);
        onFound(id);
      }}
    />
  );
}

function RecentRow({
  orderId,
  to,
  only,
}: {
  orderId: string;
  to: (id: string) => string;
  only?: string;
}) {
  const navigate = useNavigate();
  const order = useOrder(orderId);
  if (order.isPending) return <li className="h-12 animate-pulse rounded-lg bg-slate-100" />;
  if (order.isError) return null;
  if (only && order.data.status !== only) return null;
  return (
    <li>
      <button
        type="button"
        onClick={() => void navigate(to(orderId))}
        className="flex min-h-14 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 text-left"
      >
        <span className="font-medium">{orderId}</span>
        <span className="text-sm text-slate-600">{ORDER_STATUS_LABEL[order.data.status]}</span>
      </button>
    </li>
  );
}

/** Đơn đã tra cứu gần đây; `only` lọc theo trạng thái (ví dụ RETURNING). */
export function RecentOrders({
  to,
  only,
  empty,
}: {
  to: (id: string) => string;
  only?: string;
  empty?: string;
}) {
  const session = useSession();
  const ids = useRecentHubOrders(session?.user.userId ?? '');
  if (ids.length === 0) {
    return empty ? <p className="text-sm text-slate-500">{empty}</p> : null;
  }
  return (
    <section aria-label="Đơn tra cứu gần đây" className="flex flex-col gap-2">
      <h2 className="font-semibold">Đơn tra cứu gần đây</h2>
      <ul className="flex flex-col gap-2">
        {ids.map((id) => (
          <RecentRow key={id} orderId={id} to={to} {...(only ? { only } : {})} />
        ))}
      </ul>
    </section>
  );
}
