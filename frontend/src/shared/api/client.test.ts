import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/test/msw';
import { loginAs } from '@/test/utils';
import { getServerOffset } from './testHelpers';
import { api, API_BASE_URL, unwrap } from './client';
import { ApiError } from './errors';
import { getSession } from './session';

const wallet = {
  walletId: 'W1',
  ownerType: 'USER',
  availableBalance: 100000,
  holdingBalance: 0,
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('api client', () => {
  it('gắn Authorization Bearer và bóc dữ liệu', async () => {
    loginAs();
    let auth: string | null = null;
    server.use(
      http.get(`${API_BASE_URL}/wallet`, ({ request }) => {
        auth = request.headers.get('Authorization');
        return HttpResponse.json(wallet);
      }),
    );
    const data = await unwrap(api.GET('/wallet'));
    expect(auth).toBe('Bearer access-1');
    expect(data.availableBalance).toBe(100000);
  });

  it('chuẩn hóa lỗi thành ApiError', async () => {
    loginAs();
    server.use(
      http.get(`${API_BASE_URL}/wallet`, () =>
        HttpResponse.json(
          { code: 'KYC_REQUIRED', message: 'cần eKYC', details: null },
          { status: 403 },
        ),
      ),
    );
    await expect(unwrap(api.GET('/wallet'))).rejects.toMatchObject({
      code: 'KYC_REQUIRED',
      status: 403,
    });
  });

  it('gặp 401 thì làm mới token đúng một lần rồi gửi lại', async () => {
    loginAs();
    let refreshCalls = 0;
    const seen: string[] = [];
    server.use(
      http.post(`${API_BASE_URL}/auth/refresh`, async ({ request }) => {
        refreshCalls++;
        expect(await request.json()).toEqual({ refreshToken: 'refresh-1' });
        return HttpResponse.json({
          accessToken: 'access-2',
          refreshToken: 'refresh-2',
          tokenType: 'Bearer',
          expiresInSeconds: 900,
          user: getSession()!.user,
        });
      }),
      http.get(`${API_BASE_URL}/wallet`, ({ request }) => {
        const a = request.headers.get('Authorization') ?? '';
        seen.push(a);
        return a === 'Bearer access-2'
          ? HttpResponse.json(wallet)
          : HttpResponse.json({ code: 'UNAUTHORIZED', message: 'hết hạn' }, { status: 401 });
      }),
    );
    const [a, b] = await Promise.all([unwrap(api.GET('/wallet')), unwrap(api.GET('/wallet'))]);
    expect(a.walletId).toBe('W1');
    expect(b.walletId).toBe('W1');
    expect(refreshCalls).toBe(1);
    expect(getSession()?.accessToken).toBe('access-2');
    expect(seen.filter((s) => s === 'Bearer access-2').length).toBeGreaterThanOrEqual(2);
  });

  it('làm mới thất bại thì xóa phiên và báo UNAUTHORIZED', async () => {
    loginAs();
    server.use(
      http.post(`${API_BASE_URL}/auth/refresh`, () =>
        HttpResponse.json({ code: 'UNAUTHORIZED', message: 'x' }, { status: 401 }),
      ),
      http.get(`${API_BASE_URL}/wallet`, () =>
        HttpResponse.json({ code: 'UNAUTHORIZED', message: 'x' }, { status: 401 }),
      ),
    );
    const err = await unwrap(api.GET('/wallet')).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('UNAUTHORIZED');
    expect(getSession()).toBeNull();
  });

  it('học độ lệch đồng hồ từ header Date', async () => {
    loginAs();
    const future = new Date(Date.now() + 120_000).toUTCString();
    server.use(
      http.get(`${API_BASE_URL}/wallet`, () =>
        HttpResponse.json(wallet, { headers: { Date: future } }),
      ),
    );
    await unwrap(api.GET('/wallet'));
    expect(Math.abs(getServerOffset() - 120_000)).toBeLessThan(2000);
  });

  it('mất mạng thành NETWORK_ERROR', async () => {
    loginAs();
    server.use(http.get(`${API_BASE_URL}/wallet`, () => HttpResponse.error()));
    await expect(unwrap(api.GET('/wallet'))).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });
});
