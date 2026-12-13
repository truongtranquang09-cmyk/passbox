import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { components } from '@passbox/contracts/api-types';
import { api, unwrap } from '@/shared/api/client';
import { mergeStoredDispute } from '@/shared/ws/events';
import { orderKey } from '@/features/orders/hooks';

export type Dispute = components['schemas']['DisputeDto'];
export type EvidenceType = components['schemas']['EvidenceType'];

function remember(orderId: string, d: Dispute): void {
  mergeStoredDispute(orderId, {
    disputeId: d.disputeId,
    status: d.status,
    ...(d.appealUntil ? { appealUntil: d.appealUntil } : {}),
    ...(d.decision ? { decision: d.decision } : {}),
    ...(d.refundAmount != null ? { refundAmount: d.refundAmount } : {}),
  });
}

/** Khiếu nại lỗi ẩn (HOLDING → DISPUTED). Người mua/bán không có endpoint đọc hồ sơ nên lưu DisputeDto trả về. */
export function useCreateDispute(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: { reason: string; evidenceUrls: string[] }) =>
      unwrap(
        api.POST('/orders/{id}/disputes', {
          params: { path: { id: orderId } },
          body: {
            reason: body.reason,
            ...(body.evidenceUrls.length > 0 ? { evidenceUrls: body.evidenceUrls } : {}),
          },
        }),
      ),
    onSuccess: (d) => remember(orderId, d),
    onSettled: () => void qc.invalidateQueries({ queryKey: orderKey(orderId) }),
  });
}

export function useAddEvidence(disputeId: string) {
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: { type: EvidenceType; url: string; note?: string }) =>
      unwrap(
        api.POST('/disputes/{id}/evidence', {
          params: { path: { id: disputeId } },
          body: { type: body.type, url: body.url, ...(body.note ? { note: body.note } : {}) },
        }),
      ),
  });
}

export function useAppeal(orderId: string, disputeId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (reason: string) =>
      unwrap(
        api.POST('/disputes/{id}/appeal', {
          params: { path: { id: disputeId } },
          body: { reason },
        }),
      ),
    onSuccess: (d) => remember(orderId, d),
    onSettled: () => void qc.invalidateQueries({ queryKey: orderKey(orderId) }),
  });
}
