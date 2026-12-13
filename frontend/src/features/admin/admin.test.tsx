import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { fakeOrder, page } from '@/test/fixtures';
import { server } from '@/test/msw';
import { loginAs, renderApp } from '@/test/utils';
import { slaDeadline } from './DisputeQueuePage';
import { percentToRate, rateToPercent } from './PoliciesPage';

const url = (p: string) => `${API_BASE_URL}${p}`;
const iso = (ms: number) => new Date(Date.now() + ms).toISOString();
const T = { timeout: 8000 };

function dispute(over: Record<string, unknown> = {}) {
  return {
    disputeId: 'DSP-1',
    orderId: 'ORD-1',
    openedBy: 'USR-BUYER',
    reason: 'Máy hỏng loa',
    status: 'OPEN',
    itemAtHub: true,
    createdAt: iso(-3600_000),
    ...over,
  };
}

describe('hàng đợi tranh chấp', () => {
  it('slaDeadline: thứ Sáu + 3 ngày làm việc = thứ Tư, bỏ cuối tuần', () => {
    expect(slaDeadline('2026-12-11T03:00:00Z').toISOString().slice(0, 10)).toBe('2026-12-16');
    expect(slaDeadline('2026-12-14T03:00:00Z').toISOString().slice(0, 10)).toBe('2026-12-17');
  });

  it('gửi bộ lọc trạng thái và trang lên server, hồ sơ cũ nhất lên đầu', async () => {
    loginAs({ role: 'ARBITRATOR', userId: 'USR-ARB' });
    const queries: string[] = [];
    server.use(
      http.get(url('/admin/disputes'), ({ request }) => {
        queries.push(new URL(request.url).search);
        return HttpResponse.json(
          page(
            [
              dispute({ disputeId: 'DSP-NEW', createdAt: iso(-1000) }),
              dispute({ disputeId: 'DSP-OLD', createdAt: iso(-86400_000 * 2) }),
            ],
            { totalPages: 3, totalElements: 55 },
          ),
        );
      }),
    );
    renderApp('/admin/disputes');
    const list = await screen.findByRole('list', { name: 'Danh sách hồ sơ' }, T);
    const rows = within(list).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('DSP-OLD');
    expect(rows[1]).toHaveTextContent('DSP-NEW');
    await userEvent.selectOptions(screen.getByLabelText('Lọc theo trạng thái'), 'APPEALED');
    await waitFor(() => expect(queries.some((q) => q.includes('status=APPEALED'))).toBe(true));
    await userEvent.click(screen.getByRole('button', { name: 'Sau' }));
    await waitFor(() => expect(queries.some((q) => q.includes('page=1'))).toBe(true));
  });

  it('trọng tài không thấy mục cấu hình của Admin', async () => {
    loginAs({ role: 'ARBITRATOR', userId: 'USR-ARB' });
    server.use(http.get(url('/admin/disputes'), () => HttpResponse.json(page([]))));
    renderApp('/admin/disputes');
    await screen.findByText('Không có hồ sơ nào', undefined, T);
    expect(screen.queryByRole('link', { name: 'Chính sách phí' })).not.toBeInTheDocument();
  });
});

function detail(over: Record<string, unknown> = {}, evidences: unknown[] = []) {
  return {
    dispute: dispute(over),
    order: fakeOrder({ status: 'DISPUTED' }),
    evidences,
  };
}

