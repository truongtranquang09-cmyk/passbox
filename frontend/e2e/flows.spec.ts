import { expect, test, type Page } from '@playwright/test';
import { emit, MockBackend } from './support/backend';
import { ACTORS, openAs } from './support/actors';

async function placeHubOrder(buyer: Page) {
  await buyer.goto('/checkout/OFR-1');
  await buyer.getByRole('radio', { name: /Cửa hàng Minh Anh/ }).check();
  await buyer.getByRole('button', { name: 'Tiếp tục' }).click();
  await buyer.getByRole('dialog').getByRole('button', { name: 'Xác nhận đặt hàng' }).click();
  await expect(buyer.getByRole('region', { name: 'Phiếu đặt hàng' })).toContainText('ORD-1');
}

async function payFromWallet(buyer: Page) {
  await buyer.getByRole('button', { name: 'Tiếp tục thanh toán' }).click();
  await buyer.getByRole('button', { name: /Thanh toán .* từ ví/ }).click();
  await expect(buyer).toHaveURL(/\/orders\/ORD-1$/);
}

async function staffCheckIn(staff: Page, backend: MockBackend, buyer: Page) {
  await staff.goto('/hub?order=ORD-1');
  await staff.getByRole('link', { name: 'Nhập kho' }).click();
  await staff.getByLabel('Ngăn chứa').selectOption('SLOT-A1');
  await staff.getByPlaceholder('Hoặc dán đường dẫn https://…').fill('https://cdn.example/in.jpg');
  await staff.getByRole('button', { name: 'Thêm', exact: true }).click();
  await staff.getByRole('button', { name: 'Nhập kho', exact: true }).click();
  await expect.poll(() => backend.order.status).toBe('STORED');
  await emit(buyer, {
    event: 'PICKUP_READY',
    orderId: 'ORD-1',
    pickupCode: '482913',
    buyerDeadline: backend.order.buyerDeadline,
  });
}

async function staffVerifyPickup(staff: Page, backend: MockBackend, buyer: Page) {
  await staff.goto('/hub/pickup');
  await staff.getByLabel('Mã nhận hàng 6 số').fill('482913');
  await staff.getByRole('button', { name: 'Xác nhận' }).click();
  await expect.poll(() => backend.order.status).toBe('INSPECTING');
  await emit(buyer, {
    event: 'ORDER_INSPECTING',
    orderId: 'ORD-1',
    inspectionDeadline: backend.order.inspectionDeadline,
  });
}

async function placeP2pOrder(buyer: Page) {
  await buyer.goto('/checkout/OFR-1');
  await buyer.getByRole('radio', { name: /Giao trực tiếp/ }).check();
  await buyer.getByRole('checkbox', { name: /Tôi đã hiểu/ }).check();
  await buyer.getByRole('button', { name: 'Tiếp tục' }).click();
  await buyer.getByRole('dialog').getByRole('button', { name: 'Xác nhận đặt hàng' }).click();
  await expect(buyer.getByRole('region', { name: 'Phiếu đặt hàng' })).toContainText('ORD-1');
}

test('(a) Hub, hàng thường: đặt → thanh toán → nhập kho → nhận mã → kiểm tra → đồng ý → hoàn tất', async ({
  browser,
}) => {
  const backend = new MockBackend({ category: 'FASHION' });
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  const staff = await openAs(browser, backend, ACTORS.staff);

  await placeHubOrder(buyer);
  // Ba khoản giá hiển thị riêng, đúng số server trả.
  await expect(buyer.getByRole('region', { name: 'Phiếu đặt hàng' })).toContainText('316.200');
  await payFromWallet(buyer);
  expect(backend.order.status).toBe('ESCROWED');
  const post = backend.log.find((r) => r.method === 'POST' && r.path === '/orders');
  expect(post?.headers['idempotency-key']).toBeTruthy();

  await staffCheckIn(staff, backend, buyer);
  await buyer.goto('/orders/ORD-1');
  await expect(buyer.getByText('482913')).toBeVisible();

  await staffVerifyPickup(staff, backend, buyer);
  await buyer.getByRole('button', { name: 'Đồng ý nhận hàng' }).click();
  await buyer.getByRole('dialog').getByRole('button', { name: 'Đồng ý nhận hàng' }).click();
  await expect.poll(() => backend.order.status).toBe('COMPLETED');
  await emit(buyer, {
    event: 'ORDER_COMPLETED',
    orderId: 'ORD-1',
    releasedAmount: 300000,
    creditDelta: 5,
  });
  await expect(buyer.getByText('Hoàn tất').first()).toBeVisible();
});

test('(b) Hub, hàng điện tử: đồng ý → bảo đảm 24 giờ → hết hạn → hoàn tất', async ({ browser }) => {
  const backend = new MockBackend({ category: 'PHONES' });
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  const staff = await openAs(browser, backend, ACTORS.staff);
  await placeHubOrder(buyer);
  await payFromWallet(buyer);
  await staffCheckIn(staff, backend, buyer);
  await staffVerifyPickup(staff, backend, buyer);

  await buyer.goto('/orders/ORD-1');
  await buyer.getByRole('button', { name: 'Đồng ý nhận hàng' }).click();
  await buyer.getByRole('dialog').getByRole('button', { name: 'Đồng ý nhận hàng' }).click();
  await expect.poll(() => backend.order.status).toBe('HOLDING');
  await emit(buyer, {
    event: 'ORDER_HOLDING',
    orderId: 'ORD-1',
    holdUntil: backend.order.holdUntil,
  });
  await expect(buyer.getByText('Đang bảo đảm 24 giờ').first()).toBeVisible();
  expect(backend.listing.status).toBe('RESERVED');

  await emit(buyer, backend.fire('WARRANTY_EXPIRED'));
  await expect(buyer.getByText('Hoàn tất').first()).toBeVisible();
  expect(backend.listing.status).toBe('SOLD');
});

