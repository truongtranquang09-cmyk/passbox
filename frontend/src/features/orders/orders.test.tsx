import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { publishOrderEvent } from '@/shared/ws/bus';
import { fakeHub, fakeListing, fakeOrder, page } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';

const url = (p: string) => `${API_BASE_URL}${p}`;
const iso = (ms: number) => new Date(Date.now() + ms).toISOString();

function mockOrders(orders: ReturnType<typeof fakeOrder>[]) {
  server.use(
    http.get(url('/orders'), () => HttpResponse.json(page(orders))),
    http.get(url('/orders/:id'), ({ params }) => {
      const o = orders.find((x) => x.orderId === params.id);
      return o
        ? HttpResponse.json(o)
        : HttpResponse.json({ code: 'NOT_FOUND', message: 'x' }, { status: 404 });
    }),
    http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())),
    http.get(url('/hubs'), () => HttpResponse.json(page([fakeHub()]))),
  );
}

describe('/orders: danh sách đơn của tôi', () => {
  it('chia vai trò và tab trạng thái, chỉ hiện đơn của chính mình', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([
      fakeOrder({ orderId: 'O-A', status: 'ESCROWED' }),
      fakeOrder({ orderId: 'O-B', status: 'COMPLETED', buyerId: 'USR-X', sellerId: 'USR-BUYER' }),
      fakeOrder({ orderId: 'O-C', status: 'CANCELLED' }),
      fakeOrder({ orderId: 'O-D', status: 'STORED', buyerId: 'USR-X', sellerId: 'USR-Y' }),
    ]);
    renderApp('/orders');

    const list = await screen.findByRole('list', { name: 'Danh sách đơn' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('Mua')).toBeInTheDocument();
    expect(within(list).getByText('Đã ký quỹ')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Đang xử lý \(1\)/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Tôi bán' }));
    await userEvent.click(screen.getByRole('tab', { name: /Hoàn tất \(1\)/ }));
    expect(
      within(await screen.findByRole('list', { name: 'Danh sách đơn' })).getByText('Bán'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Tôi mua' }));
    await userEvent.click(screen.getByRole('tab', { name: /Đã hủy/ }));
    expect(
      within(await screen.findByRole('list', { name: 'Danh sách đơn' })).getByText('Đã hủy'),
    ).toBeInTheDocument();
  });

  it('chưa có đơn thì hiện trạng thái rỗng', async () => {
    loginAs({ userId: 'USR-BUYER' });
    renderApp('/orders');
    expect(await screen.findByText('Bạn chưa có đơn mua nào')).toBeInTheDocument();
  });
});

describe('/orders/:id theo vai trò', () => {
  it('người bán ESCROWED qua Hub: địa chỉ Hub, giờ mở cửa, chỉ đường, đếm ngược sellerDeadline', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockOrders([fakeOrder({ status: 'ESCROWED', sellerDeadline: iso(20 * 3600_000) })]);
    renderApp('/orders/ORD-1');
    expect(await screen.findByText('Mang hàng tới Hub để nhập kho')).toBeInTheDocument();
    expect(await screen.findByText('Cửa hàng Minh Anh')).toBeInTheDocument();
    expect(screen.getByText('12 Tạ Quang Bửu')).toBeInTheDocument();
    expect(screen.getByText(/08:00-22:00/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chỉ đường' })).toHaveAttribute(
      'href',
      expect.stringContaining('destination=21.006,105.844'),
    );
    expect(screen.getByRole('timer')).toHaveTextContent('Hạn gửi hàng');
  });

  it('người dùng không thuộc đơn bị chặn bằng thông báo', async () => {
    loginAs({ userId: 'USR-STRANGER' });
    mockOrders([fakeOrder({ status: 'ESCROWED' })]);
    renderApp('/orders/ORD-1');
    expect(await screen.findByText(/không phải người mua hay người bán/)).toBeInTheDocument();
  });

  it('người bán P2P lấy QR, mã hết hạn thì tạo lại', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockOrders([fakeOrder({ status: 'ESCROWED', handoverType: 'P2P', hubId: null })]);
    let calls = 0;
    server.use(
      http.get(url('/orders/ORD-1/handover/qr'), () => {
        calls += 1;
        return HttpResponse.json({
          orderId: 'ORD-1',
          qrToken: `tok-${calls}`,
          expiresAt: calls === 1 ? iso(-1000) : iso(300_000),
        });
      }),
    );
    renderApp('/orders/ORD-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Lấy mã QR' }));
    expect(await screen.findByText(/Mã QR đã hết hiệu lực/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tạo lại mã QR' }));
    expect(await screen.findByRole('img', { name: 'Mã QR' })).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('người mua P2P: cảnh báo không hoàn tiền trước khi quét, rồi gửi qrToken', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([fakeOrder({ status: 'ESCROWED', handoverType: 'P2P', hubId: null })]);
    let body: unknown = null;
    server.use(
      http.post(url('/orders/ORD-1/handover/scan'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(fakeOrder({ status: 'COMPLETED', handoverType: 'P2P' }));
      }),
    );
    renderApp('/orders/ORD-1');
    await userEvent.click(await screen.findByRole('button', { name: /Quét mã QR của người bán/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/không thể khiếu nại hoàn tiền/);
    expect(body).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: /Tôi đã kiểm tra/ }));
    await userEvent.type(await screen.findByLabelText('Nhập mã QR của người bán'), 'tok-123');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(body).toEqual({ qrToken: 'tok-123' }));
    expect(await screen.findByText('Đơn hàng đã hoàn tất')).toBeInTheDocument();
  });

  it('người mua STORED: hiện mã nhận hàng đọc từ server, kèm cảnh báo phí lưu kho', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([fakeOrder({ status: 'STORED', buyerDeadline: iso(40 * 3600_000) })]);
    server.use(
      http.get(url('/orders/ORD-1/pickup-code'), () =>
        HttpResponse.json({ orderId: 'ORD-1', pickupCode: '482913' }),
      ),
    );
    renderApp('/orders/ORD-1');
    expect(await screen.findByText('482913')).toBeInTheDocument();
    expect(screen.getByText(/phí lưu kho theo chính sách/)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('Hạn nhận hàng');
  });

  it('người mua STORED nhưng chưa tải được mã: giải thích và cho thử lại', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([fakeOrder({ status: 'STORED', buyerDeadline: iso(40 * 3600_000) })]);
    server.use(
      http.get(url('/orders/ORD-1/pickup-code'), () =>
        HttpResponse.json({ code: 'NOT_FOUND', message: 'x' }, { status: 404 }),
      ),
    );
    renderApp('/orders/ORD-1');
    expect(await screen.findByText(/Chưa tải được mã nhận hàng/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('người bán STORED không thấy mã nhận hàng', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockOrders([fakeOrder({ status: 'STORED', buyerDeadline: iso(40 * 3600_000) })]);
    renderApp('/orders/ORD-1');
    expect(await screen.findByText('Hàng đã vào Hub, chờ người mua nhận')).toBeInTheDocument();
    expect(screen.queryByText('482913')).not.toBeInTheDocument();
  });

  it('INSPECTING: đồng ý nhận hàng điện tử thì server trả HOLDING và hiện hạn giữ tiền', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([fakeOrder({ status: 'INSPECTING', inspectionDeadline: iso(15 * 60_000) })]);
    server.use(
      http.post(url('/orders/ORD-1/accept'), () =>
        HttpResponse.json({ orderId: 'ORD-1', status: 'HOLDING', holdUntil: iso(24 * 3600_000) }),
      ),
    );
    renderApp('/orders/ORD-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Đồng ý nhận hàng' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đồng ý nhận hàng' }),
    );
    expect(await screen.findByText(/Tiền được giữ thêm/)).toBeInTheDocument();
  });

  it('INSPECTING: đồng ý nhận hàng thường thì hiện số tiền giải ngân của server', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([fakeOrder({ status: 'INSPECTING', inspectionDeadline: iso(15 * 60_000) })]);
    server.use(
      http.post(url('/orders/ORD-1/accept'), () =>
        HttpResponse.json({ orderId: 'ORD-1', status: 'COMPLETED', releasedAmount: 300000 }),
      ),
    );
    renderApp('/orders/ORD-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Đồng ý nhận hàng' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đồng ý nhận hàng' }),
    );
    expect(await screen.findByText(/Đã giải ngân 300\.000/)).toBeInTheDocument();
  });

  it('INSPECTING: từ chối bắt buộc lý do từ 5 ký tự và gửi kèm bằng chứng', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([fakeOrder({ status: 'INSPECTING', inspectionDeadline: iso(15 * 60_000) })]);
    let body: unknown = null;
    server.use(
      http.post(url('/orders/ORD-1/reject'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          disputeId: 'DSP-1',
          orderId: 'ORD-1',
          openedBy: 'USR-BUYER',
          reason: 'x',
          status: 'OPEN',
          itemAtHub: true,
          createdAt: iso(0),
        });
      }),
    );
    renderApp('/orders/ORD-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Từ chối' }));
    const dialog = await screen.findByRole('dialog');
    const send = within(dialog).getByRole('button', { name: 'Gửi từ chối' });
    expect(send).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Lý do từ chối'), 'Máy bị vỡ góc');
    expect(send).toBeEnabled();
    await userEvent.click(send);
    await waitFor(() => expect(body).toEqual({ reason: 'Máy bị vỡ góc' }));
    expect(JSON.parse(localStorage.getItem('passbox.dispute.ORD-1') ?? '{}')).toMatchObject({
      disputeId: 'DSP-1',
    });
  });

  it('HOLDING: người mua có liên kết khiếu nại lỗi ẩn', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([fakeOrder({ status: 'HOLDING', holdUntil: iso(20 * 3600_000) })]);
    const view = renderApp('/orders/ORD-1');
    expect(await screen.findByRole('link', { name: 'Khiếu nại lỗi ẩn' })).toHaveAttribute(
      'href',
      '/orders/ORD-1/dispute',
    );
    view.unmount();
  });

  it('COMPLETED: hiện số tiền giải ngân và điểm tín nhiệm từ sự kiện WS đã lưu, kèm liên kết đánh giá', async () => {
    loginAs({ userId: 'USR-SELLER' });
    localStorage.setItem(
      'passbox.orderResult.ORD-1',
      JSON.stringify({ releasedAmount: 285000, creditDelta: 5 }),
    );
    mockOrders([fakeOrder({ status: 'COMPLETED' })]);
    renderApp('/orders/ORD-1');
    expect(await screen.findByText(/285\.000/)).toBeInTheDocument();
    expect(screen.getByText('+5')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đánh giá giao dịch' })).toBeInTheDocument();
  });

  it('CANCELLED: hiện lý do bằng tiếng Việt và số tiền hoàn', async () => {
    loginAs({ userId: 'USR-BUYER' });
    localStorage.setItem(
      'passbox.orderResult.ORD-1',
      JSON.stringify({ reason: 'SELLER_SHIP_EXPIRED', refundedAmount: 316200 }),
    );
    mockOrders([fakeOrder({ status: 'CANCELLED' })]);
    renderApp('/orders/ORD-1');
    expect(await screen.findByText(/không gửi hàng tới Hub đúng hạn/)).toBeInTheDocument();
    expect(screen.getAllByText(/316\.200/).length).toBeGreaterThan(0);
  });

  it('RETURNING: người mua thấy phí lưu kho do server trả', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrders([
      fakeOrder({ status: 'RETURNING', storageFee: 20000, returnDeadline: iso(2 * 86400_000) }),
    ]);
    renderApp('/orders/ORD-1');
    expect(await screen.findByText(/Phí lưu kho đã trừ/)).toHaveTextContent('20.000');
  });
});

