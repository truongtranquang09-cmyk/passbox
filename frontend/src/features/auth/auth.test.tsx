import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { getSession } from '@/shared/api/session';
import { server } from '@/test/msw';
import { fakeUser, loginAs, renderApp } from '@/test/utils';
import { homeForRole } from './routing';

describe('đăng nhập', () => {
  it('lỗi nhập liệu hiện ngay trên form, chưa gọi API', async () => {
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Số điện thoại'), '123');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText(/bắt đầu bằng 0/)).toBeInTheDocument();
    expect(screen.getByText(/tối thiểu 8 ký tự/i)).toBeInTheDocument();
  });

  it('đăng nhập thành công lưu phiên và chuyển về đúng cổng theo vai trò', async () => {
    server.use(
      http.post(`${API_BASE_URL}/auth/login`, () =>
        HttpResponse.json({
          accessToken: 'a',
          refreshToken: 'r',
          tokenType: 'Bearer',
          expiresInSeconds: 900,
          user: fakeUser({ role: 'HUB_STAFF', hubId: 'HUB-0007' }),
        }),
      ),
    );
    const { router } = renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Số điện thoại'), '0901234567');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/hub'));
    expect(getSession()?.user.role).toBe('HUB_STAFF');
  });

  it('hiện thông báo tiếng Việt khi server trả lỗi', async () => {
    server.use(
      http.post(`${API_BASE_URL}/auth/login`, () =>
        HttpResponse.json({ code: 'UNAUTHORIZED', message: 'sai mật khẩu' }, { status: 401 }),
      ),
    );
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Số điện thoại'), '0901234567');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Phiên đăng nhập đã hết hạn');
  });
});

describe('phân quyền route (chỉ để UX)', () => {
  it('chưa đăng nhập vào /admin thì bị đưa tới /login kèm đường dẫn quay lại', async () => {
    const { router } = renderApp('/admin/disputes');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toContain('next=%2Fadmin%2Fdisputes');
  });

  it('USER vào /admin hoặc /hub bị đưa về trang chủ của mình', async () => {
    loginAs({ role: 'USER' });
    const a = renderApp('/admin');
    await waitFor(() => expect(a.router.state.location.pathname).toBe('/'));
    a.unmount();
    const h = renderApp('/hub');
    await waitFor(() => expect(h.router.state.location.pathname).toBe('/'));
  });

  it('HUB_STAFF vào /admin bị chặn; ARBITRATOR vào được /admin/disputes nhưng không vào /admin/policies', async () => {
    server.use(
      http.get(`${API_BASE_URL}/admin/disputes`, () =>
        HttpResponse.json({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }),
      ),
    );
    loginAs({ role: 'HUB_STAFF', hubId: 'HUB-0007' });
    const a = renderApp('/admin/disputes');
    await waitFor(() => expect(a.router.state.location.pathname).toBe('/hub'));
    a.unmount();
    localStorage.clear();
    loginAs({ role: 'ARBITRATOR' });
    const b = renderApp('/admin/disputes');
    expect(await screen.findByRole('heading', { name: 'Hàng đợi tranh chấp' })).toBeInTheDocument();
    b.unmount();
    const c = renderApp('/admin/policies');
    // /admin chuyển tiếp về hàng đợi tranh chấp, nên bị chặn khỏi /admin/policies thì kết thúc ở đó.
    await waitFor(() => expect(c.router.state.location.pathname).toBe('/admin/disputes'));
  });

  it('ADMIN vào được màn phán quyết lẫn chính sách phí (D-15)', async () => {
    loginAs({ role: 'ADMIN' });
    const { router } = renderApp('/admin/policies');
    expect(await screen.findByRole('heading', { name: 'Chính sách phí' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/policies');
  });

  it('USER chưa eKYC vào /sell bị dẫn tới /kyc; đã VERIFIED thì vào được', async () => {
    loginAs({ ekycStatus: 'UNVERIFIED' });
    const a = renderApp('/sell');
    await waitFor(() => expect(a.router.state.location.pathname).toBe('/kyc'));
    expect(screen.getByText(/chưa xác thực eKYC/)).toBeInTheDocument();
    a.unmount();
    localStorage.clear();
    loginAs({ ekycStatus: 'VERIFIED' });
    const b = renderApp('/sell');
    expect(await screen.findByRole('heading', { name: 'Tin của tôi' })).toBeInTheDocument();
    expect(b.router.state.location.pathname).toBe('/sell');
  });

  it('khách chưa đăng nhập xem được trang chủ công khai', async () => {
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Tìm đồ quanh bạn' })).toBeInTheDocument();
  });

  it('homeForRole phủ đủ 5 vai trò', () => {
    expect(
      ['USER', 'PARTNER', 'HUB_STAFF', 'ADMIN', 'ARBITRATOR'].map((r) => homeForRole(r as never)),
    ).toEqual(['/', '/hub/partner', '/hub', '/admin', '/admin']);
  });
});
