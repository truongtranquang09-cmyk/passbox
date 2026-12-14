import { expect, test, devices, type Browser, type Page } from '@playwright/test';
import path from 'node:path';

/**
 * Kịch bản nghiệm thu với backend THẬT: ba tài khoản demo, chỉ thao tác trên giao diện.
 *
 * Người mua đề xuất 600.000 ₫ cho LST-0003 → người bán đề xuất ngược 620.000 ₫ → người mua
 * chấp nhận, đặt hàng qua HUB-0007 và trả bằng ví → Hub nhập kho ngăn L-01 → người mua nhận
 * mã, đăng xuất/đăng nhập lại vẫn thấy mã → Hub xác thực mã → người mua đồng ý nhận →
 * COMPLETED, ví người bán +620.000 ₫, hai bên đánh giá.
 *
 * Tiền đề: database vừa được `scripts/reset-demo` đưa về trạng thái đầu, backend ở cổng 8080.
 * Xem playwright.real.config.ts.
 */
const PASSWORD = 'PassBox@2026';
const BUYER_PHONE = '0901000004';
const SELLER_PHONE = '0901000005';
const STAFF_PHONE = '0901000007';
const LISTING_ID = 'LST-0003';
const LISTING_TITLE = 'Noi chien khong dau Lock&Lock 5.2L';
const BUYER_OFFER = '600000';
const SELLER_COUNTER = '620000';
const COVER_IMAGE = path.resolve(process.cwd(), 'public/demo/noi-chien.jpg');

const baseURL = process.env.PASSBOX_E2E_BASE ?? `http://127.0.0.1:${process.env.PASSBOX_E2E_PORT ?? 5174}`;
const { defaultBrowserType: _ignored, ...pixel } = devices['Pixel 7']!;
void _ignored;

async function newActor(browser: Browser, phone: string) {
  const context = await browser.newContext({ ...pixel, baseURL });
  const page = await context.newPage();
  await login(page, phone);
  return { context, page };
}

