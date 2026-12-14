import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { fakeHub, fakeListing, fakeOrder, page } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';

const url = (p: string) => `${API_BASE_URL}${p}`;
const staff = () => loginAs({ role: 'HUB_STAFF', userId: 'USR-STAFF', hubId: 'HUB-1' });

function mockBase(orderOver = {}) {
  server.use(
    http.get(url('/orders/ORD-1'), () =>
      HttpResponse.json(
        fakeOrder({
          status: 'ESCROWED',
          sellerDeadline: new Date(Date.now() + 20 * 3600_000).toISOString(),
          ...orderOver,
        }),
      ),
    ),
    http.get(url('/listings/LST-1'), () =>
      HttpResponse.json(fakeListing({ title: 'iPhone 13 128GB', imageUrls: ['https://x/a.jpg'] })),
    ),
    http.get(url('/hubs'), () =>
      HttpResponse.json(
        page([
          fakeHub({
            hubId: 'HUB-1',
            slots: [
              { slotId: 'SLOT-A1', code: 'A-1', size: 'S', status: 'FREE' },
              { slotId: 'SLOT-A2', code: 'A-2', size: 'M', status: 'FREE' },
              { slotId: 'SLOT-A3', code: 'A-3', size: 'S', status: 'OCCUPIED' },
            ],
          }),
        ]),
      ),
    ),
  );
}

async function lookup(order = 'ORD-1') {
  await userEvent.type(await screen.findByLabelText('Nhập mã đơn'), order);
  await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
}

describe('bảng điều phối', () => {
  it('tải ba nhóm đơn đang xử lý từ /hub/orders kèm lối tắt thao tác', async () => {
    staff();
    server.use(
      http.get(url('/hub/orders'), ({ request }) => {
        const status = new URL(request.url).searchParams.get('status');
        const byStatus: Record<string, ReturnType<typeof fakeOrder>[]> = {
          ESCROWED: [fakeOrder({ orderId: 'O-1', status: 'ESCROWED' })],
          STORED: [fakeOrder({ orderId: 'O-2', status: 'STORED' })],
          RETURNING: [fakeOrder({ orderId: 'O-3', status: 'RETURNING' })],
        };
        return HttpResponse.json(page(byStatus[status ?? ''] ?? []));
      }),
      http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())),
    );
    renderApp('/hub');
    const checkIn = await screen.findByRole('region', { name: 'Chờ nhập kho' });
    expect(await within(checkIn).findByRole('link', { name: 'Nhập kho' })).toHaveAttribute(
      'href',
      '/hub/check-in/O-1',
    );
    const stored = screen.getByRole('region', { name: 'Đang giữ tại Hub' });
    expect(await within(stored).findByText('O-2')).toBeInTheDocument();
    const returning = screen.getByRole('region', { name: 'Chờ trả người bán' });
    expect(await within(returning).findByRole('link', { name: 'Trả hàng' })).toHaveAttribute(
      'href',
      '/hub/returns?order=O-3',
    );
  });
});

