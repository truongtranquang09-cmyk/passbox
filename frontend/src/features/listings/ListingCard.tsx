import { Link } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { formatDistance } from '@/shared/lib/geo';
import { formatVnd } from '@/shared/lib/money';
import {
  CATEGORY_LABEL,
  SIZE_LABEL,
  STATUS_LABEL,
  type Listing,
  type ListingStatus,
} from './constants';

const STATUS_TONE: Record<ListingStatus, string> = {
  OPEN: 'bg-emerald-100 text-emerald-800',
  RESERVED: 'bg-amber-100 text-amber-800',
  SOLD: 'bg-slate-200 text-slate-700',
  CLOSED: 'bg-slate-200 text-slate-700',
};

export function ListingStatusBadge({ status }: { status: ListingStatus }) {
  return (
    <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', STATUS_TONE[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}

interface Props {
  listing: Listing;
  selected?: boolean;
  onSelect?: () => void;
}

export function ListingCard({ listing, selected, onSelect }: Props) {
  const distance = formatDistance(listing.distanceMeters);
  const image = listing.imageUrls?.[0];
  return (
    <li
      data-listing-id={listing.listingId}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex gap-3 rounded-xl border bg-white p-3',
        selected ? 'border-amber-500 ring-2 ring-amber-200' : 'border-slate-200',
      )}
      onMouseEnter={onSelect}
    >
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
        {image && <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          to={`/listings/${listing.listingId}`}
          onClick={onSelect}
          className="line-clamp-2 font-medium text-slate-900"
        >
          {listing.title}
        </Link>
        <p className="font-semibold text-emerald-700 tabular-nums">{formatVnd(listing.price)}</p>
        <p className="text-xs text-slate-500">
          {CATEGORY_LABEL[listing.category]} · Hao mòn {listing.wearPercent}% · Cỡ{' '}
          {SIZE_LABEL[listing.sizeClass]}
          {distance ? ` · ${distance}` : ''}
        </p>
        {listing.status !== 'OPEN' && <ListingStatusBadge status={listing.status} />}
      </div>
    </li>
  );
}
