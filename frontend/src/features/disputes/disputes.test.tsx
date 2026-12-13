import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { publishOrderEvent } from '@/shared/ws/bus';
import { mergeStoredDispute } from '@/shared/ws/events';
import { fakeOrder } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';

const url = (p: string) => `${API_BASE_URL}${p}`;
const iso = (ms: number) => new Date(Date.now() + ms).toISOString();

function dispute(over: Record<string, unknown> = {}) {
  return {
    disputeId: 'DSP-1',
    orderId: 'ORD-1',
    openedBy: 'USR-BUYER',
    reason: 'Máy hỏng loa',
    status: 'AWAITING_RETURN',
    itemAtHub: false,
    createdAt: iso(0),
    ...over,
  };
}

function mockOrder(status: Parameters<typeof fakeOrder>[0] = {}) {
  server.use(http.get(url('/orders/ORD-1'), () => HttpResponse.json(fakeOrder(status))));
}

describe('/orders/:id/dispute (người dùng)', () => {
  it('người mua HOLDING gửi khiếu nại: bắt buộc mô tả, cảnh báo 24 giờ đưa hàng về Hub, rồi xem hồ sơ', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrder({ status: 'HOLDING', holdUntil: iso(3600_000) });
    let body: unknown = null;
    server.use(
      http.post(url('/orders/ORD-1/disputes'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(dispute({ evidenceReturnDeadline: iso(24 * 3600_000) }), {
          status: 201,
        });
      }),
    );
    renderApp('/orders/ORD-1/dispute');
    const form = await screen.findByRole('form', { name: 'Khiếu nại lỗi ẩn' });
    expect(form).toHaveTextContent(/trong 24 giờ/);
    const send = within(form).getByRole('button', { name: 'Gửi khiếu nại' });
    expect(send).toBeDisabled();
    await userEvent.type(
      within(form).getByLabelText('Mô tả lỗi phát hiện'),
      'Loa rè từ lúc mở máy',
    );
    await userEvent.click(send);
    await waitFor(() => expect(body).toEqual({ reason: 'Loa rè từ lúc mở máy' }));
    expect(await screen.findByText('Chờ người mua đưa hàng về Hub')).toBeInTheDocument();
    expect(screen.getByText('DSP-1')).toBeInTheDocument();
  });

  it('người bán không có biểu mẫu khiếu nại lỗi ẩn', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockOrder({ status: 'HOLDING', holdUntil: iso(3600_000) });
    renderApp('/orders/ORD-1/dispute');
    expect(await screen.findByText(/hiện không thể khiếu nại/)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Khiếu nại lỗi ẩn' })).not.toBeInTheDocument();
  });

  it('đơn DISPUTED mà thiết bị chưa có mã hồ sơ: giải thích và cho nhập mã', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrder({ status: 'DISPUTED' });
    renderApp('/orders/ORD-1/dispute');
    expect(await screen.findByText(/chưa có mã hồ sơ tranh chấp/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Mã hồ sơ'), 'DSP-9');
    await userEvent.click(screen.getByRole('button', { name: 'Dùng mã này' }));
    expect(await screen.findByText('DSP-9')).toBeInTheDocument();
  });

  it('đã có phán quyết còn hạn: hiện số tiền hoàn từ server và cho kháng nghị một lần, lý do từ 10 ký tự', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrder({ status: 'DISPUTED' });
    mergeStoredDispute('ORD-1', {
      disputeId: 'DSP-1',
      status: 'DECIDED',
      decision: 'PARTIAL_REFUND',
      refundAmount: 100000,
      appealUntil: iso(40 * 3600_000),
    });
    let body: unknown = null;
    server.use(
      http.post(url('/disputes/DSP-1/appeal'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(dispute({ status: 'APPEALED' }));
      }),
    );
    renderApp('/orders/ORD-1/dispute');
    expect(await screen.findByText('Hoàn một phần cho người mua')).toBeInTheDocument();
    expect(screen.getByText(/Số tiền hoàn: 100\.000/)).toBeInTheDocument();
    const form = screen.getByRole('form', { name: 'Kháng nghị' });
    const send = within(form).getByRole('button', { name: 'Gửi kháng nghị' });
    await userEvent.type(within(form).getByLabelText('Lý do kháng nghị'), 'ngắn');
    expect(send).toBeDisabled();
    await userEvent.type(within(form).getByLabelText('Lý do kháng nghị'), ' nhưng đủ dài rồi');
    await userEvent.click(send);
    await waitFor(() => expect(body).toEqual({ reason: 'ngắn nhưng đủ dài rồi' }));
    expect(await screen.findByText(/Kháng nghị đã được gửi/)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Kháng nghị' })).not.toBeInTheDocument();
  });

  it('hết hạn kháng nghị hoặc đã kháng nghị thì không còn biểu mẫu', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrder({ status: 'DISPUTED' });
    mergeStoredDispute('ORD-1', { disputeId: 'DSP-1', status: 'DECIDED', appealUntil: iso(-1000) });
    renderApp('/orders/ORD-1/dispute');
    expect(await screen.findByText('Đã có phán quyết')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Kháng nghị' })).not.toBeInTheDocument();
  });

  it('sự kiện WS DISPUTE_DECIDED cập nhật hồ sơ và mở quyền kháng nghị', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockOrder({ status: 'DISPUTED' });
    mergeStoredDispute('ORD-1', { disputeId: 'DSP-1', status: 'OPEN' });
    renderApp('/orders/ORD-1/dispute');
    expect(await screen.findByText('Đã mở, chờ trọng tài')).toBeInTheDocument();
    act(() =>
      publishOrderEvent({
        event: 'DISPUTE_DECIDED',
        orderId: 'ORD-1',
        disputeId: 'DSP-1',
        decision: 'REFUND_BUYER',
        status: 'DECIDED',
        appealUntil: iso(40 * 3600_000),
        creditDelta: -20,
      }),
    );
    expect(await screen.findByRole('form', { name: 'Kháng nghị' })).toBeInTheDocument();
    expect(screen.getByText('Hoàn tiền cho người mua')).toBeInTheDocument();
    expect(screen.getByText(/Điểm tín nhiệm: -20/)).toBeInTheDocument();
  });

  it('bổ sung bằng chứng gửi đúng loại, đường dẫn và ghi chú', async () => {
    loginAs({ userId: 'USR-SELLER' });
    mockOrder({ status: 'DISPUTED' });
    mergeStoredDispute('ORD-1', { disputeId: 'DSP-1', status: 'AWAITING_EVIDENCE' });
    let body: unknown = null;
    server.use(
      http.post(url('/disputes/DSP-1/evidence'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            evidenceId: 'EV-1',
            orderId: 'ORD-1',
            uploadedBy: 'USR-SELLER',
            type: 'CHAT_LOG',
            url: 'https://cdn/chat.png',
            createdAt: iso(0),
          },
          { status: 201 },
        );
      }),
    );
    renderApp('/orders/ORD-1/dispute');
    const sec = await screen.findByRole('region', { name: 'Bổ sung bằng chứng' });
    await userEvent.selectOptions(within(sec).getByLabelText('Loại'), 'CHAT_LOG');
    await userEvent.type(within(sec).getByLabelText(/Dán đường dẫn/), 'https://cdn/chat.png');
    await userEvent.click(within(sec).getByRole('button', { name: 'Thêm' }));
    await userEvent.type(within(sec).getByLabelText(/Ghi chú/), 'Tin nhắn ngày 10');
    await userEvent.click(within(sec).getByRole('button', { name: 'Gửi bằng chứng' }));
    await waitFor(() =>
      expect(body).toEqual({
        type: 'CHAT_LOG',
        url: 'https://cdn/chat.png',
        note: 'Tin nhắn ngày 10',
      }),
    );
    expect(await within(sec).findByRole('list', { name: 'Bằng chứng đã gửi' })).toBeInTheDocument();
  });

  it('hồ sơ đã đóng không cho bổ sung bằng chứng', async () => {
    loginAs({ userId: 'USR-BUYER' });
    mockOrder({ status: 'COMPLETED' });
    mergeStoredDispute('ORD-1', { disputeId: 'DSP-1', status: 'CLOSED' });
    renderApp('/orders/ORD-1/dispute');
    expect(await screen.findByText('Đã đóng')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Bổ sung bằng chứng' })).not.toBeInTheDocument();
  });
});