describe('/orders/:id cập nhật theo WS', () => {
  it('PICKUP_READY làm mới đơn, trang tự chuyển sang STORED và đọc mã từ server', async () => {
    loginAs({ userId: 'USR-BUYER' });
    let status: 'ESCROWED' | 'STORED' = 'ESCROWED';
    server.use(
      http.get(url('/orders/ORD-1'), () =>
        HttpResponse.json(
          fakeOrder({
            status,
            ...(status === 'STORED' ? { buyerDeadline: iso(40 * 3600_000) } : {}),
          }),
        ),
      ),
      http.get(url('/orders/ORD-1/pickup-code'), () =>
        HttpResponse.json({ orderId: 'ORD-1', pickupCode: '990011' }),
      ),
      http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())),
      http.get(url('/hubs'), () => HttpResponse.json(page([fakeHub()]))),
    );
    renderApp('/orders/ORD-1');
    expect(await screen.findByText(/chờ người bán gửi hàng tới Hub/)).toBeInTheDocument();
    status = 'STORED';
    act(() =>
      publishOrderEvent({
        event: 'PICKUP_READY',
        orderId: 'ORD-1',
        pickupCode: '990011',
        buyerDeadline: iso(40 * 3600_000),
      }),
    );
    expect(await screen.findByText('990011')).toBeInTheDocument();
  });

  it('sự kiện WS làm mới danh sách đơn đọc từ server', async () => {
    loginAs({ userId: 'USR-BUYER' });
    let items: ReturnType<typeof fakeOrder>[] = [];
    server.use(
      http.get(url('/orders'), () => HttpResponse.json(page(items))),
      http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())),
    );
    renderApp('/orders');
    await screen.findByText('Bạn chưa có đơn mua nào');
    items = [fakeOrder({ orderId: 'O-NEW', status: 'ESCROWED' })];
    act(() =>
      publishOrderEvent({
        event: 'ORDER_ESCROWED',
        orderId: 'O-NEW',
        sellerDeadline: iso(3600_000),
      }),
    );
    expect(await screen.findByRole('list', { name: 'Danh sách đơn' })).toHaveTextContent(
      'Đã ký quỹ',
    );
  });
});
