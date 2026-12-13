import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from '@passbox/contracts/api-types';
import { updateServerClock } from '@/shared/lib/clock';
import { ApiError, networkError, toApiError } from './errors';
import { clearSession, getSession, setSessionFromAuth } from './session';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4010';

const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

function isAuthPath(url: string): boolean {
  return AUTH_PATHS.some((p) => new URL(url, 'http://x').pathname.endsWith(p));
}

let refreshing: Promise<boolean> | null = null;

/** Làm mới access token đúng một lần cho mọi yêu cầu cùng lúc (single-flight). */
export function refreshAccessToken(fetchImpl: typeof fetch = fetch): Promise<boolean> {
  if (refreshing) return refreshing;
  const session = getSession();
  if (!session) return Promise.resolve(false);
  refreshing = (async () => {
    try {
      const res = await fetchImpl(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });
      if (!res.ok) return false;
      setSessionFromAuth(await res.json());
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

const authMiddleware: Middleware = {
  onRequest({ request }) {
    const session = getSession();
    if (session && !isAuthPath(request.url)) {
      request.headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
    return request;
  },
  onResponse({ response }) {
    updateServerClock(response.headers.get('Date'));
    return response;
  },
};

/**
 * fetch có thử lại: gặp 401 thì làm mới token đúng một lần rồi gửi lại.
 * Làm mới thất bại thì xóa phiên (người dùng bị đưa về màn đăng nhập).
 */
export function createRefreshingFetch(base: typeof fetch = (...a) => fetch(...a)): typeof fetch {
  return async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const retryCopy = request.clone();
    const res = await base(request);
    if (res.status !== 401 || isAuthPath(request.url) || !getSession()) return res;
    const ok = await refreshAccessToken(base);
    if (!ok) {
      clearSession();
      return res;
    }
    const session = getSession();
    if (session) retryCopy.headers.set('Authorization', `Bearer ${session.accessToken}`);
    return base(retryCopy);
  };
}

export function createApiClient(fetchImpl?: typeof fetch) {
  const client = createClient<paths>({
    baseUrl: API_BASE_URL,
    fetch: createRefreshingFetch(fetchImpl),
  });
  client.use(authMiddleware);
  return client;
}

export const api = createApiClient();

/**
 * Bóc kết quả openapi-fetch: trả `data` hoặc ném ApiError đã chuẩn hóa.
 * Dùng với TanStack Query: `queryFn: () => unwrap(api.GET('/wallet'))`.
 */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result;
  try {
    result = await call;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw networkError();
  }
  const { data, error, response } = result;
  if (error !== undefined || !response.ok) throw toApiError(error, response.status);
  return data as T;
}
