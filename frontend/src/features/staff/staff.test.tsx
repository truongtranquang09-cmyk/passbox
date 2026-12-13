import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';

const url = (p: string) => `${API_BASE_URL}${p}`;
const T = { timeout: 8000 };
const staff = (over: Record<string, unknown> = {}) => ({
  userId: 'USR-S1',
  fullName: 'Trần Văn B',
  phone: '0912345678',
  ekycStatus: 'UNVERIFIED',
  role: 'HUB_STAFF',
  hubId: 'HUB-1',
  creditScore: 80,
  isActive: true,
  ...over,
});

describe('/hub/partner/staff', () => {
  it('cần mã Hub trước; tạo nhân viên gửi đúng payload tới Hub đó rồi hiện trong danh sách', async () => {
    loginAs({ role: 'PARTNER', userId: 'USR-P' });
    let body: unknown = null;
    let path = '';
    server.use(
      http.post(url('/partner/hubs/:id/staff'), async ({ params, request }) => {
        path = String(params.id);
        body = await request.json();
        return HttpResponse.json(staff(), { status: 201 });
      }),
    );
    renderApp('/hub/partner/staff');
    const form = await screen.findByRole('form', { name: 'Tạo nhân viên' }, T);
    await userEvent.type(within(form).getByLabelText('Họ và tên'), 'Trần Văn B');
    await userEvent.type(within(form).getByLabelText('Số điện thoại'), '0912345678');
    await userEvent.type(within(form).getByLabelText('Mật khẩu tạm'), 'matkhau123');
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo tài khoản' }));
    expect(body).toBeNull();
    expect(within(form).getByText(/Nhập mã Hub trước/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Mã Hub của bạn'), 'HUB-1');
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() =>
      expect(body).toEqual({ fullName: 'Trần Văn B', phone: '0912345678', password: 'matkhau123' }),
    );
    expect(path).toBe('HUB-1');
    expect(
      await screen.findByText(/Trần Văn B/, { selector: 'p.font-medium' }),
    ).toBeInTheDocument();
  });

  it('kiểm tra số điện thoại và mật khẩu trước khi gửi', async () => {
    loginAs({ role: 'PARTNER', userId: 'USR-P' });
    renderApp('/hub/partner/staff');
    const form = await screen.findByRole('form', { name: 'Tạo nhân viên' }, T);
    await userEvent.type(screen.getByLabelText('Mã Hub của bạn'), 'HUB-1');
    await userEvent.type(within(form).getByLabelText('Họ và tên'), 'An');
    await userEvent.type(within(form).getByLabelText('Số điện thoại'), '12345');
    await userEvent.type(within(form).getByLabelText('Mật khẩu tạm'), 'ngan');
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await within(form).findByText(/10–11 số/)).toBeInTheDocument();
    expect(within(form).getByText('Mật khẩu tối thiểu 8 ký tự')).toBeInTheDocument();
  });

  it('trùng số điện thoại (409) hiện thông báo của server', async () => {
    loginAs({ role: 'PARTNER', userId: 'USR-P' });
    server.use(
      http.post(url('/partner/hubs/HUB-1/staff'), () =>
        HttpResponse.json({ code: 'DUPLICATE', message: 'x' }, { status: 409 }),
      ),
    );
    renderApp('/hub/partner/staff');
    const form = await screen.findByRole('form', { name: 'Tạo nhân viên' }, T);
    await userEvent.type(screen.getByLabelText('Mã Hub của bạn'), 'HUB-1');
    await userEvent.type(within(form).getByLabelText('Họ và tên'), 'Trần Văn B');
    await userEvent.type(within(form).getByLabelText('Số điện thoại'), '0912345678');
    await userEvent.type(within(form).getByLabelText('Mật khẩu tạm'), 'matkhau123');
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(/đã được xử lý trước đó/);
  });

  it('khóa nhân viên phải xác nhận, gửi userId qua query và đánh dấu đã khóa', async () => {
    loginAs({ role: 'PARTNER', userId: 'USR-P' });
    let query = '';
    server.use(
      http.post(url('/partner/hubs/HUB-1/staff'), () =>
        HttpResponse.json(staff(), { status: 201 }),
      ),
      http.delete(url('/partner/hubs/HUB-1/staff'), ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json(staff({ isActive: false }));
      }),
    );
    renderApp('/hub/partner/staff');
    const form = await screen.findByRole('form', { name: 'Tạo nhân viên' }, T);
    await userEvent.type(screen.getByLabelText('Mã Hub của bạn'), 'HUB-1');
    await userEvent.type(within(form).getByLabelText('Họ và tên'), 'Trần Văn B');
    await userEvent.type(within(form).getByLabelText('Số điện thoại'), '0912345678');
    await userEvent.type(within(form).getByLabelText('Mật khẩu tạm'), 'matkhau123');
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo tài khoản' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Khóa' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/không đăng nhập được nữa/);
    expect(query).toBe('');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Khóa tài khoản' }));
    await waitFor(() => expect(query).toBe('?userId=USR-S1'));
    expect(await screen.findByText(/Đã khóa/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Khóa' })).not.toBeInTheDocument();
  });
});

describe('/admin/arbitrators', () => {
  it('Admin tạo trọng tài rồi khóa theo mã tài khoản nhập tay', async () => {
    loginAs({ role: 'ADMIN', userId: 'USR-ADM' });
    let created: unknown = null;
    let query = '';
    server.use(
      http.post(url('/admin/arbitrators'), async ({ request }) => {
        created = await request.json();
        return HttpResponse.json(staff({ userId: 'USR-A1', role: 'ARBITRATOR', hubId: null }), {
          status: 201,
        });
      }),
      http.delete(url('/admin/arbitrators'), ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json(staff({ userId: 'USR-OLD', fullName: 'Cũ', isActive: false }));
      }),
    );
    renderApp('/admin/arbitrators');
    const form = await screen.findByRole('form', { name: 'Tạo trọng tài' }, T);
    await userEvent.type(within(form).getByLabelText('Họ và tên'), 'Lê Trọng Tài');
    await userEvent.type(within(form).getByLabelText('Số điện thoại'), '0987654321');
    await userEvent.type(within(form).getByLabelText('Mật khẩu tạm'), 'matkhau123');
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() =>
      expect(created).toEqual({
        fullName: 'Lê Trọng Tài',
        phone: '0987654321',
        password: 'matkhau123',
      }),
    );

    await userEvent.click(screen.getByText('Khóa theo mã tài khoản'));
    await userEvent.type(screen.getByLabelText('Mã tài khoản (userId)'), 'USR-OLD');
    await userEvent.click(screen.getByRole('button', { name: 'Khóa mã này' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Khóa tài khoản' }),
    );
    await waitFor(() => expect(query).toBe('?userId=USR-OLD'));
  });
});
