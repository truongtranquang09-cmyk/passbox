import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { setManualLocation } from '@/shared/lib/geo';
import { fakeHub, fakeListing, mockGeolocation, page } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';

const url = (p: string) => `${API_BASE_URL}${p}`;

function mockSearch(items = [fakeListing()], over: Parameters<typeof page>[1] = {}) {
  const calls: URLSearchParams[] = [];
  server.use(
    http.get(url('/listings'), ({ request }) => {
      const u = new URL(request.url);
      calls.push(u.searchParams);
      return HttpResponse.json(
        page(items, { page: Number(u.searchParams.get('page') ?? 0), ...over }),
      );
    }),
    http.get(url('/hubs'), () => HttpResponse.json(page([fakeHub()]))),
  );
  return calls;
}

describe('tìm kiếm tin đăng', () => {
  it('tìm theo vị trí hiện tại với bán kính mặc định 3 km', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    const calls = mockSearch();
    renderApp('/');
    expect(await screen.findByText('iPhone 13 128GB')).toBeInTheDocument();
    const q = calls[0]!;
    expect(q.get('radiusKm')).toBe('3');
    expect(q.get('lat')).toBe('21.01');
    expect(q.get('lng')).toBe('105.85');
    expect(q.get('size')).toBe('10');
  });

  it('đổi bán kính lên 5 km thì gọi lại với 5 km', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    const calls = mockSearch();
    renderApp('/');
    await screen.findByText('iPhone 13 128GB');
    const slider = screen.getByLabelText(/Bán kính/);
    expect(slider).toHaveAttribute('max', '5');
    // fireEvent-like change qua userEvent không hỗ trợ range tốt nên đặt giá trị trực tiếp
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(slider, { target: { value: '5' } });
    await waitFor(() => expect(calls.some((c) => c.get('radiusKm') === '5')).toBe(true));
  });

  it('URL cố nhét bán kính quá 5 km vẫn bị kẹp về 5 km', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    const calls = mockSearch();
    renderApp('/?radius=50');
    await screen.findByText('iPhone 13 128GB');
    expect(calls.every((c) => Number(c.get('radiusKm')) <= 5)).toBe(true);
    expect(calls[0]!.get('radiusKm')).toBe('5');
  });

  it('lọc danh mục gửi category lên server', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    const calls = mockSearch();
    renderApp('/');
    await screen.findByText('iPhone 13 128GB');
    await userEvent.selectOptions(screen.getByLabelText('Danh mục'), 'PHONES');
    await waitFor(() => expect(calls.some((c) => c.get('category') === 'PHONES')).toBe(true));
  });

  it('từ khóa được debounce: gõ nhanh chỉ gọi một lần với chuỗi cuối', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    const calls = mockSearch();
    renderApp('/');
    await screen.findByText('iPhone 13 128GB');
    const before = calls.length;
    await userEvent.type(screen.getByLabelText('Từ khóa'), 'laptop');
    await waitFor(() => expect(calls.some((c) => c.get('q') === 'laptop')).toBe(true));
    const withQ = calls.slice(before).filter((c) => c.has('q'));
    expect(withQ).toHaveLength(1);
  });

  it('phân trang theo page/size/totalElements', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    const calls = mockSearch([fakeListing()], { totalPages: 3, totalElements: 25 });
    renderApp('/');
    expect(await screen.findByText(/25 tin trong 3 km/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sau' }));
    await waitFor(() => expect(calls.some((c) => c.get('page') === '1')).toBe(true));
    expect(await screen.findByText(/Trang 2\/3/)).toBeInTheDocument();
  });

  it('không có kết quả thì gợi ý tăng bán kính', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    mockSearch([]);
    renderApp('/');
    expect(await screen.findByText(/Không có tin đăng trong bán kính này/)).toBeInTheDocument();
  });

  it('bị từ chối định vị thì báo và cho chọn điểm trên bản đồ; chọn xong thì tìm', async () => {
    mockGeolocation('denied');
    const calls = mockSearch();
    renderApp('/');
    expect(await screen.findByText(/từ chối quyền vị trí/)).toBeInTheDocument();
    expect(screen.getByText(/Chưa có vị trí của bạn/)).toBeInTheDocument();
    expect(calls).toHaveLength(0);
    setManualLocation({ lat: 21.02, lng: 105.86 });
    expect(await screen.findByText('iPhone 13 128GB')).toBeInTheDocument();
    expect(calls[0]!.get('lat')).toBe('21.02');
  });

  it('tải marker Hub đã duyệt quanh vị trí', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    let hubQuery: URLSearchParams | null = null;
    mockSearch();
    server.use(
      http.get(url('/hubs'), ({ request }) => {
        hubQuery = new URL(request.url).searchParams;
        return HttpResponse.json(page([fakeHub()]));
      }),
    );
    renderApp('/');
    await screen.findByText('iPhone 13 128GB');
    await waitFor(() => expect(hubQuery).not.toBeNull());
    expect(hubQuery!.get('lat')).toBe('21.01');
    expect(hubQuery!.get('radiusKm')).toBe('3');
  });

  it('tin RESERVED hiện nhãn trạng thái trong danh sách', async () => {
    mockGeolocation({ lat: 21.01, lng: 105.85 });
    mockSearch([fakeListing({ status: 'RESERVED' })]);
    renderApp('/');
    const card = (await screen.findByText('iPhone 13 128GB')).closest('li')!;
    expect(within(card).getByText('Đang được đặt mua')).toBeInTheDocument();
  });
});

describe('chi tiết tin đăng', () => {
  function mockDetail(over = {}) {
    server.use(
      http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing(over))),
      http.get(url('/hubs'), () => HttpResponse.json(page([fakeHub()]))),
    );
  }

  it('hiện thông số, video, Serial/IMEI, phụ kiện và Hub gần', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockDetail();
    const { container } = renderApp('/listings/LST-1');
    expect(await screen.findByRole('heading', { name: 'iPhone 13 128GB' })).toBeInTheDocument();
    expect(screen.getByText('356938035643809')).toBeInTheDocument();
    expect(screen.getByText('Sạc, hộp')).toBeInTheDocument();
    expect(screen.getByText('15%')).toBeInTheDocument();
    expect(container.querySelector('video')).toHaveAttribute(
      'src',
      'https://cdn.example/video.mp4',
    );
    expect(await screen.findByText('Cửa hàng Minh Anh')).toBeInTheDocument();
  });

  it('tin RESERVED: nút đề xuất giá bị vô hiệu kèm giải thích', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockDetail({ status: 'RESERVED' });
    renderApp('/listings/LST-1');
    expect(await screen.findByRole('button', { name: 'Gửi đề xuất giá' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/đang được người khác đặt mua/);
  });

  it('chủ tin không thấy nút đề xuất giá', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockDetail();
    renderApp('/listings/LST-1');
    expect(await screen.findByText('Đây là tin của bạn.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gửi đề xuất giá' })).not.toBeInTheDocument();
  });

  it('khách chưa đăng nhập được xem chi tiết và được mời đăng nhập', async () => {
    mockDetail();
    renderApp('/listings/LST-1');
    expect(
      await screen.findByRole('link', { name: /Đăng nhập để gửi đề xuất giá/ }),
    ).toBeInTheDocument();
  });

  it('tin không tồn tại hiện thông báo lỗi', async () => {
    server.use(
      http.get(url('/listings/LST-1'), () =>
        HttpResponse.json({ code: 'NOT_FOUND', message: 'x' }, { status: 404 }),
      ),
    );
    renderApp('/listings/LST-1');
    expect(await screen.findByText(/Không tìm thấy/)).toBeInTheDocument();
  });
});