describe('quét mã đơn', () => {
  it('hiện tóm tắt đơn: mô tả, ảnh đăng bán, hạn gửi hàng, và nút Nhập kho', async () => {
    staff();
    mockBase();
    renderApp('/hub');
    await lookup();
    const card = await screen.findByRole('region', { name: 'Tóm tắt đơn' }, { timeout: 8000 });
    expect(await within(card).findByText('iPhone 13 128GB')).toBeInTheDocument();
    expect(within(card).getByRole('img', { name: 'Ảnh đăng bán' })).toBeInTheDocument();
    expect(within(card).getByText(/Hạn người bán gửi hàng/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nhập kho' })).toHaveAttribute(
      'href',
      '/hub/check-in/ORD-1',
    );
  }, 12_000);

  it('đơn của Hub khác bị chặn thao tác', async () => {
    staff();
    mockBase({ hubId: 'HUB-OTHER' });
    renderApp('/hub?order=ORD-1');
    expect(
      await screen.findByText(/thuộc Hub khác/, undefined, { timeout: 8000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Nhập kho' })).not.toBeInTheDocument();
  }, 12_000);

  it('server trả FORBIDDEN thì báo rõ', async () => {
    staff();
    server.use(
      http.get(url('/orders/ORD-1'), () =>
        HttpResponse.json({ code: 'FORBIDDEN', message: 'x' }, { status: 403 }),
      ),
    );
    renderApp('/hub?order=ORD-1');
    expect(
      await screen.findByText(/không thuộc Hub của bạn/, undefined, { timeout: 8000 }),
    ).toBeInTheDocument();
  }, 12_000);
});

describe('nhập kho', () => {
  it('chỉ liệt kê ngăn trống đúng cỡ hàng (QT14); thiếu ảnh thì báo lỗi và không gọi API', async () => {
    staff();
    mockBase();
    let called = false;
    server.use(
      http.post(url('/hub/orders/ORD-1/check-in'), () => ((called = true), HttpResponse.json({}))),
    );
    renderApp('/hub/check-in/ORD-1');
    const select = await screen.findByLabelText('Ngăn chứa', undefined, { timeout: 8000 });
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Chọn ngăn', 'A-1 (cỡ S)']);
    await userEvent.selectOptions(select, 'SLOT-A1');
    await userEvent.click(screen.getByRole('button', { name: 'Nhập kho' }));
    expect(await screen.findByText(/ít nhất một ảnh hoặc video/)).toBeInTheDocument();
    expect(called).toBe(false);
  }, 12_000);

  it('nhập kho thành công: gửi đúng body, hiện mã tem, hạn nhận, và tem trong iframe sandbox', async () => {
    staff();
    mockBase();
    let body: unknown;
    server.use(
      http.post(url('/hub/orders/ORD-1/check-in'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          orderId: 'ORD-1',
          status: 'STORED',
          sealCode: 'SEAL-88213',
          pickupDeadline: new Date(Date.now() + 48 * 3600_000).toISOString(),
        });
      }),
      http.get(url('/hub/orders/ORD-1/seal-label'), () =>
        HttpResponse.json({
          orderId: 'ORD-1',
          sealCode: 'SEAL-88213',
          hubId: 'HUB-1',
          slotCode: 'A-1',
          barcodeValue: 'BC-1',
          printableHtml: '<h1>TEM</h1><script>alert(1)</script>',
        }),
      ),
    );
    const { container } = renderApp('/hub/check-in/ORD-1');
    await userEvent.selectOptions(
      await screen.findByLabelText('Ngăn chứa', undefined, { timeout: 8000 }),
      'SLOT-A1',
    );
    await userEvent.type(screen.getByLabelText(/Dán đường dẫn/), 'https://cdn/x.jpg');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nhập kho' }));
    expect(await screen.findByText('Đã nhập kho', { selector: 'p' })).toBeInTheDocument();
    expect(body).toEqual({ hubId: 'HUB-1', slotId: 'SLOT-A1', photos: ['https://cdn/x.jpg'] });
    expect(screen.getAllByText('SEAL-88213', { selector: 'b' }).length).toBeGreaterThan(0);
    const frame = await waitFor(() => {
      const f = container.querySelector('iframe');
      if (!f) throw new Error('chưa có iframe');
      return f;
    });
    expect(frame.getAttribute('sandbox')).not.toContain('allow-scripts');
    expect(frame.getAttribute('srcdoc')).toContain('<h1>TEM</h1>');
    expect(screen.getByRole('button', { name: 'In tem' })).toBeInTheDocument();
  }, 12_000);

  it('quá 24 giờ (DEADLINE_PASSED) hiện thông báo rõ và làm mới đơn', async () => {
    staff();
    mockBase();
    let orderGets = 0;
    server.use(
      http.get(url('/orders/ORD-1'), () => {
        orderGets += 1;
        return HttpResponse.json(fakeOrder({ status: orderGets > 2 ? 'CANCELLED' : 'ESCROWED' }));
      }),
      http.post(url('/hub/orders/ORD-1/check-in'), () =>
        HttpResponse.json({ code: 'DEADLINE_PASSED', message: 'x' }, { status: 409 }),
      ),
    );
    renderApp('/hub/check-in/ORD-1');
    await userEvent.selectOptions(
      await screen.findByLabelText('Ngăn chứa', undefined, { timeout: 8000 }),
      'SLOT-A1',
    );
    await userEvent.type(screen.getByLabelText(/Dán đường dẫn/), 'https://cdn/x.jpg');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nhập kho' }));
    expect(await screen.findByText(/quá thời hạn/)).toBeInTheDocument();
    expect(screen.getByText(/Đã tải lại trạng thái đơn/)).toBeInTheDocument();
    await waitFor(() => expect(orderGets).toBeGreaterThanOrEqual(2));
  }, 12_000);

  it('từ chối nhập kho: cần lý do và ảnh, hỏi xác nhận trước khi gửi', async () => {
    staff();
    mockBase();
    let body: unknown;
    server.use(
      http.post(url('/hub/orders/ORD-1/reject-checkin'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          disputeId: 'DSP-1',
          orderId: 'ORD-1',
          openedBy: 'USR-STAFF',
          reason: 'x',
          status: 'OPEN',
          itemAtHub: false,
          createdAt: '2026-12-13T10:00:00Z',
        });
      }),
    );
    renderApp('/hub/check-in/ORD-1');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Từ chối nhập kho' }, { timeout: 8000 }),
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tiếp tục' }));
    expect(await within(dialog).findByText(/Lý do tối thiểu 5 ký tự/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Máy trầy xước nặng');
    await userEvent.type(within(dialog).getByLabelText(/Dán đường dẫn/), 'https://cdn/r.jpg');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tiếp tục' }));
    expect(await within(dialog).findByText(/đưa đơn sang tranh chấp/)).toBeInTheDocument();
    expect(body).toBeUndefined();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận từ chối' }));
    expect(await within(dialog).findByText(/Mã tranh chấp: DSP-1/)).toBeInTheDocument();
    expect(body).toEqual({ reason: 'Máy trầy xước nặng', photos: ['https://cdn/r.jpg'] });
  }, 15_000);
});

describe('giao khách (xuất kho)', () => {
  it('mã không đủ 6 số thì báo lỗi, không gọi API', async () => {
    staff();
    let called = false;
    server.use(
      http.post(url('/hub/pickups/verify'), () => ((called = true), HttpResponse.json({}))),
    );
    renderApp('/hub/pickup');
    await userEvent.type(
      await screen.findByLabelText('Mã nhận hàng 6 số', undefined, { timeout: 8000 }),
      '12345',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(await screen.findByText('Mã nhận hàng gồm đúng 6 chữ số')).toBeInTheDocument();
    expect(called).toBe(false);
  }, 12_000);

  it('đồng hồ kiểm tra theo inspectionDeadline của server, rồi cập nhật khi người mua từ chối', async () => {
    staff();
    mockBase();
    const deadline = new Date(Date.now() + 18 * 60_000).toISOString();
    let status = 'INSPECTING';
    server.use(
      http.post(url('/hub/pickups/verify'), async ({ request }) => {
        expect(await request.json()).toEqual({ pickupCode: '123456' });
        return HttpResponse.json(fakeOrder({ status: 'INSPECTING', inspectionDeadline: deadline }));
      }),
      http.get(url('/orders/ORD-1'), () =>
        HttpResponse.json(
          fakeOrder({ status: status as 'INSPECTING', inspectionDeadline: deadline }),
        ),
      ),
      http.get(url('/hub/orders/ORD-1/seal-label'), () =>
        HttpResponse.json({
          orderId: 'ORD-1',
          sealCode: 'S',
          hubId: 'HUB-1',
          slotCode: 'A-1',
          barcodeValue: 'b',
          printableHtml: '',
        }),
      ),
    );
    renderApp('/hub/pickup');
    await userEvent.type(
      await screen.findByLabelText('Mã nhận hàng 6 số', undefined, { timeout: 8000 }),
      '123456',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    const timer = await screen.findByRole('timer');
    expect(timer).toHaveTextContent(/17:5|18:00|17:4/);
    expect(await screen.findByText('A-1', { selector: 'b' })).toBeInTheDocument();
    status = 'DISPUTED';
    const link = await screen.findByRole(
      'link',
      { name: 'Lập biên bản từ chối' },
      { timeout: 8000 },
    );
    expect(link).toHaveAttribute('href', '/hub/incidents/ORD-1?type=BUYER_REJECT_INSPECTION');
  }, 20_000);

  it('mã sai hoặc hết hạn hiện thông báo từ server', async () => {
    staff();
    server.use(
      http.post(url('/hub/pickups/verify'), () =>
        HttpResponse.json({ code: 'DEADLINE_PASSED', message: 'x' }, { status: 409 }),
      ),
    );
    renderApp('/hub/pickup');
    await userEvent.type(
      await screen.findByLabelText('Mã nhận hàng 6 số', undefined, { timeout: 8000 }),
      '123456',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(await screen.findByText(/quá thời hạn/)).toBeInTheDocument();
  }, 12_000);
});

describe('trả hàng cho người bán', () => {
  it('đơn RETURNING: xác nhận rồi gọi return-to-seller', async () => {
    staff();
    mockBase({
      status: 'RETURNING',
      returnDeadline: new Date(Date.now() + 86400_000).toISOString(),
      storageFee: 20_000,
    });
    let called = false;
    server.use(
      http.post(url('/hub/orders/ORD-1/return-to-seller'), () => {
        called = true;
        return HttpResponse.json(fakeOrder({ status: 'CANCELLED', storageFee: 20_000 }));
      }),
    );
    renderApp('/hub/returns?order=ORD-1');
    await userEvent.click(
      await screen.findByRole(
        'button',
        { name: 'Xác nhận trả hàng cho người bán' },
        { timeout: 8000 },
      ),
    );
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xác nhận trả hàng' }),
    );
    expect(await screen.findByText(/tất toán đơn/)).toBeInTheDocument();
    expect(called).toBe(true);
  }, 12_000);

  it('đơn chưa ở RETURNING thì không cho trả', async () => {
    staff();
    mockBase({ status: 'STORED' });
    renderApp('/hub/returns?order=ORD-1');
    expect(
      await screen.findByText(/không ở trạng thái chờ người bán thu hồi/, undefined, {
        timeout: 8000,
      }),
    ).toBeInTheDocument();
  }, 12_000);
});

describe('biên bản sự cố', () => {
  it('chọn sẵn loại từ đường dẫn, bắt buộc lý do và ảnh, gửi đúng body', async () => {
    staff();
    mockBase({ status: 'DISPUTED' });
    let body: unknown;
    server.use(
      http.post(url('/hub/orders/ORD-1/incident-report'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          disputeId: 'DSP-9',
          orderId: 'ORD-1',
          openedBy: 'x',
          reason: 'x',
          status: 'OPEN',
          itemAtHub: true,
          createdAt: '2026-12-13T10:00:00Z',
        });
      }),
    );
    renderApp('/hub/incidents/ORD-1?type=HUB_LOST_OR_DAMAGED');
    const select = await screen.findByLabelText('Loại sự cố', undefined, { timeout: 8000 });
    expect(select).toHaveValue('HUB_LOST_OR_DAMAGED');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu biên bản' }));
    expect(await screen.findByText(/Mô tả tối thiểu 5 ký tự/)).toBeInTheDocument();
    expect(body).toBeUndefined();
    await userEvent.type(screen.getByLabelText('Mô tả'), 'Màn hình nứt khi lưu kho');
    await userEvent.type(screen.getByLabelText(/Dán đường dẫn/), 'https://cdn/i.jpg');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu biên bản' }));
    expect(await screen.findByText(/Hồ sơ tranh chấp DSP-9/)).toBeInTheDocument();
    expect(body).toEqual({
      incidentType: 'HUB_LOST_OR_DAMAGED',
      reason: 'Màn hình nứt khi lưu kho',
      photos: ['https://cdn/i.jpg'],
    });
  }, 15_000);
});
