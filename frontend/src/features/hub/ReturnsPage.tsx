import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { formatVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/Dialog';
import { useToast } from '@/shared/ui/toast';
import { formatDateTime } from '@/shared/lib/time';
import type { Order } from '@/features/orders/hooks';
import { useReturnToSeller } from './hooks';
import { HubOrderCard } from './HubOrderCard';
import { OrderLookup, RecentOrders } from './OrderLookup';

/**
 * /hub/returns (UC25). Contract không có danh sách đơn RETURNING, nên nhân viên quét hoặc nhập mã;
 * danh sách bên dưới chỉ gồm các đơn RETURNING trong số đơn đã tra cứu gần đây.
 */
export function ReturnsPage() {
  const [params, setParams] = useSearchParams();
  const orderId = params.get('order');
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Trả hàng cho người bán</h1>
      <OrderLookup onFound={(id) => setParams({ order: id })} />
      {orderId ? (
        <HubOrderCard orderId={orderId}>{(o) => <ReturnAction order={o} />}</HubOrderCard>
      ) : (
        <RecentOrders
          to={(id) => `/hub/returns?order=${id}`}
          only="RETURNING"
          empty="Chưa có đơn nào tra cứu gần đây."
        />
      )}
    </div>
  );
}

function ReturnAction({ order }: { order: Order }) {
  const { notify } = useToast();
  const ret = useReturnToSeller(order.orderId);
  const [open, setOpen] = useState(false);
  const err = ret.error instanceof ApiError ? ret.error : null;

  if (ret.data) {
    return (
      <p role="status" className="rounded-lg bg-emerald-50 p-3 font-medium text-emerald-800">
        Đã trả hàng cho người bán và tất toán đơn.
        {ret.data.storageFee > 0 ? ` Phí lưu kho: ${formatVnd(ret.data.storageFee)}.` : ''}
      </p>
    );
  }
  if (order.status !== 'RETURNING') {
    return (
      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
        Đơn này không ở trạng thái chờ người bán thu hồi nên chưa trả hàng được.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {order.returnDeadline && (
        <p className="text-sm text-slate-600">
          Hạn thu hồi: {formatDateTime(order.returnDeadline)}
        </p>
      )}
      {order.storageFee > 0 && (
        <p className="text-sm">Phí lưu kho đã tính: {formatVnd(order.storageFee)}</p>
      )}
      {err && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {err.userMessage}
        </p>
      )}
      <Button className="min-h-14 text-base" onClick={() => setOpen(true)}>
        Xác nhận trả hàng cho người bán
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Trả hàng cho người bán?"
        description="Chỉ xác nhận khi người bán đã nhận lại hàng. Hệ thống sẽ tất toán phí lưu kho và hoàn tiền người mua."
        confirmLabel="Xác nhận trả hàng"
        loading={ret.isPending}
        onConfirm={() =>
          ret.mutate(undefined, {
            onSuccess: () => {
              notify('Đã trả hàng cho người bán.', 'success');
              setOpen(false);
            },
            onError: () => setOpen(false),
          })
        }
      />
    </div>
  );
}
