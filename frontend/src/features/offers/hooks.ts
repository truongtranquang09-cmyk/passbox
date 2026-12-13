import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { useSession } from '@/shared/api/session';
import type { OfferAction } from './constants';
import { saveOffer } from './store';

export function useCreateOffer(listingId: string) {
  const session = useSession();
  return useMutation({
    meta: { silent: true },
    mutationFn: (price: number) =>
      unwrap(
        api.POST('/listings/{id}/offers', { params: { path: { id: listingId } }, body: { price } }),
      ),
    onSuccess: (offer) => {
      if (session) saveOffer(session.user.userId, offer);
    },
  });
}

export function useRespondOffer() {
  const session = useSession();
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
    onSuccess: (offer) => {
      if (session) saveOffer(session.user.userId, offer);
    },
  });
}
