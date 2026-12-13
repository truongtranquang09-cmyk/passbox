import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { formatDistance, requestGeolocation, useLocationState } from '@/shared/lib/geo';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/ui/Field';
import { EmptyState, ErrorState } from '@/shared/ui/States';
import type { MapMarker } from '@/shared/ui/MapView';
import {
  CATEGORIES,
  CATEGORY_LABEL,
  clampRadius,
  DEFAULT_RADIUS_KM,
  MAX_RADIUS_KM,
  type ListingCategory,
} from './constants';
import { useHubs, useSearchListings } from './hooks';
import { ListingCard } from './ListingCard';
import { LocationPicker } from './LocationPicker';

const DEBOUNCE_MS = 400;

function parseCategory(v: string | null): ListingCategory | '' {
  return CATEGORIES.includes(v as ListingCategory) ? (v as ListingCategory) : '';
}

/** Trang chủ và /search: bộ lọc nằm trên URL để chia sẻ và quay lại được. */
export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const loc = useLocationState();
  const radiusKm = clampRadius(Number(params.get('radius') ?? DEFAULT_RADIUS_KM));
  const category = parseCategory(params.get('category'));
  const q = params.get('q') ?? '';
  const page = Math.max(0, Number(params.get('page') ?? 0) || 0);

  const [qInput, setQInput] = useState(q);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function update(next: Record<string, string | null>, resetPage = true) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(next)) {
          if (v === null || v === '') p.delete(k);
          else p.set(k, v);
        }
        if (resetPage) p.delete('page');
        return p;
      },
      { replace: true },
    );
  }

  // Chờ người dùng ngừng gõ rồi mới gọi API.
  useEffect(() => {
    if (qInput === q) return;
    const t = setTimeout(() => update({ q: qInput.trim() }), DEBOUNCE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qInput]);

  // Lần đầu vào trang mà chưa có điểm nào thì xin vị trí hiện tại.
  useEffect(() => {
    if (!loc.pos && loc.status === 'idle') requestGeolocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = useSearchListings({ pos: loc.pos, radiusKm, category, q, page });
  const hubs = useHubs(loc.pos, radiusKm);

  const markers = useMemo<MapMarker[]>(() => {
    const listingMarkers: MapMarker[] = (search.data?.items ?? []).map((l) => ({
      id: l.listingId,
      lat: l.location.lat,
      lng: l.location.lng,
      label: l.title,
      kind: 'listing',
      selected: l.listingId === selectedId,
    }));
    const hubMarkers: MapMarker[] = (hubs.data?.items ?? []).map((h) => ({
      id: `hub:${h.hubId}`,
      lat: h.location.lat,
      lng: h.location.lng,
      label: `Hub: ${h.name}${formatDistance(h.distanceMeters) ? ` (${formatDistance(h.distanceMeters)})` : ''}`,
      kind: 'hub',
    }));
    return [...listingMarkers, ...hubMarkers];
  }, [search.data, hubs.data, selectedId]);

  function selectFromMap(id: string) {
    if (id.startsWith('hub:')) return;
    setSelectedId(id);
    document
      .querySelector(`[data-listing-id="${CSS.escape(id)}"]`)
      ?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }

  const data = search.data;

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Tìm đồ quanh bạn</h1>

      <LocationPicker markers={markers} onMarkerClick={selectFromMap} />

      <form
        role="search"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        onSubmit={(e) => e.preventDefault()}
      >
        <Input
          label="Từ khóa"
          type="search"
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="Ví dụ: iPhone, tủ lạnh…"
        />
        <Select
          label="Danh mục"
          value={category}
          onChange={(e) => update({ category: e.target.value })}
          options={[
            { value: '', label: 'Tất cả' },
            ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] })),
          ]}
        />
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label htmlFor="radius" className="text-sm font-medium text-slate-700">
            Bán kính: {radiusKm.toLocaleString('vi-VN')} km
          </label>
          <input
            id="radius"
            type="range"
            min={1}
            max={MAX_RADIUS_KM}
            step={1}
            value={Math.round(radiusKm)}
            onChange={(e) => update({ radius: String(clampRadius(Number(e.target.value))) })}
          />
          <p className="text-xs text-slate-500">Tối đa {MAX_RADIUS_KM} km.</p>
        </div>
      </form>

      {!loc.pos ? (
        <EmptyState
          title="Chưa có vị trí của bạn"
          description="Cho phép định vị hoặc bấm lên bản đồ để xem tin đăng quanh đó."
        />
      ) : search.isPending ? (
        <ul aria-label="Đang tải" aria-busy="true" className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-28 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </ul>
      ) : search.isError ? (
        <ErrorState error={search.error} onRetry={() => void search.refetch()} />
      ) : data && data.items.length === 0 ? (
        <EmptyState
          title="Không có tin đăng trong bán kính này"
          description="Thử tăng bán kính (tối đa 5 km) hoặc bỏ bớt bộ lọc."
        />
      ) : data ? (
        <section aria-label="Kết quả tìm kiếm" className="flex flex-col gap-3">
          <p className="text-sm text-slate-600">
            {data.totalElements} tin trong {radiusKm.toLocaleString('vi-VN')} km
          </p>
          <ul className="flex flex-col gap-3">
            {data.items.map((l) => (
              <ListingCard
                key={l.listingId}
                listing={l}
                selected={l.listingId === selectedId}
                onSelect={() => setSelectedId(l.listingId)}
              />
            ))}
          </ul>
          <nav aria-label="Phân trang" className="flex items-center justify-between">
            <Button
              variant="secondary"
              disabled={page === 0}
              onClick={() => update({ page: String(page - 1) }, false)}
            >
              Trước
            </Button>
            <span className="text-sm text-slate-600">
              Trang {data.page + 1}/{Math.max(1, data.totalPages)}
            </span>
            <Button
              variant="secondary"
              disabled={page + 1 >= data.totalPages}
              onClick={() => update({ page: String(page + 1) }, false)}
            >
              Sau
            </Button>
          </nav>
        </section>
      ) : null}
    </div>
  );
}
