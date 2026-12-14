import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { fakeHub, fakeListing, fakeOffer, page } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';

const url = (p: string) => `${API_BASE_URL}${p}`;

function mockListing(over = {}) {
  server.use(
    http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing(over))),
    http.get(url('/hubs'), () => HttpResponse.json(page([fakeHub()]))),
  );
}

/** GET /offers trả danh sách hiện tại; gọi lại sau khi gửi/phản hồi để thấy dữ liệu server mới. */
function mockOffers(current: () => ReturnType<typeof fakeOffer>[]) {
  server.use(http.get(url('/offers'), () => HttpResponse.json(page(current(), { totalPages: 1 }))));
}

describe('gửi đề xuất giá', () => {
  it('kiểm tra giá tối thiểu 1.000 ₫ rồi gửi đúng body', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockListing();
    let offers: ReturnType<typeof fakeOffer>[] = [];
    mockOffers(() => offers);
    let body: unknown;
    server.use(
      http.post(url('/listings/LST-1/offers'), async ({ request }) => {
        body = await request.json();
        const created = fakeOffer({ price: 280_000 });
        offers = [created];
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    renderApp('/listings/LST-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Gửi đề xuất giá' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Giá đề xuất/), '500');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi đề xuất' }));
    expect(await within(dialog).findByText(/Giá tối thiểu/)).toBeInTheDocument();
    expect(body).toBeUndefined();
    await userEvent.clear(within(dialog).getByLabelText(/Giá đề xuất/));
    await userEvent.type(within(dialog).getByLabelText(/Giá đề xuất/), '280000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi đề xuất' }));
    await waitFor(() => expect(body).toEqual({ price: 280_000 }));
    const card = await screen.findByRole('region', { name: 'Đề xuất giá' });
    expect(within(card).getByText(/280\.000/)).toBeInTheDocument();
    expect(within(card).getByText('Đang chờ phản hồi')).toBeInTheDocument();
    expect(within(card).getByText(/Bạn còn 2\/3 lượt/)).toBeInTheDocument();
    expect(within(card).getByRole('timer')).toBeInTheDocument();
  });

  it('hết 3 lượt thì nút gửi bị vô hiệu kèm giải thích', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockListing();
    mockOffers(() => [fakeOffer({ status: 'DECLINED', buyerRoundCount: 3 })]);
    renderApp('/listings/LST-1');
    expect(await screen.findByRole('button', { name: 'Gửi đề xuất giá' })).toBeDisabled();
    expect(screen.getByText(/dùng hết 3 lượt/)).toBeInTheDocument();
  });

  it('server trả LISTING_RESERVED thì báo trong hộp thoại', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockListing();
    mockOffers(() => []);
    server.use(
      http.post(url('/listings/LST-1/offers'), () =>
        HttpResponse.json({ code: 'LISTING_RESERVED', message: 'x' }, { status: 409 }),
      ),
    );
    renderApp('/listings/LST-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Gửi đề xuất giá' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Giá đề xuất/), '250000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi đề xuất' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /đang được người khác đặt mua/,
    );
  });
});

describe('trạng thái đề xuất', () => {
  it('được chấp nhận: hiện hạn đặt hàng 2 giờ và nút Đặt hàng', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockListing();
    mockOffers(() => [
      fakeOffer({
        status: 'ACCEPTED',
        orderDeadline: new Date(Date.now() + 2 * 3600_000).toISOString(),
      }),
    ]);
    renderApp('/listings/LST-1');
    const card = await screen.findByRole('region', { name: 'Đề xuất giá' });
    expect(within(card).getByText('Đã được chấp nhận')).toBeInTheDocument();
    expect(within(card).getByText(/Hạn đặt hàng/)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Đặt hàng' })).toHaveAttribute(
      'href',
      '/checkout/OFR-1',
    );
  });

  it('hết hạn: hiện trạng thái hết hạn, không có nút Đặt hàng', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockListing();
    mockOffers(() => [fakeOffer({ status: 'EXPIRED' })]);
    renderApp('/listings/LST-1');
    const card = await screen.findByRole('region', { name: 'Đề xuất giá' });
    expect(within(card).getByText('Đã hết hạn')).toBeInTheDocument();
    expect(within(card).queryByRole('link', { name: 'Đặt hàng' })).not.toBeInTheDocument();
  });
});

describe('người nhận phản hồi', () => {
  it('chấp nhận ngay trên hộp thư đề xuất; OFFER_EXPIRED được giải thích', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockListing();
    let offer = fakeOffer();
    mockOffers(() => [offer]);
    let call = 0;
    server.use(
      http.post(url('/offers/OFR-1/respond'), async ({ request }) => {
        call += 1;
        const b = (await request.json()) as { action: string };
        expect(b.action).toBe('ACCEPT');
        if (call === 1)
          return HttpResponse.json({ code: 'OFFER_EXPIRED', message: 'x' }, { status: 409 });
        offer = fakeOffer({
          status: 'ACCEPTED',
          orderDeadline: new Date(Date.now() + 7200_000).toISOString(),
        });
        return HttpResponse.json(offer);
      }),
    );
    renderApp('/offers?role=SELLER');
    const card = await screen.findByRole('region', { name: 'Đề xuất giá' });
    await userEvent.click(within(card).getByRole('button', { name: 'Gửi phản hồi' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent(/Đề xuất giá đã hết hạn/);
    await userEvent.click(within(card).getByRole('button', { name: 'Gửi phản hồi' }));
    expect(await screen.findByText(/Đã chấp nhận\. Người mua có 2 giờ/)).toBeInTheDocument();
  });

  it('đề xuất ngược gửi counterPrice và bắt buộc có giá hợp lệ', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockListing();
    let offer = fakeOffer();
    mockOffers(() => [offer]);
    let body: unknown;
    server.use(
      http.post(url('/offers/OFR-1/respond'), async ({ request }) => {
        body = await request.json();
        offer = fakeOffer({ status: 'COUNTERED', sellerRoundCount: 1 });
        return HttpResponse.json(offer);
      }),
    );
    renderApp('/offers?role=SELLER');
    const card = await screen.findByRole('region', { name: 'Đề xuất giá' });
    await userEvent.click(within(card).getByLabelText('Đề xuất giá khác'));
    await userEvent.click(within(card).getByRole('button', { name: 'Gửi phản hồi' }));
    expect(await within(card).findByText('Vui lòng nhập giá')).toBeInTheDocument();
    expect(body).toBeUndefined();
    await userEvent.type(within(card).getByLabelText(/Giá đề xuất ngược/), '290000');
    await userEvent.click(within(card).getByRole('button', { name: 'Gửi phản hồi' }));
    await waitFor(() => expect(body).toEqual({ action: 'COUNTER', counterPrice: 290_000 }));
  });
});
