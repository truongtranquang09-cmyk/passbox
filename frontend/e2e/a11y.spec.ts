import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { MockBackend } from './support/backend';
import { ACTORS, openAs } from './support/actors';

async function audit(page: Page, name: string) {
  const res = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    bad.map(
      (v) => `${name}: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
    ),
  ).toEqual([]);
  // Không tràn ngang ở 412px (Pixel 7).
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(
    false,
  );
}

test('không có lỗi truy cập nghiêm trọng ở các màn hình chính', async ({ browser }) => {
  const backend = new MockBackend({ category: 'PHONES' });
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  const staff = await openAs(browser, backend, ACTORS.staff);
  const arb = await openAs(browser, backend, ACTORS.arb);

  await buyer.goto('/');
  await expect(buyer.getByRole('heading', { name: 'Tìm đồ quanh bạn' })).toBeVisible();
  await audit(buyer, 'tìm kiếm');

  await buyer.goto('/checkout/OFR-1');
  await expect(buyer.getByText('Hình thức giao nhận', { exact: true })).toBeVisible();
  await expect(buyer.getByRole('radio', { name: /Cửa hàng Minh Anh/ })).toBeVisible();
  await audit(buyer, 'đặt hàng');

  await buyer.getByRole('radio', { name: /Cửa hàng Minh Anh/ }).check();
  await buyer.getByRole('button', { name: 'Tiếp tục' }).click();
  await buyer.getByRole('dialog').getByRole('button', { name: 'Xác nhận đặt hàng' }).click();
  await expect(buyer.getByRole('region', { name: 'Phiếu đặt hàng' })).toBeVisible();
  await audit(buyer, 'phiếu đặt hàng');

  await buyer.getByRole('button', { name: 'Tiếp tục thanh toán' }).click();
  await buyer.getByRole('button', { name: /Thanh toán .* từ ví/ }).click();
  await expect(buyer).toHaveURL(/\/orders\/ORD-1$/);
  await expect(buyer.getByRole('region', { name: 'Trạng thái đơn' })).toBeVisible();
  await audit(buyer, 'chi tiết đơn');

  await staff.goto('/hub/check-in/ORD-1');
  await expect(staff.getByLabel('Ngăn chứa')).toBeVisible();
  await audit(staff, 'nhập kho Hub');

  backend.order.status = 'DISPUTED';
  backend.disputes.set('DSP-1', {
    disputeId: 'DSP-1',
    orderId: 'ORD-1',
    openedBy: 'USR-BUYER',
    reason: 'Hỏng',
    status: 'OPEN',
    itemAtHub: true,
    createdAt: new Date().toISOString(),
  });
  await arb.goto('/admin/disputes/DSP-1');
  await expect(arb.getByRole('form', { name: 'Phán quyết' })).toBeVisible();
  await audit(arb, 'phán quyết');
});

test('đăng nhập: không lỗi truy cập nghiêm trọng, điều khiển bằng bàn phím', async ({
  browser,
  baseURL,
}) => {
  const backend = new MockBackend();
  const context = await browser.newContext({ baseURL });
  await backend.attach(context, ACTORS.buyer, { signedIn: false });
  const page = await context.newPage();
  await page.goto('/login');
  await expect(page.getByLabel('Số điện thoại')).toBeVisible();
  await audit(page, 'đăng nhập');
  // Tab đi qua các ô theo thứ tự, Enter gửi biểu mẫu.
  await page.getByLabel('Số điện thoại').focus();
  await page.keyboard.type('0901000001');
  await page.keyboard.press('Tab');
  await page.keyboard.type('matkhau123');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeVisible();
});

test('các trang còn lại (kể cả trạng thái lỗi) không có lỗi truy cập nghiêm trọng', async ({
  browser,
}) => {
  test.slow();
  const backend = new MockBackend();
  const buyer = await openAs(browser, backend, ACTORS.buyer);
  for (const path of [
    '/listings/LST-1',
    '/wallet',
    '/orders',
    '/me',
    '/sell',
    '/wanted',
    '/kyc',
    '/swap',
  ]) {
    await buyer.goto(path);
    await buyer.getByRole('main').waitFor();
    await buyer.waitForLoadState('networkidle');
    await audit(buyer, path);
  }
});