describe('chi tiết tranh chấp và phán quyết', () => {
  it('hiện ba thành phần giá, bằng chứng ảnh/video, và chặn đường dẫn không an toàn', async () => {
    loginAs({ role: 'ARBITRATOR', userId: 'USR-ARB' });
    server.use(
      http.get(url('/admin/disputes/DSP-1'), () =>
        HttpResponse.json(
          detail({}, [
            {
              evidenceId: 'EV-1',
              orderId: 'ORD-1',
              uploadedBy: 'U',
              type: 'PHOTO',
              url: 'https://cdn/a.jpg',
              createdAt: iso(-5000),
            },
            {
              evidenceId: 'EV-2',
              orderId: 'ORD-1',
              uploadedBy: 'U',
              type: 'BUYER_VIDEO',
              url: 'https://cdn/v.mp4',
              createdAt: iso(-4000),
            },
            {
              evidenceId: 'EV-3',
              orderId: 'ORD-1',
              uploadedBy: 'H',
              type: 'HUB_REPORT',
              url: 'javascript:alert(1)',
              note: 'Vỡ góc',
              createdAt: iso(-3000),
            },
          ]),
        ),
      ),
    );
    renderApp('/admin/disputes/DSP-1');
    expect(await screen.findByText('Hồ sơ DSP-1', undefined, T)).toBeInTheDocument();
    const money = screen.getByLabelText('Chi tiết giá');
    expect(money).toHaveTextContent('300.000');
    expect(money).toHaveTextContent('15.000');
    expect(money).toHaveTextContent('1.200');
    expect(money).toHaveTextContent('316.200');
    expect(screen.getByLabelText('Video EV-2')).toHaveAttribute('src', 'https://cdn/v.mp4');
    expect(screen.getByText('Đường dẫn không hợp lệ nên không hiển thị.')).toBeInTheDocument();
    expect(document.querySelector('a[href^="javascript"]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Phóng to ảnh EV-1' }));
    expect(await screen.findByAltText('Ảnh bằng chứng phóng to')).toHaveAttribute(
      'src',
      'https://cdn/a.jpg',
    );
  });

  it('yêu cầu bổ sung bằng chứng gửi note', async () => {
    loginAs({ role: 'ARBITRATOR', userId: 'USR-ARB' });
    let body: unknown = null;
    server.use(
      http.get(url('/admin/disputes/DSP-1'), () => HttpResponse.json(detail())),
      http.post(url('/admin/disputes/DSP-1/request-evidence'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(dispute({ status: 'AWAITING_EVIDENCE' }));
      }),
    );
    renderApp('/admin/disputes/DSP-1');
    const form = await screen.findByRole('form', { name: 'Yêu cầu bổ sung bằng chứng' }, T);
    await userEvent.type(within(form).getByLabelText('Nội dung yêu cầu'), 'Cần video mở hộp');
    await userEvent.click(within(form).getByRole('button', { name: 'Gửi yêu cầu' }));
    await waitFor(() => expect(body).toEqual({ note: 'Cần video mở hộp' }));
  });

  it('hoàn một phần: số tiền phải trong (0, giá thỏa thuận), có hộp thoại xác nhận, kết quả lấy từ server', async () => {
    loginAs({ role: 'ARBITRATOR', userId: 'USR-ARB' });
    let body: unknown = null;
    server.use(
      http.get(url('/admin/disputes/DSP-1'), () => HttpResponse.json(detail())),
      http.post(url('/admin/disputes/DSP-1/decision'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          disputeId: 'DSP-1',
          status: 'DECIDED',
          creditDelta: -20,
          appealUntil: iso(48 * 3600_000),
        });
      }),
    );
    renderApp('/admin/disputes/DSP-1');
    const form = await screen.findByRole('form', { name: 'Phán quyết' }, T);
    await userEvent.selectOptions(within(form).getByLabelText('Phán quyết'), 'PARTIAL_REFUND');
    await userEvent.type(within(form).getByLabelText(/Số tiền hoàn/), '300000');
    expect(within(form).getByText(/nhỏ hơn giá thỏa thuận/)).toBeInTheDocument();
    const next = within(form).getByRole('button', { name: 'Xem lại và xác nhận' });
    await userEvent.type(within(form).getByLabelText('Lý do phán quyết'), 'Lỗi ẩn có thật');
    expect(next).toBeDisabled();
    await userEvent.clear(within(form).getByLabelText(/Số tiền hoàn/));
    await userEvent.type(within(form).getByLabelText(/Số tiền hoàn/), '100000');
    await userEvent.selectOptions(within(form).getByLabelText('Bên bị xử phạt điểm'), 'SELLER');
    await userEvent.click(next);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/Hoàn một phần cho người mua/);
    expect(dialog).toHaveTextContent(/phí sàn và VAT được giữ/);
    expect(body).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ra phán quyết' }));
    await waitFor(() =>
      expect(body).toEqual({
        decision: 'PARTIAL_REFUND',
        reason: 'Lỗi ẩn có thật',
        penalizedParty: 'SELLER',
        refundAmount: 100000,
      }),
    );
    const result = await screen.findByRole('region', { name: 'Kết quả phán quyết' });
    expect(result).toHaveTextContent('-20');
    expect(result).toHaveTextContent('Hạn kháng nghị');
  });

  it('phán quyết giải ngân người bán không gửi refundAmount; lỗi ITEM_NOT_AT_HUB hiện thông báo của server', async () => {
    loginAs({ role: 'ARBITRATOR', userId: 'USR-ARB' });
    let body: Record<string, unknown> | null = null;
    server.use(
      http.get(url('/admin/disputes/DSP-1'), () =>
        HttpResponse.json(detail({ status: 'AWAITING_RETURN' })),
      ),
      http.post(url('/admin/disputes/DSP-1/decision'), async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ code: 'ITEM_NOT_AT_HUB', message: 'x' }, { status: 422 });
      }),
    );
    renderApp('/admin/disputes/DSP-1');
    const form = await screen.findByRole('form', { name: 'Phán quyết' }, T);
    await userEvent.selectOptions(within(form).getByLabelText('Phán quyết'), 'REFUND_BUYER');
    await userEvent.type(within(form).getByLabelText('Lý do phán quyết'), 'Hàng lỗi rõ');
    await userEvent.click(within(form).getByRole('button', { name: 'Xem lại và xác nhận' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ra phán quyết' }),
    );
    await waitFor(() => expect(body).not.toBeNull());
    expect(body).not.toHaveProperty('refundAmount');
    expect(await screen.findByRole('alert')).toHaveTextContent(/hàng/i);
  });

  it('hồ sơ đã đóng không có biểu mẫu phán quyết', async () => {
    loginAs({ role: 'ARBITRATOR', userId: 'USR-ARB' });
    server.use(
      http.get(url('/admin/disputes/DSP-1'), () => HttpResponse.json(detail({ status: 'CLOSED' }))),
    );
    renderApp('/admin/disputes/DSP-1');
    expect(await screen.findByText(/Hồ sơ đã đóng/, undefined, T)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Phán quyết' })).not.toBeInTheDocument();
  });
});

