import { useParams, Link } from 'react-router-dom';
import { formatDistance } from '@/shared/lib/geo';
import { formatVnd } from '@/shared/lib/money';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { MapView } from '@/shared/ui/MapView';
import { CATEGORY_LABEL, SIZE_LABEL, requiresSerial, type Listing } from './constants';
import { useHubs, useListing } from './hooks';
import { ListingStatusBadge } from './ListingCard';
import { OfferAction } from './OfferAction';

function Spec({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-medium text-slate-900">{children}</dd>
    </div>
  );
}

function NearbyHubs({ listing }: { listing: Listing }) {
  const hubs = useHubs(listing.location, 3, listing.sizeClass);
  const items = hubs.data?.items ?? [];
  return (
    <section aria-label="Hub gần đây" className="flex flex-col gap-2">
      <h2 className="font-semibold">Hub gần nơi bán</h2>
      {hubs.isPending ? (
        <p className="text-sm text-slate-500">Đang tìm Hub…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-500">
          Chưa có Hub còn ngăn phù hợp cỡ hàng trong 3 km. Bạn vẫn có thể chọn giao trực tiếp (P2P)
          khi đặt hàng.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((h) => (
            <li key={h.hubId} className="rounded-lg border border-slate-200 p-3 text-sm">
              <p className="font-medium">{h.name}</p>
              <p className="text-slate-600">{h.address}</p>
              <p className="text-xs text-slate-500">
                Mở cửa {h.openingHours} · Còn {h.freeSlots}/{h.totalSlots} ngăn
                {formatDistance(h.distanceMeters) ? ` · ${formatDistance(h.distanceMeters)}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ListingDetailPage() {
  const { id } = useParams();
  const query = useListing(id, { silent: true });

  if (query.isPending) return <LoadingState />;
  if (query.isError)
    return (
      <div className="p-4">
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        <Link to="/" className="mt-4 inline-block text-sm text-emerald-700 underline">
          Về trang tìm kiếm
        </Link>
      </div>
    );

  const l = query.data;
  const distance = formatDistance(l.distanceMeters);

  return (
    <article className="flex flex-col gap-4 p-4">
      <header className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-semibold">{l.title}</h1>
          <ListingStatusBadge status={l.status} />
        </div>
        <p className="text-2xl font-bold text-emerald-700 tabular-nums">{formatVnd(l.price)}</p>
        {distance && <p className="text-sm text-slate-500">Cách bạn {distance}</p>}
      </header>

      {l.imageUrls && l.imageUrls.length > 0 && (
        <ul aria-label="Ảnh sản phẩm" className="flex gap-2 overflow-x-auto">
          {l.imageUrls.map((u) => (
            <li key={u} className="h-40 w-40 shrink-0 overflow-hidden rounded-lg bg-slate-100">
              <img src={u} alt="Ảnh sản phẩm" className="h-full w-full object-cover" />
            </li>
          ))}
        </ul>
      )}

      <section aria-label="Video vận hành" className="flex flex-col gap-2">
        <h2 className="font-semibold">Video vận hành</h2>
        <video controls preload="metadata" src={l.videoUrl} className="w-full rounded-lg bg-black">
          Trình duyệt không phát được video.
        </video>
      </section>

      <section aria-label="Thông số">
        <h2 className="font-semibold">Thông số</h2>
        <dl>
          <Spec label="Danh mục">{CATEGORY_LABEL[l.category]}</Spec>
          <Spec label="Mức hao mòn">{l.wearPercent}%</Spec>
          <Spec label="Kích thước">{SIZE_LABEL[l.sizeClass]}</Spec>
          <Spec label="Phụ kiện đi kèm">{l.accessories}</Spec>
          {(requiresSerial(l.category) || l.serialOrImei) && (
            <Spec label="Serial / IMEI">{l.serialOrImei || 'Chưa cung cấp'}</Spec>
          )}
        </dl>
        {l.description && (
          <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{l.description}</p>
        )}
      </section>

      <MapView
        center={l.location}
        zoom={15}
        markers={[{ id: l.listingId, lat: l.location.lat, lng: l.location.lng, label: l.title }]}
        className="h-48 w-full rounded-xl"
      />

      <NearbyHubs listing={l} />

      <OfferAction listing={l} />
    </article>
  );
}
