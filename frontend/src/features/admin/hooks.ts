import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { components } from '@passbox/contracts/api-types';
import { api, unwrap } from '@/shared/api/client';

export type DisputeStatus = components['schemas']['DisputeStatus'];
export type DisputeDecision = components['schemas']['DisputeDecision'];
export type PenalizedParty = components['schemas']['PenalizedParty'];
export type ApprovalStatus = components['schemas']['ApprovalStatus'];
export type FeePolicy = components['schemas']['FeePolicyDto'];
export type FeePolicyInput = components['schemas']['UpdateFeePolicyRequest'];

export const ADMIN_PAGE_SIZE = 20;

export function useAdminDisputes(status: DisputeStatus | '', page: number) {
  return useQuery({
    queryKey: ['admin', 'disputes', status, page],
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(
        api.GET('/admin/disputes', {
          params: { query: { ...(status ? { status } : {}), page, size: ADMIN_PAGE_SIZE } },
        }),
      ),
  });
}

export const adminDisputeKey = (id: string) => ['admin', 'dispute', id] as const;

export function useAdminDispute(id: string) {
  return useQuery({
    queryKey: adminDisputeKey(id),
    meta: { silent: true },
    queryFn: () => unwrap(api.GET('/admin/disputes/{id}', { params: { path: { id } } })),
  });
}

export function useRequestEvidence(id: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (note: string) =>
      unwrap(
        api.POST('/admin/disputes/{id}/request-evidence', {
          params: { path: { id } },
          body: { note },
        }),
      ),
    onSettled: () => void qc.invalidateQueries({ queryKey: adminDisputeKey(id) }),
  });
}

export interface DecisionInput {
  decision: DisputeDecision;
  reason: string;
  penalizedParty: PenalizedParty;
  refundAmount?: number;
}

export function useDecideDispute(id: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (v: DecisionInput) =>
      unwrap(
        api.POST('/admin/disputes/{id}/decision', {
          params: { path: { id } },
          body: {
            decision: v.decision,
            reason: v.reason,
            penalizedParty: v.penalizedParty,
            ...(v.decision === 'PARTIAL_REFUND' && v.refundAmount != null
              ? { refundAmount: v.refundAmount }
              : {}),
          },
        }),
      ),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminDisputeKey(id) });
      void qc.invalidateQueries({ queryKey: ['admin', 'disputes'] });
    },
  });
}

export function usePolicies() {
  return useQuery({
    queryKey: ['admin', 'policies'],
    queryFn: () => unwrap(api.GET('/admin/policies')),
  });
}

export function useUpdatePolicies() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: FeePolicyInput) => unwrap(api.PUT('/admin/policies', { body })),
    onSuccess: (p) => qc.setQueryData(['admin', 'policies'], p),
  });
}

export function useHubApplications(status: ApprovalStatus | '', page: number) {
  return useQuery({
    queryKey: ['admin', 'hubApplications', status, page],
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(
        api.GET('/admin/hub-applications', {
          params: { query: { ...(status ? { status } : {}), page, size: ADMIN_PAGE_SIZE } },
        }),
      ),
  });
}

export function useDecideApplication(id: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (v: { decision: 'APPROVE' | 'REJECT'; rejectReason?: string }) =>
      unwrap(
        api.POST('/admin/hub-applications/{id}/decision', {
          params: { path: { id } },
          body: {
            decision: v.decision,
            ...(v.decision === 'REJECT' && v.rejectReason ? { rejectReason: v.rejectReason } : {}),
          },
        }),
      ),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['admin', 'hubApplications'] }),
  });
}