test('(c) P2P: người bán lấy mã QR, người mua quét → hoàn tất ngay', async ({ browser }) => {
  const backend = new MockBackend();
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  const seller = await openAs(browser, backend, ACTORS.seller);
  await placeP2pOrder(buyer);
  await payFromWallet(buyer);

  await seller.goto('/orders/ORD-1');
  await seller.getByRole('button', { name: 'Lấy mã QR' }).click();
  await expect.poll(() => backend.qrTokens.size).toBe(1);
  const token = backend.qrTokens.get('ORD-1')!;

  await buyer.reload();
  await buyer.getByRole('button', { name: 'Quét mã QR của người bán' }).click();
  await buyer.getByRole('button', { name: 'Tôi đã kiểm tra, tiếp tục quét' }).click();
  await buyer.getByLabel('Nhập mã QR của người bán').fill(token);
  await buyer.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect.poll(() => backend.order.status).toBe('COMPLETED');
  // Mã QR chỉ dùng một lần.
  expect(backend.qrTokens.has('ORD-1')).toBe(false);
});

test('(d) không thanh toán trong 15 phút: đơn tự hủy, tin mở lại', async ({ browser }) => {
  const backend = new MockBackend();
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  await placeHubOrder(buyer);
  expect(backend.listing.status).toBe('RESERVED');

  await emit(buyer, backend.fire('PAYMENT_EXPIRED'));
  await buyer.goto('/checkout/OFR-1');
  await expect(buyer.getByText(/quá hạn thanh toán/i).first()).toBeVisible();
  expect(backend.listing.status).toBe('OPEN');
  await buyer.getByRole('link', { name: 'Quay lại tin đăng' }).click();
  await expect(buyer).toHaveURL(/\/listings\/LST-1/);
});

test('(e) người bán không gửi hàng trong 24 giờ: hủy và hoàn tiền cho người mua', async ({
  browser,
}) => {
  const backend = new MockBackend();
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  await placeHubOrder(buyer);
  await payFromWallet(buyer);
  expect(backend.balance).toBe(1_000_000 - 316_200);

  await emit(buyer, backend.fire('SELLER_SHIP_EXPIRED'));
  await buyer.goto('/orders/ORD-1');
  await expect(buyer.getByText('Đã hủy').first()).toBeVisible();
  await expect(buyer.getByText('Người bán không gửi hàng tới Hub đúng hạn.')).toBeVisible();
  expect(backend.balance).toBe(1_000_000);
  expect(backend.listing.status).toBe('OPEN');
});

test('(f) người mua từ chối tại Hub → tranh chấp → trọng tài hoàn tiền → ĐÃ HOÀN TIỀN', async ({
  browser,
}) => {
  const backend = new MockBackend();
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  const staff = await openAs(browser, backend, ACTORS.staff);
  const arb = await openAs(browser, backend, ACTORS.arb);
  await placeHubOrder(buyer);
  await payFromWallet(buyer);
  await staffCheckIn(staff, backend, buyer);
  await staffVerifyPickup(staff, backend, buyer);

  await buyer.goto('/orders/ORD-1');
  await buyer.getByRole('button', { name: 'Từ chối', exact: true }).click();
  await buyer.getByLabel('Lý do từ chối').fill('Máy trầy xước nặng so với ảnh');
  await buyer.getByRole('button', { name: 'Gửi từ chối' }).click();
  await expect.poll(() => backend.order.status).toBe('DISPUTED');
  await emit(buyer, {
    event: 'ORDER_DISPUTED',
    orderId: 'ORD-1',
    disputeId: 'DSP-1',
    disputeStatus: 'OPEN',
  });

  await arb.goto('/admin/disputes/DSP-1');
  await arb.getByRole('combobox', { name: 'Phán quyết' }).selectOption('REFUND_BUYER');
  await arb.getByLabel('Bên bị xử phạt điểm').selectOption('SELLER');
  await arb.getByLabel('Lý do phán quyết').fill('Hàng không đúng mô tả');
  await arb.getByRole('button', { name: 'Xem lại và xác nhận' }).click();
  await arb.getByRole('dialog').getByRole('button', { name: 'Ra phán quyết' }).click();
  await expect.poll(() => backend.disputes.get('DSP-1')?.status).toBe('DECIDED');

  // Hết 48 giờ kháng nghị: phán quyết có hiệu lực.
  await emit(buyer, backend.settleDispute());
  await buyer.goto('/orders/ORD-1');
  await expect(buyer.getByText('Đã hoàn tiền').first()).toBeVisible();
  expect(backend.order.status).toBe('REFUNDED');
  expect(backend.balance).toBe(1_000_000);
});

test('(g) quá 48 giờ không nhận hàng: thu hồi → Hub trả cho người bán → hủy', async ({
  browser,
}) => {
  const backend = new MockBackend();
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  const staff = await openAs(browser, backend, ACTORS.staff);
  await placeHubOrder(buyer);
  await payFromWallet(buyer);
  await staffCheckIn(staff, backend, buyer);

  await emit(buyer, backend.fire('BUYER_PICKUP_EXPIRED'));
  await buyer.goto('/orders/ORD-1');
  await expect(buyer.getByText('Chờ người bán thu hồi').first()).toBeVisible();

  await staff.goto('/hub/returns?order=ORD-1');
  await staff.getByRole('button', { name: 'Xác nhận trả hàng cho người bán' }).click();
  await staff.getByRole('dialog').getByRole('button', { name: 'Xác nhận trả hàng' }).click();
  await expect.poll(() => backend.order.status).toBe('CANCELLED');
  expect(backend.listing.status).toBe('OPEN');
});
