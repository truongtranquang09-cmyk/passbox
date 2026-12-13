import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { TRANSACTIONS_PAGE_SIZE } from './constants';

export const walletKeys = {
  all: ['wallet'] as const,
  summary: ['wallet', 'summary'] as const,
  transactions: (page: number, size: number) => ['wallet', 'transactions', page, size] as const,
};

export function useWallet(refetchInterval: number | false = false) {
  return useQuery({
    queryKey: walletKeys.summary,
    queryFn: () => unwrap(api.GET('/wallet')),
    refetchInterval,
  });
}

export function useWalletTransactions(page: number, size = TRANSACTIONS_PAGE_SIZE) {
  return useQuery({
    queryKey: walletKeys.transactions(page, size),
    queryFn: () => unwrap(api.GET('/wallet/transactions', { params: { query: { page, size } } })),
    placeholderData: keepPreviousData,
  });
}

/** POST /wallet/topups bắt buộc Idempotency-Key; khóa do nơi gọi giữ theo ý định. */
export function useCreateTopup() {
  return useMutation({
    meta: { silent: true },
    mutationFn: ({ amount, idempotencyKey }: { amount: number; idempotencyKey: string }) =>
      unwrap(
        api.POST('/wallet/topups', {
          params: { header: { 'Idempotency-Key': idempotencyKey } },
          body: { amount },
        }),
      ),
  });
}

export interface WithdrawInput {
  amount: number;
  bankCode: string;
  bankAccountNumber: string;
  bankAccountName: string;
}

export function useWithdraw() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: WithdrawInput) => unwrap(api.POST('/wallet/withdrawals', { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: walletKeys.all }),
  });
}
