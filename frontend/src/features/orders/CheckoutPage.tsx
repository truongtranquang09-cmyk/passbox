import { PASSBOX_CONSTANTS } from '@passbox/contracts/constants';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { getLocationState } from '@/shared/lib/geo';
import { releaseKey } from '@/shared/lib/idempotency';
import { formatVnd } from '@/shared/lib/money';
import { ORDER_STATUS_LABEL } from '@/shared/lib/orderStatus';
import { formatDistance } from '@/shared/lib/geo';
import { Button } from '@/shared/ui/Button';
import { Countdown } from '@/shared/ui/Countdown';
import { ConfirmDialog } from '@/shared/ui/Dialog';
import { MoneyBreakdown } from '@/shared/ui/MoneyBreakdown';
import { QrDisplay } from '@/shared/ui/QrDisplay';
import { Stepper } from '@/shared/ui/Stepper';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { useToast } from '@/shared/ui/toast';
import { useHubs, useListing } from '@/features/listings/hooks';
import { useMyOffers } from '@/features/offers/hooks';
import type { Offer } from '@/features/offers/constants';
import { useWallet } from '@/features/wallet/hooks';
import {
  useCancelOrder,
  useCreateOrder,
  useMyOrders,
  useOrder,
  usePayOrder,
  type HandoverType,
  type PaymentMethod,
} from './hooks';

const STEPS = ['Giao nhận', 'Xác nhận', 'Phiếu đặt hàng', 'Thanh toán'] as const;
const POLL_MS = 4000;
const HUB_RADIUS_KM = PASSBOX_CONSTANTS.SEARCH.MAX_RADIUS_KM;

