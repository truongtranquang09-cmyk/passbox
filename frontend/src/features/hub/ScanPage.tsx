import { Link, useSearchParams } from 'react-router-dom';
import { HubOrderCard } from './HubOrderCard';
import { HubOrdersBoard } from './HubOrdersBoard';
import { OrderLookup, RecentOrders } from './OrderLookup';

const btn =
  'inline-flex min-h-14 w-full items-center justify-center rounded-xl px-4 text-base font-semibold text-white';

/** /hub: quét hoặc nhập mã đơn, xem tóm tắt và chọn thao tác phù hợp với trạng thái. */
export function ScanPage() {
  const [params, setParams] = useSearchParams();
  const orderId = params.get('order');
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Bảng điều phối Hub</h1>
      <HubOrdersBoard />
      <h2 className="mt-2 text-lg font-semibold">Tra cứu đơn</h2>
      <OrderLookup onFound={(id) => setParams({ order: id })} />
      {orderId ? (
        <HubOrderCard orderId={orderId}>
          {(o) => (
            <div className="flex flex-col gap-2">
              {o.status === 'ESCROWED' && (
                <Link to={`/hub/check-in/${o.orderId}`} className={`${btn} bg-emerald-700`}>
                  Nhập kho
                </Link>
              )}
              {o.status === 'STORED' && (
                <>
                  <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-900">
                    Đơn đã nhập kho. Khi người mua đến, dùng mục Giao khách để nhập mã nhận hàng.
                  </p>
                  <Link to="/hub/pickup" className={`${btn} bg-sky-700`}>
                    Giao khách
                  </Link>
                </>
              )}
              {o.status === 'RETURNING' && (
                <Link to={`/hub/returns?order=${o.orderId}`} className={`${btn} bg-amber-700`}>
                  Trả hàng cho người bán
                </Link>
              )}
              {!['ESCROWED', 'STORED', 'RETURNING'].includes(o.status) && (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  Đơn ở trạng thái này chưa có thao tác nhập kho hay trả hàng.
                </p>
              )}
              <Link
                to={`/hub/incidents/${o.orderId}`}
                className="text-center text-sm text-slate-700 underline"
              >
                Lập biên bản sự cố
              </Link>
            </div>
          )}
        </HubOrderCard>
      ) : (
        <RecentOrders to={(id) => `/hub?order=${id}`} empty="Chưa tra cứu đơn nào." />
      )}
    </div>
  );
}