const policy = {
  policyId: 'POL-1',
  feeRate: 0.05,
  vatRate: 0.08,
  hubShareRate: 0.4,
  storageFeePerDay: 10000,
  storageFeeCapRate: 0.2,
  minScore: 50,
  highValueLimit: 1000000,
  validFrom: '2026-01-01T00:00:00Z',
};

describe('chính sách phí', () => {
  it('đổi giữa phần trăm và số thập phân không lệch', () => {
    expect(rateToPercent(0.05)).toBe('5');
    expect(rateToPercent(0.075)).toBe('7.5');
    expect(percentToRate('7.5')).toBe(0.075);
    expect(percentToRate('40')).toBe(0.4);
  });

  it('hiện phần trăm, chặn giá trị ngoài 0–100, xác nhận nêu giá trị cũ và mới, gửi lại số thập phân', async () => {
    loginAs({ role: 'ADMIN', userId: 'USR-ADM' });
    let body: unknown = null;
    server.use(
      http.get(url('/admin/policies'), () => HttpResponse.json(policy)),
      http.put(url('/admin/policies'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...policy, ...(body as object) });
      }),
    );
    renderApp('/admin/policies');
    const fee = await screen.findByLabelText('Phí sàn (%)', undefined, T);
    expect(fee).toHaveValue('5');
    expect(screen.getByLabelText('Tỷ lệ chia cho Hub (%)')).toHaveValue('40');
    const save = screen.getByRole('button', { name: 'Lưu thay đổi' });
    expect(save).toBeDisabled();
    await userEvent.clear(fee);
    await userEvent.type(fee, '101');
    expect(screen.getByText('Nhập từ 0 đến 100')).toBeInTheDocument();
    expect(save).toBeDisabled();
    await userEvent.clear(fee);
    await userEvent.type(fee, '6');
    await userEvent.click(save);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Phí sàn (%): 5 → 6');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu chính sách' }));
    await waitFor(() =>
      expect(body).toMatchObject({
        feeRate: 0.06,
        vatRate: 0.08,
        hubShareRate: 0.4,
        storageFeeCapRate: 0.2,
        minScore: 50,
      }),
    );
    expect(await screen.findByText('Đã lưu chính sách mới.')).toBeInTheDocument();
  });
});

describe('duyệt hồ sơ Hub', () => {
  const app = {
    partnerId: 'PTN-1',
    ownerUserId: 'USR-P',
    organizationName: 'Cửa hàng Minh Anh',
    approvalStatus: 'PENDING',
    createdAt: iso(-3600_000),
  };

  it('mặc định lọc PENDING; duyệt gửi APPROVE tới đúng định danh', async () => {
    loginAs({ role: 'ADMIN', userId: 'USR-ADM' });
    let q = '';
    let path = '';
    let body: unknown = null;
    server.use(
      http.get(url('/admin/hub-applications'), ({ request }) => {
        q = new URL(request.url).search;
        return HttpResponse.json(page([app]));
      }),
      http.post(url('/admin/hub-applications/:id/decision'), async ({ params, request }) => {
        path = String(params.id);
        body = await request.json();
        return HttpResponse.json({ ...app, approvalStatus: 'APPROVED', hubId: 'HUB-9' });
      }),
    );
    renderApp('/admin/hub-applications');
    expect(await screen.findByText('Cửa hàng Minh Anh', undefined, T)).toBeInTheDocument();
    expect(q).toContain('status=PENDING');
    expect(screen.getByText(/chưa có vị trí, ảnh, giờ mở cửa/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Duyệt' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Duyệt hồ sơ' }),
    );
    await waitFor(() => expect(body).toEqual({ decision: 'APPROVE' }));
    expect(path).toBe('PTN-1');
  });

  it('từ chối bắt buộc lý do', async () => {
    loginAs({ role: 'ADMIN', userId: 'USR-ADM' });
    let body: unknown = null;
    server.use(
      http.get(url('/admin/hub-applications'), () => HttpResponse.json(page([app]))),
      http.post(url('/admin/hub-applications/PTN-1/decision'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...app, approvalStatus: 'REJECTED', rejectReason: 'Thiếu ảnh' });
      }),
    );
    renderApp('/admin/hub-applications');
    await userEvent.click(await screen.findByRole('button', { name: 'Từ chối' }, T));
    const dialog = await screen.findByRole('dialog');
    const send = within(dialog).getByRole('button', { name: 'Từ chối hồ sơ' });
    expect(send).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Lý do từ chối'), 'Thiếu ảnh Trạm');
    await userEvent.click(send);
    await waitFor(() =>
      expect(body).toEqual({ decision: 'REJECT', rejectReason: 'Thiếu ảnh Trạm' }),
    );
  });
});
