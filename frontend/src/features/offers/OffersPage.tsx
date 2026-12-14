import { Link, useSearchParams } from 'react-router-dom';
import { useSession } from '@/shared/api/session';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/States';
import { useListing } from '@/features/listings/hooks';
import type { Offer, OfferRole } from './constants';
import { useMyOffers } from './hooks';
import { OfferCard } from './OfferPanel';

const ROLES: { key: OfferRole; label: string }[] = [
  { key: 'BUYER', label: 'Đề xuất tôi gửi' },
  { key: 'SELLER', label: 'Đề xuất tôi nhận' },
];

function OfferRow({ offer, userId }: { offer: Offer; userId: string }) {
  const listing = useListing(offer.listingId, { silent: true });
  return (
    <li className="flex flex-col gap-1">
      <Link
        to={`/listings/${offer.listingId}`}
        className="min-h-11 py-2 text-sm font-medium text-slate-900 underline"
      >
        {listing.data?.title ?? `Tin ${offer.listingId}`}
      </Link>
      <OfferCard offer={offer} userId={userId} />
    </li>
  );
}

/**
 * /offers: hộp thư đề xuất giá đọc từ GET /offers. Người bán phản hồi ngay trên thẻ; người mua thấy
 * đề xuất ngược và nút Đặt hàng khi được chấp nhận. Thông báo realtime làm mới danh sách.
 */
export function OffersPage() {
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const role: OfferRole = params.get('role') === 'SELLER' ? 'SELLER' : 'BUYER';
  const offers = useMyOffers(role);
  const userId = session?.user.userId ?? '';
  const items = offers.data?.items ?? [];
  const pending = items.filter((o) => o.status === 'PENDING' && o.responderId === userId).length;

  if (!session) return null;

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Đề xuất giá</h1>
        <p className="text-sm text-slate-600">
          Thương lượng tối đa 3 lượt mỗi bên. Đề xuất có hiệu lực 24 giờ; khi được chấp nhận, người
          mua có 2 giờ để đặt hàng.
        </p>
      </div>

      <div role="tablist" aria-label="Lọc đề xuất" className="flex gap-1 overflow-x-auto">
        {ROLES.map((r) => (
          <button
            key={r.key}
            role="tab"
            aria-selected={role === r.key}
            onClick={() => setParams(r.key === 'BUYER' ? {} : { role: r.key })}
            className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium ${
              role === r.key ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {r.label}
            {r.key === role && pending > 0 && (
              <span
                aria-label={`${pending} đề xuất chờ bạn phản hồi`}
                className={`rounded-full px-1.5 text-xs ${
                  role === r.key ? 'bg-white text-emerald-800' : 'bg-red-600 text-white'
                }`}
              >
                {pending}
              </span>
            )}
          </button>
        ))}
      </div>

      {offers.isPending ? (
        <LoadingState />
      ) : offers.isError ? (
        <ErrorState error={offers.error} onRetry={() => void offers.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title={role === 'BUYER' ? 'Bạn chưa gửi đề xuất nào' : 'Chưa nhận được đề xuất nào'}
          description={
            role === 'BUYER'
              ? 'Mở một tin đăng và gửi đề xuất giá để bắt đầu thương lượng.'
              : 'Khi người mua gửi đề xuất cho tin của bạn, đề xuất sẽ xuất hiện ở đây.'
          }
        />
      ) : (
        <ul aria-label="Danh sách đề xuất" className="flex flex-col gap-4">
          {items.map((offer) => (
            <OfferRow key={offer.offerId} offer={offer} userId={userId} />
          ))}
        </ul>
      )}
    </div>
  );
}
