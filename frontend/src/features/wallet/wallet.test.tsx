import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '@/shared/api/client';
import { server } from '@/test/msw';
import type { UserProfile } from '@/shared/api/session';
import { fakeUser, loginAs, renderApp } from '@/test/utils';

vi.mock('./constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./constants')>()),
  TOPUP_POLL_MS: 40,
}));

const url = (p: string) => `${API_BASE_URL}${p}`;

function mockWallet(
  state: { available: number; holding: number },
  user: Partial<UserProfile> = {},
) {
  server.use(
    http.get(url('/wallet'), () =>
      HttpResponse.json({
        walletId: 'W-1',
        ownerType: 'USER',
        availableBalance: state.available,
        holdingBalance: state.holding,
        updatedAt: '2026-12-13T10:00:00Z',
      }),
    ),
    http.post(url('/auth/refresh'), () =>
      HttpResponse.json({
        accessToken: 'a2',
        refreshToken: 'r2',
        tokenType: 'Bearer',
        expiresInSeconds: 900,
        user: fakeUser(user),
      }),
    ),
  );
}

function mockTransactions(items: unknown[] = [], totalPages = 1, totalElements = items.length) {
  server.use(
    http.get(url('/wallet/transactions'), ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page') ?? 0);
      return HttpResponse.json({ items, page, size: 20, totalElements, totalPages });
    }),
  );
}

