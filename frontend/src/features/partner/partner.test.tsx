import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { mockGeolocation } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';
import { EMPTY_FORM, openHours, openingHoursText, validateApplication } from './application';

const url = (p: string) => `${API_BASE_URL}${p}`;
const T = { timeout: 8000 };

describe('validateApplication', () => {
  const ok = {
    ...EMPTY_FORM,
    organizationName: 'Cửa hàng A',
    hubName: 'Trạm A',
    address: '12 Tạ Quang Bửu',
    location: { lat: 21, lng: 105.8 },
    facilities: ['Camera giám sát'],
    photos: ['https://cdn/p.jpg'],
    slots: { S: '3', M: '', L: '' },
  };

  it('hồ sơ đủ thì không có lỗi', () => {
    expect(validateApplication(ok)).toEqual({});
  });

  it('thiếu thông tin thì báo từng trường', () => {
    const e = validateApplication(EMPTY_FORM);
    expect(Object.keys(e).sort()).toEqual(
      [
        'address',
        'facilities',
        'hubName',
        'location',
        'organizationName',
        'photos',
        'slots',
      ].sort(),
    );
  });

  it('QT14: mở dưới 12 giờ bị báo, 24/7 và qua nửa đêm thì được', () => {
    expect(validateApplication({ ...ok, open: '09:00', close: '18:00' }).open).toMatch(/12 giờ/);
    expect(validateApplication({ ...ok, open: '08:00', close: '20:00' }).open).toBeUndefined();
    expect(validateApplication({ ...ok, open: '18:00', close: '08:00' }).open).toBeUndefined();
    expect(validateApplication({ ...ok, always: true }).open).toBeUndefined();
    expect(openHours('22:00', '06:00')).toBe(8);
    expect(openingHoursText({ always: true, open: '', close: '' })).toBe('24/7');
  });
});

describe('/hub/partner', () => {
  it('chưa nộp hồ sơ thì báo rõ và có nút nộp', async () => {
    loginAs({ role: 'PARTNER', userId: 'USR-P' });
    renderApp('/hub/partner');
    expect(await screen.findByText(/chưa nộp hồ sơ Trạm/, undefined, T)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nộp hồ sơ Trạm' })).toHaveAttribute(
      'href',
      '/hub/partner/apply',
    );
  });

  it('nộp hồ sơ đầy đủ gửi đúng payload (slotSpecs bỏ cỡ 0) rồi lưu để xem ở Hồ sơ Trạm', async () => {
    loginAs({ role: 'PARTNER', userId: 'USR-P' });
    mockGeolocation({ lat: 21.0054, lng: 105.8433 });
    let body: unknown = null;
    server.use(
      http.post(url('/hub-applications'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            partnerId: 'PTN-1',
            ownerUserId: 'USR-P',
            organizationName: 'Cửa hàng A',
            approvalStatus: 'PENDING',
            createdAt: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
    );
    renderApp('/hub/partner/apply');
    const form = await screen.findByRole('form', { name: 'Hồ sơ Trạm' }, T);
    await userEvent.click(within(form).getByRole('button', { name: 'Nộp hồ sơ' }));
    expect(await within(form).findByText('Nhập tên đơn vị')).toBeInTheDocument();
    expect(body).toBeNull();

    await userEvent.type(within(form).getByLabelText('Tên đơn vị / cửa hàng'), 'Cửa hàng A');
    await userEvent.type(within(form).getByLabelText('Tên Trạm'), 'Trạm A');
    await userEvent.type(within(form).getByLabelText('Địa chỉ'), '12 Tạ Quang Bửu');
    await userEvent.click(within(form).getByRole('button', { name: 'Dùng vị trí hiện tại' }));
    await userEvent.click(within(form).getByLabelText('Camera giám sát'));
    await userEvent.type(
      within(form).getByLabelText(/Dán đường dẫn cho Ảnh Trạm/),
      'https://cdn/p.jpg',
    );
    await userEvent.click(within(form).getByRole('button', { name: 'Thêm' }));
    await userEvent.type(within(form).getByLabelText('Cỡ S'), '3');
    await userEvent.type(within(form).getByLabelText('Cỡ L'), '2');
    await userEvent.click(within(form).getByRole('button', { name: 'Nộp hồ sơ' }));

    await waitFor(() =>
      expect(body).toEqual({
        organizationName: 'Cửa hàng A',
        hubName: 'Trạm A',
        address: '12 Tạ Quang Bửu',
        location: { lat: 21.0054, lng: 105.8433 },
        facilities: ['Camera giám sát'],
        openingHours: '08:00-22:00',
        photos: ['https://cdn/p.jpg'],
        slotSpecs: [
          { size: 'S', count: 3 },
          { size: 'L', count: 2 },
        ],
      }),
    );
    expect(await screen.findByText('Đã nộp hồ sơ Trạm')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Xem hồ sơ Trạm' }));
    expect(await screen.findByRole('region', { name: 'Hồ sơ đã nộp' })).toHaveTextContent(
      'Chờ duyệt',
    );
  });
});
