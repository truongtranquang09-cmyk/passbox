import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { fakeOrder } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';

const url = (p: string) => `${API_BASE_URL}${p}`;
const T = { timeout: 8000 };

describe('/orders/:id/review', () => {
  it('đơn COMPLETED: bắt buộc chọn sao, gửi sao và nhận xét, rồi không hiện lại biểu mẫu', async () => {
    loginAs({ userId: 'USR-BUYER' });
    let body: unknown = null;
    server.use(
      http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder({ status: 'COMPLETED' }))),
      http.post(url('/orders/ORD-1/reviews'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            reviewId: 'R1',
            orderId: 'ORD-1',
            reviewerId: 'USR-BUYER',
            revieweeId: 'USR-SELLER',
            stars: 4,
            createdAt: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
    );
    const view = renderApp('/orders/ORD-1/review');
    const send = await screen.findByRole('button', { name: 'Gửi đánh giá' }, T);
    expect(send).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: '4 sao' }));
    await userEvent.type(screen.getByLabelText(/Nhận xét/), 'Giao đúng hẹn');
    await userEvent.click(send);
    await waitFor(() => expect(body).toEqual({ stars: 4, comment: 'Giao đúng hẹn' }));
    expect(await screen.findByText(/Cảm ơn bạn đã đánh giá người bán/)).toBeInTheDocument();
    view.unmount();
    renderApp('/orders/ORD-1/review');
    expect(await screen.findByText(/Cảm ơn bạn đã đánh giá/, undefined, T)).toBeInTheDocument();
  });

  it('không gửi comment khi để trống', async () => {
    loginAs({ userId: 'USR-SELLER' });
    let body: unknown = null;
    server.use(
      http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder({ status: 'COMPLETED' }))),
      http.post(url('/orders/ORD-1/reviews'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            reviewId: 'R1',
            orderId: 'ORD-1',
            reviewerId: 'x',
            revieweeId: 'y',
            stars: 5,
            createdAt: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
    );
    renderApp('/orders/ORD-1/review');
    await userEvent.click(await screen.findByRole('radio', { name: '5 sao' }, T));
    await userEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));
    await waitFor(() => expect(body).toEqual({ stars: 5 }));
  });

  it('đơn chưa hoàn tất thì không cho đánh giá', async () => {
    loginAs({ userId: 'USR-BUYER' });
    server.use(
      http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder({ status: 'HOLDING' }))),
    );
    renderApp('/orders/ORD-1/review');
    expect(
      await screen.findByText(/Chỉ đánh giá được khi đơn đã hoàn tất/, undefined, T),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Đánh giá' })).not.toBeInTheDocument();
  });

  it('server từ chối (409) thì hiện thông báo, biểu mẫu vẫn còn', async () => {
    loginAs({ userId: 'USR-BUYER' });
    server.use(
      http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder({ status: 'COMPLETED' }))),
      http.post(url('/orders/ORD-1/reviews'), () =>
        HttpResponse.json({ code: 'INVALID_TRANSITION', message: 'x' }, { status: 409 }),
      ),
    );
    renderApp('/orders/ORD-1/review');
    await userEvent.click(await screen.findByRole('radio', { name: '3 sao' }, T));
    await userEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Trạng thái đơn hàng đã thay đổi/);
    expect(screen.getByRole('form', { name: 'Đánh giá' })).toBeInTheDocument();
  });
});
