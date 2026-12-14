import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { components } from '@passbox/contracts/api-types';
import { api, unwrap } from '@/shared/api/client';
import { orderKey } from '@/features/orders/hooks';

export type IncidentType = components['schemas']['HubIncidentReportRequest']['incidentType'];

/** Ngăn dùng được cho món hàng: còn trống và đúng cỡ (QT14; backend từ chối ngăn khác cỡ). */
export function fittingSlots(
  slots: components['schemas']['StorageSlotDto'][] | undefined,
  sizeClass: components['schemas']['ListingSize'],
) {
  return (slots ?? [])
    .filter((s) => s.status === 'FREE' && s.size === sizeClass)
    .sort((a, b) => a.code.localeCompare(b.code));
}

export function useHubCheckIn(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: { hubId: string; slotId: string; photos: string[] }) =>
      unwrap(api.POST('/hub/orders/{id}/check-in', { params: { path: { id: orderId } }, body })),
    onSettled: () => qc.invalidateQueries({ queryKey: orderKey(orderId) }),
  });
}

export function useSealLabel(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['sealLabel', orderId],
    enabled,
    meta: { silent: true },
    queryFn: () =>
      unwrap(api.GET('/hub/orders/{id}/seal-label', { params: { path: { id: orderId } } })),
  });
}

export function useRejectCheckIn(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: { reason: string; photos: string[] }) =>
      unwrap(
        api.POST('/hub/orders/{id}/reject-checkin', { params: { path: { id: orderId } }, body }),
      ),
    onSettled: () => qc.invalidateQueries({ queryKey: orderKey(orderId) }),
  });
}

export function useVerifyPickup() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (pickupCode: string) =>
      unwrap(api.POST('/hub/pickups/verify', { body: { pickupCode } })),
    onSuccess: (order) => qc.setQueryData(orderKey(order.orderId), order),
  });
}

export function useReturnToSeller(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: () =>
      unwrap(api.POST('/hub/orders/{id}/return-to-seller', { params: { path: { id: orderId } } })),
    onSuccess: (order) => qc.setQueryData(orderKey(orderId), order),
    onError: () => qc.invalidateQueries({ queryKey: orderKey(orderId) }),
  });
}

export function useIncidentReport(orderId: string) {
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: { incidentType: IncidentType; reason: string; photos: string[] }) =>
      unwrap(
        api.POST('/hub/orders/{id}/incident-report', { params: { path: { id: orderId } }, body }),
      ),
  });
}
