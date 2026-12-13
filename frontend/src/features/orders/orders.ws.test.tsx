import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { fakeHub, fakeListing, fakeOrder, page } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';

const capture = vi.hoisted(() => ({ onConnect: null as null | ((re: boolean) => void) }));
vi.mock('@/shared/ws/stomp', () => ({
  startOrderSocket: (o: { onConnect?: (re: boolean) => void }) => {
    capture.onConnect = o.onConnect ?? null;
    return () => undefined;
  },
}));

const url = (p: string) => `${API_BASE_URL}${p}`;

describe('mất kết nối WS rồi nối lại', () => {
  it('lần nối lại làm mới đơn đang xem để bù sự kiện đã lỡ', async () => {
    loginAs({ userId: 'USR-BUYER' });
    let status: 'ESCROWED' | 'CANCELLED' = 'ESCROWED';
    let gets = 0;
    server.use(
      http.get(url('/orders/ORD-1'), () => {
        gets += 1;
        return HttpResponse.json(fakeOrder({ status }));
      }),
      http.get(url('/listings/LST-1'), () => HttpResponse.json(fakeListing())),
      http.get(url('/hubs'), () => HttpResponse.json(page([fakeHub()]))),
    );
    renderApp('/orders/ORD-1');
    expect(await screen.findByText(/chờ người bán gửi hàng tới Hub/)).toBeInTheDocument();
    await waitFor(() => expect(capture.onConnect).not.toBeNull());

    // Mất mạng: trong lúc đó server hủy đơn (quá hạn). Lần kết nối đầu tiên không làm mới, lần nối lại thì có.
    status = 'CANCELLED';
    const before = gets;
    capture.onConnect?.(false);
    await new Promise((r) => setTimeout(r, 100));
    expect(gets).toBe(before);

    capture.onConnect?.(true);
    expect(await screen.findByText('Đơn hàng đã hủy')).toBeInTheDocument();
    expect(gets).toBeGreaterThan(before);
  });
});
