import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { updateUser } from '@/shared/api/session';
import type { KycForm } from './schemas';

/** POST /kyc/verify trả UserProfile mới; cập nhật phiên để các guard và banner đổi ngay. */
export function useVerifyKyc() {
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: KycForm) => unwrap(api.POST('/kyc/verify', { body })),
    onSuccess: (profile) => updateUser(profile),
  });
}
