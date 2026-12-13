import { Link } from 'react-router-dom';
import { useSession } from '@/shared/api/session';
import { OfferPanel } from '@/features/offers/OfferPanel';
import type { Listing } from './constants';

/** Khu vực hành động của người mua trên trang chi tiết: khách thì mời đăng nhập, USER thì thương lượng. */
export function OfferAction({ listing }: { listing: Listing }) {
  const session = useSession();
  if (!session) {
    return (
      <Link
        to={`/login?next=${encodeURIComponent(`/listings/${listing.listingId}`)}`}
        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white"
      >
        Đăng nhập để gửi đề xuất giá
      </Link>
    );
  }
  if (session.user.role !== 'USER') return null;
  return <OfferPanel listing={listing} />;
}
