import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { fakeHub, fakeListing, fakeOffer, fakeOrder, page } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';
import vectors from '../../../../contracts/domain/money-test-vectors.json';

const url = (p: string) => `${API_BASE_URL}${p}`;

const acceptedOffer = () =>
  fakeOffer({
    status: 'ACCEPTED',
    orderDeadline: new Date(Date.now() + 7200_000).toISOString(),
  });

function setup() {
  loginAs({ userId: 'USR-BUYER' });
  server.use(
    http.get(url('/offers'), () => HttpResponse.json(page([acceptedOffer()]))),
    http.get(url('/orders'), () => HttpResponse.json(page([]))),
    http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())),
    http.get(url('/hubs'), () =>
      HttpResponse.json(
        page([fakeHub(), fakeHub({ hubId: 'HUB-FULL', name: 'Hub đầy', freeSlots: 0 })]),
      ),
    ),
    http.get(url('/wallet'), () =>
      HttpResponse.json({
        walletId: 'W',
        ownerType: 'USER',
        availableBalance: 1_000_000,
        holdingBalance: 0,
        updatedAt: '2026-12-13T10:00:00Z',
      }),
    ),
  );
}

/** Đơn đã tạo trước đó được tìm lại từ GET /orders (không dựa vào bộ nhớ thiết bị). */
function mockExistingOrder() {
  server.use(http.get(url('/orders'), () => HttpResponse.json(page([fakeOrder()]))));
}

async function chooseHubAndConfirm() {
  await userEvent.click(await screen.findByLabelText(/Cửa hàng Minh Anh/));
  await userEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận đặt hàng' }));
}

describe('checkout: chọn giao nhận', () => {
  it('chỉ liệt kê Hub còn ngăn; chưa chọn Hub thì chưa bấm tiếp được', async () => {
    setup();
    renderApp('/checkout/OFR-1');
    expect(await screen.findByLabelText(/Cửa hàng Minh Anh/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Hub đầy/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
  });

  it('P2P hiện cảnh báo rõ và bắt buộc tick đồng ý', async () => {
    setup();
    renderApp('/checkout/OFR-1');
    await userEvent.click(await screen.findByLabelText(/Giao trực tiếp \(P2P\)/));
    expect(screen.getByRole('note')).toHaveTextContent(/không có bảo đảm lỗi ẩn/);
    expect(screen.getByRole('note')).toHaveTextContent(/không thể khiếu nại hoàn tiền/);
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/Tôi đã hiểu/));
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeEnabled();
  });

  it('server trả P2P_NOT_ALLOWED thì khóa lựa chọn P2P và giải thích', async () => {
    setup();
    server.use(
      http.post(url('/orders'), () =>
        HttpResponse.json({ code: 'P2P_NOT_ALLOWED', message: 'x' }, { status: 422 }),
      ),
    );
    renderApp('/checkout/OFR-1');
    await userEvent.click(await screen.findByLabelText(/Giao trực tiếp \(P2P\)/));
    await userEvent.click(screen.getByLabelText(/Tôi đã hiểu/));
    await userEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xác nhận đặt hàng' }),
    );
    expect(await screen.findByText(/không được giao dịch trực tiếp \(P2P\)/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Giao trực tiếp \(P2P\)/)).toBeDisabled();
  });

  it('OFFER_EXPIRED hiện màn rõ ràng kèm đường quay lại tin', async () => {
    setup();
    server.use(
      http.post(url('/orders'), () =>
        HttpResponse.json({ code: 'OFFER_EXPIRED', message: 'x' }, { status: 409 }),
      ),
    );
    renderApp('/checkout/OFR-1');
    await chooseHubAndConfirm();
    expect(await screen.findByText(/Đề xuất giá đã hết hạn/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quay lại tin đăng' })).toHaveAttribute(
      'href',
      '/listings/LST-1',
    );
  });
});

