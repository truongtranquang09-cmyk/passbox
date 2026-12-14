import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import type { LatLng } from '@/shared/lib/geo';
import type { components } from '@passbox/contracts/api-types';
import { clampRadius, SEARCH_PAGE_SIZE, type ListingCategory, type ListingSize } from './constants';

export interface SearchParams {
  pos: LatLng | null;
  radiusKm: number;
  category: ListingCategory | '';
  q: string;
  page: number;
}

export const listingKeys = {
  all: ['listings'] as const,
  search: (p: SearchParams) => ['listings', 'search', p] as const,
  detail: (id: string) => ['listings', 'detail', id] as const,
  hubs: (lat: number, lng: number, radiusKm: number, sizeClass: string) =>
    ['hubs', lat, lng, radiusKm, sizeClass] as const,
};

export function useSearchListings(p: SearchParams) {
  return useQuery({
    queryKey: listingKeys.search(p),
    enabled: p.pos !== null,
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(
        api.GET('/listings', {
          params: {
            query: {
              lat: p.pos!.lat,
              lng: p.pos!.lng,
              radiusKm: clampRadius(p.radiusKm),
              ...(p.category ? { category: p.category } : {}),
              ...(p.q.trim() ? { q: p.q.trim() } : {}),
              page: p.page,
              size: SEARCH_PAGE_SIZE,
            },
          },
        }),
      ),
  });
}

/** Tin của chính người gọi, mới nhất trước (GET /users/me/listings). */
export function useMyListings(status?: components['schemas']['ListingStatus']) {
  return useQuery({
    queryKey: ['listings', 'mine', status ?? 'ALL'] as const,
    queryFn: () =>
      unwrap(
        api.GET('/users/me/listings', {
          params: { query: { ...(status ? { status } : {}), size: 100 } },
        }),
      ),
  });
}

export function useListing(id: string | undefined, opts: { silent?: boolean } = {}) {
  return useQuery({
    queryKey: listingKeys.detail(id ?? ''),
    enabled: !!id,
    meta: opts.silent ? { silent: true } : undefined,
    queryFn: () => unwrap(api.GET('/listings/{id}', { params: { path: { id: id! } } })),
  });
}

/** Hub đã duyệt quanh một điểm; lọc theo cỡ hàng thì chỉ còn Hub có ngăn trống phù hợp. */
export function useHubs(pos: LatLng | null, radiusKm: number, sizeClass?: ListingSize) {
  const r = clampRadius(radiusKm);
  return useQuery({
    queryKey: listingKeys.hubs(pos?.lat ?? 0, pos?.lng ?? 0, r, sizeClass ?? ''),
    enabled: pos !== null,
    meta: { silent: true },
    queryFn: () =>
      unwrap(
        api.GET('/hubs', {
          params: {
            query: {
              lat: pos!.lat,
              lng: pos!.lng,
              radiusKm: r,
              ...(sizeClass ? { sizeClass } : {}),
              size: 50,
            },
          },
        }),
      ),
  });
}

export type CreateListingBody = components['schemas']['CreateListingRequest'];
export type UpdateListingBody = components['schemas']['UpdateListingRequest'];

export function useCreateListing() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: CreateListingBody) => unwrap(api.POST('/listings', { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: listingKeys.all }),
  });
}

export function useUpdateListing(id: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: UpdateListingBody) =>
      unwrap(api.PUT('/listings/{id}', { params: { path: { id } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: listingKeys.all }),
  });
}

export function useCloseListing() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (id: string) => unwrap(api.DELETE('/listings/{id}', { params: { path: { id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: listingKeys.all }),
  });
}
