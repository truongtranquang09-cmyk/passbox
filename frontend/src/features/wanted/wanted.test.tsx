import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { fakeListing } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';
import { rememberListing } from '@/features/listings/myListings';
import { getOffer } from '@/features/offers/store';

const url = (p: string) => `${API_BASE_URL}${p}`;
const T = { timeout: 8000 };
const wanted = {
  requestId: 'WR-1',
  buyerId: 'USR-BUYER',
  category: 'PHONES',
  title: 'Cần iPhone 13',
  specs: '128GB, pin trên 85%',
  budget: 9000000,
  status: 'OPEN',
  createdAt: new Date().toISOString(),
};

describe('tin tìm mua', () => {
  it('đăng tin: kiểm tra ngân sách tối thiểu, gửi đúng payload rồi hiện trong danh sách của tôi', async () => {
    loginAs({ userId: 'USR-BUYER' });
    let body: unknown = null;
    server.use(
      http.post(url('/wanted-requests'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(wanted, { status: 201 });
      }),
    );
    renderApp('/wanted/new');
    const form = await screen.findByRole('form', { name: 'Tin tìm mua' }, T);
    await userEvent.click(within(form).getByRole('button', { name: 'Đăng tin tìm mua' }));
    expect(await within(form).findByText('Nhập tiêu đề (ít nhất 3 ký tự)')).toBeInTheDocument();
    expect(within(form).getByText(/Ngân sách tối thiểu 1\.000/)).toBeInTheDocument();
    expect(body).toBeNull();
    await userEvent.type(within(form).getByLabelText('Bạn cần mua gì'), 'Cần iPhone 13');
    await userEvent.type(within(form).getByLabelText('Thông số mong muốn'), '128GB, pin trên 85%');
    await userEvent.type(within(form).getByLabelText(/Ngân sách tối đa/), '9000000');
    await userEvent.click(within(form).getByRole('button', { name: 'Đăng tin tìm mua' }));
    await waitFor(() =>
      expect(body).toEqual({
        category: 'PHONES',
        title: 'Cần iPhone 13',
        specs: '128GB, pin trên 85%',
        budget: 9000000,
        location: null,
      }),
    );
    const list = await screen.findByRole('list', { name: 'Tin tìm mua của tôi' });
    expect(list).toHaveTextContent('WR-1');
    expect(list).toHaveTextContent('9.000.000');
  });

  it('người bán chào giá bằng tin OPEN của mình; đề xuất trả về được lưu để theo dõi', async () => {
    loginAs({ userId: 'USR-SELLER' });
    rememberListing('USR-SELLER', 'LST-1');
    rememberListing('USR-SELLER', 'LST-2');
    let body: unknown = null;
    server.use(
      http.get(url('/listings/LST-1'), () =>
        HttpResponse.json(fakeListing({ listingId: 'LST-1', title: 'iPhone 13 đẹp' })),
      ),
      http.get(url('/listings/LST-2'), () =>
        HttpResponse.json(fakeListing({ listingId: 'LST-2', title: 'Đã bán rồi', status: 'SOLD' })),
      ),
      http.post(url('/wanted-requests/WR-1/quotes'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            offerId: 'OFR-Q1',
            listingId: 'LST-1',
            buyerId: 'USR-BUYER',
            sellerId: 'USR-SELLER',
            proposerId: 'USR-SELLER',
            responderId: 'USR-BUYER',
            price: 8800000,
            round: 1,
            buyerRoundCount: 0,
            sellerRoundCount: 1,
            status: 'PENDING',
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
          },
          { status: 201 },
        );
      }),
    );
    renderApp('/wanted');
    const form = await screen.findByRole('form', { name: 'Chào giá' }, T);
    await userEvent.type(within(form).getByLabelText('Mã tin tìm mua'), 'WR-1');
    const select = await within(form).findByLabelText('Tin của bạn');
    expect(within(select).queryByText(/Đã bán rồi/)).not.toBeInTheDocument();
    await userEvent.type(within(form).getByLabelText(/Giá chào/), '8800000');
    await userEvent.click(within(form).getByRole('button', { name: 'Gửi chào giá' }));
    await waitFor(() => expect(body).toEqual({ listingId: 'LST-1', price: 8800000 }));
    expect(await within(form).findByText('OFR-Q1')).toBeInTheDocument();
    expect(getOffer('USR-SELLER', 'OFR-Q1')?.price).toBe(8800000);
  });

  it('chào giá vào tin không còn mở: hiện lỗi của server', async () => {
    loginAs({ userId: 'USR-SELLER' });
    rememberListing('USR-SELLER', 'LST-1');
    server.use(
      http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())),
      http.post(url('/wanted-requests/WR-9/quotes'), () =>
        HttpResponse.json({ code: 'INVALID_TRANSITION', message: 'x' }, { status: 409 }),
      ),
    );
    renderApp('/wanted');
    const form = await screen.findByRole('form', { name: 'Chào giá' }, T);
    await userEvent.type(within(form).getByLabelText('Mã tin tìm mua'), 'WR-9');
    await within(form).findByLabelText('Tin của bạn');
    await userEvent.type(within(form).getByLabelText(/Giá chào/), '5000');
    await userEvent.click(within(form).getByRole('button', { name: 'Gửi chào giá' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(
      /Trạng thái đơn hàng đã thay đổi/,
    );
  });

  it('chưa có tin nào để chào giá thì báo và dẫn tới đăng tin', async () => {
    loginAs({ userId: 'USR-SELLER' });
    renderApp('/wanted');
    expect(await screen.findByText(/chưa có tin đang mở/, undefined, T)).toBeInTheDocument();
  });
});

describe('trao đổi bù trừ (khung)', () => {
  it('nêu rõ là thử nghiệm, chặn hai tin trùng nhau, gửi đúng payload', async () => {
    loginAs({ userId: 'USR-BUYER' });
    let body: unknown = null;
    server.use(
      http.post(url('/swaps'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            swapId: 'SW-1',
            proposerId: 'USR-BUYER',
            offeredListingId: 'A',
            targetListingId: 'B',
            topUpAmount: 50000,
            status: 'PENDING',
            createdAt: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
    );
    renderApp('/swap?target=B');
    expect(
      await screen.findByText(/Chưa có tiền nào được khóa hay chuyển/, undefined, T),
    ).toBeInTheDocument();
    const target = screen.getByLabelText('Mã tin muốn đổi lấy');
    expect(target).toHaveValue('B');
    await userEvent.type(screen.getByLabelText(/Mã tin của bạn/), 'B');
    expect(screen.getByText('Hai tin phải khác nhau.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi đề nghị' })).toBeDisabled();
    await userEvent.clear(screen.getByLabelText(/Mã tin của bạn/));
    await userEvent.type(screen.getByLabelText(/Mã tin của bạn/), 'A');
    await userEvent.clear(screen.getByLabelText(/Tiền bù thêm/));
    await userEvent.type(screen.getByLabelText(/Tiền bù thêm/), '50000');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi đề nghị' }));
    await waitFor(() =>
      expect(body).toEqual({ offeredListingId: 'A', targetListingId: 'B', topUpAmount: 50000 }),
    );
    expect(await screen.findByText('SW-1')).toBeInTheDocument();
  });
});