describe('checkout: tạo đơn và thanh toán', () => {
  it('gửi hubId và Idempotency-Key, rồi hiện phiếu đặt hàng ba thành phần giá theo server', async () => {
    setup();
    let key: string | null = null;
    let body: unknown;
    server.use(
      http.post(url('/orders'), async ({ request }) => {
        key = request.headers.get('Idempotency-Key');
        body = await request.json();
        return HttpResponse.json(
          {
            orderId: 'ORD-1',
            status: 'PENDING_PAYMENT',
            agreedPrice: 300000,
            platformFee: 15000,
            vat: 1200,
            totalAmount: 316200,
            paymentExpiresAt: new Date(Date.now() + 900_000).toISOString(),
          },
          { status: 201 },
        );
      }),
      http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder())),
    );
    renderApp('/checkout/OFR-1');
    await chooseHubAndConfirm();
    const slip = await screen.findByRole('region', { name: 'Phiếu đặt hàng' });
    expect(key).toBeTruthy();
    expect(body).toEqual({ offerId: 'OFR-1', handoverType: 'HUB', hubId: 'HUB-1' });
    const d = within(slip).getByLabelText('Chi tiết giá');
    expect(within(d).getByText(/300\.000/)).toBeInTheDocument();
    expect(within(d).getByText(/15\.000/)).toBeInTheDocument();
    expect(within(d).getByText(/1\.200/)).toBeInTheDocument();
    expect(within(d).getByText(/316\.200/)).toBeInTheDocument();
    expect(within(slip).getByRole('timer')).toHaveTextContent(/Hạn thanh toán/);
  });

  it('bấm xác nhận hai lần liên tiếp chỉ gửi một yêu cầu tạo đơn', async () => {
    setup();
    let calls = 0;
    server.use(
      http.post(url('/orders'), async () => {
        calls += 1;
        await new Promise((r) => setTimeout(r, 150));
        return HttpResponse.json(
          {
            orderId: 'ORD-1',
            status: 'PENDING_PAYMENT',
            agreedPrice: 300000,
            platformFee: 15000,
            vat: 1200,
            totalAmount: 316200,
            paymentExpiresAt: new Date(Date.now() + 900_000).toISOString(),
          },
          { status: 201 },
        );
      }),
      http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder())),
    );
    renderApp('/checkout/OFR-1');
    await userEvent.click(await screen.findByLabelText(/Cửa hàng Minh Anh/));
    await userEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    const confirm = within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Xác nhận đặt hàng',
    });
    await userEvent.dblClick(confirm);
    await screen.findByRole('region', { name: 'Phiếu đặt hàng' });
    expect(calls).toBe(1);
  });

  it('thanh toán ví hai lần liên tiếp dùng cùng Idempotency-Key và chuyển sang đơn khi ESCROWED', async () => {
    setup();
    mockExistingOrder();
    const keys: (string | null)[] = [];
    let paid = false;
    server.use(
      http.get(url('/orders/ORD-1'), () =>
        HttpResponse.json(fakeOrder({ status: paid ? 'ESCROWED' : 'PENDING_PAYMENT' })),
      ),
      http.post(url('/orders/ORD-1/payments'), async ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        await new Promise((r) => setTimeout(r, 100));
        paid = true;
        return HttpResponse.json({ paymentId: 'PAY-1', status: 'PAID', amount: 316200 });
      }),
    );
    const { router } = renderApp('/checkout/OFR-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Tiếp tục thanh toán' }));
    const pay = await screen.findByRole('button', { name: /Thanh toán .* từ ví/ });
    await userEvent.dblClick(pay);
    await waitFor(() => expect(router.state.location.pathname).toBe('/orders/ORD-1'));
    expect(keys).toHaveLength(1);
    expect(keys[0]).toBeTruthy();
  });

  it('không đủ số dư ví: gợi ý nạp tiền hoặc đổi sang QR', async () => {
    setup();
    mockExistingOrder();
    server.use(
      http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder())),
      http.post(url('/orders/ORD-1/payments'), () =>
        HttpResponse.json({ code: 'INSUFFICIENT_BALANCE', message: 'x' }, { status: 422 }),
      ),
    );
    renderApp('/checkout/OFR-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Tiếp tục thanh toán' }));
    await userEvent.click(await screen.findByRole('button', { name: /Thanh toán .* từ ví/ }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('link', { name: 'Nạp tiền vào ví' })).toHaveAttribute(
      'href',
      '/wallet',
    );
    await userEvent.click(within(alert).getByRole('button', { name: 'Thanh toán bằng QR' }));
    expect(screen.getByRole('button', { name: 'Tạo mã QR' })).toBeInTheDocument();
  });

  it('thanh toán QR hiện mã và đếm ngược; đơn chuyển ESCROWED qua làm mới thì sang trang đơn', async () => {
    setup();
    mockExistingOrder();
    let escrowed = false;
    server.use(
      http.get(url('/orders/ORD-1'), () =>
        HttpResponse.json(fakeOrder({ status: escrowed ? 'ESCROWED' : 'PENDING_PAYMENT' })),
      ),
      http.post(url('/orders/ORD-1/payments'), () =>
        HttpResponse.json(
          {
            paymentId: 'PAY-1',
            status: 'PENDING',
            amount: 316200,
            qrContent: 'VIETQR',
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
          },
          { status: 201 },
        ),
      ),
    );
    const { router } = renderApp('/checkout/OFR-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Tiếp tục thanh toán' }));
    await userEvent.click(await screen.findByLabelText(/Quét mã VietQR/));
    await userEvent.click(screen.getByRole('button', { name: 'Tạo mã QR' }));
    expect(await screen.findByRole('img', { name: 'Mã QR' })).toBeInTheDocument();
    escrowed = true;
    await waitFor(() => expect(router.state.location.pathname).toBe('/orders/ORD-1'), {
      timeout: 8000,
    });
  }, 12_000);

  it('hết 15 phút: gọi lại GET /orders/{id} và hiện trạng thái server trả về', async () => {
    setup();
    mockExistingOrder();
    let gets = 0;
    server.use(
      http.get(url('/orders/ORD-1'), () => {
        gets += 1;
        return HttpResponse.json(
          gets === 1
            ? fakeOrder({ paymentExpiresAt: new Date(Date.now() + 1500).toISOString() })
            : fakeOrder({ status: 'CANCELLED' }),
        );
      }),
    );
    renderApp('/checkout/OFR-1');
    expect(await screen.findByRole('timer')).toBeInTheDocument();
    expect(
      await screen.findByText(/Đơn đã bị hủy hoặc quá hạn thanh toán/, undefined, {
        timeout: 6000,
      }),
    ).toBeInTheDocument();
    expect(gets).toBeGreaterThanOrEqual(2);
  }, 10_000);

  it('hủy đơn khi còn PENDING_PAYMENT gọi POST /orders/{id}/cancel', async () => {
    setup();
    mockExistingOrder();
    let cancelled = false;
    server.use(
      http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder())),
      http.post(url('/orders/ORD-1/cancel'), () => {
        cancelled = true;
        return HttpResponse.json(fakeOrder({ status: 'CANCELLED' }));
      }),
    );
    renderApp('/checkout/OFR-1');
    await userEvent.click((await screen.findAllByRole('button', { name: 'Hủy đơn' }))[0]!);
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hủy đơn' }),
    );
    await waitFor(() => expect(cancelled).toBe(true));
    expect(await screen.findByText(/Đơn đã bị hủy hoặc quá hạn/)).toBeInTheDocument();
  });
});

