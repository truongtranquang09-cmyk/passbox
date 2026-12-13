import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { setManualLocation } from '@/shared/lib/geo';
import { mockUpload, setUploadImpl } from '@/shared/lib/upload';
import { fakeListing } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';
import { getMyListingIds, rememberListing } from './myListings';

const url = (p: string) => `${API_BASE_URL}${p}`;

afterEach(() => setUploadImpl(mockUpload));

async function fillBasics(over: { category?: string; skipVideo?: boolean; serial?: string } = {}) {
  await userEvent.selectOptions(
    await screen.findByLabelText('Danh mục'),
    over.category ?? 'FASHION',
  );
  await userEvent.type(screen.getByLabelText('Tiêu đề'), 'Áo khoác gió');
  await userEvent.type(screen.getByLabelText(/Giá bán/), '250000');
  await userEvent.type(screen.getByLabelText(/hao mòn/), '10');
  await userEvent.type(screen.getByLabelText('Phụ kiện đi kèm'), 'Không có');
  await userEvent.selectOptions(screen.getByLabelText('Kích thước'), 'S');
  if (over.serial) await userEvent.type(screen.getByLabelText(/Serial/), over.serial);
  if (!over.skipVideo) {
    await userEvent.type(
      screen.getByLabelText(/Dán đường dẫn cho Video/),
      'https://cdn.example/v.mp4',
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Thêm' })[0]!);
  }
}

describe('đăng tin', () => {
  it('thiếu video và thiếu Serial/IMEI của đồ điện tử thì báo lỗi, không gọi API', async () => {
    loginAs();
    setManualLocation({ lat: 21, lng: 105.8 });
    let called = false;
    server.use(
      http.post(url('/listings'), () => ((called = true), HttpResponse.json({}, { status: 201 }))),
    );
    renderApp('/sell/new');
    await fillBasics({ category: 'PHONES', skipVideo: true });
    await userEvent.click(screen.getByRole('button', { name: 'Đăng tin' }));
    expect(await screen.findByText(/Cần có video vận hành/)).toBeInTheDocument();
    expect(screen.getByText(/bắt buộc nhập Serial hoặc IMEI/)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('đồ không phải điện tử không bắt buộc Serial/IMEI', async () => {
    loginAs();
    setManualLocation({ lat: 21, lng: 105.8 });
    renderApp('/sell/new');
    await fillBasics({ category: 'FASHION' });
    await userEvent.click(screen.getByRole('button', { name: 'Đăng tin' }));
    await waitFor(() => expect(screen.queryByText(/bắt buộc nhập Serial/)).not.toBeInTheDocument());
  });

  it('chưa chọn vị trí thì báo lỗi', async () => {
    loginAs();
    renderApp('/sell/new');
    await fillBasics();
    await userEvent.click(screen.getByRole('button', { name: 'Đăng tin' }));
    expect(
      await screen.findByText(/chọn vị trí trên bản đồ/, { selector: '[role=alert]' }),
    ).toBeInTheDocument();
  });

  it('gửi đúng body, lưu listingId và chuyển sang Tin của tôi', async () => {
    loginAs({ userId: 'USR-9' });
    setManualLocation({ lat: 21.1, lng: 105.9 });
    let body: unknown;
    server.use(
      http.post(url('/listings'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(fakeListing({ listingId: 'LST-NEW', title: 'Áo khoác gió' }), {
          status: 201,
        });
      }),
      http.get(url('/listings/LST-NEW'), () =>
        HttpResponse.json(fakeListing({ listingId: 'LST-NEW', title: 'Áo khoác gió' })),
      ),
    );
    const { router } = renderApp('/sell/new');
    await fillBasics({ category: 'FASHION' });
    await userEvent.click(screen.getByRole('button', { name: 'Đăng tin' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/sell'));
    expect(body).toMatchObject({
      category: 'FASHION',
      title: 'Áo khoác gió',
      price: 250000,
      wearPercent: 10,
      accessories: 'Không có',
      sizeClass: 'S',
      videoUrl: 'https://cdn.example/v.mp4',
      location: { lat: 21.1, lng: 105.9 },
    });
    expect(getMyListingIds('USR-9')).toEqual(['LST-NEW']);
    expect(await screen.findByText('Áo khoác gió')).toBeInTheDocument();
  });

  it('VALIDATION_ERROR.details hiện đúng theo từng trường', async () => {
    loginAs();
    setManualLocation({ lat: 21, lng: 105.8 });
    server.use(
      http.post(url('/listings'), () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            message: 'x',
            details: { title: 'Tiêu đề chứa từ cấm', videoUrl: 'Video không truy cập được' },
          },
          { status: 400 },
        ),
      ),
    );
    renderApp('/sell/new');
    await fillBasics();
    await userEvent.click(screen.getByRole('button', { name: 'Đăng tin' }));
    expect(await screen.findByText('Tiêu đề chứa từ cấm')).toBeInTheDocument();
    expect(screen.getByText('Video không truy cập được')).toBeInTheDocument();
  });

  it('HIGH_VALUE_RESTRICTED hiện ngay tại ô giá', async () => {
    loginAs({ creditScore: 40 });
    setManualLocation({ lat: 21, lng: 105.8 });
    server.use(
      http.post(url('/listings'), () =>
        HttpResponse.json({ code: 'HIGH_VALUE_RESTRICTED', message: 'x' }, { status: 422 }),
      ),
    );
    renderApp('/sell/new');
    await fillBasics();
    await userEvent.click(screen.getByRole('button', { name: 'Đăng tin' }));
    const alert = await screen.findByText(/1\.000\.000/, { selector: '[role=alert]' });
    expect(alert).toBeInTheDocument();
  });

  it('tải video lên (mô phỏng) hiện tên tệp; lỗi thì cho thử lại', async () => {
    loginAs();
    setManualLocation({ lat: 21, lng: 105.8 });
    let attempts = 0;
    setUploadImpl(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('mạng lỗi');
      return 'https://mock-upload.passbox.local/x/clip.mp4';
    });
    renderApp('/sell/new');
    const input = await screen.findByLabelText('Video vận hành (bắt buộc)');
    await userEvent.upload(input, new File(['x'], 'clip.mp4', { type: 'video/mp4' }));
    expect(await screen.findByText('Tải lên thất bại.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('clip.mp4')).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});

describe('Tin của tôi', () => {
  it('chỉ cho sửa và đóng khi tin chưa có đơn (OPEN); RESERVED bị vô hiệu', async () => {
    loginAs({ userId: 'USR-S' });
    rememberListing('USR-S', 'L-OPEN');
    rememberListing('USR-S', 'L-RES');
    server.use(
      http.get(url('/listings/L-OPEN'), () =>
        HttpResponse.json(fakeListing({ listingId: 'L-OPEN', title: 'Tin mở', sellerId: 'USR-S' })),
      ),
      http.get(url('/listings/L-RES'), () =>
        HttpResponse.json(
          fakeListing({
            listingId: 'L-RES',
            title: 'Tin đang đặt',
            sellerId: 'USR-S',
            status: 'RESERVED',
          }),
        ),
      ),
    );
    renderApp('/sell');
    const open = (await screen.findByText('Tin mở')).closest('li')!;
    const reserved = (await screen.findByText('Tin đang đặt')).closest('li')!;
    expect(within(open).getByRole('link', { name: 'Sửa' })).toHaveAttribute(
      'href',
      '/sell/L-OPEN/edit',
    );
    expect(within(open).getByRole('button', { name: 'Đóng tin' })).toBeEnabled();
    expect(within(reserved).getByRole('button', { name: 'Sửa' })).toBeDisabled();
    expect(within(reserved).getByRole('button', { name: 'Đóng tin' })).toBeDisabled();
    expect(within(reserved).getByText('Đang được đặt mua')).toBeInTheDocument();
  });

  it('đóng tin gọi DELETE sau khi xác nhận', async () => {
    loginAs({ userId: 'USR-S' });
    rememberListing('USR-S', 'L-OPEN');
    let deleted = false;
    server.use(
      http.get(url('/listings/L-OPEN'), () =>
        HttpResponse.json(
          fakeListing({
            listingId: 'L-OPEN',
            title: 'Tin mở',
            sellerId: 'USR-S',
            status: deleted ? 'CLOSED' : 'OPEN',
          }),
        ),
      ),
      http.delete(url('/listings/L-OPEN'), () => {
        deleted = true;
        return HttpResponse.json(fakeListing({ listingId: 'L-OPEN', status: 'CLOSED' }));
      }),
    );
    renderApp('/sell');
    await userEvent.click(await screen.findByRole('button', { name: 'Đóng tin' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng tin' }));
    await waitFor(() => expect(deleted).toBe(true));
    expect(await screen.findByText('Đã đóng')).toBeInTheDocument();
  });

  it('server trả LISTING_RESERVED khi đóng thì giải thích trong hộp thoại', async () => {
    loginAs({ userId: 'USR-S' });
    rememberListing('USR-S', 'L-OPEN');
    server.use(
      http.get(url('/listings/L-OPEN'), () =>
        HttpResponse.json(fakeListing({ listingId: 'L-OPEN', title: 'Tin mở', sellerId: 'USR-S' })),
      ),
      http.delete(url('/listings/L-OPEN'), () =>
        HttpResponse.json({ code: 'LISTING_RESERVED', message: 'x' }, { status: 409 }),
      ),
    );
    renderApp('/sell');
    await userEvent.click(await screen.findByRole('button', { name: 'Đóng tin' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng tin' }));
    expect(
      await within(await screen.findByRole('dialog')).findByText(/đang được người khác đặt mua/),
    ).toBeInTheDocument();
  });

  it('sửa tin của người khác bị chặn', async () => {
    loginAs({ userId: 'USR-OTHER' });
    server.use(http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())));
    renderApp('/sell/LST-1/edit');
    expect(await screen.findByText(/không phải người đăng tin này/)).toBeInTheDocument();
  });

  it('sửa tin RESERVED bị chặn; tin OPEN gửi PUT chỉ với trường cho phép', async () => {
    loginAs({ userId: 'USR-SELLER' });
    let body: Record<string, unknown> = {};
    server.use(
      http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())),
      http.put(url('/listings/LST-1'), async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(fakeListing({ title: 'Tiêu đề mới' }));
      }),
    );
    const { router } = renderApp('/sell/LST-1/edit');
    const title = await screen.findByLabelText('Tiêu đề');
    await userEvent.clear(title);
    await userEvent.type(title, 'Tiêu đề mới');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/listings/LST-1'));
    expect(body.title).toBe('Tiêu đề mới');
    expect(body).not.toHaveProperty('category');
    expect(body).not.toHaveProperty('location');
  });

  it('trang sửa của tin RESERVED báo không sửa được', async () => {
    loginAs({ userId: 'USR-SELLER' });
    server.use(
      http.get(url('/listings/LST-1'), () =>
        HttpResponse.json(fakeListing({ status: 'RESERVED' })),
      ),
    );
    renderApp('/sell/LST-1/edit');
    expect(await screen.findByText(/đang có đơn xử lý/)).toBeInTheDocument();
  });
});
