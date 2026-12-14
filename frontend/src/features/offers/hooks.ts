import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import type { OfferAction, OfferRole, OfferStatus } from './constants';

/** Hộp thư đề xuất của chính người gọi: vai trò quyết định người gọi là bên mua hay bên bán. */
export const offersKey = (role: OfferRole, status?: OfferStatus) =>
  ['offers', role, status ?? 'ALL'] as const;

export function useMyOffers(
  role: OfferRole,
  status?: OfferStatus,
  opts: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: offersKey(role, status),
    enabled: opts.enabled ?? true,
    queryFn: () =>
      unwrap(
        api.GET('/offers', {
          params: {
            query: { role, ...(status ? { status } : {}), size: 100 },
          },
        }),
      ),
  });
}

export function useCreateOffer(listingId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (price: number) =>
      unwrap(
        api.POST('/listings/{id}/offers', { params: { path: { id: listingId } }, body: { price } }),
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['offers'] }),
  });
}

export function useRespondOffer() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (v: { offerId: string; action: OfferAction; counterPrice?: number }) =>
      unwrap(
        api.POST('/offers/{id}/respond', {
          params: { path: { id: v.offerId } },
          body: {
            action: v.action,
            ...(v.action === 'COUNTER' ? { counterPrice: v.counterPrice ?? null } : {}),
          },
        }),
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['offers'] }),
  });
}