function Panel({ tone, children }: { tone: 'warn' | 'error' | 'info'; children: React.ReactNode }) {
  const cls = {
    warn: 'bg-amber-50 text-amber-900',
    error: 'bg-red-50 text-red-800',
    info: 'bg-sky-50 text-sky-900',
  }[tone];
  return (
    <div role="alert" className={`flex flex-col gap-2 rounded-lg p-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}

/** /checkout/:offerId: giao nhận → xác nhận (tạo đơn) → phiếu đặt hàng → thanh toán. */
export function CheckoutPage() {
  const { offerId = '' } = useParams();
  const offers = useMyOffers('BUYER');
  const orders = useMyOrders('BUYER');
  const offer = offers.data?.items.find((o) => o.offerId === offerId);
  // Đơn đã tạo trước đó cho đề xuất này (kể cả sau khi tải lại trang) lấy từ server; đơn đã hủy thì bỏ qua.
  const existing = orders.data?.items.find(
    (o) => o.offerId === offerId && o.status !== 'CANCELLED',
  );
  const [createdId, setCreatedId] = useState<string | null>(null);
  const orderId = createdId ?? existing?.orderId;
  const [showPay, setShowPay] = useState(false);
  const loading = offers.isPending || orders.isPending;
  const error = offers.error ?? orders.error;

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Đặt hàng</h1>
      <Stepper steps={STEPS} current={orderId ? (showPay ? 3 : 2) : 0} />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void offers.refetch();
            void orders.refetch();
          }}
        />
      ) : !offer ? (
        <Panel tone="error">
          <p>Không tìm thấy đề xuất giá này trong tài khoản của bạn.</p>
          <Link to="/offers" className="underline">
            Xem đề xuất của tôi
          </Link>
        </Panel>
      ) : orderId ? (
        <OrderSteps orderId={orderId} showPay={showPay} onContinue={() => setShowPay(true)} />
      ) : (
        <ChooseAndConfirm offer={offer} onCreated={setCreatedId} />
      )}
    </div>
  );
}

function ChooseAndConfirm({
  offer,
  onCreated,
}: {
  offer: Offer;
  onCreated: (orderId: string) => void;
}) {
  const session = useSession();
  const listing = useListing(offer.listingId, { silent: true });
  const create = useCreateOrder();
  const [handover, setHandover] = useState<HandoverType>('HUB');
  const [hubId, setHubId] = useState<string | null>(null);
  const [p2pAck, setP2pAck] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [p2pBlocked, setP2pBlocked] = useState(false);
  const pos = listing.data?.location ?? getLocationState().pos;
  const hubs = useHubs(pos, HUB_RADIUS_KM, listing.data?.sizeClass);
  const apiError = create.error instanceof ApiError ? create.error : null;
  const hubItems = (hubs.data?.items ?? []).filter((h) => h.status === 'ACTIVE' && h.freeSlots > 0);

  const canContinue = handover === 'HUB' ? hubId !== null : p2pAck && !p2pBlocked;

  function submit() {
    create.mutate(
      { offerId: offer.offerId, handoverType: handover, ...(handover === 'HUB' && hubId ? { hubId } : {}) },
      {
        onSuccess: (res) => onCreated(res.orderId),
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'P2P_NOT_ALLOWED') {
            setP2pBlocked(true);
            setHandover('HUB');
            setConfirming(false);
          }
        },
      },
    );
  }

  const lowScore =
    (session?.user.creditScore ?? 100) < PASSBOX_CONSTANTS.CREDIT.MIN_SCORE_THRESHOLD;

  if (
    apiError &&
    ['LISTING_RESERVED', 'OFFER_EXPIRED', 'DUPLICATE', 'INVALID_TRANSITION'].includes(apiError.code)
  ) {
    return (
      <Panel tone="error">
        <p>{apiError.userMessage}</p>
        {apiError.code === 'OFFER_EXPIRED' || apiError.code === 'INVALID_TRANSITION' ? (
          <p>Đề xuất có thể chưa được người bán chấp nhận, hoặc đã quá hạn đặt hàng 2 giờ.</p>
        ) : null}
        {offer ? (
          <Link to={`/listings/${offer.listingId}`} className="underline">
            Quay lại tin đăng
          </Link>
        ) : (
          <Link to="/" className="underline">
            Về trang tìm kiếm
          </Link>
        )}
      </Panel>
    );
  }

  return (
    <>
      {listing.data && (
        <section aria-label="Món hàng" className="rounded-xl border border-slate-200 p-3 text-sm">
          <p className="font-medium">{listing.data.title}</p>
          {offer && (
            <p className="text-slate-600">
              Giá thỏa thuận: {formatVnd(offer.price)} (chưa gồm phí sàn và VAT)
            </p>
          )}
        </section>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-semibold">Hình thức giao nhận</legend>

        <label className="flex min-h-11 items-start gap-2 rounded-xl border border-slate-200 p-3 text-sm">
          <input
            type="radio"
            name="handover"
            checked={handover === 'HUB'}
            onChange={() => setHandover('HUB')}
          />
          <span>
            <b>Qua Hub (khuyên dùng)</b>
            <br />
            Hàng gửi tại Trạm Hub, bạn kiểm tra tại chỗ trước khi nhận; đồ điện tử có 24 giờ bảo đảm
            lỗi ẩn.
          </span>
        </label>

        {handover === 'HUB' && (
          <div className="flex flex-col gap-2 pl-6">
            {hubs.isPending ? (
              <p className="text-sm text-slate-500">Đang tìm Hub…</p>
            ) : hubItems.length === 0 ? (
              <p className="text-sm text-slate-600">
                Chưa có Hub còn ngăn phù hợp trong {HUB_RADIUS_KM} km. Bạn có thể chọn giao trực
                tiếp (P2P).
              </p>
            ) : (
              <ul className="flex flex-col gap-2" aria-label="Chọn Hub">
                {hubItems.map((h) => (
                  <li key={h.hubId}>
                    <label className="flex min-h-11 items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm">
                      <input
                        type="radio"
                        name="hub"
                        checked={hubId === h.hubId}
                        onChange={() => setHubId(h.hubId)}
                      />
                      <span>
                        <b>{h.name}</b>
                        <br />
                        {h.address}
                        <br />
                        <span className="text-xs text-slate-500">
                          Mở cửa {h.openingHours} · Còn {h.freeSlots}/{h.totalSlots} ngăn
                          {formatDistance(h.distanceMeters)
                            ? ` · ${formatDistance(h.distanceMeters)}`
                            : ''}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <label
          className={`flex min-h-11 items-start gap-2 rounded-xl border p-3 text-sm ${p2pBlocked ? 'border-slate-200 bg-slate-50 text-slate-400' : 'border-slate-200'}`}
        >
          <input
            type="radio"
            name="handover"
            disabled={p2pBlocked}
            checked={handover === 'P2P'}
            onChange={() => setHandover('P2P')}
          />
          <span>
            <b>Giao trực tiếp (P2P)</b>
            <br />
            Bạn và người bán tự hẹn gặp.
          </span>
        </label>

        {p2pBlocked && (
          <Panel tone="warn">
            <p>
              {apiError?.userMessage ?? 'Một bên dưới 50 điểm tín nhiệm nên không được giao P2P.'}
            </p>
            <p>Hãy chọn giao qua Hub.</p>
          </Panel>
        )}
        {!p2pBlocked && lowScore && (
          <p className="text-xs text-amber-800">
            Điểm tín nhiệm của bạn dưới 50 nên có thể không được giao P2P; hệ thống sẽ kiểm tra khi
            đặt hàng.
          </p>
        )}

        {handover === 'P2P' && !p2pBlocked && (
          <div className="flex flex-col gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <p role="note">
              <b>Lưu ý khi giao P2P:</b> không có bảo đảm lỗi ẩn 24 giờ. Hạn gặp mặt là 48 giờ kể từ
              khi ký quỹ. Sau khi bạn quét mã QR của người bán, tiền được giải ngân ngay và{' '}
              <b>không thể khiếu nại hoàn tiền</b>.
            </p>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={p2pAck}
                onChange={(e) => setP2pAck(e.target.checked)}
              />
              Tôi đã hiểu và chấp nhận các điều kiện trên
            </label>
          </div>
        )}
      </fieldset>

      {apiError && !['P2P_NOT_ALLOWED'].includes(apiError.code) && (
        <Panel tone="error">
          <p>{apiError.userMessage}</p>
          {apiError.code === 'KYC_REQUIRED' && (
            <Link to="/kyc" className="underline">
              Xác thực ngay
            </Link>
          )}
        </Panel>
      )}

      <Button disabled={!canContinue} onClick={() => setConfirming(true)}>
        Tiếp tục
      </Button>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Xác nhận đặt hàng"
        description={`Khi xác nhận, hệ thống tạo đơn và giữ tin cho bạn trong 15 phút. Quá hạn chưa thanh toán, đơn tự hủy. Giao nhận: ${handover === 'HUB' ? 'qua Hub' : 'trực tiếp (P2P)'}.`}
        confirmLabel="Xác nhận đặt hàng"
        loading={create.isPending}
        onConfirm={submit}
      />
    </>
  );
}

function OrderSteps({
  orderId,
  showPay,
  onContinue,
}: {
  orderId: string;
  showPay: boolean;
  onContinue: () => void;
}) {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [method, setMethod] = useState<PaymentMethod>('WALLET');
  const [qrExpired, setQrExpired] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const pay = usePayOrder(orderId);
  const cancel = useCancelOrder(orderId);
  const wallet = useWallet();
  const qr = pay.data && pay.data.status === 'PENDING' && pay.data.qrContent ? pay.data : null;
  const order = useOrder(orderId, qr && !qrExpired ? POLL_MS : false);
  const status = order.data?.status;

  useEffect(() => {
    if (status && status !== 'PENDING_PAYMENT' && status !== 'CANCELLED') {
      notify('Đã ký quỹ thành công.', 'success');
      void navigate(`/orders/${orderId}`, { replace: true });
    }
  }, [status, orderId, navigate, notify]);

  if (order.isPending) return <LoadingState />;
  if (order.isError) return <ErrorState error={order.error} onRetry={() => void order.refetch()} />;
  const o = order.data;

  if (o.status === 'CANCELLED') {
    return (
      <Panel tone="info">
        <p>Đơn đã bị hủy hoặc quá hạn thanh toán. Tin đăng được mở lại cho người khác.</p>
        <Link to={`/listings/${o.listingId}`} className="underline">
          Quay lại tin đăng
        </Link>
      </Panel>
    );
  }
  if (o.status !== 'PENDING_PAYMENT') return <LoadingState label="Đang chuyển tới đơn hàng…" />;

  const payError = pay.error instanceof ApiError ? pay.error : null;
  const insufficient = payError?.code === 'INSUFFICIENT_BALANCE';

  return (
    <>
      <section aria-label="Phiếu đặt hàng" className="flex flex-col gap-2">
        <h2 className="font-semibold">Phiếu đặt hàng</h2>
        <p className="text-sm text-slate-600">
          Mã đơn: <code>{o.orderId}</code> · {ORDER_STATUS_LABEL[o.status]} · Giao nhận:{' '}
          {o.handoverType === 'HUB' ? 'qua Hub' : 'trực tiếp (P2P)'}
        </p>
        <MoneyBreakdown
          agreedPrice={o.agreedPrice}
          platformFee={o.platformFee}
          vat={o.vat}
          totalAmount={o.totalAmount}
        />
        <Countdown
          deadline={o.paymentExpiresAt}
          label="Hạn thanh toán"
          onExpire={() => void order.refetch()}
        />
      </section>

      {!showPay ? (
        <div className="flex gap-2">
          <Button className="flex-1" onClick={onContinue}>
            Tiếp tục thanh toán
          </Button>
          <Button variant="secondary" onClick={() => setCancelOpen(true)}>
            Hủy đơn
          </Button>
        </div>
      ) : (
        <section aria-label="Thanh toán" className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">Phương thức thanh toán</legend>
            <label className="flex min-h-11 items-start gap-2 rounded-xl border border-slate-200 p-3 text-sm">
              <input
                type="radio"
                name="method"
                checked={method === 'WALLET'}
                onChange={() => setMethod('WALLET')}
              />
              <span>
                <b>Ví PassBox</b>
                <br />
                {wallet.data
                  ? `Khả dụng: ${formatVnd(wallet.data.availableBalance)}`
                  : 'Đang tải số dư…'}
              </span>
            </label>
            <label className="flex min-h-11 items-start gap-2 rounded-xl border border-slate-200 p-3 text-sm">
              <input
                type="radio"
                name="method"
                checked={method === 'QR'}
                onChange={() => setMethod('QR')}
              />
              <span>
                <b>Quét mã VietQR</b>
                <br />
                Chuyển khoản bằng ứng dụng ngân hàng.
              </span>
            </label>
          </fieldset>

          {insufficient && (
            <Panel tone="warn">
              <p>{payError?.userMessage}</p>
              <div className="flex flex-wrap gap-3">
                <Link to="/wallet" className="underline">
                  Nạp tiền vào ví
                </Link>
                <button type="button" className="underline" onClick={() => setMethod('QR')}>
                  Thanh toán bằng QR
                </button>
              </div>
            </Panel>
          )}
          {payError && !insufficient && (
            <Panel tone="error">
              <p>{payError.userMessage}</p>
            </Panel>
          )}

          {qr && !qrExpired ? (
            <div className="flex flex-col items-center gap-2">
              <QrDisplay
                value={qr.qrContent!}
                caption={`Quét để thanh toán ${formatVnd(qr.amount)}`}
              />
              <Countdown
                deadline={qr.expiresAt}
                label="Mã hết hạn sau"
                onExpire={() => setQrExpired(true)}
              />
              <p className="text-xs text-slate-500">
                Trang sẽ tự chuyển khi ngân hàng báo đã nhận tiền.
              </p>
            </div>
          ) : (
            <Button
              loading={pay.isPending}
              onClick={() => {
                // Mã QR cũ đã hết hạn thì cần khóa mới để server tạo mã mới.
                if (qrExpired) releaseKey(`pay:${orderId}:${method}`);
                setQrExpired(false);
                pay.mutate(method);
              }}
            >
              {method === 'WALLET' ? `Thanh toán ${formatVnd(o.totalAmount)} từ ví` : 'Tạo mã QR'}
            </Button>
          )}
          {qrExpired && (
            <p role="status" className="text-sm text-amber-800">
              Mã QR đã hết hạn. Tạo mã mới để thanh toán.
            </p>
          )}
          <Button variant="secondary" onClick={() => setCancelOpen(true)}>
            Hủy đơn
          </Button>
        </section>
      )}

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Hủy đơn hàng?"
        description="Đơn chưa thanh toán sẽ bị hủy và tin đăng được mở lại."
        confirmLabel="Hủy đơn"
        danger
        loading={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(undefined, {
            onSuccess: () => setCancelOpen(false),
            onError: () => setCancelOpen(false),
          })
        }
      />
      {cancel.error instanceof ApiError && (
        <Panel tone="error">
          <p>{cancel.error.userMessage}</p>
        </Panel>
      )}
    </>
  );
}