describe('Ví', () => {
  it('hiện số dư khả dụng và tạm giữ ở hai thẻ riêng', async () => {
    loginAs();
    mockWallet({ available: 1_500_000, holding: 300_000 });
    mockTransactions();
    renderApp('/wallet');
    const available = await screen.findByRole('region', { name: 'Số dư khả dụng' });
    const holding = screen.getByRole('region', { name: 'Số dư tạm giữ' });
    expect(within(available).getByText(/1\.500\.000/)).toBeInTheDocument();
    expect(within(holding).getByText(/300\.000/)).toBeInTheDocument();
    expect(await screen.findByText('Chưa có giao dịch nào')).toBeInTheDocument();
  });

  it('hiện cảnh báo khi điểm tín nhiệm dưới 50', async () => {
    loginAs({ creditScore: 40 });
    mockWallet({ available: 0, holding: 0 }, { creditScore: 40 });
    mockTransactions();
    renderApp('/wallet');
    expect(await screen.findByText(/Điểm dưới 50/)).toBeInTheDocument();
  });

  it('hiển thị dấu và nhãn theo direction của server, có phân trang', async () => {
    loginAs();
    mockWallet({ available: 100_000, holding: 0 });
    mockTransactions(
      [
        {
          txId: 't1',
          type: 'TOPUP',
          amount: 200_000,
          direction: 'CREDIT',
          ref: 'PAY-1',
          createdAt: '2026-12-13T09:00:00Z',
        },
        {
          txId: 't2',
          type: 'HOLD',
          amount: 50_000,
          direction: 'HOLD_LOCK',
          ref: 'ORD-1',
          createdAt: '2026-12-13T09:30:00Z',
        },
        {
          txId: 't3',
          type: 'WITHDRAW',
          amount: 20_000,
          direction: 'DEBIT',
          ref: 'WD-1',
          createdAt: '2026-12-13T09:45:00Z',
        },
      ],
      3,
      45,
    );
    renderApp('/wallet');
    expect(await screen.findByText('Nạp tiền', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Tạm giữ tiền ký quỹ')).toBeInTheDocument();
    expect(screen.getByText(/^\+.*200\.000/)).toBeInTheDocument();
    expect(screen.getByText(/^−.*20\.000/)).toBeInTheDocument();
    expect(screen.getByText(/Trang 1\/3 · 45 giao dịch/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sau' }));
    expect(await screen.findByText(/Trang 2\/3/)).toBeInTheDocument();
  });

  it('đối tác (PARTNER) không có nút Nạp tiền, vẫn có Rút tiền', async () => {
    loginAs({ role: 'PARTNER' });
    mockWallet({ available: 10, holding: 0 }, { role: 'PARTNER' });
    mockTransactions();
    renderApp('/hub/partner/wallet');
    expect(
      await screen.findByRole('button', { name: 'Rút tiền' }, { timeout: 8000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nạp tiền' })).not.toBeInTheDocument();
  }, 12_000);
});

describe('Nạp tiền', () => {
  async function openTopup(amount: string) {
    renderApp('/wallet');
    await userEvent.click(await screen.findByRole('button', { name: 'Nạp tiền' }));
    await userEvent.type(await screen.findByLabelText(/Số tiền nạp/), amount);
    await userEvent.click(screen.getByRole('button', { name: 'Tạo mã QR' }));
  }

  it('báo lỗi dưới mức tối thiểu 10.000, chưa gọi API', async () => {
    loginAs();
    mockWallet({ available: 0, holding: 0 });
    mockTransactions();
    const spy = vi.fn();
    server.use(
      http.post(url('/wallet/topups'), () => (spy(), HttpResponse.json({}, { status: 201 }))),
    );
    await openTopup('5000');
    expect(
      await screen.findByText(/tối thiểu 10\.000/i, { selector: '[role=alert]' }),
    ).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('gửi Idempotency-Key, hiện QR và tự báo thành công khi số dư tăng', async () => {
    loginAs();
    const state = { available: 100_000, holding: 0 };
    mockWallet(state);
    mockTransactions();
    let key: string | null = null;
    let body: unknown;
    server.use(
      http.post(url('/wallet/topups'), async ({ request }) => {
        key = request.headers.get('Idempotency-Key');
        body = await request.json();
        return HttpResponse.json(
          {
            paymentId: 'PAY-1',
            status: 'PENDING',
            amount: 200_000,
            qrContent: 'VIETQR-DATA',
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
          },
          { status: 201 },
        );
      }),
    );
    await openTopup('200000');
    expect(await screen.findByRole('img', { name: 'Mã QR' })).toBeInTheDocument();
    expect(key).toBeTruthy();
    expect((key as unknown as string).length).toBeGreaterThanOrEqual(8);
    expect(body).toEqual({ amount: 200_000 });
    expect(screen.getByRole('timer')).toBeInTheDocument();

    state.available = 300_000; // ngân hàng báo đã nhận tiền
    expect(
      await screen.findByText(/Nạp thành công/, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it('bấm đúp chỉ tạo một lệnh; thử lại cùng số tiền dùng lại cùng khóa', async () => {
    loginAs();
    mockWallet({ available: 0, holding: 0 });
    mockTransactions();
    const keys: (string | null)[] = [];
    server.use(
      http.post(url('/wallet/topups'), ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        if (keys.length === 1)
          return HttpResponse.json({ code: 'GATEWAY_ERROR', message: 'x' }, { status: 502 });
        return HttpResponse.json(
          {
            paymentId: 'P',
            status: 'PENDING',
            amount: 50_000,
            qrContent: 'Q',
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
          },
          { status: 201 },
        );
      }),
    );
    await openTopup('50000');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tạo mã QR' }));
    await screen.findByRole('img', { name: 'Mã QR' });
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it('mã QR hết hạn thì ẩn mã và cho tạo mã mới', async () => {
    loginAs();
    mockWallet({ available: 0, holding: 0 });
    mockTransactions();
    server.use(
      http.post(url('/wallet/topups'), () =>
        HttpResponse.json(
          {
            paymentId: 'P',
            status: 'PENDING',
            amount: 50_000,
            qrContent: 'Q',
            expiresAt: new Date(Date.now() - 1000).toISOString(),
          },
          { status: 201 },
        ),
      ),
    );
    await openTopup('50000');
    expect(
      await screen.findByText(/Mã QR đã hết hạn/, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Mã QR' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo mã mới' })).toBeInTheDocument();
  });
});

describe('Rút tiền', () => {
  async function openWithdraw() {
    renderApp('/wallet');
    await userEvent.click(await screen.findByRole('button', { name: 'Rút tiền' }));
    return screen.findByRole('dialog');
  }
  async function fill(dialog: HTMLElement, amount: string) {
    await userEvent.type(within(dialog).getByLabelText(/Số tiền rút/), amount);
    await userEvent.type(within(dialog).getByLabelText('Mã ngân hàng'), 'vcb');
    await userEvent.type(within(dialog).getByLabelText('Số tài khoản'), '0123456789');
    await userEvent.type(within(dialog).getByLabelText('Tên chủ tài khoản'), 'NGUYEN VAN A');
  }

  it('báo sớm khi số tiền vượt số dư khả dụng, không gọi API', async () => {
    loginAs();
    mockWallet({ available: 100_000, holding: 900_000 });
    mockTransactions();
    const spy = vi.fn();
    server.use(http.post(url('/wallet/withdrawals'), () => (spy(), HttpResponse.json({}))));
    const dialog = await openWithdraw();
    await fill(dialog, '500000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận rút tiền' }));
    expect(await within(dialog).findByText(/vượt số dư khả dụng/)).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('gửi đúng body, đóng hộp thoại và làm mới ví khi thành công', async () => {
    loginAs();
    mockWallet({ available: 500_000, holding: 0 });
    mockTransactions();
    let body: unknown;
    server.use(
      http.post(url('/wallet/withdrawals'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          txId: 'T',
          type: 'WITHDRAW',
          amount: 100_000,
          direction: 'DEBIT',
          ref: 'WD',
          createdAt: '2026-12-13T10:00:00Z',
        });
      }),
    );
    const dialog = await openWithdraw();
    await fill(dialog, '100000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận rút tiền' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({
      amount: 100_000,
      bankCode: 'VCB',
      bankAccountNumber: '0123456789',
      bankAccountName: 'NGUYEN VAN A',
    });
  });

  it('server trả INSUFFICIENT_BALANCE thì hiện thông báo tiếng Việt và giữ hộp thoại', async () => {
    loginAs();
    mockWallet({ available: 500_000, holding: 0 });
    mockTransactions();
    server.use(
      http.post(url('/wallet/withdrawals'), () =>
        HttpResponse.json({ code: 'INSUFFICIENT_BALANCE', message: 'x' }, { status: 422 }),
      ),
    );
    const dialog = await openWithdraw();
    await fill(dialog, '100000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận rút tiền' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/số dư/i);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
