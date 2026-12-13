import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/errors';
import { reportApiError } from '@/shared/api/errorBridge';

function report(error: unknown, meta: Record<string, unknown> | undefined) {
  if (meta?.silent) return;
  if (error instanceof ApiError) reportApiError(error);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: (e, q) => report(e, q.meta) }),
    mutationCache: new MutationCache({ onError: (e, _v, _c, m) => report(e, m.meta) }),
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: true,
        // Lỗi 4xx là lỗi nghiệp vụ, thử lại không đổi kết quả.
        retry: (count, err) =>
          !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
      },
      mutations: { retry: false },
    },
  });
}