async function login(page: Page, phone: string) {
  await page.goto('/login');
  await page.getByLabel('Số điện thoại').fill(phone);
  await page.getByLabel('Mật khẩu').fill(PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await page.goto('/login');
}

test('kịch bản demo mua bán trọn vòng với 3 tài khoản', async ({ browser }) => {
  const buyer = await newActor(browser, BUYER_PHONE);
  const seller = await newActor(browser, SELLER_PHONE);
  const hub = await newActor(browser, STAFF_PHONE);

  try {
    // 1. Người mua gửi đề xuất 600.000 ₫ trên tin nồi chiên (size L).
    await buyer.page.goto(`/listings/${LISTING_ID}`);
    await expect(buyer.page.getByRole('heading', { name: LISTING_TITLE })).toBeVisible();
    await buyer.page.getByRole('button', { name: 'Gửi đề xuất giá' }).click();
    await buyer.page.getByLabel('Giá đề xuất (₫)').fill(BUYER_OFFER);
    await buyer.page.getByRole('button', { name: 'Gửi đề xuất' }).click();
    const buyerOfferCard = buyer.page
      .getByRole('region', { name: 'Đề xuất giá' })
      .filter({ hasText: '600.000' });
    await expect(buyerOfferCard.getByText('Đang chờ phản hồi')).toBeVisible();

    // 2. Người bán thấy đề xuất trong mục "Đề xuất tôi nhận" và đề xuất ngược 620.000 ₫.
    await seller.page.goto('/offers?role=SELLER');
    const sellerCard = seller.page
      .getByRole('region', { name: 'Đề xuất giá' })
      .filter({ hasText: '600.000' });
    await expect(sellerCard).toBeVisible();
    await sellerCard.getByLabel('Đề xuất giá khác').check();
    await sellerCard.getByLabel('Giá đề xuất ngược (₫)').fill(SELLER_COUNTER);
    await sellerCard.getByRole('button', { name: 'Gửi phản hồi' }).click();
    await expect(seller.page.getByText('Đã có đề xuất ngược')).toBeVisible();

    // 3. Người mua mở trang Đề xuất (điều hướng UI, không tải lại trang) và chấp nhận 620.000 ₫.
    await buyer.page.goto('/offers');
    const counteredCard = buyer.page
      .getByRole('region', { name: 'Đề xuất giá' })
      .filter({ hasText: '620.000' });
    await expect(counteredCard).toBeVisible();
    await counteredCard.getByLabel('Chấp nhận').check();
    await counteredCard.getByRole('button', { name: 'Gửi phản hồi' }).click();
    const orderLink = counteredCard.getByRole('link', { name: 'Đặt hàng' });
    await expect(orderLink).toBeVisible();
    await orderLink.click();

    // 4. Đặt hàng qua Hub và thanh toán bằng ví.
    await expect(buyer.page.getByRole('heading', { name: 'Đặt hàng' })).toBeVisible();
    const hubList = buyer.page.getByRole('list', { name: 'Chọn Hub' });
    await expect(hubList).toBeVisible();
    await hubList.getByRole('radio').first().check();
    await buyer.page.getByRole('button', { name: 'Tiếp tục' }).click();
    const confirm = buyer.page.getByRole('dialog');
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Xác nhận đặt hàng' }).click();

    const receipt = buyer.page.getByRole('region', { name: 'Phiếu đặt hàng' });
    await expect(receipt).toBeVisible();
    const orderId = (await receipt.locator('code').first().textContent())!.trim();
    expect(orderId).toMatch(/^ORD-/);
    await buyer.page.getByRole('button', { name: 'Tiếp tục thanh toán' }).click();
    await buyer.page.getByRole('button', { name: /Thanh toán .* từ ví/ }).click();
    await buyer.page.waitForURL(new RegExp(`/orders/${orderId}$`));
    await expect(
      buyer.page.getByText('Đã ký quỹ, chờ người bán gửi hàng tới Hub'),
    ).toBeVisible();

    // 5. Người bán thấy đơn trong "Tôi bán".
    await seller.page.goto('/orders');
    await seller.page.getByRole('tab', { name: 'Tôi bán' }).click();
    const sellerOrders = seller.page.getByRole('list', { name: 'Danh sách đơn' });
    await expect(sellerOrders).toContainText(LISTING_TITLE);
    await sellerOrders.getByRole('link', { name: new RegExp(LISTING_TITLE) }).click();
    await expect(seller.page.getByText('Mang hàng tới Hub để nhập kho')).toBeVisible();
    expect(seller.page.url()).toContain(`/orders/${orderId}`);

    // 6. Hub thấy đơn trong bảng điều phối, nhập kho ngăn L-01 kèm ảnh thật (MinIO).
    await hub.page.goto('/hub');
    const checkInSection = hub.page.getByRole('region', { name: 'Chờ nhập kho' });
    await expect(checkInSection).toContainText(orderId);
    await checkInSection.getByRole('link', { name: 'Nhập kho' }).click();
    const slotSelect = hub.page.getByLabel('Ngăn chứa');
    await expect(slotSelect).toBeVisible();
    await slotSelect.selectOption({ label: 'L-01 (cỡ L)' });
    await hub.page
      .getByLabel('Ảnh hoặc video tình trạng khi nhập kho (bắt buộc)', { exact: true })
      .setInputFiles(COVER_IMAGE);
    // Tải lên MinIO xong: thanh tiến trình biến mất và ảnh đã có nút Xóa.
    await expect(hub.page.getByRole('progressbar')).toHaveCount(0);
    await expect(hub.page.getByRole('button', { name: 'Xóa' })).toBeVisible();
    await hub.page.getByRole('button', { name: 'Nhập kho', exact: true }).click();
    await expect(hub.page.getByRole('region', { name: 'Kết quả nhập kho' })).toBeVisible();
    await expect(hub.page.getByText('Đã nhập kho', { exact: true })).toBeVisible();

    // 7. Người mua thấy mã nhận hàng; đăng xuất/đăng nhập lại vẫn thấy đúng mã.
    const pickupRegion = buyer.page.getByRole('region', { name: 'Mã nhận hàng' });
    await expect(pickupRegion).toBeVisible();
    const pickupCode = (
      await pickupRegion.getByText(/^\d{6}$/).textContent()
    )!.trim();
    expect(pickupCode).toMatch(/^\d{6}$/);

    await logout(buyer.page);
    await login(buyer.page, BUYER_PHONE);
    await buyer.page.goto('/orders');
    await buyer.page
      .getByRole('list', { name: 'Danh sách đơn' })
      .getByRole('link', { name: new RegExp(LISTING_TITLE) })
      .click();
    const pickupAfterLogin = buyer.page.getByRole('region', { name: 'Mã nhận hàng' });
    await expect(pickupAfterLogin).toBeVisible();
    await expect(pickupAfterLogin.getByText(pickupCode, { exact: true })).toBeVisible();

    // 8. Hub xác thực mã → INSPECTING; người mua kiểm tra và đồng ý nhận.
    await hub.page.goto('/hub/pickup');
    await hub.page.getByLabel('Mã nhận hàng 6 số').fill(pickupCode);
    await hub.page.getByRole('button', { name: 'Xác nhận' }).click();
    await expect(hub.page.getByRole('region', { name: 'Kết quả giao hàng' })).toBeVisible();
    await expect(hub.page.getByText('Người mua kiểm tra', { exact: false })).toBeVisible();

    const accept = buyer.page.getByRole('button', { name: 'Đồng ý nhận hàng' });
    await expect(accept).toBeVisible({ timeout: 30_000 });
    await accept.click();
    const acceptDialog = buyer.page.getByRole('dialog');
    await acceptDialog.getByRole('button', { name: 'Đồng ý nhận hàng' }).click();
    await expect(buyer.page.getByText('Đơn hàng đã hoàn tất')).toBeVisible();

    // Hub và người bán cũng tự thấy COMPLETED (poll/WS, không F5).
    await expect(hub.page.getByText('Đơn đã hoàn tất.')).toBeVisible();
    await seller.page.goto(`/orders/${orderId}`);
    await expect(seller.page.getByText('Đơn hàng đã hoàn tất')).toBeVisible();

    // 9. Ví người bán nhận đúng 620.000 ₫ (giá thỏa thuận, phí do người mua trả).
    await seller.page.goto('/wallet');
    await expect(seller.page.getByLabel('Số dư khả dụng')).toContainText(/620\.000/);

    // 10. Hai bên đánh giá.
    await buyer.page.getByRole('link', { name: 'Đánh giá giao dịch' }).click();
    await buyer.page.getByRole('radio', { name: '5 sao' }).click();
    await buyer.page.getByRole('button', { name: 'Gửi đánh giá' }).click();
    await expect(buyer.page.getByText('Cảm ơn bạn đã đánh giá người bán.')).toBeVisible();

    await seller.page.goto(`/orders/${orderId}`);
    await seller.page.getByRole('link', { name: 'Đánh giá giao dịch' }).click();
    await seller.page.getByRole('radio', { name: '5 sao' }).click();
    await seller.page.getByRole('button', { name: 'Gửi đánh giá' }).click();
    await expect(seller.page.getByText('Cảm ơn bạn đã đánh giá người mua.')).toBeVisible();
  } finally {
    await buyer.context.close();
    await seller.context.close();
    await hub.context.close();
  }
});
