import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { getSession } from '@/shared/api/session';
import { server } from '@/test/msw';
import { fakeUser, loginAs, renderApp } from '@/test/utils';

describe('chặn theo eKYC (QT01)', () => {
  it('USER chưa xác thực vào /wallet bị đưa tới /kyc', async () => {
    loginAs({ ekycStatus: 'UNVERIFIED' });
    const { router } = renderApp('/wallet');
    await waitFor(() => expect(router.state.location.pathname).toBe('/kyc'));
  });

  it('PARTNER chưa xác thực vào ví bị đưa tới /hub/partner/kyc', async () => {
    loginAs({ role: 'PARTNER', ekycStatus: 'PENDING' });
    const { router } = renderApp('/hub/partner/wallet');
    await waitFor(() => expect(router.state.location.pathname).toBe('/hub/partner/kyc'));
    expect(
      await screen.findByText(/đang được xác minh/, undefined, { timeout: 8000 }),
    ).toBeInTheDocument();
  }, 12_000);

  it('USER chưa xác thực vẫn vào được /me', async () => {
    loginAs({ ekycStatus: 'UNVERIFIED' });
    const { router } = renderApp('/me');
    expect(await screen.findByLabelText('Điểm tín nhiệm')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/me');
  });
});

describe('màn eKYC', () => {
  it('kiểm tra CCCD đủ 12 chữ số trước khi gửi', async () => {
    loginAs({ ekycStatus: 'UNVERIFIED' });
    renderApp('/kyc');
    await userEvent.type(await screen.findByLabelText('Số CCCD'), '12345');
    await userEvent.click(screen.getByRole('button', { name: 'Xác thực' }));
    expect(await screen.findByText(/đúng 12 chữ số/)).toBeInTheDocument();
  });

  it('gửi thành công thì cập nhật hồ sơ trong phiên và hiện nút Tiếp tục', async () => {
    loginAs({ ekycStatus: 'UNVERIFIED' });
    server.use(
      http.post(`${API_BASE_URL}/kyc/verify`, async ({ request }) => {
        const b = (await request.json()) as { cccdNumber: string };
        expect(b.cccdNumber).toBe('012345678901');
        return HttpResponse.json(fakeUser({ ekycStatus: 'VERIFIED' }));
      }),
    );
    renderApp('/kyc');
    await userEvent.type(await screen.findByLabelText('Số CCCD'), '012345678901');
    await userEvent.click(screen.getByRole('button', { name: 'Xác thực' }));
    expect(await screen.findByRole('link', { name: 'Tiếp tục' })).toBeInTheDocument();
    expect(getSession()?.user.ekycStatus).toBe('VERIFIED');
  });

  it('REJECTED cho phép thử lại', async () => {
    loginAs({ ekycStatus: 'REJECTED' });
    renderApp('/kyc');
    expect(await screen.findByText(/không thành công/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });
});