describe('MoneyBreakdown với ví dụ tiền của contract', () => {
  it('hiển thị đúng số server trả cho mọi ví dụ trong money-test-vectors.json', async () => {
    const { render } = await import('@testing-library/react');
    const { MoneyBreakdown } = await import('@/shared/ui/MoneyBreakdown');
    type V = {
      input: { agreedPrice: number };
      expected: { platformFee?: number; vat?: number; totalAmount?: number };
    };
    const list = (vectors as { vectors: V[] }).vectors
      .filter(
        (v) =>
          v.expected.platformFee !== undefined &&
          v.expected.vat !== undefined &&
          v.expected.totalAmount !== undefined,
      )
      .map((v) => ({
        agreedPrice: v.input.agreedPrice,
        platformFee: v.expected.platformFee!,
        vat: v.expected.vat!,
        totalAmount: v.expected.totalAmount!,
      }));
    expect(list.length).toBeGreaterThan(0);
    for (const v of list) {
      const { unmount, container } = render(<MoneyBreakdown {...v} />);
      const text = container.textContent ?? '';
      for (const n of [v.agreedPrice, v.platformFee, v.vat, v.totalAmount]) {
        expect(text).toContain(n.toLocaleString('vi-VN'));
      }
      unmount();
    }
    vi.restoreAllMocks();
  });
});
